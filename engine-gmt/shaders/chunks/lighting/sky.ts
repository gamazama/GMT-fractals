/**
 * SKY_GLSL: the Sky layer, the clouds, the Sun lights' shapes and the stars, per direction on the
 * GPU (Stage G). Compiled ONLY into the environment's own two programs (engine-gmt/engine/
 * EnvironmentPasses.ts, chunks/envPasses.ts), never into the main fractal shader: the bake pass
 * evaluates it per texel of the 1024 x 512 lighting image, the backdrop pass per output pixel at the
 * pixel's footprint. One implementation of each piece; the CPU keeps only what must be CPU (each
 * sun's Hosek-Wilkie coefficients, its light, the twilight and night factors, the clouds' threshold),
 * packed into the uniforms below by EnvironmentPasses.
 *
 * Conventions as features/sunsky/sunSky.ts: everything in the environment's frame (+Y up), the
 * equirect's column u at longitude atan2(z, x) = (u - 0.5)·2π, elevations in degrees counted from the
 * environment's horizon and turned into heights above the Sky's Horizon line by `skyAbove`
 * (sunSky.ts aboveHorizon), units SKY_UNIT.
 *
 * The models are the CPU bake's they replaced, line for line (bakeSky, bakeClouds, cloudTransmittance,
 * bakeSun; in git before 38555856, checked against them to 0.02% of the mean): the noise hashes the
 * same integer lattice with the same 32-bit arithmetic, so the clouds are the same clouds.
 * @see docs/adr/0145-every-sun-lights-the-sky.md
 */
import { CLOUD_GLSL } from '../../../features/sunsky/clouds';
import { SKY_GLSL_CONSTS } from '../../../features/sunsky/sunSky';
import { SUN_GLSL_CONSTS } from '../../../features/sunsky/sunShapes';

const f = (v: number) => (Number.isInteger(v) ? v.toFixed(1) : String(v));
const arr = (a: ArrayLike<number>) => `float[](${Array.from(a, f).join(', ')})`;

export const SKY_GLSL = `
// ------------------------------------------------------------------
// SKY (chunks/lighting/sky.ts): the environment's own programs only
// ------------------------------------------------------------------
#define ENV_SUNS 8
const float SKY_RAD = 0.017453292519943295;

// The Sky: the suns that light the atmosphere (sunSky.ts packSky), each one's Hosek-Wilkie
// coefficients A..I per channel (9 per sun) and radiance scale (x colour x Power, SKY_UNIT).
uniform float uSkOn;                     // the Sky layer is on
uniform float uSkLine;                   // the Horizon line, degrees (0 with the Sky off)
uniform int uSkCount;
uniform vec3 uSkDir[ENV_SUNS];           // toward each sun
uniform vec3 uSkHosek[ENV_SUNS * 9];
uniform vec3 uSkScale[ENV_SUNS];
uniform vec4 uSkTw0[ENV_SUNS];           // twilight (sunSky.ts twilightOf): (on, dim, glow, glowH)
uniform vec4 uSkTw1[ENV_SUNS];           // (ozone r, ozone g, antisolar, shadowTop)
uniform vec3 uSkTw2[ENV_SUNS];           // the afterglow's tint
uniform vec3 uSkNight;                   // NIGHT_SKY x nightWeight
uniform float uEnvNight;                 // the stars' visibility (sunSky.ts starVisibility)

// The clouds (clouds.ts): (threshold, 1 / span, optical depth at density 1, 1 / Size km),
// (one octave's sigma, Drift, visibility km, on), and each lighting sun's shade path.
uniform vec4 uClK;
uniform vec4 uClK2;
uniform int uClCount;
uniform vec3 uClDir[ENV_SUNS];
uniform vec3 uClE[ENV_SUNS];             // its light on the layer (sunSky.ts cloudSunlight)
uniform vec4 uClSun0[ENV_SUNS];          // (reach x, reach z in noise units, steps, near fraction)
uniform vec4 uClSun1[ENV_SUNS];          // (path factor, far share, light share, 0)

// The Sun lights (sunShapes.ts): (shape, half-size rad, aspect, softness), the frame (height and
// width axes after Roll), the light they deliver (a Moon's when full; before clouds), a Moon's
// light (toward what lights it, 1; or 0 = full), and (cos of the texel reach, subsamples per texel
// side, reach rad, the refraction squash).
uniform int uSnCount;
uniform vec3 uSnDir[ENV_SUNS];
uniform vec3 uSnUp[ENV_SUNS];
uniform vec3 uSnSide[ENV_SUNS];
uniform vec4 uSnShape[ENV_SUNS];
uniform vec3 uSnE[ENV_SUNS];
uniform vec4 uSnMoon[ENV_SUNS];
uniform vec4 uSnInfo[ENV_SUNS];

// What the bake's small passes found (EnvironmentPasses REDUCE): texel (0, 0) the clouds' ambient,
// (1, 0) the open ambient; (k, 1) sun k's (total, cloud transmittance).
uniform sampler2D uEnvConst;

float skyAbove(float e) {
    return uSkLine == 0.0 ? e : max(-90.0, 90.0 * (e - uSkLine) / (90.0 - uSkLine));
}

// How much of the elevation span [bottom, top] (degrees) the Sky covers, and the elevation in the
// middle of its covered part (sunSky.ts skyRow, for any span).
vec2 skySpan(float top, float bottom) {
    float cover = clamp((top - uSkLine) / max(top - bottom, 1.0e-6), 0.0, 1.0);
    return vec2(cover, 0.5 * (top + max(bottom, uSkLine)));
}

// The direction at elevation e (degrees) and the azimuth of the horizontal unit vector h (x, z).
vec3 skyDirAt(float e, vec2 h) {
    float ce = cos(e * SKY_RAD);
    return vec3(h.x * ce, sin(e * SKY_RAD), h.y * ce);
}

// Loops run to uniform bounds, never to a constant with a break: fxc unrolls a constant loop, and
// unrolled over the suns and the samples these programs compiled for seconds.

// ---- the clear sky (sunSky.ts packSky's model) ----

// Hosek-Wilkie's sky (Mitsuba's eval_sky) for sun k, before its radiance scale.
vec3 hosekSky(int k, float cosTheta, float gamma) {
    int o = k * 9;
    vec3 A = uSkHosek[o], B = uSkHosek[o + 1], C = uSkHosek[o + 2], D = uSkHosek[o + 3], E = uSkHosek[o + 4];
    vec3 F = uSkHosek[o + 5], G = uSkHosek[o + 6], H = uSkHosek[o + 7], I = uSkHosek[o + 8];
    float cosG = cos(gamma), cosG2 = cosG * cosG;
    vec3 c1 = 1.0 + A * exp(B / (cosTheta + 0.01));
    vec3 chi = (1.0 + cosG2) / pow(1.0 + I * I - 2.0 * I * cosG, vec3(1.5));
    vec3 c2 = C + D * exp(E * gamma) + F * cosG2 + G * chi + H * sqrt(max(0.0, cosTheta));
    return c1 * c2;
}

const vec3 SKY_SHADOW_RGB = vec3(${SKY_GLSL_CONSTS.SHADOW_RGB.map(f).join(', ')});
const vec3 SKY_BELT_RGB = vec3(${SKY_GLSL_CONSTS.BELT_RGB.map(f).join(', ')});

// The sky's radiance toward d (unit, at elevation e degrees), before its cover: the night, then each
// sun's Hosek-Wilkie sky at the remapped elevation, with its twilight factors below the line. h is
// d's horizontal direction (x, z), unit.
vec3 skyClear(vec3 d, float e, vec2 h) {
    float ep = max(0.0, skyAbove(e));
    float cosT = sin(ep * SKY_RAD);
    vec3 sum = uSkNight;
    for (int k = 0; k < uSkCount; k++) {
        vec3 s = uSkDir[k];
        float gamma = acos(clamp(dot(d, s), -1.0, 1.0));
        vec3 fac = vec3(1.0);
        vec4 t0 = uSkTw0[k];
        if (t0.x > 0.5) {
            vec4 t1 = uSkTw1[k];
            vec3 oz = exp(-vec3(t1.x, t1.y, 0.0) * (0.5 + 0.5 * cosT));
            float low = t0.z > 0.0 ? exp(-ep / t0.w) : 0.0;
            float shadow = 0.0, belt = 0.0;
            if (t1.z > 0.0) {
                shadow = t1.z * (1.0 - smoothstep(t1.w - 1.5, t1.w + 1.5, ep));
                float b = (ep - t1.w - 6.0) / 5.0;
                belt = t1.z * exp(-b * b);
            }
            float sl = length(s.xz);
            vec2 sh = sl > 0.0 ? s.xz / sl : vec2(0.0);
            float cosA = dot(h, sh);
            float L = low > 0.0 ? pow(0.5 + 0.5 * cosA, 6.0) * low : 0.0;
            float anti = shadow + belt > 0.0 ? (0.25 - 0.25 * cosA) * (1.0 - cosA) : 0.0;
            fac = (t0.y * oz * (1.0 - L) + t0.z * uSkTw2[k] * L)
                * (1.0 - anti * shadow * SKY_SHADOW_RGB + anti * belt * SKY_BELT_RGB);
        }
        sum += max(hosekSky(k, cosT, gamma), vec3(0.0)) * uSkScale[k] * fac;
    }
    return sum;
}

// ---- the clouds (clouds.ts) ----
const float CL_EARTH = ${f(CLOUD_GLSL.EARTH_KM)};
const float CL_LAYER = ${f(CLOUD_GLSL.LAYER_KM)};
const float CL_WARP = ${f(CLOUD_GLSL.WARP)};
const float CL_DRIFT_Z = ${f(CLOUD_GLSL.DRIFT_Z)};
const float CL_GAP = ${f(CLOUD_GLSL.GAP_DENSITY)};
const float CL_FAR_DIFFUSE = ${f(CLOUD_GLSL.FAR_DIFFUSE)};
const float CL_NMAX = ${f(CLOUD_GLSL.NMAX)};
const float CL_NONE = -1.0e30;
#define CL_OCT ${CLOUD_GLSL.OCTAVES}
#define CL_SHADOW_OCT ${CLOUD_GLSL.SHADOW_OCTAVES}
const float CL_A[CL_OCT] = ${arr(CLOUD_GLSL.OCT_A)};
const float CL_C[CL_OCT] = ${arr(CLOUD_GLSL.OCT_C)};
const float CL_S[CL_OCT] = ${arr(CLOUD_GLSL.OCT_S)};

// The lattice's gradient index: clouds.ts hash, the same 32-bit arithmetic.
uint clHash(int ix, int iy, int seed) {
    uint h = uint(ix) * 0x8da6b343u ^ uint(iy) * 0xd8163841u ^ uint(seed + 1) * 0x9e3779b1u;
    h = (h ^ (h >> 16)) * 0x7feb352du;
    h = (h ^ (h >> 15)) * 0x846ca68bu;
    return (h ^ (h >> 16)) & 7u;
}
// dot(gradient g, (x, y)) for clouds.ts GX / GY.
float clGrad(uint g, float x, float y) {
    if (g < 4u) return g == 0u ? x : g == 1u ? -x : g == 2u ? y : -y;
    return (((g & 1u) == 0u ? x : -x) + (g < 6u ? y : -y)) * 0.7071067811865476;
}
float clNoise(float x, float y, int seed) {
    float fx = floor(x), fy = floor(y);
    float x0 = x - fx, y0 = y - fy, x1 = x0 - 1.0, y1 = y0 - 1.0;
    int ix = int(fx), iy = int(fy);
    float u = x0 * x0 * x0 * (x0 * (x0 * 6.0 - 15.0) + 10.0), v = y0 * y0 * y0 * (y0 * (y0 * 6.0 - 15.0) + 10.0);
    float n00 = clGrad(clHash(ix, iy, seed), x0, y0), n10 = clGrad(clHash(ix + 1, iy, seed), x1, y0);
    float n01 = clGrad(clHash(ix, iy + 1, seed), x0, y1), n11 = clGrad(clHash(ix + 1, iy + 1, seed), x1, y1);
    float a = n00 + u * (n10 - n00), b = n01 + u * (n11 - n01);
    return a + v * (b - a);
}
// The field (clouds.ts field): the warp, then up to count octaves weighted by w; CL_NONE once even
// every remaining octave at its peak (rem) could not lift it to lo.
float clField(vec2 p, float w[CL_OCT], int count, float lo, float rem[CL_OCT + 1]) {
    float wx = p.x + CL_WARP * clNoise(0.5 * p.x + 31.7, 0.5 * p.y + 7.3, 101);
    float wy = p.y + CL_WARP * clNoise(0.5 * p.x - 12.9, 0.5 * p.y + 23.1, 202);
    float fs = 0.0;
    for (int k = 0; k < CL_OCT; k++) {
        if (k >= count || w[k] <= 0.0) break;
        fs += CL_A[k] * w[k] * clNoise(CL_C[k] * wx - CL_S[k] * wy, CL_S[k] * wx + CL_C[k] * wy, k);
        if (fs + rem[k + 1] < lo) return CL_NONE;
    }
    return fs;
}
float clPhi(float z) {
    float x = abs(z) / 1.4142135623730951, t = 1.0 / (1.0 + 0.3275911 * x);
    float erf = 1.0 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * exp(-x * x);
    return z >= 0.0 ? 0.5 * (1.0 + erf) : 0.5 * (1.0 - erf);
}
// clouds.ts expectedDensity.
float clDensity(float fv, float sigma) {
    if (fv == CL_NONE) return 0.0;
    float m = fv - uClK.x;
    if (sigma < 1.0e-4) return m > 0.0 ? m * uClK.y : 0.0;
    float z = m / sigma;
    if (z < -5.0) return 0.0;
    return (m * clPhi(z) + sigma * exp(-0.5 * z * z) / 2.5066282746310002) * uClK.y;
}
// Where a direction e' (degrees above the line) meets the layer: (distance, horizontal distance), km.
vec2 clHit(float ep) {
    float s = sin(ep * SKY_RAD), c = cos(ep * SKY_RAD);
    float t = sqrt(CL_EARTH * CL_EARTH * s * s + 2.0 * CL_EARTH * CL_LAYER + CL_LAYER * CL_LAYER) - CL_EARTH * s;
    return vec2(t, t * c);
}
float clHg(float mu, float g) { float x = 1.0 + g * g - 2.0 * g * mu; return (1.0 - g * g) / (12.566370614359172 * x * sqrt(x)); }
float clPhase(float mu) { return 0.8 * clHg(mu, 0.6) + 0.2 * clHg(mu, -0.3); }
float clDiffuse(float tau) { return 0.8 / (3.141592653589793 * (1.0 + 0.6 * tau + 0.02 * tau * tau)); }
// The field's point under direction h (horizontal, unit) at horizontal distance rho km.
vec2 clPoint(float rho, vec2 h) {
    float r = rho * uClK.w;
    return vec2(r * h.x - uClK2.y, r * h.y - CL_DRIFT_Z * uClK2.y);
}

// Lay the clouds over the clear sky of direction d (the model clouds.ts describes): sky is
// premultiplied by cover; e the elevation the sky was evaluated at, [bottom, top] the span the
// texel or pixel covers (bottom already at or above the line), azWidth its width across, as an
// angle at the layer's horizontal distance (the bake's azimuth step; a pixel's angle / cos e').
// opacity: the share of the sky behind the cloud it hides (the stars read it).
vec3 cloudsOver(vec3 sky, vec3 d, float e, vec2 h, float cover, float top, float bottom, float azWidth, out float opacity) {
    opacity = 0.0;
    if (uClK2.w < 0.5) return sky;
    float ep = skyAbove(e);
    if (ep <= 0.0) return sky;
    vec2 hit = clHit(ep);
    float fade = exp(-hit.x / uClK2.z) * cover;
    if (fade < 1.0e-4) return sky;
    // The patch of the layer it sees, in noise units: the larger of its depth and its width.
    float rTop = clHit(max(0.0, skyAbove(top))).y, rBot = clHit(max(0.0, skyAbove(bottom))).y;
    float fp = max(abs(rBot - rTop), hit.y * azWidth) * uClK.w;
    float w[CL_OCT];
    float rem[CL_OCT + 1];
    float miss = 0.0, missS = 0.0;
    float sig2 = uClK2.x * CL_A[0] * uClK2.x * CL_A[0];
    for (int o = 0; o < CL_OCT; o++) {
        float x = clamp((CL_A[o] / fp - 1.0) * 0.5, 0.0, 1.0);
        w[o] = x * x * (3.0 - 2.0 * x);
        float ws = o < CL_SHADOW_OCT ? w[o] : 0.0;
        miss += (1.0 - w[o] * w[o]) * sig2 * CL_A[o] * CL_A[o];
        missS += (1.0 - ws * ws) * sig2 * CL_A[o] * CL_A[o];
    }
    float sigma = sqrt(miss), sigmaS = sqrt(missS);
    rem[CL_OCT] = 5.0 * sigma;
    for (int o = CL_OCT - 1; o >= 0; o--) rem[o] = rem[o + 1] + CL_A[o] * w[o] * CL_NMAX;
    vec2 q = clPoint(hit.y, h);
    // Every field sample in one loop, one call site (fxc inlines each call: two sites compiled for
    // twice as long): li = -1 is the point itself, at full detail with Cover's early-out; then each
    // lighting sun's shade samples, its coarse octaves only.
    float dens = 0.0, tau = 0.0, a = 0.0;
    vec3 lit = vec3(0.0);
    float open = 0.0;
    for (int li = -1; li < uClCount; li++) {
        vec4 c0 = li < 0 ? vec4(0.0) : uClSun0[li];
        int steps = li < 0 ? 0 : int(c0.z + 0.5);
        float nearF = c0.w, fs = float(max(steps, 1));
        // Shade samples along the slant toward the sun at (m / steps)^3 of the reach; trapezoid
        // weights split at the near / far line (clouds.ts wN / wF).
        float near = 0.0, far = 0.0, gap = 1.0e30, prev = dens, aPrev = 0.0;
        for (int m = li < 0 ? 0 : 1; m <= steps; m++) {
            float fm = float(m) / fs, b = fm * fm * fm;
            float fv = clField(q + c0.xy * b, w, li < 0 ? CL_OCT : CL_SHADOW_OCT, li < 0 ? uClK.x : CL_NONE, rem);
            if (li < 0) {
                if (fv == CL_NONE) return sky;
                dens = clDensity(fv, sigma);
                if (!(dens > 0.0)) return sky;
                tau = dens * uClK.z;
                a = (1.0 - exp(-tau)) * fade;
                if (a < 1.0e-5) return sky;
                continue;
            }
            float dm = clDensity(fv, sigmaS);
            float nf = clamp((nearF - aPrev) / (b - aPrev), 0.0, 1.0);
            float hw = 0.5 * (b - aPrev) * (prev + dm);
            near += hw * nf; far += hw * (1.0 - nf);
            // This sample weighs in the far part if its own segment or the next one has one.
            float fn = float(m + 1) / fs, bn = fn * fn * fn;
            float nfNext = m < steps ? clamp((nearF - b) / (bn - b), 0.0, 1.0) : nf;
            if (nfNext < 1.0 && dm < gap) gap = dm;
            prev = dm; aPrev = b;
        }
        if (li < 0) continue;
        vec4 c1 = uClSun1[li];
        float tauN = uClK.z * c1.x * near;
        float tauF = uClK.z * c1.x * far * min(1.0, gap / CL_GAP);
        float through = exp(-CL_FAR_DIFFUSE * tauF);
        float sc = clPhase(dot(d, uClDir[li])) * exp(-tauN - tauF) + clDiffuse(tauN) * through;
        lit += uClE[li] * sc;
        open += c1.z * c1.y * through;
    }
    vec3 amb = texelFetch(uEnvConst, ivec2(0, 0), 0).rgb, ambOpen = texelFetch(uEnvConst, ivec2(1, 0), 0).rgb;
    lit += (amb + (ambOpen - amb) * open) / (1.0 + 0.1 * tau);
    float keep = 1.0 - a / cover;
    opacity = 1.0 - keep;
    return sky * keep + lit * a;
}

// ---- the Sun lights' shapes (sunShapes.ts) ----
const float SUN_LIMB_U = ${f(SUN_GLSL_CONSTS.LIMB_U)};

// sunShapes.ts smoothEdge, its width widened by a footprint aa (radians; 0 in the bake, which
// supersamples instead).
float sunEdge(float sd, float w, float aa) {
    float ww = sqrt(w * w + aa * aa);
    if (ww <= 0.0) return sd <= 0.0 ? 1.0 : 0.0;
    float t = clamp(0.5 - sd / ww, 0.0, 1.0);
    return t * t * (3.0 - 2.0 * t);
}

// Sun k's brightness toward v (sunShapes.ts): x as lit, y when full. Positions are
// gnomonic (tangent-plane) coordinates about its direction, which keep float precision across a
// 0.5 deg disc where acos(dot) would not. squash < 1 flattens a disc vertically (the Sky's
// vertical): refraction near the horizon, in camera only.
vec2 sunShapeAt(int k, vec3 v, float aa, float squash) {
    vec3 d = uSnDir[k];
    float c = dot(v, d);
    if (c <= 0.0) return vec2(0.0);
    vec4 sh = uSnShape[k];
    int shape = int(sh.x + 0.5);
    float R = sh.y, soft = sh.w;
    vec3 t = uSnSide[k], b = uSnUp[k];
    float px = dot(v, t) / c, py = dot(v, b) / c;
    if (shape == 2 || shape == 3) {
        float halfH = tan(min(R, 1.5)), halfW = tan(min(R * max(0.01, sh.z), 1.5));
        vec2 q = abs(vec2(px, py)) - vec2(halfW, halfH);
        float sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
        return vec2(sunEdge(sd, soft * min(halfW, halfH), aa));
    }
    if (squash < 0.9999) {
        vec3 vert = normalize(vec3(0.0, 1.0, 0.0) - d * d.y), hor = cross(d, vert);
        px = dot(v, hor) / c; py = dot(v, vert) / (c * squash);
    }
    float ang = atan(length(vec2(px, py)));
    if (shape == 4) {
        float ringT = clamp(sh.z, 0.01, 1.0) * R, ringMid = R - 0.5 * ringT;
        return vec2(sunEdge(abs(ang - ringMid) - 0.5 * ringT, soft * 0.5 * ringT, aa));
    }
    float m = sunEdge(ang - R, soft * R, aa);
    if (m <= 0.0) return vec2(0.0);
    float rho = min(1.0, ang / R), mu = sqrt(1.0 - rho * rho);
    if (shape == 1) {
        vec4 L = uSnMoon[k];
        if (L.w < 0.5) return vec2(m * mu);
        vec3 o = v - c * d;
        float on = length(o);
        o = on > 0.0 ? o / on : vec3(0.0);
        vec3 n = rho * o - mu * d;
        return vec2(m * max(0.0, dot(n, L.xyz)), m * mu);
    }
    return vec2(m * (shape == 0 ? 1.0 - SUN_LIMB_U * (1.0 - mu) : 1.0));
}

// ---- the stars (moved from lighting/env.ts with Stage G; ADR-0145) ----
// A starfield drawn per pixel on the backdrop only, never in reflections or lighting: their light is
// negligible, and a baked texel (0.35 deg) would make them blobs. In the environment's frame, so
// Rotation turns them. The sphere is an equi-angular cube grid, STAR_CELLS cells along each face's
// edge (~1 deg); a cell holds at most one star, jittered inside it away from its edges, its
// brightness from a realistic count (N(<m) ~ 10^(0.5 m): many faint, few bright), its colour a
// blackbody between 3000 K and 12000 K (more white-blue than red). Each is a gaussian about one
// OUTPUT pixel wide (the pixel's angle from the FOV and the full output's height), so stars stay
// points at any render size, and the accumulation's sub-pixel jitter averages to a smooth point. Past
// STAR_SIGMA_MAX (a coarse pixel) the gaussian stops growing and keeps its energy, so it never
// reaches past its cell.
// Seen as far as the sky is dark (uEnvNight), the Sky covers the direction and the clouds let it
// through (seen). Stars (materials.skyStars) scales them. Zero work while either is 0 (all of
// daytime); none in an orthographic view (one direction).
// @assumption the field's density, brightness and colours are tuned by eye (at Stars 1 and default
//   exposure, a 1280 x 720 view 15 deg up shows well over 100 stars on the navy night sky).
const float STAR_CELLS = 90.0;
const float STAR_FILL = 0.75;          // the share of cells with a star
const float STAR_FAINT = 2.5e-3;       // the faintest star's flux, the brightest's = 1 (6.5 magnitudes)
const float STAR_PEAK = 3.0;           // the brightest star's peak radiance at Stars 1
const float STAR_SIGMA_MAX = 0.05 * 1.5707963 / STAR_CELLS;   // 3 sigma inside the jitter's margin

uvec3 starHash(uvec3 v) {    // pcg3d (Jarzynski & Olano 2020)
    v = v * 1664525u + 1013904223u;
    v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
    v ^= v >> 16u;
    v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
    return v;
}

vec3 envStars(vec3 rdWorld, float seen) {
    if (uSkyStars * uEnvNight * seen <= 0.0 || (uCamType > 0.5 && uCamType < 1.5)) return vec3(0.0);
    vec3 d = uEnvRotationMatrix * rdWorld;
    // The cube face and the direction on it (major axis = 1); the cell, equi-angular.
    vec3 a = abs(d);
    vec2 fc; uint face;
    if (a.x >= a.y && a.x >= a.z) { fc = d.yz / a.x; face = d.x > 0.0 ? 0u : 1u; }
    else if (a.y >= a.z)          { fc = d.xz / a.y; face = d.y > 0.0 ? 2u : 3u; }
    else                          { fc = d.xy / a.z; face = d.z > 0.0 ? 4u : 5u; }
    vec2 cell = floor((atan(fc) * (2.0 / PI) + 0.5) * STAR_CELLS);
    vec3 h = vec3(starHash(uvec3(uvec2(cell), face))) * (1.0 / 4294967296.0);
    if (h.z > STAR_FILL) return vec3(0.0);
    // The star, in the same face frame; the angle to it (a chord: the angles are small).
    vec2 fs = tan(((cell + 0.15 + 0.7 * h.xy) / STAR_CELLS - 0.5) * (0.5 * PI));
    vec3 dv = normalize(vec3(fc, 1.0)) - normalize(vec3(fs, 1.0));
    float pix = uCamType > 1.5 ? PI / uFullOutputResolution.y : 2.0 * length(uCamBasisY) / uFullOutputResolution.y;
    float sigma = 0.45 * pix, keep = 1.0;
    if (sigma > STAR_SIGMA_MAX) { keep = (sigma * sigma) / (STAR_SIGMA_MAX * STAR_SIGMA_MAX); sigma = STAR_SIGMA_MAX; }
    float g = exp(-0.5 * dot(dv, dv) / (sigma * sigma));
    if (g < 1.0e-3) return vec3(0.0);
    vec3 h2 = vec3(starHash(uvec3(uvec2(cell), face + 6u))) * (1.0 / 4294967296.0);
    float flux = min(1.0, STAR_FAINT * pow(max(h2.x, 1.0e-7), -0.8));
    // Blackbody colour: Planck at 610 / 550 / 465 nm, white-balanced to 6500 K.
    float T = mix(3000.0, 12000.0, sqrt(h2.y));
    vec3 lam = vec3(0.610, 0.550, 0.465);    // micrometres
    vec3 planck = 1.0 / (pow(lam, vec3(5.0)) * (exp(14388.0 / (lam * T)) - 1.0));
    vec3 white = 1.0 / (pow(lam, vec3(5.0)) * (exp(14388.0 / (lam * 6500.0)) - 1.0));
    vec3 col = planck / white;
    col /= dot(col, vec3(0.2126, 0.7152, 0.0722));
    return col * (flux * g * keep * STAR_PEAK * uSkyStars * uEnvNight * seen);
}
`;
