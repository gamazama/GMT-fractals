/**
 * The physical atmosphere: Hosek & Wilkie's (2012) sky, and their (2013) sun table for the colour
 * and strength of the sunlight that reaches the ground. The sky is the environment's Sky layer
 * (`materials.skyEnabled`), baked by the render worker into the environment overlay
 * (MaterialController, grep ENV OVERLAY) and lit by every visible Sun light (ADR-0144; the
 * model and the bake's traps: ADR-0142).
 *
 * Model data: hosekData.ts (generated from Mitsuba 3's copy of the Hosek-Wilkie tables). The sky
 * is evaluated exactly as Mitsuba's `sunsky` emitter does (debug/pt-lab checks the two against
 * each other).
 *
 * Convention (as chunks/lighting/env.ts reads the environment): +Y is the environment's up;
 * texel column u covers longitude atan2(z, x) = (u - 0.5)·2π; rows run from +Y (row 0) down, as an
 * .hdr file's do. Everything here is in the ENVIRONMENT's frame (the world turned by the
 * environment's Rotation); the caller turns the sun into it.
 *
 * Horizon (`materials.skyHorizon`): the Sky's edge can sit above or below the environment's
 * horizon. Every elevation the atmosphere uses, a view direction's or a sun's, is counted from
 * that line through `aboveHorizon`, so a sun on the line sets.
 *
 * Units (SKY_UNIT): the sun overhead in the clearest air (elevation 90°, turbidity 1) delivers
 * irradiance 1, the scale a Directional light of Power 1 has. A Sun light's Power is on that
 * scale; with the Sky on, a Sun's light is that of the real sun at its height
 * (`physicalSun`: its colour, and its extinction relative to that overhead sun), and the sky is
 * in the same units, so a Sun of Power 1 under Environment Light 1 is the real balance of sun and
 * sky. A 45° sun in a clear sky (turbidity 3) gives a horizontal irradiance of 0.83.
 */
import { SKY_PARAMS, SKY_RAD, SKY_SCALE, SUN_RAD, SUN_ELEV_STEP, SUN_HALF_APERTURE } from './hosekData';

export type V3 = [number, number, number];

const BINOM5 = [1, 5, 10, 10, 5, 1];
const RAD = Math.PI / 180;
const lum = (c: ArrayLike<number>) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

/** The model's 9 coefficients and radiance scale per RGB channel, for one sun elevation; the
 *  ground albedo is per channel (the ground layer's colour below the horizon). */
function skyConfig(turbidity: number, albedo: ArrayLike<number>, elevation: number) {
    const t = Math.min(10, Math.max(1, turbidity)) - 1;          // 0..9, linear between levels
    const t0 = Math.floor(t), t1 = Math.min(9, t0 + 1), ft = t - t0;
    const x = Math.cbrt(Math.max(0, Math.min(1, elevation / (Math.PI / 2))));   // Hosek's elevation parameter
    const w = BINOM5.map((b, k) => b * Math.pow(1 - x, 5 - k) * Math.pow(x, k));
    const params = new Float64Array(27), rad = new Float64Array(3);
    for (let ch = 0; ch < 3; ch++) {
        const a = Math.min(1, Math.max(0, albedo[ch]));
        for (const [ti, wt] of [[t0, 1 - ft], [t1, ft]] as const) {
            for (const [ai, wa] of [[0, 1 - a], [1, a]] as const) {
                const weight = wt * wa;
                if (weight === 0) continue;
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

/** The sun disc's radiance (RGB) at an elevation, for the standard aperture, in the table's units. */
function sunRadiance(turbidity: number, elevationDeg: number): V3 {
    const t = Math.min(10, Math.max(1, turbidity)) - 1, t0 = Math.floor(t), t1 = Math.min(9, t0 + 1), ft = t - t0;
    const e = Math.min(90, Math.max(0, elevationDeg)) / SUN_ELEV_STEP, e0 = Math.floor(e), e1 = Math.min(90 / SUN_ELEV_STEP, e0 + 1), fe = e - e0;
    const n = 90 / SUN_ELEV_STEP + 1;
    const at = (ti: number, ei: number, ch: number) => SUN_RAD[(ti * n + ei) * 3 + ch];
    const out: V3 = [0, 0, 0];
    for (let ch = 0; ch < 3; ch++) {
        const lo = at(t0, e0, ch) * (1 - fe) + at(t0, e1, ch) * fe;
        const hi = at(t1, e0, ch) * (1 - fe) + at(t1, e1, ch) * fe;
        out[ch] = Math.max(0, lo * (1 - ft) + hi * ft);   // the model dips below 0 at the horizon
    }
    return out;
}

/** Solid angle of the disc the sun table was measured over. */
const SUN_APERTURE_SR = 2 * Math.PI * (1 - Math.cos(SUN_HALF_APERTURE));

/** Model units -> GMT's: the sun overhead in the clearest air (90°, turbidity 1) gives irradiance 1. */
export const SKY_UNIT = 1 / (lum(sunRadiance(1, 90)) * SUN_APERTURE_SR);

/** The real sun's half-width, degrees: the disc sets below the horizon over its own diameter. */
const SUN_HALF_DEG = SUN_HALF_APERTURE / RAD;

/**
 * The sunlight that reaches the ground from a sun at `elevationDeg` above the environment's
 * horizon, through air of `turbidity`: RGB irradiance in SKY_UNIT, i.e. relative to the sun
 * overhead in the clearest air (luminance 1 there). Its colour is the sun's at that height and
 * its luminance the extinction. A setting sun fades out as its disc crosses the horizon.
 */
export function physicalSun(elevationDeg: number, turbidity: number): V3 {
    const setting = Math.min(1, Math.max(0, (elevationDeg + SUN_HALF_DEG) / (2 * SUN_HALF_DEG)));
    const L = sunRadiance(turbidity, elevationDeg);
    const k = SUN_APERTURE_SR * SKY_UNIT * setting;
    return [L[0] * k, L[1] * k, L[2] * k];
}

/**
 * Elevation above the Sky's horizon line, degrees, from an elevation above the environment's
 * horizon: e' = 90 (e - h) / (90 - h), for the Horizon control `materials.skyHorizon` = h. It keeps
 * the zenith overhead and puts the atmosphere's horizon (its bright band, sunset colours, the
 * night fade, the clouds' far edge) on the line. THE one place the Horizon enters the atmosphere:
 * the sky's view directions (bakeSky), the clouds' (clouds.ts) and every sun's height
 * (`elevationOf`) go through it.
 */
export function aboveHorizon(elevationDeg: number, horizonDeg: number): number {
    if (!horizonDeg) return elevationDeg;
    return Math.max(-90, 90 * (elevationDeg - horizonDeg) / (90 - horizonDeg));
}

/** The inverse of `aboveHorizon`: the elevation above the environment's horizon that stands
 *  `elevationDeg` above the Sky's line. */
export function fromAboveHorizon(elevationDeg: number, horizonDeg: number): number {
    return horizonDeg + elevationDeg * (90 - horizonDeg) / 90;
}

/** Elevation of an environment-frame direction above the Sky's horizon line (`aboveHorizon`),
 *  degrees: a sun's height for the atmosphere, everywhere one is used. */
export const elevationOf = (dirEnv: ArrayLike<number>, horizonDeg: number): number =>
    aboveHorizon(Math.asin(Math.max(-1, Math.min(1, dirEnv[1]))) / RAD, horizonDeg);

/**
 * The light a Sun delivers (RGB irradiance on a surface facing it): its colour x Power, and with
 * the Sky on (`physical`; every Sun, sunShapes.ts `skySuns`) also the real sun's colour and
 * extinction at its height above the Horizon (`physicalSun`), so white is the physical colour.
 * One function for both render modes: Direct lights with it (UniformManager), path tracing bakes
 * it into the environment (MaterialController); the clouds take their light from it. Cloud cover
 * in front of the sun is a separate factor (clouds.ts `cloudTransmittance`).
 */
export function sunIrradiance(rgb: ArrayLike<number>, dirEnv: ArrayLike<number>, physical: boolean, turbidity: number, horizonDeg: number): V3 {
    if (!physical) return [rgb[0], rgb[1], rgb[2]];
    const p = physicalSun(elevationOf(dirEnv, horizonDeg), turbidity);
    return [rgb[0] * p[0], rgb[1] * p[1], rgb[2] * p[2]];
}

/** Below this the sky is night: it fades out from the horizon to here (twilight comes later). */
const NIGHT_DEG = -6;

/**
 * Row j of an H-row equirect against the Sky's horizon line at `horizonDeg`: how much of the row
 * the sky covers (0 to 1; the line can cross a row) and the elevation (above the environment's
 * horizon, degrees) in the middle of the covered part. At Horizon 0 every row is whole.
 */
export function skyRow(j: number, H: number, horizonDeg: number): { cover: number; elevation: number } {
    const dE = 180 / H, top = 90 - j * dE, bottom = top - dE;
    const cover = Math.min(1, Math.max(0, (top - horizonDeg) / dE));
    return { cover, elevation: (top + Math.max(bottom, horizonDeg)) / 2 };
}

/** A Sun light as the sky sees it: where it is and how strong. */
export interface SkySun {
    /** Unit direction TOWARD it, environment frame. */
    dir: ArrayLike<number>;
    /** Its colour x Power (linear RGB), before the physical factor: [1, 1, 1] is the real sun. */
    rgb: ArrayLike<number>;
}

export interface SkyParams {
    /** The Sun lights that light the atmosphere (sunShapes.ts `skySuns`); none = night. */
    suns: readonly SkySun[];
    /** Atmospheric turbidity, 1 (very clear) to 10 (hazy). */
    turbidity: number;
    /** Ground albedo per channel, 0 to 1: the ground layer's average colour below the horizon. */
    albedo: ArrayLike<number>;
    /** The Horizon control, degrees (-30 to 30): where the sky's edge sits (`aboveHorizon`). */
    horizon: number;
}

/**
 * The Sky layer as RGBA, W x H, rows from +Y down, in SKY_UNIT: rgb is the sky's radiance
 * (premultiplied) and a how much of the ground it covers: 1 above the Horizon line, 0 below,
 * where the ground shows. The sky is the SUM over the suns of each one's Hosek-Wilkie sky, at its
 * own height, scaled by its colour x Power relative to the real sun at Power 1 (so one white Sun
 * of Power 1 is the model's sky exactly, a Moon at Power 0.05 a dim blue moonlit one). Above the
 * line the model is evaluated at the remapped elevation (`aboveHorizon`); the angle to a sun is
 * the true one, so the glow round it stays round. No disc: suns are lights (sunShapes.ts bakes
 * them). A sun below the line dims its share to black by NIGHT_DEG; with no sun the sky is black.
 * Clouds are laid over it afterwards (clouds.ts). Cost: one sky's worth per sun.
 */
export function bakeSky(p: SkyParams, W: number, H: number): Float32Array {
    const out = new Float32Array(W * H * 4);
    const rows: { cover: number; elevation: number }[] = [];
    for (let j = 0; j < H; j++) {
        const r = skyRow(j, H, p.horizon);
        if (r.cover <= 0) break;
        rows.push(r);
        for (let i = 0; i < W; i++) out[(j * W + i) * 4 + 3] = r.cover;
    }
    for (const { dir: sun, rgb } of p.suns) {
        const el = elevationOf(sun, p.horizon);
        const fade = el >= 0 ? 1 : Math.max(0, 1 - el / NIGHT_DEG);
        if (fade <= 0 || !(rgb[0] + rgb[1] + rgb[2] > 0)) continue;
        const cfg = skyConfig(p.turbidity, p.albedo, Math.max(0, el) * RAD);
        for (let j = 0; j < rows.length; j++) {
            const e = rows[j].elevation;
            const cosT = Math.sin(Math.max(0, aboveHorizon(e, p.horizon)) * RAD);   // to the zenith, remapped
            const y = Math.sin(e * RAD), sinT = Math.cos(e * RAD);                // the true direction
            const k = SKY_UNIT * fade * rows[j].cover;
            for (let i = 0; i < W; i++) {
                const phi = ((i + 0.5) / W - 0.5) * 2 * Math.PI;     // atan2(z, x)
                const dx = Math.cos(phi) * sinT, dz = Math.sin(phi) * sinT;
                const o = (j * W + i) * 4;
                const cosG = Math.min(1, Math.max(-1, dx * sun[0] + y * sun[1] + dz * sun[2]));
                const gamma = Math.acos(cosG);
                for (let ch = 0; ch < 3; ch++) out[o + ch] += Math.max(0, skyRadiance(cosT, gamma, cfg, ch)) * k * rgb[ch];
            }
        }
    }
    return out;
}
