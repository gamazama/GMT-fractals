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
import { buildEnvCDFData, type EnvCDFData, type EnvImageSource } from './env_cdf_build';

export type { EnvCDFData, EnvImageSource };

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
    /**
     * SUB-CELL level: each cell's own K x K distribution, so a sample that picked a cell lands on
     * the light inside it rather than anywhere in it. subMarginal is W x (H*K): texel (i, j*K + r)
     * is the cell's CDF over its sub-rows, up to sub-row r. subConditional is (W*K) x (H*K): texel
     * (i*K + c, j*K + r) is sub-row r's CDF over the cell's sub-columns, up to c. Both are
     * normalised inside the cell, so they keep full float precision next to a sun. K = 1 (1x1
     * stubs) when the source is no finer than the cells.
     */
    subMarginal: THREE.DataTexture;
    subConditional: THREE.DataTexture;
    subK: number;
}

/** R32F nearest-filtered data texture (the CDF tables). */
function cdfTexture(data: Float32Array<ArrayBuffer>, w: number, h: number): THREE.DataTexture {
    const t = new THREE.DataTexture(data, w, h, THREE.RedFormat, THREE.FloatType);
    t.minFilter = THREE.NearestFilter;
    t.magFilter = THREE.NearestFilter;
    t.wrapS = THREE.ClampToEdgeWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
    t.needsUpdate = true;
    return t;
}

/** An importance map's tables as the textures the path tracer reads (env_cdf_build.ts makes them). */
export function cdfTexturesOf(d: EnvCDFData): EnvCDFTextures {
    return {
        marginal: cdfTexture(d.marginal as Float32Array<ArrayBuffer>, 1, d.H),
        conditional: cdfTexture(d.conditional as Float32Array<ArrayBuffer>, d.W, d.H),
        size: { w: d.W, h: d.H },
        lumIntegral: d.lumIntegral,
        avgColor: d.avgColor,
        subMarginal: cdfTexture(d.subMarginal as Float32Array<ArrayBuffer>, d.subSize.marginal[0], d.subSize.marginal[1]),
        subConditional: cdfTexture(d.subConditional as Float32Array<ArrayBuffer>, d.subSize.conditional[0], d.subSize.conditional[1]),
        subK: d.subK,
    };
}

/** Build an importance map on this thread (see buildEnvCDFData) and wrap it in textures. */
export function buildEnvCDF(src: EnvImageSource, targetW = 256, targetH = 128): EnvCDFTextures {
    return cdfTexturesOf(buildEnvCDFData(src, targetW, targetH));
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

