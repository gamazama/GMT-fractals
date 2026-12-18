

export const LIGHTING_ENV = `
// ------------------------------------------------------------------
// ENVIRONMENT MAP
// ------------------------------------------------------------------

// Direction of the procedural sky's sun. Single source of truth — the
// procedural branch of GetEnvMap and the path tracer's analytic sun NEE
// (sampleProceduralEnv) both read it, so they can't drift. @see docs/adr/0070
vec3 proceduralSunDir() { return normalize(vec3(1.0, 4.0, 2.0)); }

// 4-tap bicubic B-spline sample of a sky texture's BASE level (Sigg & Hadwiger
// GPU Gems 2 formulation — four bilinear taps reconstruct the 16-texel cubic).
// For MAGNIFIED low-res equirect skies (a 1k map across a full viewport),
// plain bilinear shows diamond-shaped texel artifacts; the B-spline smooths
// them into clean gradients. Only used in the near-base regime (lod < 1) —
// mip-blurred lookups stay single-tap trilinear.
//
// NOTE the gate  lod < 1  is  roughness * uEnvMaxMip < 1  — a ROUGHNESS test,
// not a magnification test; it carries no pixel footprint. So it also fires on
// every near-mirror reflection (roughness < ~0.08-0.1), which is the maximally
// MINIFIED case, not the magnified one this filter was written for. Harmless
// only because the taps below are explicit-LOD. @see docs/adr/0072 (update
// 2026-08-31) and docs/adr/0069 (the minification term still missing).
// One master for every sky texture: the image, and the environment overlay (Sky, suns).
vec4 sampleTexBicubic(sampler2D tex, vec2 uv) {
    vec2 ts = vec2(textureSize(tex, 0));
    vec2 coord = uv * ts - 0.5;
    vec2 ix = floor(coord);
    vec2 f = coord - ix;
    vec2 f2 = f * f;
    vec2 f3 = f2 * f;
    vec2 w0 = (-f3 + 3.0 * f2 - 3.0 * f + 1.0) / 6.0;
    vec2 w1 = (3.0 * f3 - 6.0 * f2 + 4.0) / 6.0;
    vec2 w2 = (-3.0 * f3 + 3.0 * f2 + 3.0 * f + 1.0) / 6.0;
    vec2 w3 = f3 / 6.0;
    vec2 g0 = w0 + w1;
    vec2 g1 = w2 + w3;
    // Each tap lands between two texels so the hardware bilinear does the
    // inner interpolation; +0.5 centres on texels. Horizontal wrap comes from
    // the sampler (wrapS = Repeat on env textures — the equirect seam).
    //
    // c0/c1 are DELIBERATELY DISCONTINUOUS in uv: at every base-texel boundary
    // both jump by +0.8 texels while coord moves ~0 (w1/g0 steps 1.0 -> 0.8 as
    // ix advances). The B-spline RESULT stays continuous because g0/g1 step
    // compensatingly — but a derivative taken from these COORDINATES does not.
    // Hence textureLod below, never texture(): an implicit-LOD fetch hands the
    // hardware that 0.8-texel saw-tooth as its minification estimate, which on
    // a mirror is ~2.4 mips of LOD noise quantised to 2x2 quads — the hard
    // stair-stepped reflection edges reported 2026-08-31.
    // @invariant the four taps request LOD 0 explicitly — proven by:
    //   npm run test:env-sampling  ("bicubic taps carry an explicit LOD")
    vec2 c0 = (ix - 1.0 + w1 / g0 + 0.5) / ts;
    vec2 c1 = (ix + 1.0 + w3 / g1 + 0.5) / ts;
    return textureLod(tex, vec2(c0.x, c0.y), 0.0) * (g0.x * g0.y)
         + textureLod(tex, vec2(c1.x, c0.y), 0.0) * (g1.x * g0.y)
         + textureLod(tex, vec2(c0.x, c1.y), 0.0) * (g0.x * g1.y)
         + textureLod(tex, vec2(c1.x, c1.y), 0.0) * (g1.x * g1.y);
}

vec3 sampleEnvBicubic(vec2 uv) { return sampleTexBicubic(uEnvMapTexture, uv).rgb; }

// Single-site image-path sample. Every GetEnvMap-body instance fxc inlines used
// to carry TWO copies of the bicubic mix (both uEnvAvgColor branches) — at ~14
// transitive instances in a raymarched build that was ~2.5s of cold compile
// (measured 2026-07-10, §2.6.2). One call site here emits the bicubic once per
// instance; baseFilter is CONSTANT at every caller, so fxc DCEs the bicubic
// entirely out of instances that pass false (the fog chain — fogRadiance samples
// at lod ≥ 1 on any real map, the magnification branch was dead there anyway).
vec3 envImageSample(vec2 uv, float lod, bool baseFilter) {
    if (baseFilter && lod < 1.0) {
        // Near-base (magnification) regime: bicubic-smooth the base level
        // and blend into the mip chain by lod 1 (continuous hand-off).
        return mix(sampleEnvBicubic(uv), textureLod(uEnvMapTexture, uv, 1.0).rgb, max(lod, 0.0));
    }
    return textureLod(uEnvMapTexture, uv, max(lod, 0.0)).rgb;
}

// Angular footprint (radians) of the ray cone currently being sampled. Set by
// the reflection block before its env samples and reset to 0 after. Zero means
// "no footprint information available" and the LOD falls back to the roughness
// term alone — the behaviour every caller had before 2026-09-01.
//
// A global rather than a parameter because sampleMiss is GENERATED in
// ShaderBuilder.buildMissHandler and reached through sampleMissEnvPre: a
// parameter would churn three signatures across two files plus the builder, and
// sampleMiss is the DOMINANT env sample for a mirror. Same pattern, same file
// family, as g_missSelfFogCover. @see docs/adr/0069 (update 2026-09-01)
float g_envConeAngle = 0.0;

// Mip demanded by an angular cone on the equirectangular map. A cone of
// half-angle a spans a/(2*PI*sinT) of the u axis and a/PI of the v axis; the
// wider of the two, measured in TEXELS, is the minification factor, and log2 of
// it is the mip that filters it. sinT is the horizontal circle radius —
// longitude compresses toward the poles, so the same angle covers more u there.
// Floored at 0.05 so the pole singularity cannot demand the whole chain, and the
// texel span floored at 1 so magnification never returns a negative mip.
float envConeLodAt(vec2 ts, vec3 dir, float coneAngle) {
    if (coneAngle <= 0.0) return 0.0;
    float sinT = max(sqrt(max(0.0, 1.0 - dir.y * dir.y)), 0.05);
    float du = coneAngle * INV_TAU / sinT * ts.x;
    float dv = coneAngle * INV_PI * ts.y;
    return log2(max(max(du, dv), 1.0));
}
float envConeLod(vec3 dir, float coneAngle) { return envConeLodAt(vec2(textureSize(uEnvMapTexture, 0)), dir, coneAngle); }

// ENV OVERLAY (ADR-0144): a texture laid over the ground in the environment's frame, read like the
// sky image (equirect, mipmapped, the bicubic base filter near LOD 0). Two of them, both drawn
// by the environment's own GPU pass (MaterialController, grep ENV OVERLAY): uEnvOverlay is the Sky (rgb
// premultiplied, a = how much of the ground it covers: 1 above the horizon), uEnvSuns the Sun
// lights (path tracing only; Direct lights them as directional lights). dirEnv is already in the
// environment's frame. lod comes back for the caller's rough-end blend.
vec4 envOverlayTex(sampler2D tex, vec3 dirEnv, float roughness, bool baseFilter, out float lod) {
    vec2 uv = vec2(atan(dirEnv.z, dirEnv.x) * INV_TAU + 0.5, 1.0 - acos(clamp(dirEnv.y, -1.0, 1.0)) * INV_PI);
    lod = max(roughness * uEnvOverlayMaxMip, envConeLodAt(vec2(textureSize(tex, 0)), dirEnv, g_envConeAngle));
    if (baseFilter && lod < 1.0) return mix(sampleTexBicubic(tex, uv), textureLod(tex, uv, 1.0), max(lod, 0.0));
    return textureLod(tex, uv, max(lod, 0.0));
}

// Core env sample — shared by GetEnvMap (baseFilter on) and fogRadiance
// (baseFilter off). Callers MUST pass a constant baseFilter so fxc can DCE.
vec3 envSampleCore(vec3 dir, float roughness, bool baseFilter) {
    // 1. Into the environment's frame: its Rotation is a full orientation (a fractal has no
    //    down), world -> environment, identity at Rotation 0 (UniformManager, grep envFrame).
    dir = uEnvRotationMatrix * dir;

    vec3 col; // The GROUND layer (materials.envSource), then the Sky over it (ADR-0144)

    if (uEnvSource > 1.5) {
        // Path 0: SOLID (uEnvSource 2) — a flat colour (uFogColorLinear, the shared Sky/Fog
        // colour, ADR-0098). Constant in every direction, so it also acts as a uniform dome
        // light, appears in reflections, and feeds fogRadiance.
        col = uFogColorLinear;
    }
    else if (uEnvSource > 0.5) {
        // Path 1: Gradient Texture
        float t = dir.y * 0.5 + 0.5;
        col = textureLod(uEnvGradient, vec2(t, 0.5), 0.0).rgb;   // no mips: an explicit LOD costs nothing and keeps fxc off derivatives in loops
    }
    else if (uUseEnvMap > 0.5) {
        // Path 2: EnvMap Texture (Flattened else-if for compiler safety)
        // Equirectangular projection: longitude → [0,1], latitude → [0,1]
        vec2 uv = vec2(atan(dir.z, dir.x) * INV_TAU + 0.5, 1.0 - acos(dir.y) * INV_PI);
        // Roughness blur via an ABSOLUTE LOD (textureLod), not a LOD bias.
        // texture(uv, bias) clamps the bias to GL_MAX_TEXTURE_LOD_BIAS (often
        // 2.0 on ANGLE/D3D11), so rough reflections could never blur past ~2
        // mips and stayed sharp. textureLod selects the mip directly.
        //
        // A box-filtered equirectangular mip chain collapses to a pole-biased,
        // often-dark GLOBAL average at its smallest mips. So toward the rough
        // end we blend to the solid-angle-CORRECT average (uEnvAvgColor, sinθ-
        // weighted on env load) instead of those degenerate mips — energy-honest
        // and direction-independent where the lobe is near-hemispherical. The
        // sentinel uEnvAvgColor.r < 0 (pixel extraction failed) falls back to
        // capping the LOD short of the bad mips. @see docs/adr/0069
        if (uEnvAvgColor.r >= 0.0) {
            // max(), not +: roughness blur and minification are both statements
            // about how wide the filter must be, and the wider one wins. ADR-0069
            // supplied only the roughness half; g_envConeAngle supplies the other.
            float lod = max(roughness * uEnvMaxMip, envConeLod(dir, g_envConeAngle));
            col = envImageSample(uv, lod, baseFilter);
            float avgMix = smoothstep(uEnvMaxMip - 4.0, uEnvMaxMip, lod);
            col = mix(col, uEnvAvgColor, avgMix);
        } else {
            col = envImageSample(uv, max(roughness * max(0.0, uEnvMaxMip - 4.0), envConeLod(dir, g_envConeAngle)), baseFilter);
        }

        // Apply Color Profile (Linear/ACES)
        col = applyTextureProfile(col, uEnvMapColorSpace);
    }
    else {
        // Path 3: Procedural Sky — simple gradient + sun glint + rim fill
        float y = dir.y * 0.5 + 0.5;  // Remap vertical direction [-1,1] → [0,1]
        vec3 skyBase = mix(vec3(0.02, 0.02, 0.05), vec3(0.15, 0.15, 0.25), y);  // Dark navy horizon → lighter zenith
        vec3 sky = mix(skyBase, vec3(0.1), roughness * 0.5);  // Desaturate with roughness (blurry reflections see averaged sky)

        // Sun: sharp specular highlight, blurs with roughness
        float specPower = mix(100.0, 0.5, roughness * roughness);  // Sharp (100) for mirrors, soft (0.5) for rough
        float rimPower = mix(10.0, 1.0, roughness);  // Rim falloff exponent

        vec3 sunDir = proceduralSunDir();  // Fixed upper-right sun position
        float sunDot = max(0.0, dot(dir, sunDir));
        float light = pow(sunDot, specPower);

        // Counter-light rim fill — prevents pure black on shadow side
        vec3 rimDir = normalize(vec3(-1.0, 1.0, -1.0));
        float rimDot = max(0.0, dot(dir, rimDir));
        float rim = pow(rimDot, rimPower) * 0.5;

        float brightness = mix(1.0, 0.3, roughness);  // Rough surfaces see dimmer sky overall
        col = sky + vec3(1.0) * light * 0.8 * brightness + vec3(0.8, 0.9, 1.0) * rim * brightness;
    }

    // Lit ground (materials.groundLit): its colour is a reflectance, lit by the suns and the Sky on
    // a level surface, uGroundLight = E / pi from the bake (MaterialController, grep GROUND LIGHT);
    // exactly (1, 1, 1) while Lit is off.
    col *= uGroundLight;

    // 2. The Sky over the ground (ADR-0144): ground · (1 - a) + sky. Toward the rough end the
    //    overlay blends, as the image does (ADR-0069), to the solid-angle average of the whole
    //    composite with a = 1, so a fully rough lookup reads ground and Sky together. Left out of
    //    the environment's own programs (ENV_GROUND_ONLY, chunks/envPasses.ts): the Sky is what
    //    they draw.
#ifndef ENV_GROUND_ONLY
    if (uEnvOverlayOn > 0.5) {
        float ovLod;
        vec4 ov = envOverlayTex(uEnvOverlay, dir, roughness, baseFilter, ovLod);
        ov = mix(ov, vec4(uEnvOverlayAvg, 1.0), smoothstep(uEnvOverlayMaxMip - 4.0, uEnvOverlayMaxMip, ovLod));
        col = col * (1.0 - ov.a) + ov.rgb;
    }
#endif

    return col;
}

vec3 GetEnvMap(vec3 dir, float roughness) {
    return envSampleCore(dir, roughness, true);
}

// The environment as a LIGHT (ADR-0144): ground and Sky scaled by envScale (Strength, or the
// backdrop scale for a camera ray), plus the Sun lights scaled by sunScale — suns are lights, so
// Strength does not dim them, and a camera ray sees them at Visible (features/envLevels.ts).
// They are in the environment only in path tracing: Direct mode lights each Sun as a
// directional light and draws no disc (UniformManager, grep SUN LIGHTS).
vec3 envLight(vec3 dir, float roughness, float envScale, float sunScale) {
    vec3 col = GetEnvMap(dir, roughness) * envScale;
#ifdef RENDER_MODE_PATHTRACING
    if (uEnvSunsOn > 0.5) {
        float sunLod;
        col += envOverlayTex(uEnvSuns, uEnvRotationMatrix * dir, roughness, true, sunLod).rgb * (uEnvSunsScale * sunScale);
    }
#endif
    return col;
}

// STARS (Stage E): a starfield drawn per pixel on the camera ray's backdrop only (main.ts), never in
// reflections or lighting: their light is negligible, and a baked texel (0.35 deg) would make them
// blobs. In the environment's frame, so Rotation turns them. The sphere is an equi-angular cube
// grid, STAR_CELLS cells along each face's edge (~1 deg); a cell holds at most one star, jittered
// inside it away from its edges, its brightness from a realistic count (N(<m) ~ 10^(0.5 m): many
// faint, few bright), its colour a blackbody between 3000 K and 12000 K (more white-blue than red).
// Each is a gaussian about one OUTPUT pixel wide (the pixel's angle from the FOV and the full
// output's height), so stars stay points at any render size, and the accumulation's sub-pixel
// jitter averages to a smooth point. Past STAR_SIGMA_MAX (a coarse pixel) the gaussian stops
// growing and keeps its energy, so it never reaches past its cell.
// Seen as far as the sky is dark (uEnvNight, set by the bake: MaterialController, grep NIGHT), the
// Sky covers the direction (the overlay's alpha: none below the Horizon line, so the Ground hides
// them) and the clouds let it through (uEnvCloudAlpha: the suns texture's alpha). Stars
// (materials.skyStars) scales them.
// Zero work while either is 0 (all of daytime); none in an orthographic view (one direction).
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

vec3 envStars(vec3 rdWorld) {
    if (uSkyStars * uEnvNight <= 0.0 || (uCamType > 0.5 && uCamType < 1.5)) return vec3(0.0);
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
    // Seen where the Sky covers and the clouds are clear.
    vec2 uv = vec2(atan(d.z, d.x) * INV_TAU + 0.5, 1.0 - acos(clamp(d.y, -1.0, 1.0)) * INV_PI);
    float seen = textureLod(uEnvOverlay, uv, 0.0).a * (1.0 - textureLod(uEnvCloudAlpha, uv, 0.0).a);
    return col * (flux * g * keep * STAR_PEAK * uSkyStars * uEnvNight * seen);
}

// In-scattered fog radiance for a ray direction (ADR-0097; semantics inverted
// per ADR-0097 update #4). Physically the fog IS the atmosphere lit by the sky,
// so BY DEFAULT it tracks a heavily blurred env sample per direction — aerial
// perspective: fog brightens toward the bright side of the sky, and for a
// SOLID sky it is exactly the Sky colour. uFogTint ("Fog Tint") blends toward
// the custom flat Fog Color instead (1 = fully custom — the pre-inversion
// legacy look; migration v6 pins old scenes there).
//
// DELIBERATELY NOT scaled by uEnvStrength: the fog follows the VISIBLE sky
// definition, not the env-light strength — a sunset backdrop with the dome
// light at 0 (already an artistic decouple) should still be matchable by the
// fog. The HDR knee below bounds the brightness either way.
//
// NOT roughness 1.0: for image env maps GetEnvMap's terminal LOD blends to the
// direction-INDEPENDENT solid-angle average (ADR-0069 avgMix window, the last
// 4 mips) — per-direction fog would come out one flat grey. Sample at the
// blurriest mip BELOW that window instead (lod = uEnvMaxMip - 4, i.e.
// roughness = 1 - 4/uEnvMaxMip): maximally soft but still directional.
// Gradient/procedural env paths ignore the exact value and stay directional.
vec3 fogRadiance(vec3 dir) {
    if (uFogTint > 0.999) return uFogColorLinear;
    float fogRough = clamp(1.0 - 4.0 / max(uEnvMaxMip, 5.0), 0.5, 1.0);
    // baseFilter=false: at fogRough ≥ 0.5 the lod<1 magnification branch is dead
    // at runtime — passing the constant lets fxc DCE the bicubic out of every
    // fogRadiance inline (~8 instances in a raymarched build, §2.6.2).
    vec3 envFog = envSampleCore(dir, fogRough, false);
    // HDR soft knee: even blurred, a bright HDR sun region can carry luminance
    // 10-50+, and fog radiance multiplies into EVERY fogged term (ambient, env,
    // post fog) — the scene blew out with only a little tint (owner repro).
    // Pass luminance <= 1 through untouched and compress the excess toward an
    // asymptote of 2 (the clampReflLum curve with t = 1): fog is scattered
    // AMBIENT light, never a sun-disc-bright emitter.
    float l = dot(envFog, vec3(0.2126, 0.7152, 0.0722));
    if (l > 1.0) envFog *= (2.0 - exp(-(l - 1.0))) / l;
    return mix(envFog, uFogColorLinear, uFogTint);
}

`;
