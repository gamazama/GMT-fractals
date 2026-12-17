// Environment map luminance CDF builder.
//
// Used by PT_ENV_MIS_IS — bright env regions (sun discs, lamps) sampled in
// proportion to their luminance × sin(θ) weighting. Pharr/Jakob/Humphreys
// §13.6.5; the equirectangular sin(θ) factor accounts for solid-angle
// distortion at the poles.
//
// Output layout:
//   marginal      — 1 × H, R32F. Cumulative ∑ row totals, normalized so
//                   marginal[H-1] = 1. Sampled by binary search on a uniform
//                   y ∈ [0,1) to recover the row.
//   conditional   — W × H, R32F. Per-row cumulative ∑ texel luminances,
//                   normalized so conditional[W-1, j] = 1 for each row j.
//                   Sampled by binary search on x ∈ [0,1) within the chosen
//                   row to recover the column.
//   lumIntegral   — ∫L sin(θ) dθ dφ, used to normalize the per-direction PDF.
//
// Build cost: one pass over the source texels (~20 ms for a 2K HDR). Runs once
// per env load; cached on the uniform until the next env swap.

import * as THREE from 'three';

export interface EnvCDFTextures {
    marginal: THREE.DataTexture;
    conditional: THREE.DataTexture;
    size: { w: number; h: number };
    lumIntegral: number;
    /**
     * sinθ-weighted solid-angle average of the env, in RAW texel space (matches
     * how the shader samples the texture before applyTextureProfile). Used by
     * GetEnvMap to blend rough reflections toward the honest average instead of
     * the pole-biased box-mip global average at the top of the chain.
     */
    avgColor: [number, number, number];
}

export interface EnvImageSource {
    /** RGB(A) data; alpha optional, ignored. Float32 for HDR or 0-255 byte for LDR (auto-detected by caller). */
    data: Float32Array | Uint8Array | Uint8ClampedArray;
    width: number;
    height: number;
    /** Stride per pixel: 3 (RGB) or 4 (RGBA). */
    channels: 3 | 4;
    /** True when data values are in [0,255] and need scaling to [0,1] before luminance. */
    isByteData: boolean;
}

const REC709 = [0.2126, 0.7152, 0.0722] as const;

/** Bilinear sample of the source env, returning raw [r,g,b] (scaled to [0,1] for byte data). */
function sampleRGB(src: EnvImageSource, sx: number, sy: number): [number, number, number] {
    const { width: W, height: H, data, channels, isByteData } = src;
    const x = Math.max(0, Math.min(W - 1, sx));
    const y = Math.max(0, Math.min(H - 1, sy));
    const xi = Math.floor(x), yi = Math.floor(y);
    const fx = x - xi, fy = y - yi;
    const xi1 = Math.min(W - 1, xi + 1), yi1 = Math.min(H - 1, yi + 1);
    const scale = isByteData ? 1.0 / 255.0 : 1.0;
    const ch = (px: number, py: number, c: number) => data[(py * W + px) * channels + c] * scale;
    const lerp2 = (c: number) => {
        const a = ch(xi, yi, c) * (1 - fx) + ch(xi1, yi, c) * fx;
        const b = ch(xi, yi1, c) * (1 - fx) + ch(xi1, yi1, c) * fx;
        return a * (1 - fy) + b * fy;
    };
    return [lerp2(0), lerp2(1), lerp2(2)];
}

/**
 * The env's colour over each CDF cell (W × H, RGB, row 0 = north pole).
 *
 * A cell is the AVERAGE of the source texels it covers, so its probability is
 * the light it actually holds; NEE then reads the sharp sky (as the BSDF side
 * does) and Le / pdf stays bounded by the contrast inside one cell. A point
 * sample at the cell centre (the builder until
 * 2026-12-17) misses anything smaller than a cell: on a 2048×1024 sky a 7-texel
 * sun fell between the samples and got 0% of the importance samples while
 * carrying 48% of the light (PT Lab). Sources smaller than the CDF are
 * magnified instead — bilinear at the cell centre.
 */
/** The texel-integrated cubic B-spline: the share of one texel's light the bicubic base filter
 *  puts inside the texels 0, ±1, ±2 away (115/192 stays; it sums to 1). */
const BSPLINE_SPREAD = [1 / 384, 76 / 384, 230 / 384, 76 / 384, 1 / 384];

/** For each of n texels on one axis: flat [cell, weight, cell, weight, ...] of the cells its
 *  filtered light falls in. Wraps (longitude) or clamps (latitude) at the ends. */
function spreadToCells(n: number, cells: number, wrap: boolean): Float64Array[] {
    const lists: Float64Array[] = [];
    for (let t = 0; t < n; t++) {
        const acc = new Map<number, number>();
        for (let d = -2; d <= 2; d++) {
            let k = t + d;
            k = wrap ? ((k % n) + n) % n : Math.min(n - 1, Math.max(0, k));
            const c = Math.min(cells - 1, Math.floor((k * cells) / n));
            acc.set(c, (acc.get(c) ?? 0) + BSPLINE_SPREAD[d + 2]);
        }
        const flat = new Float64Array(acc.size * 2); let q = 0;
        acc.forEach((w, c) => { flat[q++] = c; flat[q++] = w; });
        lists.push(flat);
    }
    return lists;
}

function cellColours(src: EnvImageSource, W: number, H: number): Float32Array {
    const out = new Float32Array(W * H * 3);
    const { width: sw, height: sh, data, channels, isByteData } = src;
    if (sw < W || sh < H) {
        for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
            const rgb = sampleRGB(src, (i + 0.5) / W * sw - 0.5, (j + 0.5) / H * sh - 0.5);
            out.set(rgb, (j * W + i) * 3);
        }
        return out;
    }
    const scale = isByteData ? 1.0 / 255.0 : 1.0;
    const count = new Uint32Array(W * H);
    // Each texel's light goes to the cells the SHADER shows it in: GetEnvMap reads the base
    // level through a cubic B-spline (env.ts sampleEnvBicubic), which spreads a texel over
    // ±2 texels. Box-averaging the raw texels (until 2026-12-17) missed that spill: a sun
    // within 2 texels of a cell edge lit the neighbouring cell, which the CDF rated as sky,
    // so the samples that landed there saw the sun at sky probability — fireflies on every
    // sunlit surface (PT Lab, sunsky-ball: 75x the noise of the same sun mid-cell).
    const xs = spreadToCells(sw, W, true), ys = spreadToCells(sh, H, false);
    for (let y = 0; y < sh; y++) {
        const ly = ys[y];
        for (let x = 0; x < sw; x++) {
            const lx = xs[x];
            const idx = (y * sw + x) * channels;
            const r = data[idx], g = data[idx + 1], b = data[idx + 2];
            for (let a = 0; a < ly.length; a += 2) for (let e = 0; e < lx.length; e += 2) {
                const c = ly[a] * W + lx[e], w = ly[a + 1] * lx[e + 1];
                out[c * 3] += r * w; out[c * 3 + 1] += g * w; out[c * 3 + 2] += b * w;
            }
        }
    }
    // Texels per cell (rows x columns).
    const rowsPer = new Uint32Array(H), colsPer = new Uint32Array(W);
    for (let y = 0; y < sh; y++) rowsPer[Math.min(H - 1, Math.floor((y * H) / sh))]++;
    for (let x = 0; x < sw; x++) colsPer[Math.min(W - 1, Math.floor((x * W) / sw))]++;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) count[j * W + i] = rowsPer[j] * colsPer[i];
    for (let c = 0; c < W * H; c++) {
        const k = scale / count[c];
        out[c * 3] *= k; out[c * 3 + 1] *= k; out[c * 3 + 2] *= k;
    }
    return out;
}

/**
 * Build env CDF tables. Downsamples to (targetW × targetH) — overkill is
 * wasted VRAM and doesn't help precision; under-resolution misses sun discs.
 * 256×128. NEE reads the sharp sky, so Le / pdf varies with the contrast inside
 * one cell (a 0.5° sun in a 1.4° cell). Finer was tried (512×256, PT Lab
 * 2026-12-17) and was far noisier: a cell's probability is the difference of
 * two float32 CDF values, and next to a sun that holds most of its row those
 * differences fall below float32 resolution. Finer needs a per-cell pdf texture.
 */
export function buildEnvCDF(
    src: EnvImageSource,
    targetW: number = 256,
    targetH: number = 128,
): EnvCDFTextures {
    const W = targetW;
    const H = targetH;
    const cell = cellColours(src, W, H);

    // Per-texel weighted luminance: L_ij × sin(θ_j). Stored row-major.
    const weighted = new Float32Array(W * H);
    // Per-row totals — used both for the conditional row sum and the marginal.
    const rowSum = new Float32Array(H);

    // Solid-angle (sinθ) weighted RGB accumulation → env average for GetEnvMap.
    let sumR = 0, sumG = 0, sumB = 0, sumSA = 0;

    let total = 0;
    for (let j = 0; j < H; j++) {
        // Latitude θ at row center: row 0 is the texture's v = 0 row (straight
        // down; see extractEnvImageSource). sinθ is symmetric, so only the
        // sampler's mapping, not this weight, depends on which pole is row 0.
        const v = (j + 0.5) / H;          // [0,1)
        const theta = v * Math.PI;        // [0, π)
        const sinT = Math.sin(theta);

        let row = 0;
        for (let i = 0; i < W; i++) {
            const k = (j * W + i) * 3;
            const r = cell[k], g = cell[k + 1], b = cell[k + 2];
            const lum = Math.max(0, r * REC709[0] + g * REC709[1] + b * REC709[2]);
            const w = lum * sinT;
            weighted[j * W + i] = w;
            row += w;

            sumR += r * sinT; sumG += g * sinT; sumB += b * sinT;
            sumSA += sinT;
        }
        rowSum[j] = row;
        total += row;
    }

    const avgColor: [number, number, number] = sumSA > 0
        ? [sumR / sumSA, sumG / sumSA, sumB / sumSA]
        : [0, 0, 0];

    // Solid-angle normalizer for the per-direction PDF.
    // pdf(ω) = (W·H · L_ij) / (TAU·PI · sin(θ) · lumIntegral)
    // where lumIntegral = (TAU·PI / (W·H)) · Σ L_ij sin(θ_j) is the discrete
    // approximation of ∫L sin(θ) dθ dφ.
    const lumIntegral = (2 * Math.PI * Math.PI / (W * H)) * total;

    // Conditional CDF — per row, cumulative texel sums normalized to [0,1].
    // If a row is entirely black (rowSum=0), seed it as a uniform CDF so the
    // sampler doesn't divide by zero. The marginal will give that row 0
    // probability anyway, so the seeded values are unreachable.
    const conditional = new Float32Array(W * H);
    for (let j = 0; j < H; j++) {
        const rs = rowSum[j];
        if (rs > 0) {
            const inv = 1 / rs;
            let acc = 0;
            for (let i = 0; i < W; i++) {
                acc += weighted[j * W + i];
                conditional[j * W + i] = acc * inv;
            }
            conditional[j * W + W - 1] = 1; // ensure exact 1 at the right edge
        } else {
            for (let i = 0; i < W; i++) conditional[j * W + i] = (i + 1) / W;
        }
    }

    // Marginal CDF — cumulative row sums normalized. 1×H so easier to lay out
    // as a tall texture; sampled with x=0.5/1, y=u.
    const marginal = new Float32Array(H);
    if (total > 0) {
        const inv = 1 / total;
        let acc = 0;
        for (let j = 0; j < H; j++) {
            acc += rowSum[j];
            marginal[j] = acc * inv;
        }
        marginal[H - 1] = 1;
    } else {
        // Fully black env → seed marginal as uniform; lumIntegral will be 0
        // upstream, callers should detect (uEnvCDFSize=(1,1) fallback).
        for (let j = 0; j < H; j++) marginal[j] = (j + 1) / H;
    }

    // R32F single-channel textures. Three.js maps RedFormat + FloatType to
    // GL_R32F when the WEBGL_color_buffer_float / EXT_color_buffer_float
    // extensions are present (always in WebGL2).
    const margTex = new THREE.DataTexture(marginal, 1, H, THREE.RedFormat, THREE.FloatType);
    margTex.minFilter = THREE.NearestFilter;
    margTex.magFilter = THREE.NearestFilter;
    margTex.wrapS = THREE.ClampToEdgeWrapping;
    margTex.wrapT = THREE.ClampToEdgeWrapping;
    margTex.needsUpdate = true;

    const condTex = new THREE.DataTexture(conditional, W, H, THREE.RedFormat, THREE.FloatType);
    condTex.minFilter = THREE.NearestFilter;
    condTex.magFilter = THREE.NearestFilter;
    condTex.wrapS = THREE.ClampToEdgeWrapping;
    condTex.wrapT = THREE.ClampToEdgeWrapping;
    condTex.needsUpdate = true;

    return {
        marginal: margTex,
        conditional: condTex,
        size: { w: W, h: H },
        lumIntegral: total > 0 ? lumIntegral : 1.0,
        avgColor,
    };
}

/**
 * Extract pixel data from a `THREE.Texture` already uploaded by the env-map
 * loader. Handles three cases:
 *   - `DataTexture` carrying `Float32Array` / `Uint16Array` (HDR path).
 *   - `Texture` carrying `ImageBitmap` / `HTMLImageElement` (LDR path; needs
 *     a 2D-canvas readback to get pixels in JS).
 *   - Anything else → returns null; caller should fall back to uniform sphere.
 *
 * Worker-only callers (renderWorker) supply their own ImageBitmap reader
 * because OffscreenCanvas is the only 2D context available there.
 */
export function extractEnvImageSource(
    tex: THREE.Texture,
    canvas2D?: { canvas: HTMLCanvasElement | OffscreenCanvas, ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D },
): EnvImageSource | null {
    const img = tex.image as any;
    if (!img) return null;

    // DataTexture path — HDR upload from RGBELoader is RGBA HalfFloatType.
    //
    // The CDF's rows follow the GL texture's row order: row 0 is v = 0, the
    // direction straight DOWN (sampleEnvImportance: dir.y = -cos(v·π)). An
    // ImageBitmap arrives in that order already (WorkerProxy creates it with
    // imageOrientation 'flipY'), but a DataTexture's data is in FILE order, top
    // row first, and the GPU flips it on upload (flipY). Its rows are reversed
    // here. Until 2026-12-17 they weren't: every HDR sky's importance map was
    // upside down, aiming the env samples at the mirror image of the sun below
    // the horizon (PT Lab).
    if (tex instanceof THREE.DataTexture) {
        const data = (img.data ?? tex.image.data) as ArrayBufferView;
        const w = img.width as number, h = img.height as number;
        const row = (y: number) => (tex.flipY ? h - 1 - y : y) * w * 4;   // source row for CDF row y
        if (data instanceof Float32Array || data instanceof Uint16Array) {
            // Half-float is decoded to Float32 once per env load. Three.js ships
            // fromHalfFloat as the canonical CPU-side decoder.
            const f32 = new Float32Array(w * h * 4);
            for (let y = 0; y < h; y++) {
                const from = row(y), to = y * w * 4;
                if (data instanceof Float32Array) f32.set(data.subarray(from, from + w * 4), to);
                else for (let k = 0; k < w * 4; k++) f32[to + k] = THREE.DataUtils.fromHalfFloat(data[from + k]);
            }
            return { data: f32, width: w, height: h, channels: 4, isByteData: false };
        }
        if (data instanceof Uint8Array || data instanceof Uint8ClampedArray) {
            const u8 = new Uint8Array(w * h * 4);
            for (let y = 0; y < h; y++) u8.set(data.subarray(row(y), row(y) + w * 4), y * w * 4);
            return { data: u8, width: w, height: h, channels: 4, isByteData: true };
        }
        return null;
    }

    // Image-backed texture — needs canvas readback.
    if (canvas2D && (img instanceof ImageBitmap || (typeof HTMLImageElement !== 'undefined' && img instanceof HTMLImageElement))) {
        const w = img.width as number;
        const h = img.height as number;
        if (canvas2D.canvas.width !== w)  canvas2D.canvas.width  = w;
        if (canvas2D.canvas.height !== h) canvas2D.canvas.height = h;
        canvas2D.ctx.drawImage(img as any, 0, 0);
        const imgData = canvas2D.ctx.getImageData(0, 0, w, h);
        return { data: imgData.data, width: w, height: h, channels: 4, isByteData: true };
    }

    return null;
}

