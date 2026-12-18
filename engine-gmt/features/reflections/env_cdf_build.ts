/**
 * The environment importance map's tables, as plain arrays: no three.js, so the build runs in a
 * helper worker (envCdfWorker.ts) as well as on the render thread (env_cdf.ts wraps the arrays in
 * textures). The method, the layout and its history are on env_cdf.ts.
 */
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

/** An importance map's tables (EnvCDFTextures before they are textures). */
export interface EnvCDFData {
    marginal: Float32Array;
    conditional: Float32Array;
    W: number;
    H: number;
    lumIntegral: number;
    avgColor: [number, number, number];
    subK: number;
    subMarginal: Float32Array;
    subConditional: Float32Array;
    /** [width, height] of each sub-cell table. */
    subSize: { marginal: [number, number]; conditional: [number, number] };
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

/** Sub-cells per cell on each axis: as many as the source has texels per cell, at most 8. */
const MAX_SUB = 8;

function cellColours(src: EnvImageSource, W: number, H: number): { cell: Float32Array; fine: Float32Array | null; K: number } {
    const out = new Float32Array(W * H * 3);
    const { width: sw, height: sh, data, channels, isByteData } = src;
    if (sw < W || sh < H) {
        for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
            const rgb = sampleRGB(src, (i + 0.5) / W * sw - 0.5, (j + 0.5) / H * sh - 0.5);
            out.set(rgb, (j * W + i) * 3);
        }
        return { cell: out, fine: null, K: 1 };
    }
    // The same spread at sub-cell resolution gives the SUB-CELL level (EnvCDFTextures): fine
    // cell (fr, fc) lies in cell (fr / K, fc / K), and spreading onto the fine grid then summing
    // per cell equals spreading onto the cells, so the two levels agree exactly.
    const K = Math.max(1, Math.min(MAX_SUB, Math.floor(sw / W), Math.floor(sh / H)));
    const FW = W * K, FH = H * K;
    const fine = K > 1 ? new Float32Array(FW * FH) : null;
    const scale = isByteData ? 1.0 / 255.0 : 1.0;
    const count = new Uint32Array(W * H);
    // Each texel's light goes to the cells the SHADER shows it in: GetEnvMap reads the base
    // level through a cubic B-spline (env.ts sampleEnvBicubic), which spreads a texel over
    // ±2 texels. Box-averaging the raw texels (until 2026-12-17) missed that spill: a sun
    // within 2 texels of a cell edge lit the neighbouring cell, which the CDF rated as sky,
    // so the samples that landed there saw the sun at sky probability — fireflies on every
    // sunlit surface (PT Lab, sunsky-ball: 75x the noise of the same sun mid-cell).
    const xs = spreadToCells(sw, FW, true), ys = spreadToCells(sh, FH, false);
    for (let y = 0; y < sh; y++) {
        const ly = ys[y];
        for (let x = 0; x < sw; x++) {
            const lx = xs[x];
            const idx = (y * sw + x) * channels;
            const r = data[idx], g = data[idx + 1], b = data[idx + 2];
            const lum = Math.max(0, r * REC709[0] + g * REC709[1] + b * REC709[2]);
            for (let a = 0; a < ly.length; a += 2) for (let e = 0; e < lx.length; e += 2) {
                const fr = ly[a], fc = lx[e], w = ly[a + 1] * lx[e + 1];
                const c = Math.floor(fr / K) * W + Math.floor(fc / K);
                out[c * 3] += r * w; out[c * 3 + 1] += g * w; out[c * 3 + 2] += b * w;
                if (fine) fine[fr * FW + fc] += lum * w;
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
    return { cell: out, fine, K };
}

/** The SUB-CELL tables (EnvCDFData.subMarginal / subConditional) from the fine grid. */
function buildSubCells(fine: Float32Array, W: number, H: number, K: number) {
    const FW = W * K, FH = H * K;
    const subCond = new Float32Array(FW * FH);
    const subMarg = new Float32Array(W * FH);
    const rowTot = new Float64Array(W * FH);              // per cell and sub-row, sinθ-weighted
    for (let fr = 0; fr < FH; fr++) {
        const sinT = Math.sin(((fr + 0.5) / FH) * Math.PI);
        for (let i = 0; i < W; i++) {
            const base = fr * FW + i * K;
            let sum = 0;
            for (let c = 0; c < K; c++) sum += fine[base + c];
            let acc = 0;
            for (let c = 0; c < K; c++) {
                acc += fine[base + c];
                subCond[base + c] = sum > 0 ? acc / sum : (c + 1) / K;
            }
            subCond[base + K - 1] = 1;
            rowTot[fr * W + i] = sum * sinT;
        }
    }
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        let tot = 0;
        for (let r = 0; r < K; r++) tot += rowTot[(j * K + r) * W + i];
        let acc = 0;
        for (let r = 0; r < K; r++) {
            acc += rowTot[(j * K + r) * W + i];
            subMarg[(j * K + r) * W + i] = tot > 0 ? acc / tot : (r + 1) / K;
        }
        subMarg[(j * K + K - 1) * W + i] = 1;
    }
    return { subMarginal: subMarg, subConditional: subCond, subW: W, subH: FH, subCW: FW };
}

/**
 * Build env CDF tables. Downsamples to (targetW × targetH) — overkill is
 * wasted VRAM and doesn't help precision; under-resolution misses sun discs.
 * 256×128, with a SUB-CELL level under it (EnvCDFTextures.subK): a finer single
 * CDF (512×256, PT Lab 2026-12-17) was far noisier — a cell's probability is the
 * difference of two float32 CDF values, and next to a sun that holds most of its
 * row those differences fall below float32 resolution — so the finer level is
 * normalised inside each cell instead. Without it, a sample aimed at a cell
 * holding a 0.5° sun landed uniformly in the cell: on a 2048×1024 sky ~5% of them
 * hit the sun, on an 8K sky well under 1%.
 */
export function buildEnvCDFData(
    src: EnvImageSource,
    targetW: number = 256,
    targetH: number = 128,
): EnvCDFData {
    const W = targetW;
    const H = targetH;
    const { cell, fine, K } = cellColours(src, W, H);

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

    const sub = fine && K > 1 ? buildSubCells(fine, W, H, K) : null;
    return {
        marginal, conditional, W, H,
        lumIntegral: total > 0 ? lumIntegral : 1.0,
        avgColor,
        subK: sub ? K : 1,
        subMarginal: sub?.subMarginal ?? new Float32Array([1]),
        subConditional: sub?.subConditional ?? new Float32Array([1]),
        subSize: sub ? { marginal: [sub.subW, sub.subH], conditional: [sub.subCW, sub.subH] } : { marginal: [1, 1], conditional: [1, 1] },
    };
}
