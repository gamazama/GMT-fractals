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
 * Below the line (Stage E): each sun's share has a twilight down to 18° (`twilightOf`), the night
 * sky comes in as the twilight fades (NIGHT_SKY, `nightWeight`), and the stars are the shader's,
 * shown as far as `starVisibility` says (chunks/lighting/env.ts envStars). Sky that has a Sun above
 * the line is bit-identical to the sky before twilight existed.
 *
 * Units (SKY_UNIT): the sun overhead in the clearest air (elevation 90°, turbidity 1) delivers
 * irradiance 1, the scale a Directional light of Power 1 has. A Sun light's Power is on that
 * scale; with the Sky on, a Sun's light is that of the real sun at its height
 * (`physicalSun`: its colour, and its extinction relative to that overhead sun), and the sky is
 * in the same units, so a Sun of Power 1 under Environment Light 1 is the real balance of sun and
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
 * twilight, the clouds' far edge) on the line. THE one place the Horizon enters the atmosphere:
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
/** Earth's shadow takes this much of each channel (dark blue), the Belt of Venus adds this (pink). */
const SHADOW_RGB: V3 = [0.55, 0.45, 0.2];
const BELT_RGB: V3 = [0.9, 0.1, 0.7];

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

/**
 * The Sky layer as RGBA, W x H, rows from +Y down, in SKY_UNIT: rgb is the sky's radiance
 * (premultiplied) and a how much of the ground it covers: 1 above the Horizon line, 0 below,
 * where the ground shows. The sky is the SUM over the suns of each one's Hosek-Wilkie sky, at its
 * own height, scaled by its colour x Power relative to the real sun at Power 1 (so one white Sun
 * of Power 1 is the model's sky exactly, a Moon at Power 0.05 a dim blue moonlit one). Above the
 * line the model is evaluated at the remapped elevation (`aboveHorizon`); the angle to a sun is
 * the true one, so the glow round it stays round. No disc: suns are lights (sunShapes.ts bakes
 * them). A sun below the line gives its share a twilight (`twilightOf`) down to TWILIGHT_END_DEG,
 * and as the twilight fades the night sky comes in (NIGHT_SKY, `nightWeight`); with no sun the sky
 * is the night sky (the stars are the shader's, env.ts envStars). Clouds are laid over
 * it afterwards (clouds.ts). Cost: one sky's worth per sun.
 */
export function bakeSky(p: SkyParams, W: number, H: number): Float32Array {
    const out = new Float32Array(W * H * 4);
    const rows: { cover: number; elevation: number }[] = [];
    const nightW = nightWeight(p.suns, p.horizon);
    for (let j = 0; j < H; j++) {
        const r = skyRow(j, H, p.horizon);
        if (r.cover <= 0) break;
        rows.push(r);
        for (let i = 0; i < W; i++) {
            const o = (j * W + i) * 4;
            out[o + 3] = r.cover;
            if (nightW > 0) for (let ch = 0; ch < 3; ch++) out[o + ch] = NIGHT_SKY[ch] * nightW * r.cover;
        }
    }
    for (const { dir: sun, rgb, shape } of p.suns) {
        const el = elevationOf(sun, p.horizon);
        if (el <= -TWILIGHT_END_DEG || !(rgb[0] + rgb[1] + rgb[2] > 0)) continue;
        const cfg = skyConfig(p.turbidity, p.albedo, Math.max(0, el) * RAD);
        // Twilight (a sun below the line): its factors, and the sun's horizontal bearing.
        const tw = el < 0 ? twilightOf(-el, shape === 'Moon') : null;
        const sh = Math.hypot(sun[0], sun[2]) || 1, shx = sun[0] / sh, shz = sun[2] / sh;
        const f = [1, 1, 1], oz = [1, 1, 1];
        for (let j = 0; j < rows.length; j++) {
            const e = rows[j].elevation, ep = Math.max(0, aboveHorizon(e, p.horizon));
            const cosT = Math.sin(ep * RAD);                                      // to the zenith, remapped
            const y = Math.sin(e * RAD), sinT = Math.cos(e * RAD);                // the true direction
            const k = SKY_UNIT * rows[j].cover;
            let low = 0, shadow = 0, belt = 0;
            if (tw) {
                const over = 0.5 + 0.5 * cosT;                                    // the blue hour, more overhead
                for (let ch = 0; ch < 3; ch++) oz[ch] = Math.exp(-tw.ozone[ch] * over);
                low = tw.glow > 0 ? Math.exp(-ep / tw.glowH) : 0;
                if (tw.antisolar > 0) {
                    shadow = tw.antisolar * (1 - smoothstep(tw.shadowTop - 1.5, tw.shadowTop + 1.5, ep));
                    const b = (ep - tw.shadowTop - 6) / 5;
                    belt = tw.antisolar * Math.exp(-b * b);
                }
            }
            for (let i = 0; i < W; i++) {
                const phi = ((i + 0.5) / W - 0.5) * 2 * Math.PI;     // atan2(z, x)
                const cp = Math.cos(phi), sp = Math.sin(phi);
                const dx = cp * sinT, dz = sp * sinT;
                const o = (j * W + i) * 4;
                const cosG = Math.min(1, Math.max(-1, dx * sun[0] + y * sun[1] + dz * sun[2]));
                const gamma = Math.acos(cosG);
                if (tw) {
                    const cosA = cp * shx + sp * shz;                // to the sun's bearing, horizontally
                    const L = low > 0 ? Math.pow(0.5 + 0.5 * cosA, 6) * low : 0;
                    const anti = shadow + belt > 0 ? (0.25 - 0.25 * cosA) * (1 - cosA) : 0;   // ((1 - cosA) / 2)^2
                    for (let ch = 0; ch < 3; ch++) {
                        f[ch] = (tw.dim * oz[ch] * (1 - L) + tw.glow * tw.glowTint[ch] * L)
                            * (1 - anti * shadow * SHADOW_RGB[ch] + anti * belt * BELT_RGB[ch]);
                    }
                }
                for (let ch = 0; ch < 3; ch++) out[o + ch] += Math.max(0, skyRadiance(cosT, gamma, cfg, ch)) * k * f[ch] * rgb[ch];
            }
        }
    }
    return out;
}
