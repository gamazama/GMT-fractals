/**
 * The physical atmosphere: Hosek & Wilkie's (2012) sky, and their (2013) sun table for the colour
 * and strength of the sunlight that reaches the ground. The sky is the environment's Sky layer
 * (`materials.skyEnabled`), drawn on the GPU (chunks/lighting/sky.ts skyClear, by the
 * environment's own passes: EnvironmentPasses, MaterialController grep ENV OVERLAY) and lit by
 * every visible Sun light (ADR-0144; the model and the bake's traps: ADR-0142). This file is its
 * CPU half: each sun's Hosek-Wilkie coefficients and twilight factors (`packSky`), the sunlight
 * (`physicalSun`, `sunIrradiance`), the night (`nightWeight`, `starVisibility`).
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
 * Below the line (Stage E): each sun's share has a twilight down to 18° (`twilightOf`), the night
 * sky comes in as the twilight fades (NIGHT_SKY, `nightWeight`), and the stars are the shader's,
 * shown as far as `starVisibility` says (chunks/lighting/sky.ts envStars). Sky that has a Sun above
 * the line is bit-identical to the sky before twilight existed.
 *
 * Units (SKY_UNIT): the sun overhead in the clearest air (elevation 90°, turbidity 1) delivers
 * irradiance 1, the scale a Directional light of Power 1 has. A Sun light's Power is on that
 * scale; with the Sky on, a Sun's light is that of the real sun at its height
 * (`physicalSun`: its colour, and its extinction relative to that overhead sun), and the sky is
 * in the same units, so a Sun of Power 1 under Strength 1 is the real balance of sun and
 * sky. A 45° sun in a clear sky (turbidity 3) gives a horizontal irradiance of 0.83.
 */
import { SKY_PARAMS, SKY_RAD, SKY_SCALE, SUN_RAD, SUN_ELEV_STEP, SUN_HALF_APERTURE } from './hosekData';
import type { SunShape } from '../../types/graphics';

export type V3 = [number, number, number];

const BINOM5 = [1, 5, 10, 10, 5, 1];
const RAD = Math.PI / 180;
const lum = (c: ArrayLike<number>) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

/** The model's 9 coefficients and radiance scale per RGB channel, for one sun elevation; the
 *  ground albedo is per channel (the ground layer's colour below the horizon). */
export function skyConfig(turbidity: number, albedo: ArrayLike<number>, elevation: number) {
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
 * twilight, the clouds' far edge) on the line. THE one place the Horizon enters the atmosphere:
 * the sky's view directions (sky.ts skyClear), the clouds' (sky.ts cloudsOver) and every sun's height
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
 * in front of the sun is a separate factor (its cloud transmittance: chunks/envPasses.ts CLOUD).
 */
export function sunIrradiance(rgb: ArrayLike<number>, dirEnv: ArrayLike<number>, physical: boolean, turbidity: number, horizonDeg: number): V3 {
    if (!physical) return [rgb[0], rgb[1], rgb[2]];
    const p = physicalSun(elevationOf(dirEnv, horizonDeg), turbidity);
    return [rgb[0] * p[0], rgb[1] * p[1], rgb[2] * p[2]];
}

const smoothstep = (a: number, b: number, x: number) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
};

/** Astronomical twilight's end: a sun this far below the line (degrees) leaves no light in the sky. */
const TWILIGHT_END_DEG = 18;

/**
 * The night sky (airglow and starlight's haze, as a photograph of the night shows it), RGB radiance
 * in SKY_UNIT over the whole sky: a navy that reads as night at default exposure (the owner's call,
 * 2026-12-18: night reads at normal exposure, as the day does). It comes in as the twilight fades
 * (`nightWeight`), so a sky with a Sun above the line is unchanged. Not physical in scale: the real
 * night is about 1e-7 of the day sky; this is about a sixth of a clear day's zenith (sun at 45°),
 * and about 1.35x the zenith at sunset, so overhead the sky brightens a little into the night's
 * navy while the rest of it darkens into it.
 * @assumption tuned by eye (the navy of the night cells, `nightWeight`'s exponent with it).
 */
export const NIGHT_SKY: V3 = [2.6e-3, 4.2e-3, 1.12e-2];
/** How fast the night comes in against the twilight's brightness (`nightWeight`): above 1 so the
 *  sky never dips below the night on the way down. */
const NIGHT_RISE = 1.5;

/** A setting sun's twilight brightness, d degrees below the line: x10^(-d/3) at the zenith (about two
 *  orders of magnitude per 6 deg), tapering out between 12 and 18 deg. 1 at d <= 0. */
const twilightDim = (d: number) => (d <= 0 ? 1 : Math.pow(10, -d / 3) * (1 - smoothstep(12, TWILIGHT_END_DEG, d)));

/**
 * Twilight: one Sun's share of the sky while it is `d` degrees below the line (0 to
 * TWILIGHT_END_DEG), as factors on its Hosek-Wilkie sky with the sun on the line (the sky the
 * moment it sets), so at d = 0 every factor is 1 and the sky is exactly the sunset's.
 * - **Brightness** falls about two orders of magnitude per 6 deg (`dim`, x10^(-d/3) at the zenith),
 *   and the whole share tapers out between 12 and 18 deg (`twilightDim`); the night sky comes in
 *   as it goes (`nightWeight`).
 * - **The blue hour**: ozone (the Chappuis band) takes the red and some green out of light that
 *   crossed the atmosphere's top on its long grazing path, more overhead (`ozone`, per channel).
 * - **The afterglow**: a warm band low toward the sun's azimuth (within ~40 deg of it, `glowH` deg
 *   tall) fades more slowly (`glow`, x10^(-d/5)) and goes orange to red (`glowTint`).
 * - **Earth's shadow and the Belt of Venus**, opposite the sun: a dark blue band up to `shadowTop`
 *   deg with a pink band above it, rising with d and gone by 10 deg (`antisolar`).
 * A Moon has the brightness and the blue hour only: no warm band, no shadow, no belt.
 * @assumption the model is tuned by eye (the look: a blue zenith, an orange-to-red glow toward the
 *   set sun, a pink belt over a blue shadow opposite); nothing checks it against a reference.
 */
function twilightOf(d: number, moon: boolean) {
    const end = 1 - smoothstep(12, TWILIGHT_END_DEG, d);
    const oz = 2 * smoothstep(0, 6, d);
    return {
        dim: twilightDim(d),
        glow: moon ? 0 : Math.pow(10, -d / 5) * end,
        ozone: [oz * 1.0, oz * 0.5, 0] as V3,
        glowTint: [1, Math.exp(-0.1 * d), Math.exp(-0.25 * d)] as V3,
        glowH: Math.max(4, 10 - 0.4 * d),
        antisolar: moon ? 0 : smoothstep(0, 1.5, d) * (1 - smoothstep(4, 10, d)),
        shadowTop: d,
    };
}
/** Earth's shadow takes this much of each channel (dark blue), the Belt of Venus adds this (pink).
 *  The GPU's sky reads them from here (chunks/lighting/sky.ts). */
export const SKY_GLSL_CONSTS = { SHADOW_RGB: [0.55, 0.45, 0.2] as V3, BELT_RGB: [0.9, 0.1, 0.7] as V3 };

/**
 * How much of NIGHT_SKY the sky has: 0 while any Sun (not a Moon) is at or above the line, so
 * daytime skies are untouched; for a set Sun, 1 - twilightDim^NIGHT_RISE of its depression, so the
 * night comes in as its twilight goes, with no dip on the way: checked from 0 to 18 deg at Haze 1,
 * 3 and 10 (a scratch bake, 2026-12-18), the sky 30 deg up toward and away from the sun
 * falls steadily to the night's, never below it; overhead, darker than the night at sunset, it
 * rises steadily into it (by 2 deg, at most 2% past it);
 * 1 with every Sun 18 deg down, or none. A Moon does not hold the night back.
 */
export function nightWeight(suns: readonly SkySun[], horizonDeg: number): number {
    let w = 1;
    for (const s of suns) {
        if (s.shape === 'Moon') continue;
        const el = elevationOf(s.dir, horizonDeg);
        w = Math.min(w, el >= 0 ? 0 : 1 - Math.pow(twilightDim(-el), NIGHT_RISE));
    }
    return w;
}

/**
 * How visible the stars are (0 to 1, uniform `uEnvNight`; the shader draws them, env.ts
 * envStars): 1 when every Sun (not a Moon) is at least 12 deg below the line, 0 while any is above
 * -2 deg, smooth between; a Moon above the line halves it (moonlight washes the faint ones out).
 * No Suns at all: 1. The Sky off: the caller's 0.
 */
export function starVisibility(suns: readonly SkySun[], horizonDeg: number): number {
    let night = 1, moon = 0;
    for (const s of suns) {
        const el = elevationOf(s.dir, horizonDeg);
        if (s.shape === 'Moon') moon = Math.max(moon, smoothstep(-2, 2, el));
        else night = Math.min(night, 1 - smoothstep(-12, -2, el));
    }
    return night * (1 - 0.5 * moon);
}

/** The cloud layer's height (km; clouds.ts LAYER_KM) and how far below the line it still sees a
 *  sun: the dip of its own horizon, acos(R / (R + H)), about 1.24 deg. */
const CLOUD_DIP_DEG = Math.acos(6371 / (6371 + 1.5)) / RAD;

/**
 * The sunlight the cloud layer gets from a Sun (sunIrradiance's `physical` light): the same while
 * the Sun is at or above the line; below it, the clouds 1.5 km up still see it until it is
 * CLOUD_DIP_DEG down, so they keep the setting sun's light, reddening and fading over that
 * depression, and then have only the twilight sky's light (clouds.ts ambient). The pink clouds
 * after sunset.
 * @assumption the reddening below the line is tuned by eye.
 */
export function cloudSunlight(rgb: ArrayLike<number>, dirEnv: ArrayLike<number>, turbidity: number, horizonDeg: number): V3 {
    const el = elevationOf(dirEnv, horizonDeg);
    if (el >= 0) return sunIrradiance(rgb, dirEnv, true, turbidity, horizonDeg);
    const t = -el / CLOUD_DIP_DEG;
    if (t >= 1) return [0, 0, 0];
    const p = physicalSun(0, turbidity), k = 1 - smoothstep(0.5, 1, t);
    return [rgb[0] * p[0] * k, rgb[1] * p[1] * k * Math.exp(-0.6 * t), rgb[2] * p[2] * k * Math.exp(-1.5 * t)];
}

/** A Sun light as the sky sees it: where it is and how strong. */
export interface SkySun {
    /** Unit direction TOWARD it, environment frame. */
    dir: ArrayLike<number>;
    /** Its colour x Power (linear RGB), before the physical factor: [1, 1, 1] is the real sun. */
    rgb: ArrayLike<number>;
    /** Its Shape: a Moon below the line has no afterglow, and does not hold the night back. */
    shape?: SunShape;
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

/** The Sky's uniforms (chunks/lighting/sky.ts): per sun its direction, Hosek-Wilkie A..I per
 *  channel, radiance scale and twilight factors; and the night. Arrays sized for `max` suns. */
export interface SkyPack {
    count: number;
    dir: Float32Array;
    hosek: Float32Array;
    scale: Float32Array;
    tw0: Float32Array;
    tw1: Float32Array;
    tw2: Float32Array;
    night: V3;
}

/**
 * The Sky layer's CPU half, for the GPU to draw (chunks/lighting/sky.ts skyClear): the radiance
 * is the SUM over the suns of each one's Hosek-Wilkie sky, at its own height, scaled by its colour x
 * Power relative to the real sun at Power 1 (so one white Sun of Power 1 is the model's sky exactly,
 * a Moon at Power 0.05 a dim blue moonlit one). Above the Horizon line the model is evaluated at
 * the remapped elevation (`aboveHorizon`); the angle to a sun is the true one, so the glow round it
 * stays round. No disc: suns are lights (sunShapes.ts). A sun below the line gives its share a
 * twilight (`twilightOf`) down to TWILIGHT_END_DEG, and as the twilight fades the night sky comes in
 * (NIGHT_SKY, `nightWeight`); with no sun the sky is the night sky (the stars are the backdrop's).
 * Clouds are laid over it (clouds.ts). Cost on the GPU: one sky's worth per sun.
 */
export function packSky(p: SkyParams, max = 8): SkyPack {
    const out: SkyPack = {
        count: 0, dir: new Float32Array(max * 3), hosek: new Float32Array(max * 27), scale: new Float32Array(max * 3),
        tw0: new Float32Array(max * 4), tw1: new Float32Array(max * 4), tw2: new Float32Array(max * 3), night: [0, 0, 0],
    };
    const nightW = nightWeight(p.suns, p.horizon);
    out.night = [NIGHT_SKY[0] * nightW, NIGHT_SKY[1] * nightW, NIGHT_SKY[2] * nightW];
    for (const { dir: sun, rgb, shape } of p.suns) {
        if (out.count >= max) break;
        const el = elevationOf(sun, p.horizon);
        if (el <= -TWILIGHT_END_DEG || !(rgb[0] + rgb[1] + rgb[2] > 0)) continue;
        const cfg = skyConfig(p.turbidity, p.albedo, Math.max(0, el) * RAD);
        const k = out.count++;
        out.dir.set([sun[0], sun[1], sun[2]], k * 3);
        for (let i = 0; i < 9; i++) for (let ch = 0; ch < 3; ch++) out.hosek[(k * 9 + i) * 3 + ch] = cfg.params[ch * 9 + i];
        for (let ch = 0; ch < 3; ch++) out.scale[k * 3 + ch] = cfg.rad[ch] * SKY_SCALE * SKY_UNIT * rgb[ch];
        if (el < 0) {
            const tw = twilightOf(-el, shape === 'Moon');
            out.tw0.set([1, tw.dim, tw.glow, tw.glowH], k * 4);
            out.tw1.set([tw.ozone[0], tw.ozone[1], tw.antisolar, tw.shadowTop], k * 4);
            out.tw2.set(tw.glowTint, k * 3);
        }
    }
    return out;
}
