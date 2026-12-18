/**
 * The environment on the CPU: the ground layer evaluated per direction, and the composite the
 * shader forms from ground, Sky and suns (ADR-0144). The render worker uses it for what the GPU
 * cannot give it cheaply (MaterialController, grep ENV OVERLAY): the Sky's ground albedo, the
 * rough-reflection average, and the path tracer's importance map, which must be built from the
 * very light the shader returns. The PT Lab uses it to bake Mitsuba's copy of the environment.
 *
 *   env(dir) = (ground · groundLight · (1 - a) + sky) · Environment Light + suns   (chunks/lighting/env.ts)
 *
 * groundLight is (1, 1, 1) unless the Ground is Lit (materials.groundLit): then E / pi, E the light
 * on a level surface from the suns and the Sky (`skyIrradianceUp` for the Sky's share).
 *
 * All images here are equirect float arrays in the ENVIRONMENT's frame, rows from +Y down
 * (sunSky.ts convention): RGB for the ground, RGBA for the overlay (sky premultiplied, a = cover)
 * and for the suns.
 *
 * @assumption the ground matches what GetEnvMap reads at roughness 0 closely enough for the
 *   importance map and the averages: images are box-filtered (the shader reads them through a
 *   B-spline), the Gradient is read with clamped ends (the texture wraps), and Solid is the Sky/Fog
 *   colour's linear value. Only sampling efficiency and the Sky's albedo depend on it, not the
 *   shader's light.
 */
import type { V3 } from './sunSky';
import type { EnvImageSource } from '../reflections/env_cdf';

export type GroundSpec =
    | { kind: 'solid'; color: ArrayLike<number> }
    /** The gradient texture as the shader reads it: 256 RGBA8 texels, t = dir.y · 0.5 + 0.5. */
    | { kind: 'gradient'; ramp: ArrayLike<number> }
    /** A sky image already resampled to RGB rows from +Y down (groundFromImage), raw texel values;
     *  `profile` is the shader's applyTextureProfile mode (0 sRGB, 1 linear, 2 inverse ACES). */
    | { kind: 'image'; rgb: Float32Array; width: number; height: number; profile: number }
    /** The shader's procedural fallback sky (Image source with no image). */
    | { kind: 'procedural' };

/** The inverse ACES filmic curve per channel, as the shader's InverseACESFilm (and uFogColorLinear). */
export function inverseACES(x: number): number {
    const a = 2.51, b = 0.03, c = 2.43, d = 0.59, e = 0.14;
    const y = Math.min(Math.max(x, 0), 0.99);
    const A = c * y - a, B = d * y - b, C = e * y;
    const D = Math.sqrt(Math.max(0, B * B - 4 * A * C));
    return (-B - D) / (2 * A);
}

function profiled(v: number, profile: number): number {
    if (profile === 0) return Math.pow(Math.max(v, 0), 2.2);
    if (profile === 2) return inverseACES(v);
    return v;
}

/** The shader's procedural sky (env.ts, Path 3) at roughness 0. */
function proceduralSky(x: number, y: number, z: number, out: Float32Array, o: number) {
    const t = y * 0.5 + 0.5;
    const sn = Math.hypot(1, 4, 2), rn = Math.hypot(1, 1, 1);
    const sun = Math.pow(Math.max(0, (x + 4 * y + 2 * z) / sn), 100) * 0.8;
    const rim = Math.pow(Math.max(0, (-x + y - z) / rn), 10) * 0.5;
    out[o] = 0.02 + 0.13 * t + sun + 0.8 * rim;
    out[o + 1] = 0.02 + 0.13 * t + sun + 0.9 * rim;
    out[o + 2] = 0.05 + 0.20 * t + sun + 1.0 * rim;
}

/**
 * A sky image, resampled once to W x H RGB rows from +Y down (raw values, no profile): the ground
 * cache. `src` is extractEnvImageSource's output, whose row 0 is straight DOWN; every source texel
 * lands in exactly one target texel (box filter), or, for a smaller source, bilinear.
 */
export function groundFromImage(src: EnvImageSource, W: number, H: number): Float32Array {
    const { width: sw, height: sh, data, channels, isByteData } = src;
    const scale = isByteData ? 1 / 255 : 1;
    const out = new Float32Array(W * H * 3);
    if (sw >= W && sh >= H) {
        const count = new Float32Array(W * H);
        for (let y = 0; y < sh; y++) {
            const j = Math.min(H - 1, Math.floor(((sh - 1 - y) * H) / sh));   // flip: source row 0 is down
            for (let x = 0; x < sw; x++) {
                const i = Math.min(W - 1, Math.floor((x * W) / sw));
                const s = (y * sw + x) * channels, t = j * W + i;
                out[t * 3] += data[s]; out[t * 3 + 1] += data[s + 1]; out[t * 3 + 2] += data[s + 2];
                count[t]++;
            }
        }
        for (let t = 0; t < W * H; t++) {
            const k = count[t] ? scale / count[t] : 0;
            out[t * 3] *= k; out[t * 3 + 1] *= k; out[t * 3 + 2] *= k;
        }
        return out;
    }
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        const sx = Math.min(sw - 1, Math.max(0, (i + 0.5) / W * sw - 0.5));
        const sy = Math.min(sh - 1, Math.max(0, (H - 1 - j + 0.5) / H * sh - 0.5));
        const x0 = Math.floor(sx), y0 = Math.floor(sy), x1 = Math.min(sw - 1, x0 + 1), y1 = Math.min(sh - 1, y0 + 1);
        const fx = sx - x0, fy = sy - y0;
        for (let c = 0; c < 3; c++) {
            const at = (px: number, py: number) => data[(py * sw + px) * channels + c] * scale;
            out[(j * W + i) * 3 + c] = (at(x0, y0) * (1 - fx) + at(x1, y0) * fx) * (1 - fy) + (at(x0, y1) * (1 - fx) + at(x1, y1) * fx) * fy;
        }
    }
    return out;
}

/** The ground layer's radiance, RGB W x H rows from +Y down, as the shader shows it. */
export function groundPixels(g: GroundSpec, W: number, H: number): Float32Array {
    const out = new Float32Array(W * H * 3);
    if (g.kind === 'solid') {
        for (let t = 0; t < W * H; t++) { out[t * 3] = g.color[0]; out[t * 3 + 1] = g.color[1]; out[t * 3 + 2] = g.color[2]; }
        return out;
    }
    if (g.kind === 'image') {
        // Box down (or nearest up) from the cache to W x H, then the colour profile.
        const fx = g.width / W, fy = g.height / H;
        for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
            const ya = Math.floor(j * fy), yb = Math.max(ya + 1, Math.floor((j + 1) * fy)), xa = Math.floor(i * fx), xb = Math.max(xa + 1, Math.floor((i + 1) * fx));
            let r = 0, gg = 0, b = 0, n = 0;
            for (let y = ya; y < Math.min(yb, g.height); y++) for (let x = xa; x < Math.min(xb, g.width); x++) {
                const s = (y * g.width + x) * 3; r += g.rgb[s]; gg += g.rgb[s + 1]; b += g.rgb[s + 2]; n++;
            }
            const o = (j * W + i) * 3;
            out[o] = profiled(r / n, g.profile); out[o + 1] = profiled(gg / n, g.profile); out[o + 2] = profiled(b / n, g.profile);
        }
        return out;
    }
    for (let j = 0; j < H; j++) {
        const theta = (j + 0.5) / H * Math.PI, cosT = Math.cos(theta), sinT = Math.sin(theta);
        if (g.kind === 'gradient') {
            const x = Math.min(255, Math.max(0, (cosT * 0.5 + 0.5) * 256 - 0.5)), x0 = Math.floor(x), x1 = Math.min(255, x0 + 1), f = x - x0;
            const c = [0, 1, 2].map((k) => (g.ramp[x0 * 4 + k] * (1 - f) + g.ramp[x1 * 4 + k] * f) / 255);
            for (let i = 0; i < W; i++) out.set(c, (j * W + i) * 3);
            continue;
        }
        for (let i = 0; i < W; i++) {
            const phi = ((i + 0.5) / W - 0.5) * 2 * Math.PI;
            proceduralSky(Math.cos(phi) * sinT, cosT, Math.sin(phi) * sinT, out, (j * W + i) * 3);
        }
    }
    return out;
}

/** Solid-angle average of an image's first three channels (stride 3 or 4) over rows [j0, j1). */
export function averageRGB(img: ArrayLike<number>, stride: 3 | 4, W: number, H: number, j0 = 0, j1 = H): V3 {
    let r = 0, g = 0, b = 0, sa = 0;
    for (let j = j0; j < j1; j++) {
        const s = Math.sin(((j + 0.5) / H) * Math.PI);
        for (let i = 0; i < W; i++) {
            const k = (j * W + i) * stride;
            r += img[k] * s; g += img[k + 1] * s; b += img[k + 2] * s; sa += s;
        }
    }
    return sa > 0 ? [r / sa, g / sa, b / sa] : [0, 0, 0];
}

/** The ground's average colour below the horizon, clamped to 0..1: the Sky's ground albedo. */
export function groundAlbedo(ground: Float32Array, W: number, H: number): V3 {
    const a = averageRGB(ground, 3, W, H, Math.ceil(H / 2), H);
    return [Math.min(1, Math.max(0, a[0])), Math.min(1, Math.max(0, a[1])), Math.min(1, Math.max(0, a[2]))];
}

/**
 * The composite the shader forms, RGBA (a = 1) W x H rows from +Y down:
 * (ground · groundLight · (1 - a) + sky) · envScale + suns · sunScale. `overlay`, `suns` and
 * `groundLight` (a Lit ground's light, env.ts uGroundLight) may be null.
 */
export function composeEnvironment(ground: Float32Array, overlay: Float32Array | null, suns: Float32Array | null,
    W: number, H: number, envScale: number, sunScale: number, groundLight: ArrayLike<number> | null = null): Float32Array {
    const out = new Float32Array(W * H * 4);
    for (let t = 0; t < W * H; t++) {
        const a = overlay ? overlay[t * 4 + 3] : 0;
        for (let c = 0; c < 3; c++) {
            const g = groundLight ? ground[t * 3 + c] * groundLight[c] : ground[t * 3 + c];
            let v = (g * (1 - a) + (overlay ? overlay[t * 4 + c] : 0)) * envScale;
            if (suns) v += suns[t * 4 + c] * sunScale;
            out[t * 4 + c] = v;
        }
        out[t * 4 + 3] = 1;
    }
    return out;
}

/**
 * The Sky's light on a level surface facing the environment's up (RGB irradiance, SKY_UNIT): the
 * overlay's radiance (premultiplied by its cover, so the Ground below the line adds nothing)
 * cosine-weighted over the upper hemisphere. For a Lit ground.
 */
export function skyIrradianceUp(overlay: Float32Array, W: number, H: number): V3 {
    const e: V3 = [0, 0, 0];
    const dPhi = 2 * Math.PI / W;
    for (let j = 0; j < H / 2; j++) {
        const c0 = Math.cos(j * Math.PI / H), c1 = Math.cos((j + 1) * Math.PI / H);
        const w = dPhi * (c0 * c0 - c1 * c1) / 2;       // the row's integral of cos(theta) d(omega)
        let r = 0, g = 0, b = 0;
        for (let i = 0; i < W; i++) { const o = (j * W + i) * 4; r += overlay[o]; g += overlay[o + 1]; b += overlay[o + 2]; }
        e[0] += r * w; e[1] += g * w; e[2] += b * w;
    }
    return e;
}

/** An RGBA image (rows from +Y down) as the importance map's source, whose row 0 is straight down. */
export function asEnvImageSource(rgba: Float32Array, W: number, H: number): EnvImageSource {
    const data = new Float32Array(W * H * 4);
    for (let j = 0; j < H; j++) data.set(rgba.subarray(j * W * 4, (j + 1) * W * 4), (H - 1 - j) * W * 4);
    return { data, width: W, height: H, channels: 4, isByteData: false };
}
