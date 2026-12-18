/**
 * Clouds: a thin cloud layer in the Sky (`materials.cloudCover`, with Size, Density and Drift),
 * drawn over the sky on the GPU (chunks/lighting/sky.ts cloudsOver, by the environment's own
 * passes: EnvironmentPasses, MaterialController grep ENV OVERLAY), in SKY_UNIT (sunSky.ts).
 * Everything is in the environment's frame and its equirect convention (sunSky.ts header). This file
 * is the model's description and its CPU half: the field's threshold for Cover (`fieldStatsFrom`,
 * from the GPU's own samples), each sun's shade path and light (`packClouds`), the constants the
 * GLSL is built from (CLOUD_GLSL).
 *
 * Geometry: a layer LAYER_KM up over a curved Earth, seen from the ground. A view direction at
 * elevation e' above the Horizon line (sunSky.ts `aboveHorizon`) meets it at distance
 * t = sqrt(R² sin² e' + 2RH + H²) - R sin e'; the hit's horizontal position over Size, slid by
 * Drift, is the noise coordinate, so the clouds shrink and crowd toward the line.
 *
 * Density: fbm (OCTAVES octaves of gradient noise) after one domain-warp octave. Cover sets the
 * threshold from the field's own distribution (`fieldStats`), so Clouds 0.3 covers about 30% of the
 * layer and 1 all of it; density = (field - threshold) / span rises from 0 at a cloud's edge (soft
 * edges). Optical depth tau = density x Density's scale (`tauScale`, 1 = thick), opacity
 * 1 - exp(-tau).
 *
 * Filtering: a texel or a pixel sees a patch of the layer that grows to kilometres toward the
 * line. Octaves finer than the patch are dropped and their variance kept, and the density is its
 * expected value over the patch (expectedDensity), so distant clouds average out instead of
 * sparkling: the lighting image's texels and the backdrop's pixels each at their own footprint.
 *
 * Light, from each Sun that lights the atmosphere (sunShapes.ts `skySuns`, the list the sky bake
 * reads), summed, with its light from sunSky.ts `sunIrradiance` (colour x Power x the physical
 * sun at its height): a two-lobe Henyey-Greenstein phase (forward g 0.6, a little back scatter) x
 * self-shadowing (optical depth along the slant path toward the sun through the layer, which a
 * low sun makes long: a continuous deck shuts it out), plus a diffuse multiple-scattering share
 * that gives thick clouds their grey; and the sky's average radiance over its part above the line
 * as ambient (cosine-weighted, as it lights a level deck; by solid angle alone, horizon glow and
 * all, as far as the cloud's way toward a low sun is open), dimmed where the cloud is thick. No
 * sun: ambient only.
 * Aerial perspective fades the clouds into the sky behind them with distance: exp(-t / V), V from
 * Haze (about 40 km at 2, 10 km at 10).
 *
 * The same field dims the suns (the CLOUD program's SUN T, chunks/envPasses.ts: its cloud
 * transmittance, read back for Direct mode): a Sun light
 * behind cloud loses its direct light in the path tracer's baked suns and in Direct mode's
 * directional light alike, and hides the stars.
 *
 * Twilight: a Sun just below the line still lights the layer (it is 1.5 km up, so it sees about
 * 1.2 deg further down; sunSky.ts `cloudSunlight`, the caller's light), then the clouds have only
 * the twilight sky's ambient, and at night the night floor's.
 *
 * @assumption the look (white at noon, golden undersides at sunset, silver edges toward the sun,
 *   grey cores when thick) is tuned by eye; nothing here is checked against a reference.
 */
import { elevationOf } from './sunSky';

export interface CloudParams {
    /** How much of the layer is cloud: 0 none, 1 overcast. */
    cover: number;
    /** The size of the cloud features, km (the noise's largest lattice). */
    size: number;
    /** 0 thin and wispy, 1 thick with dark cores. */
    density: number;
    /** Slides the field along the environment's +X (and a little +Z), in Sizes. */
    drift: number;
}

/** The cloud controls from their uniforms (materials.ts), as the render worker reads them. */
export function cloudParamsFrom(get: (uniform: string, fallback: number) => number): CloudParams {
    return { cover: get('uCloudCover', 0), size: get('uCloudSize', 1.5), density: get('uCloudDensity', 0.5), drift: get('uCloudDrift', 0) };
}

const RAD = Math.PI / 180;
const EARTH_KM = 6371;
const LAYER_KM = 1.5;
/** The layer's thickness for self-shadowing, km. */
const THICK_KM = 1;
/** How far toward a sun the shade is looked for, km (horizontally): a sun near the line would
 *  otherwise reach hundreds of km through the deck. */
const MAX_REACH_KM = 40;
/** At most this many shade samples per sun, one per Size along the reach. */
const MAX_SHADE_SAMPLES = 4;
/** Diffuse light crossing the far clouds toward a sun loses this share of their optical depth
 *  (clouds scatter forward, so less than the direct beam). */
const FAR_DIFFUSE = 0.2;
/** A far sample below this density is a gap: through it a low sun reaches the cloud (3D clouds
 *  leave ways between them a thin slab does not have); the far clouds' depth is scaled by the
 *  clearest far sample over this. */
const GAP_DENSITY = 0.35;
const OCTAVES = 5;
/** Octaves the self-shadow sample reads (the coarse shape casts the shade). */
const SHADOW_OCTAVES = 3;
/** Domain warp, noise units, at half the base frequency. */
const WARP = 0.8;
/** Drift's direction: +X with a little +Z. */
const DRIFT_Z = 0.25;

// ---------------------------------------------------------------- the field (GLSL: sky.ts)
// 2D gradient noise over a hashed integer lattice (no table, so no repeat at any Drift), eight
// unit gradients: its range is +-sqrt(2)/2. Octave k: frequency 2^k, amplitude 1/2^k, turned so
// the lattices don't line up; one domain-warp octave first.
const NMAX = Math.SQRT1_2 + 1e-6;
const OCT_A = new Float64Array(OCTAVES), OCT_C = new Float64Array(OCTAVES), OCT_S = new Float64Array(OCTAVES);
for (let k = 0; k < OCTAVES; k++) {
    const f = 2 ** k, ang = 0.6 + 1.13 * k;
    OCT_A[k] = 1 / f; OCT_C[k] = Math.cos(ang) * f; OCT_S[k] = Math.sin(ang) * f;
}

/** The constants the GPU's clouds are built from (chunks/lighting/sky.ts): one source. */
export const CLOUD_GLSL = { EARTH_KM, LAYER_KM, WARP, DRIFT_Z, GAP_DENSITY, FAR_DIFFUSE, NMAX, OCTAVES, SHADOW_OCTAVES, OCT_A, OCT_C, OCT_S };

/** The FIELD pass's grid side (EnvironmentPasses fieldSamples): FIELD_SAMPLES² samples at
 *  (i 1.37 + 0.11, j 1.37 + 0.53), and one octave's noise beside each. */
export const FIELD_SAMPLES = 64;

/** The field's distribution (sorted samples) and one octave's standard deviation. */
export interface FieldStats { sorted: Float64Array; sigma: number }

/** The field's distribution from the GPU's own samples (r: the field, g: one octave's noise), so
 *  Cover's threshold is the quantile of the very field the GPU draws. Measured once. */
export function fieldStatsFrom(samples: Float32Array): FieldStats {
    const n = FIELD_SAMPLES * FIELD_SAMPLES, sorted = new Float64Array(n);
    let s2 = 0;
    for (let k = 0; k < n; k++) { sorted[k] = samples[k * 4]; s2 += samples[k * 4 + 1] * samples[k * 4 + 1]; }
    sorted.sort();
    return { sorted, sigma: Math.sqrt(s2 / n) };
}

function quantile(sorted: Float64Array, p: number): number {
    const x = Math.min(1, Math.max(0, p)) * (sorted.length - 1), i = Math.floor(x), f = x - i;
    return i + 1 < sorted.length ? sorted[i] * (1 - f) + sorted[i + 1] * f : sorted[i];
}

/** Optical depth at density 1: Density 0 is wispy (0.3), 0.5 is 3, 1 thick (30). */
const tauScale = (density: number) => 0.3 * Math.pow(100, Math.min(1, Math.max(0, density)));

/** Cover's threshold and the span density is measured over, and Density's scale. */
function cloudSetup(c: CloudParams, { sorted, sigma }: FieldStats) {
    const T = quantile(sorted, 1 - c.cover);
    const span = Math.max(quantile(sorted, 0.995) - T, 0.05 * (sorted[sorted.length - 1] - sorted[0]));
    return { T, invSpan: 1 / span, tau: tauScale(c.density), sigma, S: Math.max(0.01, c.size) };
}

/** Aerial perspective's visibility, km: about 40 at Haze 2, 10 at Haze 10. */
const visibilityKm = (turbidity: number) => 40 * Math.pow(Math.max(1, turbidity) / 2, -Math.log(4) / Math.log(5));

/** The clouds' uniforms (chunks/lighting/sky.ts): (threshold, 1 / span, optical depth at
 *  density 1, 1 / Size), (one octave's sigma, Drift, visibility km, on), and per lighting sun its
 *  direction, its light on the layer and its shade path. Arrays sized for `max` suns. */
export interface CloudPack {
    k: [number, number, number, number];
    k2: [number, number, number, number];
    count: number;
    dir: Float32Array;
    E: Float32Array;
    sun0: Float32Array;
    sun1: Float32Array;
}

/**
 * The clouds' CPU half, for the GPU to draw (sky.ts cloudsOver; envPasses.ts CLOUD). Light, from
 * each Sun that lights the atmosphere (sunShapes.ts `skySuns`, the list the sky reads), with its
 * light on the layer (sunSky.ts `cloudSunlight`): a two-lobe Henyey-Greenstein phase (forward g
 * 0.6, a little back scatter) x self-shadowing, plus a diffuse multiple-scattering share that gives
 * thick clouds their grey; and the sky's average radiance over its part above the line as ambient
 * (cosine-weighted, as it lights a level deck; by solid angle alone, horizon glow and all, as far as
 * the cloud's way toward a low sun is open), dimmed where the cloud is thick. No sun: ambient only.
 *
 * Each sun's shade path: sunlight reaches a point in mid-layer along the slant from the layer's
 * top: horizontally `reach` toward the sun, and as long as half the thickness / sin(elevation). Its
 * optical depth is the cloud actually on that path: the density sampled along it (trapezoid, the
 * point itself the first end, the samples crowding toward it at (m / steps)^3 of the reach) times
 * the length in thicknesses, split in two: NEAR, the first Size of the path (the point's own cloud),
 * and FAR, the rest (other clouds). The far clouds block as far as the path toward the sun has no
 * gap (scaled by its clearest far sample, GAP_DENSITY): light reaches scattered clouds between the
 * others, so their undersides glow at sunset, while a continuous deck shuts it out. The direct beam
 * loses the near and far depth; the diffuse light keeps the cloud's own multiple scattering and
 * loses FAR_DIFFUSE of the far depth. A sun high enough that the whole path is within a Size has no
 * far part (60 and 20 degrees at Size 1.5). Aerial perspective fades the clouds into the sky
 * behind them with distance (`visibilityKm`). Off (k2.w 0) with no cover or no field stats yet.
 */
export function packClouds(c: CloudParams, horizon: number, turbidity: number,
    suns: readonly { dir: ArrayLike<number>; irradiance: ArrayLike<number> }[], stats: FieldStats | null, max = 8): CloudPack {
    const out: CloudPack = { k: [0, 1, 0, 1], k2: [0, 0, 1, 0], count: 0, dir: new Float32Array(max * 3), E: new Float32Array(max * 3),
        sun0: new Float32Array(max * 4), sun1: new Float32Array(max * 4) };
    if (!(c.cover > 0) || !stats) return out;
    const k = cloudSetup(c, stats);
    out.k = [k.T, k.invSpan, k.tau, 1 / k.S];
    out.k2 = [k.sigma, c.drift, visibilityKm(turbidity), 1];
    const lights = suns.filter((s) => s.irradiance[0] + s.irradiance[1] + s.irradiance[2] > 0).slice(0, max);
    const lum = lights.map((L) => 0.2126 * L.irradiance[0] + 0.7152 * L.irradiance[1] + 0.0722 * L.irradiance[2]);
    const lumSum = lum.reduce((x, y) => x + y, 0) || 1;
    lights.forEach((s, i) => {
        const eS = Math.max(0.5, elevationOf(s.dir, horizon));
        const n = Math.hypot(s.dir[0], s.dir[2]);
        const reachKm = Math.min(0.5 * THICK_KM / Math.tan(eS * RAD), MAX_REACH_KM);
        const steps = Math.min(MAX_SHADE_SAMPLES, Math.max(1, Math.ceil(reachKm / k.S)));
        const nearF = Math.min(1, k.S / reachKm);
        const ux = n > 1e-9 ? s.dir[0] / n * reachKm / k.S : 0, uy = n > 1e-9 ? s.dir[2] / n * reachKm / k.S : 0;
        out.dir.set([s.dir[0], s.dir[1], s.dir[2]], i * 3);
        out.E.set([s.irradiance[0], s.irradiance[1], s.irradiance[2]], i * 3);
        out.sun0.set([ux, uy, steps, nearF], i * 4);
        out.sun1.set([Math.hypot(reachKm, 0.5 * THICK_KM) / THICK_KM, 1 - nearF, lum[i] / lumSum, 0], i * 4);
    });
    out.count = lights.length;
    return out;
}
