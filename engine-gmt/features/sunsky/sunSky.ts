/**
 * Physical sun + sky (Hosek & Wilkie 2012, with their 2013 solar disc), baked into an
 * equirectangular HDR sky in GMT's own convention, so the sky reaches the renderer through the
 * same texture path as a loaded .hdr: background, reflections, fog tint and the path tracer's
 * importance sampling all work unchanged, and nothing is added to the shader.
 *
 * Model data: hosekData.ts (generated from Mitsuba 3's copy of the Hosek-Wilkie tables). The
 * sky is evaluated exactly as Mitsuba's `sunsky` emitter does (debug/pt-lab checks the two
 * against each other); the sun is Mitsuba's default uniform disc, measured from it.
 *
 * Convention (as chunks/lighting/env.ts reads a sky): +Y is up; texel column u covers
 * longitude atan2(z, x) = (u - 0.5)·2π; rows run from +Y (row 0) down, as an .hdr file's do.
 * Below the horizon is ground: a grey Lambertian floor (albedo = the model's ground albedo)
 * lit by this sky and sun.
 *
 * Units: radiance is normalised so that a sun at 45° in a clear sky (turbidity 3, albedo 0.3)
 * gives a horizontal irradiance of 2.5 — a white matte surface there reads 0.8 at 0 EV, and the
 * real sun stays inside the half-float sky texture at every elevation (π put a noon sun at
 * ~70000). Lower suns are darker, as they are outdoors.
 */
import { SKY_PARAMS, SKY_RAD, SKY_SCALE, SUN_RAD, SUN_ELEV_STEP, SUN_HALF_APERTURE } from './hosekData';

export interface SunSkyParams {
    /** Sun elevation above the horizon, degrees. */
    elevation: number;
    /** Sun azimuth, degrees: 0 = toward +Z, 90 = toward +X. */
    azimuth: number;
    /** Atmospheric turbidity, 1 (very clear) to 10 (hazy). */
    turbidity: number;
    /** Ground albedo, 0 to 1: brightens the sky near the horizon, and is the ground's colour. */
    albedo: number;
    /** Apparent sun diameter, degrees (the real sun: 0.5358). Its irradiance is kept. */
    sunSize: number;
}

const BINOM5 = [1, 5, 10, 10, 5, 1];

/** The model's 9 coefficients and radiance scale per RGB channel, for one sun elevation. */
function skyConfig(turbidity: number, albedo: number, elevation: number) {
    const t = Math.min(10, Math.max(1, turbidity)) - 1;          // 0..9, linear between levels
    const t0 = Math.floor(t), t1 = Math.min(9, t0 + 1), ft = t - t0;
    const x = Math.cbrt(Math.max(0, Math.min(1, elevation / (Math.PI / 2))));   // Hosek's elevation parameter
    const w = BINOM5.map((b, k) => b * Math.pow(1 - x, 5 - k) * Math.pow(x, k));
    const params = new Float64Array(27), rad = new Float64Array(3);
    const a = Math.min(1, Math.max(0, albedo));
    for (const [ti, wt] of [[t0, 1 - ft], [t1, ft]] as const) {
        for (const [ai, wa] of [[0, 1 - a], [1, a]] as const) {
            const weight = wt * wa;
            if (weight === 0) continue;
            for (let ch = 0; ch < 3; ch++) {
                let r = 0;
                for (let k = 0; k < 6; k++) r += w[k] * SKY_RAD[((ti * 2 + ai) * 6 + k) * 3 + ch];
                rad[ch] += weight * r;
                for (let p = 0; p < 9; p++) {
                    let c = 0;
                    for (let k = 0; k < 6; k++) c += w[k] * SKY_PARAMS[(((ti * 2 + ai) * 6 + k) * 3 + ch) * 9 + p];
                    params[ch * 9 + p] += weight * c;
                }
            }
        }
    }
    return { params, rad };
}

/** Sky radiance for one channel (Mitsuba's eval_sky): cosTheta to the zenith, gamma to the sun. */
function skyRadiance(cosTheta: number, gamma: number, cfg: ReturnType<typeof skyConfig>, ch: number): number {
    const p = cfg.params, o = ch * 9;
    const cosG = Math.cos(gamma), cosG2 = cosG * cosG;
    const c1 = 1 + p[o] * Math.exp(p[o + 1] / (cosTheta + 0.01));
    const chi = (1 + cosG2) / Math.pow(1 + p[o + 8] * p[o + 8] - 2 * p[o + 8] * cosG, 1.5);
    const c2 = p[o + 2] + p[o + 3] * Math.exp(p[o + 4] * gamma) + p[o + 5] * cosG2 + p[o + 6] * chi + p[o + 7] * Math.sqrt(Math.max(0, cosTheta));
    return c1 * c2 * cfg.rad[ch] * SKY_SCALE;   // in the sun table's units
}

/** The sun disc's radiance (RGB) at an elevation, for the standard aperture. */
function sunRadiance(turbidity: number, elevationDeg: number): [number, number, number] {
    const t = Math.min(10, Math.max(1, turbidity)) - 1, t0 = Math.floor(t), t1 = Math.min(9, t0 + 1), ft = t - t0;
    const e = Math.min(90, Math.max(0, elevationDeg)) / SUN_ELEV_STEP, e0 = Math.floor(e), e1 = Math.min(90 / SUN_ELEV_STEP, e0 + 1), fe = e - e0;
    const n = 90 / SUN_ELEV_STEP + 1;
    const at = (ti: number, ei: number, ch: number) => SUN_RAD[(ti * n + ei) * 3 + ch];
    const out: [number, number, number] = [0, 0, 0];
    for (let ch = 0; ch < 3; ch++) {
        const lo = at(t0, e0, ch) * (1 - fe) + at(t0, e1, ch) * fe;
        const hi = at(t1, e0, ch) * (1 - fe) + at(t1, e1, ch) * fe;
        out[ch] = Math.max(0, lo * (1 - ft) + hi * ft);   // the model dips below 0 at the horizon
    }
    return out;
}

const RAD = Math.PI / 180;

/** World direction toward the sun. */
export function sunDirection(p: SunSkyParams): [number, number, number] {
    const el = p.elevation * RAD, az = p.azimuth * RAD;
    return [Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)];
}

/**
 * Raw (unnormalised) sky + sun as an RGBA float equirect, rows from +Y down. The sun and sky
 * are the model's own units; bakeSunSky normalises.
 */
function bakeRaw(p: SunSkyParams, W: number, H: number, disc = true): Float32Array {
    const out = new Float32Array(W * H * 4);
    const sun = sunDirection(p);
    const elevation = Math.max(0, p.elevation) * RAD;
    const cfg = skyConfig(p.turbidity, p.albedo, elevation);
    const halfSize = Math.max(0.05, p.sunSize) * 0.5 * RAD;
    const areaRatio = (1 - Math.cos(SUN_HALF_APERTURE)) / (1 - Math.cos(halfSize));
    const sunRad = p.elevation > -0.5 ? sunRadiance(p.turbidity, p.elevation).map((v) => v * areaRatio) : [0, 0, 0];
    for (let j = 0; j < H; j++) {
        const theta = (j + 0.5) / H * Math.PI;                    // from +Y
        const cosT = Math.cos(theta), sinT = Math.sin(theta);
        for (let i = 0; i < W; i++) {
            const phi = ((i + 0.5) / W - 0.5) * 2 * Math.PI;     // atan2(z, x)
            const dx = Math.cos(phi) * sinT, dz = Math.sin(phi) * sinT;
            const k = (j * W + i) * 4;
            out[k + 3] = 1;
            if (cosT <= 0) continue;                              // ground: filled below
            const cosG = Math.min(1, Math.max(-1, dx * sun[0] + cosT * sun[1] + dz * sun[2]));
            const gamma = Math.acos(cosG);
            for (let ch = 0; ch < 3; ch++) out[k + ch] = Math.max(0, skyRadiance(cosT, gamma, cfg, ch));
        }
    }
    addSunDisc(out, W, H, sun, halfSize, sunRad);
    // Ground: a grey Lambertian floor lit by the sky above it, L = albedo / π · E_horizontal.
    const E = [0, 0, 0];
    for (let j = 0; j < H / 2; j++) {
        const theta = (j + 0.5) / H * Math.PI, w = Math.cos(theta) * Math.sin(theta) * (2 * Math.PI / W) * (Math.PI / H);
        for (let i = 0; i < W; i++) for (let ch = 0; ch < 3; ch++) E[ch] += out[(j * W + i) * 4 + ch] * w;
    }
    for (let j = Math.ceil(H / 2); j < H; j++) for (let i = 0; i < W; i++) {
        const k = (j * W + i) * 4;
        for (let ch = 0; ch < 3; ch++) out[k + ch] = p.albedo / Math.PI * E[ch];
    }
    if (!disc) {
        // The sky without its disc (Direct mode lights with sunLight() instead). The ground
        // above keeps the sunlight it reflects; the disc comes out exactly as it went in.
        addSunDisc(out, W, H, sun, halfSize, sunRad, -1);
        for (let j = 0; j < H / 2; j++) for (let i = 0; i < W; i++) for (let ch = 0; ch < 3; ch++) {
            const k = (j * W + i) * 4 + ch;
            if (out[k] < 0) out[k] = 0;
        }
    }
    return out;
}

/**
 * The sun disc, AREA-weighted into the texels it overlaps: a texel gets the sun's radiance times
 * the share of it the disc covers (supersampled), and the total is then rescaled so the disc
 * delivers exactly radiance x its solid angle. A real sun is about 1.5 texels wide at 1024 x
 * 512; testing only texel centres put it in 0 to 4 whole texels as it moved — up to ±100% of
 * the sunlight — and aliased its edge.
 */
function addSunDisc(out: Float32Array, W: number, H: number, sun: number[], half: number, rad: number[], sign = 1) {
    if (!(rad[0] + rad[1] + rad[2] > 0)) return;
    const theta0 = Math.acos(Math.max(-1, Math.min(1, sun[1]))), phi0 = Math.atan2(sun[2], sun[0]);
    const dTheta = Math.PI / H, dPhi = 2 * Math.PI / W;
    const reach = half + 2 * Math.max(dTheta, dPhi);                      // texels that can touch the disc
    const j0 = Math.max(0, Math.floor((theta0 - reach) / dTheta)), j1 = Math.min(H - 1, Math.ceil((theta0 + reach) / dTheta));
    const sinMin = Math.max(Math.sin(Math.max(1e-3, Math.min(theta0, Math.PI - theta0) - reach)), 1e-3);
    const iSpan = Math.min(Math.floor((W - 1) / 2), Math.ceil(reach / (dPhi * sinMin)) + 2);   // each column once
    const i0 = Math.floor(((phi0 / (2 * Math.PI)) + 0.5) * W) - iSpan;
    const cosHalf = Math.cos(half), N = 8;
    const cover: Array<[number, number]> = [];                            // [texel index, solid angle covered]
    let total = 0;
    for (let j = j0; j <= j1; j++) for (let ii = i0; ii <= i0 + 2 * iSpan; ii++) {
        const i = ((ii % W) + W) % W;
        let hit = 0;
        for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) {
            const th = (j + (a + 0.5) / N) * dTheta, ph = ((i + (b + 0.5) / N) / W - 0.5) * 2 * Math.PI;
            const st = Math.sin(th);
            if (Math.cos(ph) * st * sun[0] + Math.cos(th) * sun[1] + Math.sin(ph) * st * sun[2] >= cosHalf) hit++;
        }
        if (!hit) continue;
        const omega = (hit / (N * N)) * dPhi * (Math.cos(j * dTheta) - Math.cos((j + 1) * dTheta));
        cover.push([j * W + i, omega]); total += omega;
    }
    if (!total) return;
    const scale = 2 * Math.PI * (1 - cosHalf) / total;                    // exact disc solid angle
    for (const [t, omega] of cover) {
        const texelOmega = dPhi * (Math.cos(Math.floor(t / W) * dTheta) - Math.cos((Math.floor(t / W) + 1) * dTheta));
        const f = omega * scale / texelOmega;                             // the texel's covered share, energy-exact
        for (let ch = 0; ch < 3; ch++) out[t * 4 + ch] += sign * rad[ch] * f;
    }
}

/** Luminance of the horizontal irradiance of a raw bake (upper hemisphere). */
function horizontalIrradiance(raw: Float32Array, W: number, H: number): number {
    let e = 0;
    for (let j = 0; j < H / 2; j++) {
        const theta = (j + 0.5) / H * Math.PI, w = Math.cos(theta) * Math.sin(theta) * (2 * Math.PI / W) * (Math.PI / H);
        for (let i = 0; i < W; i++) {
            const k = (j * W + i) * 4;
            e += (0.2126 * raw[k] + 0.7152 * raw[k + 1] + 0.0722 * raw[k + 2]) * w;
        }
    }
    return e;
}

let unit = 0;
/** Model units -> GMT radiance: a 45° clear-sky sun gives horizontal irradiance REF_IRRADIANCE. */
const REF_IRRADIANCE = 2.5;
function modelUnit(): number {
    if (!unit) {
        const W = 512, H = 256;
        unit = REF_IRRADIANCE / horizontalIrradiance(bakeRaw({ elevation: 45, azimuth: 0, turbidity: 3, albedo: 0.3, sunSize: 2 }, W, H), W, H);
    }
    return unit;
}

/**
 * The sun alone, as a directional light in bakeSunSky's units: the unit direction TOWARD it (+Y
 * up, the bake's frame, before the sky's Rotation) and its irradiance on a surface facing it, RGB:
 * the disc's radiance times the REAL disc's solid angle, so Sun Size does not change it (as in
 * the bake). Zero once the sun is below the horizon. Direct mode lights with it, over a sky baked
 * without the disc (bakeSunSky disc = false), so the sun is counted once.
 */
export function sunLight(p: SunSkyParams): { dir: [number, number, number]; irradiance: [number, number, number] } {
    const d = sunDirection(p);
    const dir: [number, number, number] = [d[0], d[1], d[2]];
    if (!(p.elevation > -0.5)) return { dir, irradiance: [0, 0, 0] };
    const k = 2 * Math.PI * (1 - Math.cos(SUN_HALF_APERTURE)) * modelUnit();
    const L = sunRadiance(p.turbidity, p.elevation);
    return { dir, irradiance: [L[0] * k, L[1] * k, L[2] * k] };
}

/** Half-float ceiling of the sky texture (GMT keeps skies as half floats). */
const HALF_MAX = 65000;

/**
 * The sun + sky as an RGBA float equirect, W x H, rows from +Y down, in GMT radiance.
 * A sun too small for the half-float sky texture is clamped there (reported in `clamped`).
 */
export function bakeSunSky(p: SunSkyParams, W = 1024, H = 512, disc = true): { data: Float32Array; width: number; height: number; clamped: boolean } {
    const data = bakeRaw(p, W, H, disc);
    const u = modelUnit();
    let clamped = false;
    for (let k = 0; k < data.length; k++) {
        if ((k & 3) === 3) continue;
        const v = data[k] * u;
        if (v > HALF_MAX) clamped = true;
        data[k] = Math.min(v, HALF_MAX);
    }
    return { data, width: W, height: H, clamped };
}
