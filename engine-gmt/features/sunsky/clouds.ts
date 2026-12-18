/**
 * Clouds: a thin cloud layer in the Sky (`materials.cloudCover`, with Size, Density and Drift),
 * baked with the sky into the environment overlay on the CPU (MaterialController, grep ENV
 * OVERLAY), in SKY_UNIT (sunSky.ts). Everything is in the environment's frame and its equirect
 * convention (sunSky.ts header).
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
 * Filtering: a texel sees a patch of the layer that grows to kilometres toward the line. Octaves
 * finer than the patch are dropped and their variance kept, and the density is its expected value
 * over the patch (`expectedDensity`), so distant clouds average out instead of sparkling, at either
 * bake size.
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
 * The same field dims the suns (`cloudTransmittance`): a Sun light behind cloud loses its direct
 * light in the path tracer's baked suns and in Direct mode's directional light alike, and hides the
 * stars (`opacityOut`, the shader's uEnvCloudAlpha).
 *
 * Twilight: a Sun just below the line still lights the layer (it is 1.5 km up, so it sees about
 * 1.2 deg further down; sunSky.ts `cloudSunlight`, the caller's light), then the clouds have only
 * the twilight sky's ambient, and at night the night floor's.
 *
 * @assumption the look (white at noon, golden undersides at sunset, silver edges toward the sun,
 *   grey cores when thick) is tuned by eye; nothing here is checked against a reference.
 */
import { aboveHorizon, elevationOf, skyRow } from './sunSky';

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

// ---------------------------------------------------------------- noise
// 2D gradient noise over a hashed integer lattice (no table, so no repeat at any Drift), eight
// unit gradients: its range is +-sqrt(2)/2.
const NMAX = Math.SQRT1_2 + 1e-6;
const GX = new Float64Array([1, -1, 0, 0, Math.SQRT1_2, -Math.SQRT1_2, Math.SQRT1_2, -Math.SQRT1_2]);
const GY = new Float64Array([0, 0, 1, -1, Math.SQRT1_2, Math.SQRT1_2, -Math.SQRT1_2, -Math.SQRT1_2]);

function hash(ix: number, iy: number, seed: number): number {
    let h = Math.imul(ix, 0x8da6b343) ^ Math.imul(iy, 0xd8163841) ^ Math.imul(seed + 1, 0x9e3779b1);
    h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
    h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
    return (h ^ (h >>> 16)) & 7;
}

function noise(x: number, y: number, seed: number): number {
    const fx = Math.floor(x), fy = Math.floor(y);
    const x0 = x - fx, y0 = y - fy, x1 = x0 - 1, y1 = y0 - 1;
    const ix = fx | 0, iy = fy | 0, ix1 = (ix + 1) | 0, iy1 = (iy + 1) | 0;
    const u = x0 * x0 * x0 * (x0 * (x0 * 6 - 15) + 10), v = y0 * y0 * y0 * (y0 * (y0 * 6 - 15) + 10);
    const g00 = hash(ix, iy, seed), g10 = hash(ix1, iy, seed), g01 = hash(ix, iy1, seed), g11 = hash(ix1, iy1, seed);
    const n00 = GX[g00] * x0 + GY[g00] * y0, n10 = GX[g10] * x1 + GY[g10] * y0;
    const n01 = GX[g01] * x0 + GY[g01] * y1, n11 = GX[g11] * x1 + GY[g11] * y1;
    const a = n00 + u * (n10 - n00), b = n01 + u * (n11 - n01);
    return a + v * (b - a);
}

// Octave k: frequency 2^k, amplitude 1/2^k, turned so the lattices don't line up.
const OCT_A = new Float64Array(OCTAVES), OCT_C = new Float64Array(OCTAVES), OCT_S = new Float64Array(OCTAVES);
for (let k = 0; k < OCTAVES; k++) {
    const f = 2 ** k, ang = 0.6 + 1.13 * k;
    OCT_A[k] = 1 / f; OCT_C[k] = Math.cos(ang) * f; OCT_S[k] = Math.sin(ang) * f;
}
const ONES = new Float64Array(OCTAVES).fill(1);
const NO_FLOOR = new Float64Array(OCTAVES + 1).fill(Infinity);

/**
 * The field at (x, y), noise units: the warp, then up to `count` octaves weighted by `w` (1 whole,
 * 0 dropped; finer octaves drop first). Returns -Infinity as soon as even every remaining octave at
 * its peak (`rem[k + 1]`, including the dropped octaves' spread) could not lift it to `floor`: a
 * clear texel, stopped early.
 */
function field(x: number, y: number, w: ArrayLike<number>, count: number, floor: number, rem: ArrayLike<number>): number {
    const wx = x + WARP * noise(0.5 * x + 31.7, 0.5 * y + 7.3, 101);
    const wy = y + WARP * noise(0.5 * x - 12.9, 0.5 * y + 23.1, 202);
    let f = 0;
    for (let k = 0; k < count; k++) {
        const wk = w[k];
        if (wk <= 0) break;
        f += OCT_A[k] * wk * noise(OCT_C[k] * wx - OCT_S[k] * wy, OCT_S[k] * wx + OCT_C[k] * wy, k);
        if (f + rem[k + 1] < floor) return -Infinity;
    }
    return f;
}

/** The field's distribution (sorted samples) and one octave's standard deviation, measured once. */
let stats: { sorted: Float64Array; sigma: number } | null = null;
function fieldStats() {
    if (stats) return stats;
    const N = 64, sorted = new Float64Array(N * N);
    let s2 = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const x = i * 1.37 + 0.11, y = j * 1.37 + 0.53;
        sorted[j * N + i] = field(x, y, ONES, OCTAVES, -Infinity, NO_FLOOR);
        const n = noise(x * 0.71 + 0.3, y * 0.71 + 0.9, 7);
        s2 += n * n;
    }
    sorted.sort();
    stats = { sorted, sigma: Math.sqrt(s2 / (N * N)) };
    return stats;
}

function quantile(sorted: Float64Array, p: number): number {
    const x = Math.min(1, Math.max(0, p)) * (sorted.length - 1), i = Math.floor(x), f = x - i;
    return i + 1 < sorted.length ? sorted[i] * (1 - f) + sorted[i + 1] * f : sorted[i];
}

/** Optical depth at density 1: Density 0 is wispy (0.3), 0.5 is 3, 1 thick (30). */
const tauScale = (density: number) => 0.3 * Math.pow(100, Math.min(1, Math.max(0, density)));

/** Cover's threshold and the span density is measured over, and Density's scale. */
function cloudSetup(c: CloudParams) {
    const { sorted, sigma } = fieldStats();
    const T = quantile(sorted, 1 - c.cover);
    const span = Math.max(quantile(sorted, 0.995) - T, 0.05 * (sorted[sorted.length - 1] - sorted[0]));
    return { T, invSpan: 1 / span, tau: tauScale(c.density), sigma, S: Math.max(0.01, c.size) };
}

/** Standard normal CDF (Abramowitz & Stegun 7.1.26 through erf). */
function Phi(z: number): number {
    const x = Math.abs(z) / Math.SQRT2, t = 1 / (1 + 0.3275911 * x);
    const erf = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
    return z >= 0 ? 0.5 * (1 + erf) : 0.5 * (1 - erf);
}

/**
 * Density, for a field value `f` whose dropped octaves spread it by `sigma`: the expected
 * max(0, f - T) / span over that spread (exact for a normal spread), so filtering keeps cover.
 */
function expectedDensity(f: number, sigma: number, T: number, invSpan: number): number {
    const m = f - T;
    if (sigma < 1e-4) return m > 0 ? m * invSpan : 0;
    const z = m / sigma;
    if (z < -5) return 0;
    return (m * Phi(z) + sigma * Math.exp(-0.5 * z * z) / Math.sqrt(2 * Math.PI)) * invSpan;
}

/** Where a direction at elevation e' (degrees, above the line) meets the layer: distance and
 *  horizontal distance, km. */
function layerHit(ePrimeDeg: number): { t: number; rho: number } {
    const s = Math.sin(ePrimeDeg * RAD), c = Math.cos(ePrimeDeg * RAD);
    const t = Math.sqrt(EARTH_KM * EARTH_KM * s * s + 2 * EARTH_KM * LAYER_KM + LAYER_KM * LAYER_KM) - EARTH_KM * s;
    return { t, rho: t * c };
}

/** Aerial perspective's visibility, km: about 40 at Haze 2, 10 at Haze 10. */
const visibilityKm = (turbidity: number) => 40 * Math.pow(Math.max(1, turbidity) / 2, -Math.log(4) / Math.log(5));

/** Henyey-Greenstein, per steradian; mu = cos(angle between the view and the sun). */
function hg(mu: number, g: number): number {
    const x = 1 + g * g - 2 * g * mu;
    return (1 - g * g) / (4 * Math.PI * x * Math.sqrt(x));
}
const phase = (mu: number) => 0.8 * hg(mu, 0.6) + 0.2 * hg(mu, -0.3);

/** The diffuse (multiply scattered) light a cloud passes on, per unit sunlight, at optical depth
 *  toward the sun tau: about 1/pi when thin, falling as it thickens (grey cores), and fast once
 *  the path is long (a low sun over a continuous deck, whose top it only grazes). */
const diffuse = (tau: number) => 0.8 / (Math.PI * (1 + 0.6 * tau + 0.02 * tau * tau));

/**
 * How much of a direction's light comes through the clouds: exp(-tau) where it meets the layer,
 * at full detail; 1 at or below the Horizon line, and with no clouds. A Sun light's direct light
 * is multiplied by it in both render modes (MaterialController's baked suns, UniformManager's
 * Direct lights), so an overcast sky casts no hard sun shadows.
 */
export function cloudTransmittance(dirEnv: ArrayLike<number>, c: CloudParams, horizonDeg: number): number {
    if (!(c.cover > 0)) return 1;
    const e = elevationOf(dirEnv, horizonDeg);
    if (e <= 0) return 1;
    const k = cloudSetup(c);
    const { rho } = layerHit(e);
    const n = Math.hypot(dirEnv[0], dirEnv[2]);
    const cx = n > 1e-9 ? dirEnv[0] / n : 0, cz = n > 1e-9 ? dirEnv[2] / n : 0;
    const f = field(rho * cx / k.S - c.drift, rho * cz / k.S - DRIFT_Z * c.drift, ONES, OCTAVES, -Infinity, NO_FLOOR);
    return Math.exp(-expectedDensity(f, 0, k.T, k.invSpan) * k.tau);
}

export interface CloudBake {
    clouds: CloudParams;
    /** The Horizon control, degrees. */
    horizon: number;
    /** Haze: sets how fast distance fades the clouds into the sky. */
    turbidity: number;
    /** The Suns lighting the atmosphere (`skySuns`): direction toward each, environment frame, and
     *  its light on the layer (sunSky.ts `cloudSunlight`); none = the clouds take only the sky's light. */
    suns: readonly { dir: ArrayLike<number>; irradiance: ArrayLike<number> }[];
    /** Optional, W x H, rows from +Y down: written with each sky texel's cloud opacity (the share of
     *  the sky behind it the cloud hides, a / cover) x 255, for the stars (MaterialController
     *  uEnvCloudAlpha); left 0 where there is no cloud. */
    opacityOut?: Uint8Array;
}

/**
 * Lay the clouds over a baked Sky (bakeSky's RGBA, rows from +Y down, rgb premultiplied by a, the
 * sky's cover), in place: sky' = sky (1 - a) + cloud a, a = the cloud's opacity faded by distance.
 * The cover (alpha) is left alone: clouds are in the sky.
 */
export function bakeClouds(overlay: Float32Array, W: number, H: number, p: CloudBake): void {
    const c = p.clouds, h = p.horizon;
    if (!(c.cover > 0)) return;
    const k = cloudSetup(c);
    const rows: { cover: number; elevation: number }[] = [];
    for (let j = 0; j < H; j++) {
        const r = skyRow(j, H, h);
        if (r.cover <= 0) break;
        rows.push(r);
    }
    // Ambient: the clear sky's average radiance over its part above the line, two ways. `amb`,
    // weighted as it lights a level layer from above (solid angle x cos to the zenith): what a
    // deck sees, the overhead sky more than the horizon's band. `ambOpen`, by solid angle alone:
    // what a cloud sees whose way toward a low sun is open (it sees the glowing horizon too). A
    // cloud takes the second as far as its far path toward the suns is clear (below).
    let ar = 0, ag = 0, ab = 0, aw = 0, or = 0, og = 0, ob = 0, ow = 0;
    for (let j = 0; j < rows.length; j++) {
        const so = Math.cos(rows[j].elevation * RAD);
        const s = so * Math.max(0, Math.sin(aboveHorizon(rows[j].elevation, h) * RAD));
        let r = 0, g = 0, b = 0;
        for (let i = 0; i < W; i++) {
            const o = (j * W + i) * 4;
            r += overlay[o]; g += overlay[o + 1]; b += overlay[o + 2];
        }
        ar += r * s; ag += g * s; ab += b * s; aw += rows[j].cover * s * W;
        or += r * so; og += g * so; ob += b * so; ow += rows[j].cover * so * W;
    }
    const amb = aw > 0 ? [ar / aw, ag / aw, ab / aw] : [0, 0, 0];
    const ambOpen = ow > 0 ? [or / ow, og / ow, ob / ow] : [0, 0, 0];
    // Each sun: its light and the shade's path. Sunlight reaches a point in mid-layer along the
    // slant from the layer's top: horizontally `reach` toward the sun, and as long as half the
    // thickness / sin(elevation). Its optical depth is the cloud actually on that path: the
    // density sampled along it (trapezoid, the point itself the first end, the samples crowding
    // toward it at (m / steps)^3 of the reach) times the length in thicknesses, split in two:
    // NEAR, the first Size of the path (the point's own cloud), and FAR, the rest (other clouds).
    // The far clouds block as far as the path toward the sun has no gap (scaled by its clearest
    // far sample, GAP_DENSITY): light reaches scattered clouds between the others, so their
    // undersides glow at sunset, while a continuous deck shuts it out. The direct beam loses the
    // near and far depth; the diffuse light keeps the cloud's own multiple scattering (`diffuse`
    // of the near part) and loses FAR_DIFFUSE of the far depth. A sun high enough that the whole
    // path is within a Size has no far part (60 and 20 degrees at Size 1.5).
    const lights = p.suns.filter((s) => s.irradiance[0] + s.irradiance[1] + s.irradiance[2] > 0).map((s) => {
        const eS = Math.max(0.5, elevationOf(s.dir, h));
        const [sx, sy, sz] = [s.dir[0], s.dir[1], s.dir[2]];
        const n = Math.hypot(sx, sz);
        const reachKm = Math.min(0.5 * THICK_KM / Math.tan(eS * RAD), MAX_REACH_KM);
        const steps = Math.min(MAX_SHADE_SAMPLES, Math.max(1, Math.ceil(reachKm / k.S)));
        const at = Array.from({ length: steps + 1 }, (_, m) => (m / steps) ** 3);   // fractions of the reach
        const ux = n > 1e-9 ? sx / n * reachKm / k.S : 0, uy = n > 1e-9 ? sz / n * reachKm / k.S : 0;
        // Trapezoid weights (summing to 1), each segment's halves split at the near / far line.
        const nearF = Math.min(1, k.S / reachKm);
        const wN = new Float64Array(steps + 1), wF = new Float64Array(steps + 1);
        for (let m = 1; m <= steps; m++) {
            const a = at[m - 1], b = at[m], near = Math.min(1, Math.max(0, (nearF - a) / (b - a)));
            const half = (b - a) / 2;
            wN[m - 1] += half * near; wN[m] += half * near;
            wF[m - 1] += half * (1 - near); wF[m] += half * (1 - near);
        }
        const pathF = Math.hypot(reachKm, 0.5 * THICK_KM) / THICK_KM;
        return { E: s.irradiance, sx, sy, sz, steps, wN, wF, pathF, farShare: 1 - nearF,
            dx: at.map((f) => ux * f), dy: at.map((f) => uy * f) };
    });
    if (!lights.length && !(amb[0] + amb[1] + amb[2] > 0)) return;    // night: black clouds on a black sky
    // Each sun's share of the light, for how open a cloud's way toward the suns is.
    const lumE = lights.map((L) => 0.2126 * L.E[0] + 0.7152 * L.E[1] + 0.0722 * L.E[2]);
    const lumSum = lumE.reduce((x, y) => x + y, 0) || 1;
    const share = lumE.map((v) => v / lumSum);
    const V = visibilityKm(p.turbidity);
    const cosP = new Float64Array(W), sinP = new Float64Array(W);
    for (let i = 0; i < W; i++) { const phi = ((i + 0.5) / W - 0.5) * 2 * Math.PI; cosP[i] = Math.cos(phi); sinP[i] = Math.sin(phi); }
    const w = new Float64Array(OCTAVES), ws = new Float64Array(OCTAVES);
    const rem = new Float64Array(OCTAVES + 1);
    const dE = 180 / H, dPhi = 2 * Math.PI / W;
    const sig2 = (k.sigma * OCT_A[0]) ** 2;
    for (let j = 0; j < rows.length; j++) {
        const { cover, elevation: e } = rows[j];
        const ep = aboveHorizon(e, h);
        if (ep <= 0) continue;
        const { t, rho } = layerHit(ep);
        const fade = Math.exp(-t / V) * cover;
        if (fade < 1e-4) continue;
        // The patch of the layer this row's texels see, in noise units: the larger of its depth
        // (between the row's edges) and its width.
        const top = 90 - j * dE, bottom = Math.max(top - dE, h);
        const rTop = layerHit(Math.max(0, aboveHorizon(top, h))).rho, rBot = layerHit(Math.max(0, aboveHorizon(bottom, h))).rho;
        const fp = Math.max(Math.abs(rBot - rTop), rho * dPhi) / k.S;
        let miss = 0, missS = 0;
        for (let o = 0; o < OCTAVES; o++) {
            const r = OCT_A[o] / fp;                                  // lattice cells per patch, inverted
            const x = Math.min(1, Math.max(0, (r - 1) / 2));
            w[o] = x * x * (3 - 2 * x);
            ws[o] = o < SHADOW_OCTAVES ? w[o] : 0;
            miss += (1 - w[o] * w[o]) * sig2 * OCT_A[o] * OCT_A[o];
            missS += (1 - ws[o] * ws[o]) * sig2 * OCT_A[o] * OCT_A[o];
        }
        const sigma = Math.sqrt(miss), sigmaS = Math.sqrt(missS);
        rem[OCTAVES] = 5 * sigma;
        for (let o = OCTAVES - 1; o >= 0; o--) rem[o] = rem[o + 1] + OCT_A[o] * w[o] * NMAX;
        const ce = Math.cos(e * RAD), se = Math.sin(e * RAD);
        const rx = rho / k.S;
        for (let i = 0; i < W; i++) {
            const qx = rx * cosP[i] - c.drift, qy = rx * sinP[i] - DRIFT_Z * c.drift;
            const f = field(qx, qy, w, OCTAVES, k.T, rem);
            if (f === -Infinity) continue;
            const d = expectedDensity(f, sigma, k.T, k.invSpan);
            if (!(d > 0)) continue;
            const tau = d * k.tau;
            const a = (1 - Math.exp(-tau)) * fade;
            if (a < 1e-5) continue;
            let lr = 0, lg = 0, lb = 0, open = 0;
            for (let li = 0; li < lights.length; li++) {
                const L = lights[li];
                let near = L.wN[0] * d, far = L.wF[0] * d, gap = Infinity;
                for (let m = 1; m <= L.steps; m++) {
                    const dm = expectedDensity(field(qx + L.dx[m], qy + L.dy[m], ws, SHADOW_OCTAVES, -Infinity, NO_FLOOR), sigmaS, k.T, k.invSpan);
                    near += L.wN[m] * dm; far += L.wF[m] * dm;
                    if (L.wF[m] > 0 && dm < gap) gap = dm;
                }
                const tauN = k.tau * L.pathF * near;
                // The far clouds block only as far as the path has no gap (its clearest sample).
                const tauF = k.tau * L.pathF * far * Math.min(1, gap / GAP_DENSITY);
                const mu = ce * (cosP[i] * L.sx + sinP[i] * L.sz) + se * L.sy;
                const through = Math.exp(-FAR_DIFFUSE * tauF);
                const s = phase(mu) * Math.exp(-tauN - tauF) + diffuse(tauN) * through;
                lr += L.E[0] * s; lg += L.E[1] * s; lb += L.E[2] * s;
                open += share[li] * L.farShare * through;
            }
            const ka = 1 / (1 + 0.1 * tau);
            lr += (amb[0] + (ambOpen[0] - amb[0]) * open) * ka;
            lg += (amb[1] + (ambOpen[1] - amb[1]) * open) * ka;
            lb += (amb[2] + (ambOpen[2] - amb[2]) * open) * ka;
            const o4 = (j * W + i) * 4, keep = 1 - a / cover;
            if (p.opacityOut) p.opacityOut[j * W + i] = Math.round(255 * (1 - keep));
            overlay[o4] = overlay[o4] * keep + lr * a;
            overlay[o4 + 1] = overlay[o4 + 1] * keep + lg * a;
            overlay[o4 + 2] = overlay[o4 + 2] * keep + lb * a;
        }
    }
}
