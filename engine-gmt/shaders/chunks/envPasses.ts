/**
 * The environment's own programs (Stage G): the BAKE (the lighting image and the small passes
 * around it) and the BACKDROP (what each output pixel sees behind the fractal). Driven by
 * engine-gmt/engine/EnvironmentPasses.ts; never part of the main fractal shader, so the sky adds
 * nothing to its compile time, and neither recompiles on any slider (every input is a uniform).
 *
 * They are assembled from the same chunks as the main shader where they share a piece: the uniform
 * schema (so they read the ground's and the camera's uniforms by reference), the Ground's lookup
 * (lighting/env.ts envSampleCore with ENV_GROUND_ONLY: the Sky is what they draw), the camera's ray
 * (ray.ts CAMERA_PROJECTION_GLSL, the main shader's own) and the sky (lighting/sky.ts).
 *
 * BAKE passes (uniform uEnvPass; one program, one draw each, EnvironmentPasses PASS_*):
 *   0 AMB       128 x 2: the clear sky over the line, per column, weighted as a level cloud deck sees
 *               it (row 0) and by solid angle (row 1): the clouds' ambient (clouds.ts).
 *   1 TOTALS    64 x 8: each Sun's full profile summed over the texels its bounding box covers,
 *               every 64th row per column (the energy total the shape is normalised by).
 *   2 REDUCE    8 x 2: the two ambients (row 0) and per Sun (total, cloud transmittance) (row 1):
 *               uEnvConst.
 *   3 OVERLAY   W x H: the Sky with its clouds (premultiplied, alpha = cover); a second target holds
 *               the Sun lights in path tracing, supersampled and energy-exact (/ uEnvSunsScale for
 *               half floats).
 *   4 STATS     16 x 4, read back by the CPU: per Sun (transmittance, total); per band of the overlay's
 *               64 x 32 mip, the Sky's light on a level surface, the ground's uncovered share and the
 *               Sky, both solid-angle weighted (the Lit ground's light, the rough-reflection average).
 *   5 COMPOSITE W x H float, read back for the importance map: (ground (1 - a) + sky) x Strength
 *               + suns, the light the main shader returns (env.ts envLight), at texel centres.
 * The CLOUD program (uEnvCloudPass), the cloud field alone, at full detail: 0 FIELD, once when clouds
 * are first used, 64 x 64 samples of it for its distribution (clouds.ts fieldStatsFrom); 1 SUN T,
 * every bake, 8 x 1: how much of each Sun's light comes through the clouds in front of it (clouds.ts
 * cloudTransmittance: Direct mode's light, the baked suns, the Lit ground). Its own small program,
 * so the bake carries one copy of the field (fxc inlines every call site).
 * The IRRADIANCE program (Stage H), 9 x 1 float: Direct mode's ambient, the environment's light
 * (the Ground, lit, under the Sky; not the Sun lights, which Direct lights as directional lights)
 * projected on nine spherical harmonics in the WORLD frame and convolved with the cosine lobe, read
 * by the main shader (lighting/shading.ts envIrradiance). Its own program, ground-only (no sky
 * model), so it is small, and it runs for every scene in Direct, not only when the bake does.
 * Rows of every equirect run from straight down (row 0, v = 0) up, as env.ts reads them.
 */
import { UNIFORMS } from './uniforms';
import { GLSL_MATH_CONSTANTS, TEXTURE_PROFILE_GLSL } from './math';
import { LIGHTING_ENV } from './lighting/env';
import { SKY_GLSL } from './lighting/sky';
import { CAMERA_PROJECTION_GLSL } from './ray';

/** The Ground's lookup and what it reads (the IRRADIANCE program needs no more). */
const GROUND_COMMON = `${UNIFORMS}
${GLSL_MATH_CONSTANTS}
${TEXTURE_PROFILE_GLSL}
#define ENV_GROUND_ONLY
${LIGHTING_ENV}
`;

const COMMON = `${GROUND_COMMON}
${SKY_GLSL}
`;

/** Texels of the bake's small passes (EnvironmentPasses reads the same numbers). */
export const ENV_AMB_COLS = 128;
export const ENV_AMB_ROWS = 32;
export const ENV_TOTAL_COLS = 64;

/** Direct's large Sun lights, resampled on an ENV_OCT x ENV_OCT octahedral map (y up). */
export const ENV_OCT = 512;

/**
 * The octahedral map, both ways: envOctUv (direction -> uv, the main shader's read: shading.ts
 * sunsHighlight) and envOctDir (uv -> direction, the bake's SUNS OCT pass). No trigonometry, which is
 * the point: the equirect's atan and acos cost Direct's cold compile ~0.05 s (Stage H2).
 */
export const ENV_OCT_GLSL = `
vec2 envOctUv(vec3 d) {
    d /= abs(d.x) + abs(d.y) + abs(d.z);
    vec2 q = d.y >= 0.0 ? d.xz : (1.0 - abs(d.zx)) * vec2(d.x >= 0.0 ? 1.0 : -1.0, d.z >= 0.0 ? 1.0 : -1.0);
    return q * 0.5 + 0.5;
}
vec3 envOctDir(vec2 uv) {
    vec2 f = uv * 2.0 - 1.0;
    vec3 d = vec3(f.x, 1.0 - abs(f.x) - abs(f.y), f.y);
    if (d.y < 0.0) d.xz = (1.0 - abs(d.zx)) * vec2(d.x >= 0.0 ? 1.0 : -1.0, d.z >= 0.0 ? 1.0 : -1.0);
    return normalize(d);
}
`;

export const ENV_BAKE_FRAG = `${COMMON}
${ENV_OCT_GLSL}
uniform int uEnvPass;
uniform vec2 uEnvSize;                 // the lighting image, W x H
uniform sampler2D uEnvAmbCols;         // AMB's output
uniform sampler2D uEnvTotals;          // TOTALS' output
uniform sampler2D uEnvSunT;            // the CLOUD program's SUN T
uniform sampler2D uEnvBakeOverlay;     // OVERLAY's outputs (mipmapped)
uniform sampler2D uEnvBakeSuns;
uniform float uEnvBakeSunsOn;          // OVERLAY writes the suns (path tracing; Direct: the large ones)
uniform float uEnvBakeSunsMin;         // ... those whose half-size passes this (radians; -1: all)
uniform float uEnvCompositeStrength;   // Strength, for COMPOSITE
uniform ivec4 uEnvLoops;               // (AMB rows, AMB columns, TOTALS columns, 64): loop bounds as uniforms (sky.ts)

layout(location = 0) out vec4 o0;
layout(location = 1) out vec4 o1;

// The equirect texel (i, j) with j counted from +Y down (sunSky.ts rows) of a W x H image.
vec3 envDirAt(float i, float j, vec2 size) {
    float th = j * PI / size.y, ph = (i / size.x - 0.5) * TAU;
    return vec3(cos(ph) * sin(th), cos(th), sin(ph) * sin(th));
}

vec4 passAmb(ivec2 p) {
    float ph = ((float(p.x) + 0.5) / ${ENV_AMB_COLS}.0 - 0.5) * TAU;
    vec2 h = vec2(cos(ph), sin(ph));
    float lo = uSkLine;
    vec4 acc = vec4(0.0);
    for (int q = 0; q < uEnvLoops.x; q++) {
        float e = lo + (float(q) + 0.5) / float(uEnvLoops.x) * (90.0 - lo);
        float so = cos(e * SKY_RAD);
        float w = p.y == 0 ? so * max(0.0, sin(skyAbove(e) * SKY_RAD)) : so;
        acc += vec4(skyClear(skyDirAt(e, h), e, h) * w, w);
    }
    return acc;
}

// Sun k's texel bounding box: rows j0..j1 from +Y, columns from iFrom, iCount.
void sunBox(int k, out int j0, out int j1, out int iFrom, out int iCount) {
    vec3 d = uSnDir[k];
    float dT = PI / uEnvSize.y, dP = TAU / uEnvSize.x;
    float theta0 = acos(clamp(d.y, -1.0, 1.0)), phi0 = atan(d.z, d.x);
    float span = uSnInfo[k].z + 2.0 * max(dT, dP);
    j0 = max(0, int(floor((theta0 - span) / dT)));
    j1 = min(int(uEnvSize.y) - 1, int(ceil((theta0 + span) / dT)));
    iFrom = 0; iCount = int(uEnvSize.x);
    if (theta0 - span > 0.0 && theta0 + span < PI) {
        float halfPhi = asin(min(1.0, sin(span) / sin(theta0)));
        int iSpan = int(ceil(halfPhi / dP)) + 2;
        if (2 * iSpan + 1 < iCount) { iFrom = int(floor((phi0 / TAU + 0.5) * uEnvSize.x)) - iSpan; iCount = 2 * iSpan + 1; }
    }
}

// Sun k over texel (i, j): its profiles (lit, full), averaged over N x N subsamples.
vec2 sunTexel(int k, int i, int j) {
    int N = int(uSnInfo[k].y + 0.5);
    float dT = PI / uEnvSize.y;
    vec2 acc = vec2(0.0);
    for (int a = 0; a < N; a++) {
        float th = (float(j) + (float(a) + 0.5) / float(N)) * dT, st = sin(th), ct = cos(th);
        for (int q = 0; q < N; q++) {
            float ph = ((float(i) + (float(q) + 0.5) / float(N)) / uEnvSize.x - 0.5) * TAU;
            acc += sunShapeAt(k, vec3(cos(ph) * st, ct, sin(ph) * st), 0.0, 1.0);
        }
    }
    return acc / float(N * N);
}

vec4 passTotals(ivec2 p) {
    int k = p.y;
    if (k >= uSnCount) return vec4(0.0);
    int j0, j1, iFrom, iCount;
    sunBox(k, j0, j1, iFrom, iCount);
    float dT = PI / uEnvSize.y, dP = TAU / uEnvSize.x;
    int W = int(uEnvSize.x);
    float total = 0.0;
    for (int j = j0 + p.x; j <= j1; j += uEnvLoops.z) {
        float omega = dP * (cos(float(j) * dT) - cos(float(j + 1) * dT));
        for (int ii = 0; ii < iCount; ii++) {
            int i = iFrom + ii;
            i = i - W * int(floor(float(i) / float(W)));
            total += sunTexel(k, i, j).y * omega;
        }
    }
    return vec4(total, 0.0, 0.0, 0.0);
}

vec4 passReduce(ivec2 p) {
    if (p.y == 0) {
        if (p.x > 1) return vec4(0.0);
        vec4 acc = vec4(0.0);
        for (int c = 0; c < uEnvLoops.y; c++) acc += texelFetch(uEnvAmbCols, ivec2(c, p.x), 0);
        return vec4(acc.a > 0.0 ? acc.rgb / acc.a : vec3(0.0), 1.0);
    }
    float total = 0.0;
    for (int c = 0; c < uEnvLoops.z; c++) total += texelFetch(uEnvTotals, ivec2(c, p.x), 0).r;
    return vec4(total, texelFetch(uEnvSunT, ivec2(p.x, 0), 0).r, 0.0, 0.0);
}

// The Sun lights in texel (i, j): each one's light x its cloud transmittance x its lit profile over
// its total (energy-exact: the total is this very texel grid's).
vec3 sunsBaked(vec3 dc, int i, int j) {
    vec3 sum = vec3(0.0);
    for (int k = 0; k < uSnCount; k++) {
        if (dot(dc, uSnDir[k]) < uSnInfo[k].x || uSnShape[k].y <= uEnvBakeSunsMin) continue;
        vec2 tc = texelFetch(uEnvConst, ivec2(k, 1), 0).xy;
        if (!(tc.x > 0.0)) continue;
        sum += uSnE[k] * (tc.y * sunTexel(k, i, j).x / tc.x);
    }
    return sum;
}

void passOverlay(ivec2 p, out vec4 sky, out vec4 suns) {
    int j = int(uEnvSize.y) - 1 - p.y;
    float dE = 180.0 / uEnvSize.y, top = 90.0 - float(j) * dE;
    float ph = ((float(p.x) + 0.5) / uEnvSize.x - 0.5) * TAU;
    vec2 h = vec2(cos(ph), sin(ph));
    sky = vec4(0.0);
    float opacity = 0.0;
    if (uSkOn > 0.5) {
        vec2 sp = skySpan(top, top - dE);
        if (sp.x > 0.0) {
            vec3 d = skyDirAt(sp.y, h);
            vec3 rgb = cloudsOver(skyClear(d, sp.y, h) * sp.x, d, sp.y, h, sp.x, top, max(top - dE, uSkLine), TAU / uEnvSize.x, opacity);
            sky = vec4(rgb, sp.x);
        }
    }
    suns = vec4(uEnvBakeSunsOn > 0.5 ? sunsBaked(envDirAt(float(p.x) + 0.5, float(j) + 0.5, uEnvSize), p.x, j) / uEnvSunsScale : vec3(0.0), 0.0);
}

// SUNS OCT (Direct): OVERLAY's Sun image (the large Suns only, uEnvBakeSunsMin) resampled onto the
// octahedral map the main shader reads (ENV_OCT_GLSL), in the environment's frame.
vec4 passSunsOct(ivec2 p) {
    vec3 d = envOctDir((vec2(p) + 0.5) / float(${ENV_OCT}));
    vec2 uv = vec2(atan(d.z, d.x) * INV_TAU + 0.5, 1.0 - acos(clamp(d.y, -1.0, 1.0)) * INV_PI);
    return vec4(textureLod(uEnvBakeSuns, uv, 0.0).rgb, 1.0);
}

// STATS and COMPOSITE share one Ground lookup (one call site; fxc inlines each): STATS walks
// the overlay's 64 x 32 mip (level 4), two of its rows per band (rows from +Y down), COMPOSITE
// reads one texel.
vec4 passGround(ivec2 p, bool stats) {
    if (stats && p.y == 0) return p.x < ENV_SUNS ? vec4(texelFetch(uEnvConst, ivec2(p.x, 1), 0).yx, 0.0, 0.0) : vec4(0.0);
    vec3 acc = vec3(0.0);
    vec2 size = stats ? vec2(64.0, 32.0) : uEnvSize;
    g_envConeAngle = PI / size.y;
    int rows = stats ? 2 : 1, cols = stats ? uEnvLoops.w : 1;
    for (int r = 0; r < rows; r++) {
        int jj = stats ? p.x * 2 + r : int(uEnvSize.y) - 1 - p.y;
        float th0 = float(jj) * PI / size.y, th1 = float(jj + 1) * PI / size.y, sinT = sin(0.5 * (th0 + th1));
        float c0 = cos(th0), c1 = cos(th1);
        for (int i = 0; i < cols; i++) {
            int ii = stats ? i : p.x;
            vec4 ov = stats ? textureLod(uEnvBakeOverlay, vec2((float(ii) + 0.5) / size.x, 1.0 - (float(jj) + 0.5) / size.y), 4.0) : texelFetch(uEnvBakeOverlay, p, 0);
            if (stats && p.y == 1) { if (jj < 16) acc += ov.rgb * (TAU / 64.0) * (c0 * c0 - c1 * c1) * 0.5; continue; }
            if (stats && p.y == 3) { acc += ov.rgb * sinT; continue; }
            vec3 ground = envSampleCore(envDirAt(float(ii) + 0.5, float(jj) + 0.5, size) * uEnvRotationMatrix, 0.0, true);
            if (stats) acc += ground * (1.0 - ov.a) * sinT;
            else acc = (ground * (1.0 - ov.a) + ov.rgb) * uEnvCompositeStrength
                + (uEnvBakeSunsOn > 0.5 ? texelFetch(uEnvBakeSuns, p, 0).rgb * uEnvSunsScale : vec3(0.0));
        }
    }
    g_envConeAngle = 0.0;
    return vec4(acc, stats ? 0.0 : 1.0);
}

void main() {
    ivec2 p = ivec2(gl_FragCoord.xy);
    o1 = vec4(0.0);
    if (uEnvPass == 0) o0 = passAmb(p);
    else if (uEnvPass == 1) o0 = passTotals(p);
    else if (uEnvPass == 2) o0 = passReduce(p);
    else if (uEnvPass == 3) passOverlay(p, o0, o1);
    else if (uEnvPass == 6) o0 = passSunsOct(p);
    else o0 = passGround(p, uEnvPass == 4);
}
`;

export const ENV_CLOUD_FRAG = `${COMMON}
uniform int uEnvCloudPass;
layout(location = 0) out vec4 o0;

void main() {
    ivec2 p = ivec2(gl_FragCoord.xy);
    float ones[CL_OCT];
    float rem[CL_OCT + 1];
    for (int o = 0; o < CL_OCT; o++) { ones[o] = 1.0; rem[o] = 0.0; }
    rem[CL_OCT] = 0.0;
    vec2 q = vec2(float(p.x) * 1.37 + 0.11, float(p.y) * 1.37 + 0.53);
    bool through = true;
    if (uEnvCloudPass == 1) {
        // Sun p.x's direction meets the layer (1 below the line, or with no clouds).
        vec3 dir = p.x < uSnCount ? uSnDir[p.x] : vec3(0.0, 1.0, 0.0);
        float e = skyAbove(asin(clamp(dir.y, -1.0, 1.0)) / SKY_RAD);
        through = p.x >= uSnCount || uClK2.w < 0.5 || e <= 0.0;
        float n = length(dir.xz);
        q = clPoint(clHit(max(e, 0.0)).y, n > 1.0e-9 ? dir.xz / n : vec2(0.0));
    }
    float fv = clField(q, ones, CL_OCT, CL_NONE, rem);
    o0 = uEnvCloudPass == 0 ? vec4(fv, clNoise(q.x * 0.71 + 0.3, q.y * 0.71 + 0.9, 7), 0.0, 0.0)
        : vec4(through ? 1.0 : exp(-clDensity(fv, 0.0) * uClK.z), 0.0, 0.0, 0.0);
}
`;

/** The IRRADIANCE grid: the Sky overlay's level 4 (ENV_W / 16 x ENV_H / 16), read at its texel centres. */
export const ENV_IRR_GRID = [64, 32] as const;

// IRRADIANCE: output texel k (0..8) holds coefficient k of E(n) / pi, the cosine-convolved irradiance
// over pi (Ramamoorthi & Hanrahan 2001), so the main shader's sum of coefficient x shPoly(k, n) is a
// radiance, as GetEnvMap's was: a uniform environment of radiance L gives L. The integral runs over
// the overlay's 64 x 32 level with each texel's exact solid angle; the Ground is read through the
// main shader's own lookup (envSampleCore: Solid, Gradient, Image, the Lit ground's uGroundLight)
// filtered to the texel (g_envConeAngle), the Sky from the overlay where it is on. Each direction is
// taken to the world frame (the rotation matrix is world -> environment), so the main shader reads
// the result with the world normal and the environment's Rotation costs it nothing.
// @see docs/adr/0148-direct-lights-with-the-environment-as-the-path-tracer-does.md
export const ENV_IRRADIANCE_FRAG = `${GROUND_COMMON}
uniform ivec2 uEnvIrrGrid;             // ENV_IRR_GRID: loop bounds as uniforms (fxc unrolls constant ones)
layout(location = 0) out vec4 o0;

// The real spherical harmonics of bands 0..2 without their constants: 1, y, z, x, xy, yz, 3z^2 - 1,
// xz, x^2 - y^2 (lighting/shading.ts envIrradiance evaluates the same nine, in this order).
float shPoly(int k, vec3 d) {
    if (k == 0) return 1.0;
    if (k == 1) return d.y;
    if (k == 2) return d.z;
    if (k == 3) return d.x;
    if (k == 4) return d.x * d.y;
    if (k == 5) return d.y * d.z;
    if (k == 6) return 3.0 * d.z * d.z - 1.0;
    if (k == 7) return d.x * d.z;
    return d.x * d.x - d.y * d.y;
}

// Coefficient k's factor: its band's cosine-lobe weight over pi (1, 2/3, 1/4) x its constant squared.
float shScale(int k) {
    if (k == 0) return 0.0795775;          // 1 x 1 / (4 pi)
    if (k < 4) return 0.1591549;           // 2/3 x 3 / (4 pi)
    if (k == 6) return 0.0248680;          // 1/4 x 5 / (16 pi)
    if (k == 8) return 0.0746039;          // 1/4 x 15 / (16 pi)
    return 0.2984155;                      // 1/4 x 15 / (4 pi)
}

void main() {
    int k = int(gl_FragCoord.x);
    int W = uEnvIrrGrid.x, H = uEnvIrrGrid.y;
    vec3 acc = vec3(0.0);
    g_envConeAngle = PI / float(H);
    for (int j = 0; j < H; j++) {
        float th0 = float(j) * PI / float(H), th1 = float(j + 1) * PI / float(H), th = 0.5 * (th0 + th1);
        float dOmega = (cos(th0) - cos(th1)) * TAU / float(W);
        float v = 1.0 - (float(j) + 0.5) / float(H);
        for (int i = 0; i < W; i++) {
            float ph = ((float(i) + 0.5) / float(W) - 0.5) * TAU;
            vec3 dEnv = vec3(cos(ph) * sin(th), cos(th), sin(ph) * sin(th));   // row j from +Y down
            vec3 dWorld = dEnv * uEnvRotationMatrix;
            vec3 L = envSampleCore(dWorld, 0.0, false);
            if (uEnvOverlayOn > 0.5) {
                vec4 ov = textureLod(uEnvOverlay, vec2((float(i) + 0.5) / float(W), v), 4.0);
                L = L * (1.0 - ov.a) + ov.rgb;
            }
            acc += L * (shPoly(k, dWorld) * dOmega);
        }
    }
    g_envConeAngle = 0.0;
    o0 = vec4(acc * shScale(k), 1.0);
}
`;

// PICTURE: the surroundings for the light pads (features/sunsky/envPicture.ts): the Ground, lit, under the
// Sky with its clouds, at Strength 1, an equirect in the environment's frame, rows from straight down,
// linear. Without the Sun lights, which the pads show as handles. Drawn only while a pad is open.
export const ENV_PICTURE_W = 256;
export const ENV_PICTURE_H = 128;
export const ENV_PICTURE_FRAG = `${GROUND_COMMON}
uniform vec3 uEnvPicture;              // size, and the overlay's mip at that size
layout(location = 0) out vec4 o0;

void main() {
    vec2 uv = gl_FragCoord.xy / uEnvPicture.xy;
    float th = (1.0 - uv.y) * PI, ph = (uv.x - 0.5) * TAU;
    vec3 dEnv = vec3(cos(ph) * sin(th), cos(th), sin(ph) * sin(th));
    g_envConeAngle = PI / uEnvPicture.y;
    vec3 L = envSampleCore(dEnv * uEnvRotationMatrix, 0.0, false);
    g_envConeAngle = 0.0;
    if (uEnvOverlayOn > 0.5) {
        vec4 ov = textureLod(uEnvOverlay, uv, uEnvPicture.z);
        L = L * (1.0 - ov.a) + ov.rgb;
    }
    o0 = vec4(L, 1.0);
}
`;

// BACKDROP: one output pixel's ray (the main shader's camera, unjittered: CAMERA_PROJECTION_GLSL),
// the environment along it at the pixel's footprint: the Ground (its image filtered to the pixel),
// the Sky and its clouds over the pixel's span of elevation, the Sun lights anti-aliased to it
// (Edge Softness and the footprint widen an edge together), and the stars. The camera blur widens
// the footprint by its sky softening (main.ts until Stage G: a mip of the 1024-wide sky, 2^(skyBlur
// 10) texels of 2 pi / 1024); the lens's own jitter is the main shader's lookup (main.ts backdropAt).
export const ENV_BACKDROP_FRAG = `${COMMON}
${CAMERA_PROJECTION_GLSL}
uniform vec4 uBdRect;                  // this pass's rect of the full output, pixels: origin, size
uniform float uBdScale;                // stored = value / scale (half floats)
uniform sampler2D uMoonTex;            // the Moon's colour map (sRGB), once loaded
uniform float uMoonTexOn;
uniform float uMoonTexNorm;            // 1 / the map's mean luminance (linear)

layout(location = 0) out vec4 o0;

// A Moon as the camera sees it, relative to a full disc of even brightness: its colour map on the
// near side (the map's centre longitude at the disc's centre, north along its height axis, so Roll
// turns it), a crisp limb, lit by its phase (uSnMoon: Lommel-Seeliger, so a full Moon is evenly
// bright to the limb as the real one is) with a slightly soft terminator, and faint earthshine on
// the dark part (1% of the lit side's brightness).
// @assumption the terminator's softness and the earthshine are tuned by eye.
vec3 moonSeen(int k, vec3 v, float aa) {
    vec3 d = uSnDir[k];
    float c = dot(v, d);
    if (c <= 0.0) return vec3(0.0);
    vec4 sh = uSnShape[k];
    float R = sh.y;
    vec3 t = uSnSide[k], b = uSnUp[k];
    vec2 pl = vec2(dot(v, t), dot(v, b)) / c;
    float rt = length(pl), ang = atan(rt);
    float m = sunEdge(ang - R, sh.w * R, aa);
    if (m <= 0.0) return vec3(0.0);
    float rho = min(1.0, ang / R), mu = sqrt(1.0 - rho * rho);
    vec3 nl = vec3(rt > 0.0 ? pl / rt * rho : vec2(0.0), mu);     // x right, y up, z toward the viewer
    vec4 L = uSnMoon[k];
    float cosI = L.w > 0.5 ? dot(nl.x * t + nl.y * b - mu * d, L.xyz) : mu;
    // mu's floor is its value half a footprint in from the limb: Lommel-Seeliger's cosI / (cosI + mu)
    // is 1 on the limb however faint the light, so a crescent's horns otherwise break into bright
    // specks along its outermost pixels.
    float muMin = sqrt(clamp(aa / max(R, 1.0e-6), 1.0e-6, 1.0));
    float lit = cosI > 0.0 ? 2.0 * cosI / (cosI + max(mu, muMin)) * smoothstep(0.0, 0.04, cosI) : 0.0;
    float earth = 0.01 * (1.0 - smoothstep(0.0, 0.04, cosI));
    vec2 uv = vec2(0.5 + atan(nl.x, nl.z) / TAU, 0.5 + asin(clamp(nl.y, -1.0, 1.0)) / PI);
    float lod = log2(max(aa, 1.0e-7) / max(R * PI / 512.0, 1.0e-9));
    vec3 tex = pow(textureLod(uMoonTex, uv, max(lod, 0.0)).rgb, vec3(2.2)) * uMoonTexNorm;
    return tex * (m * (lit + earth));
}

// The Sun lights seen along v (environment frame) at a footprint aa: each one's light x its cloud
// transmittance over its total, x its shape anti-aliased to the footprint (a Sun flattened near the
// horizon, info.w; a Moon textured, its flat full disc's radiance 2/3 of its Lambert total's).
vec3 sunsSeen(vec3 v, float aa) {
    vec3 sum = vec3(0.0);
    for (int k = 0; k < uSnCount; k++) {
        vec4 info = uSnInfo[k];
        if (dot(v, uSnDir[k]) < cos(min(info.z + 4.0 * aa, PI))) continue;
        vec2 tc = texelFetch(uEnvConst, ivec2(k, 1), 0).xy;
        if (!(tc.x > 0.0)) continue;
        vec3 E = uSnE[k] * (tc.y / tc.x);
        if (int(uSnShape[k].x + 0.5) == 1 && uMoonTexOn > 0.5) sum += E * moonSeen(k, v, aa) * (2.0 / 3.0);
        else sum += E * sunShapeAt(k, v, aa, info.w).x;
    }
    return sum;
}

void main() {
    vec2 ndc = (uBdRect.xy + gl_FragCoord.xy) / uFullOutputResolution * 2.0 - 1.0;
    vec2 dn = 2.0 / uFullOutputResolution;
    vec3 ro;
    vec3 rd = cameraRayDir(ndc, ro);
    float pix = max(length(cameraRayDir(ndc + vec2(dn.x, 0.0), ro) - rd), length(cameraRayDir(ndc + vec2(0.0, dn.y), ro) - rd));
    pix = max(pix, 1.0e-5);
    float skyBlur = min(0.85, pow(uDOFStrength, 0.25) * 0.9);
    float blurA = skyBlur > 0.0 ? exp2(skyBlur * 10.0) * (TAU / 1024.0) : 0.0;
    float fp = sqrt(pix * pix + blurA * blurA);

    g_envConeAngle = pix;
    vec3 ground = envSampleCore(rd, skyBlur, true);
    g_envConeAngle = 0.0;

    vec3 d = uEnvRotationMatrix * rd;
    float e = asin(clamp(d.y, -1.0, 1.0)) / SKY_RAD, fpd = fp / SKY_RAD;
    float hl = length(d.xz);
    vec2 h = hl > 1.0e-9 ? d.xz / hl : vec2(1.0, 0.0);
    vec4 sky = vec4(0.0);
    float opacity = 0.0;
    if (uSkOn > 0.5) {
        float top = e + 0.5 * fpd, bottom = e - 0.5 * fpd;
        vec2 sp = skySpan(top, bottom);
        if (sp.x > 0.0) {
            vec3 ds = skyDirAt(sp.y, h);
            float az = fp / max(cos(max(0.0, skyAbove(sp.y)) * SKY_RAD), 1.0e-3);
            sky = vec4(cloudsOver(skyClear(ds, sp.y, h) * sp.x, ds, sp.y, h, sp.x, top, max(bottom, uSkLine), az, opacity), sp.x);
        }
    }
    vec3 col = (ground * (1.0 - sky.a) + sky.rgb) * uEnvBackgroundStrength;
    col += sunsSeen(d, fp) * uEnvVisible;
    col += envStars(rd, sky.a * (1.0 - opacity)) * uEnvBackgroundStrength;
    o0 = vec4(col / uBdScale, 1.0);
}
`;
