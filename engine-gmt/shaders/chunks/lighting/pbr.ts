
// Shared light loop infrastructure (shadows, attenuation, light types).
// Each BRDF variant gets its own complete function to avoid dead-code overhead.
// stochasticShadows: compile-time gate — when false, the stochastic jitter block
// is stripped entirely (no uAreaLights reference, no jitter ALU). When true, the
// jitter is compiled in behind a RUNTIME `if (uAreaLights > 0.5)` branch that only
// perturbs the shadow-ray direction ahead of a SINGLE GetSoftShadow march (hard =
// soft with high k). Because there is structurally one march, ANGLE has nothing to
// predicate — FPS is identical when the toggle is off, and flipping `areaLights`
// needs no recompile. This SUPERSEDES the earlier areaLightsActive compile-gate,
// which emitted two separate marches (GetSoftShadow + GetHardShadow) and forced a
// recompile on toggle to dodge the predication it feared.

// extraInvariants: more per-pixel invariants for one variant, appended to the prelude.
// Empty by default, so the other variants' source is unchanged by its existence.
const getLoopOpen = (stochasticShadows: boolean, extraInvariants = '') => `
vec3 calculatePBRContribution(vec3 p, vec3 n, vec3 v, vec3 albedo, float roughness, float metallic, float stochasticSeed, bool calcShadows) {
    vec3 Lo = vec3(0.0);

    // --- Zoom-aware shadow precision (@see shadows.ts + docs/adr/0093) ---
    // surfEps replicates the primary march's finalEps at this hit: cone-traced
    // pixel footprint at p's camera distance (p is camera-local, so length(p)
    // IS the camera distance), floored by float precision. epsRateBase is the
    // footprint growth per world unit of view depth — each light's shadow ray
    // scales it by dot(shadowDir, viewDir) (MB3D's ZZ2, CalcHardShadow.pas:374)
    // so shadow resolution tracks primary resolution at every zoom level.
    float cameraDist = max(1.0e-12, length(p));
    vec3  viewDirN = p / cameraDist;
    float distFromFractalOrigin = length(p + uCameraPosition + uSceneOffsetLow + uSceneOffsetHigh);
    float floatLimit = max(1.0e-20, distFromFractalOrigin * PRECISION_RATIO_HIGH);
    bool  orthoCam = uCamType > 0.5 && uCamType < 1.5;
    float epsPerDist = uPixelSizeBase * (uPixelThreshold / (uDetail / uInternalScale));
    float surfEps = max(orthoCam ? epsPerDist : epsPerDist * cameraDist, floatLimit);
    float epsRateBase = orthoCam ? 0.0 : epsPerDist;

    // Shadow-acne bias in footprint units. The old ABSOLUTE bias (default
    // 0.002 world units) pushed the ray origin past all visible geometry at
    // high zoom — one of the two reasons shadows vanished when zoomed in.
    // uShadowBias keeps its stored scale: legacy default 0.002 maps to ~1
    // footprint of extra bias (×500), slider max 1.0 → 500 footprints.
    float biasAmount = surfEps * (2.0 + uShadowBias * 500.0);
    vec3 shadowRo = p + n * biasAmount;

    // BRDF invariants — depend only on roughness/metallic/albedo/n/v, NOT on
    // per-light direction. Computing them once here saves N-1 redundant
    // recomputes per pixel on a multi-light scene (3 lights at default ⇒ 2x
    // savings on these ops). Audit Tier 1 lighting #1.
    float roughnessSq = roughness * roughness;
    vec3  specularTint = mix(vec3(1.0), albedo, metallic);   // Blinn-Phong tint
    vec3  diffuseTerm  = (1.0 - metallic) * albedo * uDiffuse * (1.0 / PI);
    vec3  F0           = mix(vec3(0.04), albedo, metallic);  // Cook-Torrance base
    float NdotV        = max(0.001, dot(n, v));              // view-dep, light-indep
    float ggxA2        = roughnessSq * roughnessSq;
    float ggxKG        = roughnessSq * 0.5;
    float ggxG1V       = NdotV / (NdotV * (1.0 - ggxKG) + ggxKG);
    // Blinn-Phong specular normalisation: shininess + (shininess+2)/(8π)
    float bpShininess  = max(2.0, 2.0 / (roughnessSq + 0.001) - 2.0);
    float bpSpecNorm   = (bpShininess + 2.0) * (1.0 / (8.0 * PI));
${extraInvariants}
    // COMPILER OPTIMIZATION: Prevent unrolling of light loop
    int lightCount = uLightCount;

    for (int i = 0; i < MAX_LIGHTS; i++) {
        if (i >= lightCount) break;

        float intensity = uLightIntensity[i];
        if (intensity < 0.01) continue;

        float type = uLightType[i];
        // type 1 = Directional, type 2 = Sphere area (Direct mode treats Sphere
        // as a Point at the sphere center — physical area integration requires
        // the path tracer; see ptAreaLights compile gate).
        bool isDirectional = type > 0.5 && type < 1.5;

        vec3 lVec = isDirectional ? uLightDir[i] : (uLightPos[i] - p);

        // Cheap backface bail: dot sign survives un-normalized, so we can
        // skip backside lights BEFORE the length/divide. Saves a sqrt + div
        // for ~half of pixels in typical scenes (audit T1 lighting #7).
        if (dot(n, lVec) <= 0.0) continue;

        float distToLight;
        vec3 l;
        if (isDirectional) {
             distToLight = DIR_LIGHT_DIST;  // Directional: treat as infinitely far (> BOUNDING_RADIUS)
             l = normalize(lVec);
        } else {
             distToLight = length(lVec);
             if (distToLight < 0.0001) continue;  // Skip degenerate (light inside surface)
             l = lVec / distToLight;
        }

        float NdotL = max(0.0, dot(n, l));
        if (NdotL <= 0.0) continue;

        float shadow = 1.0;
        if (calcShadows && uShadows > 0.5 && uLightShadows[i] > 0.5) {
            vec3 shadowL = l;
            float shadowDist = distToLight;
            // A Sun light is a directional light with a size: its penumbra comes from its angular
            // half-width, whose tangent UniformManager packs in uLightRadius (grep SUN LIGHTS; 0 for
            // a plain Directional light, which keeps the global Hardness).
            float shK = (isDirectional && uLightRadius[i] > 0.0) ? 2.0 / uLightRadius[i] : uShadowSoftness;
${stochasticShadows ? `
            // Stochastic jitter (runtime toggle uAreaLights — no recompile).
            // Perturb the shadow ray within the light's disc and march
            // near-binary (high shK); the soft penumbra emerges from
            // accumulating jittered samples across frames. Only this cheap ALU
            // is conditional — there is a SINGLE GetSoftShadow march either way,
            // so fxc has nothing to predicate and FPS is unchanged when off.
            if (uAreaLights > 0.5) {
                float samplingSeed = fract(stochasticSeed + float(i) * 1.618);
                vec3 ju, jv;
                buildTangentBasis(l, ju, jv);
                float r_jitter = sqrt(samplingSeed);
                float theta = samplingSeed * TAU * 1.618033;
                float spread = 2.0 / max(shK, 0.1);
                vec3 offset = (ju * cos(theta) + jv * sin(theta)) * r_jitter * spread;
                shadowL = normalize(l + offset);
                if (!isDirectional) {
                    vec3 jitteredTarget = uLightPos[i] + offset * distToLight;
                    vec3 jVec = jitteredTarget - p;
                    shadowDist = length(jVec);
                    // Floor the divisor: a high-softness jitter can land the
                    // target on the surface point (shadowDist→0) → NaN that the
                    // accumulator never clears. Mirrors the PT path's guard.
                    shadowL = jVec / max(1.0e-5, shadowDist);
                }
                shK = 2000.0;
            }
` : ``}
            // Signed view-depth growth for THIS ray (after any stochastic
            // re-aim of shadowL above): rays receding from the camera get a
            // coarsening threshold, rays approaching get a finer one.
            float epsRate = epsRateBase * dot(shadowL, viewDirN);
            float s = GetSoftShadow(shadowRo, shadowL, shK, shadowDist, stochasticSeed, surfEps, epsRate);
            shadow = mix(1.0, s, uShadowIntensity);
        }

        // Branchless attenuation: CPU packs coefficients into uLightFalloff (d² term) and uLightFalloffType (d term)
        // Quadratic: (k, 0) → 1/(1+k·d²)   Linear: (0, k) → 1/(1+k·d)   InvSq: (k_from_range, 0)
        float att = 1.0;
        if (!isDirectional && (uLightFalloff[i] + uLightFalloffType[i]) > 0.001) {
            float d2 = distToLight * distToLight;
            att = 1.0 / (1.0 + uLightFalloff[i] * d2 + uLightFalloffType[i] * distToLight);
        }

        vec3 radiance = uLightColor[i] * intensity * att * shadow;
`;

const LOOP_CLOSE = `
    }

    return Lo;
}
`;

// Simple Blinn-Phong (fast compile, good visual quality)
export const getLightingPBRSimple = (stochasticShadows: boolean) => `
// ------------------------------------------------------------------
// PBR HELPERS (Blinn-Phong)
// ------------------------------------------------------------------
${getLoopOpen(stochasticShadows)}
        // Blinn-Phong specular — uses hoisted bpShininess / bpSpecNorm /
        // specularTint / diffuseTerm from the prelude (per-pixel invariants).
        vec3 h = normalize(l + v);
        float NdotH = max(0.0, dot(n, h));
        float spec = pow(NdotH, bpShininess) * bpSpecNorm;
        vec3 specular = specularTint * spec;

        Lo += (diffuseTerm + specular * uSpecular) * radiance * NdotL;
${LOOP_CLOSE}
`;

// Full Cook-Torrance (GGX + Smith-GGX + Schlick — slower compile)
export const getLightingPBRFull = (stochasticShadows: boolean) => `
// ------------------------------------------------------------------
// PBR HELPERS (Cook-Torrance GGX)
// ------------------------------------------------------------------
${getLoopOpen(stochasticShadows, `
    // The GGX lobe's energy (shared.ts ggxLobeEnergy) and exact Smith masking on the view side.
    vec3 ggxMsComp, ggxSpecAlbedo;
    ggxLobeEnergy(F0, NdotV, roughness, ggxMsComp, ggxSpecAlbedo);
    float ggxG1Vx = ggxSmithG1(NdotV, roughnessSq);`)}
        // F0 / NdotV / ggxA2 / ggxKG / ggxG1V are hoisted in the prelude.
        vec3 h = normalize(l + v);
        float HdotV = max(0.0, dot(h, v));
        float NdotH = max(0.0, dot(n, h));

        // Fresnel (Schlick)
        vec3 F = fresnelSchlick(HdotV, F0);

        // Distribution (GGX / Trowbridge-Reitz)
        float denom = NdotH * NdotH * (ggxA2 - 1.0) + 1.0;
        float D = ggxA2 / (PI * denom * denom + GGX_EPSILON);

        // Geometry: exact Smith G1 per side (ggxSmithG1, the lobe the energy table was
        // measured with; Schlick's k = a/2 form until 2026-12-17).
        float G = ggxG1Vx * ggxSmithG1(NdotL, roughnessSq);

        // Cook-Torrance specular BRDF, with the light the single-scattering lobe loses put
        // back (ggxMsComp: rough metals were darker than path traced, ADR-0139 update).
        vec3 specular = (D * F * G) / (4.0 * NdotV * NdotL + GGX_EPSILON) * ggxMsComp;

        // Energy Conservation
        vec3 kS = F;
        vec3 kD = (vec3(1.0) - kS) * (1.0 - metallic);

        Lo += (kD * albedo * uDiffuse / PI + specular * uSpecular) * radiance * NdotL;
${LOOP_CLOSE}
`;

// Fresnel-weighted Blinn-Phong — the Fast lighting tier's model (specularModel 2).
// Cook-Torrance's look at the legacy Blinn-Phong's cost: the highlight is tinted by
// F0 (the Fresnel reflectance at normal incidence, as Cook-Torrance's is) and the
// diffuse by 1 - F0, on a Blinn-Phong lobe whose exponent, 2/a² - 2, gives it GGX's
// peak (the legacy model's 2/a - 2 is a far wider lobe).
//
// @assumption The light loop below must stay free of surface colour (albedo, F0): that is
// what makes this model as cheap as the legacy one. Nothing goes red if it is broken — the
// picture is identical either way and the cost is a frame time, measured by hand with
// debug/scratch/spec-bisect.mts (git-ignored; the method is in the ADR's update block).
//
// THE SHAPE IS LOAD-BEARING. Measured 2026-10-13 on the default Mandelbulb (RTX 5070 Ti,
// ANGLE d3d11, 1280x720, GPU timer queries), while moving:
//   - the F0 tint and the exponent cost nothing over the legacy model;
//   - weighting the diffuse by anything that depends on the albedo, before or inside
//     the light loop, costs 8-10% of the FRAME — the whole gap between the legacy
//     model and Cook-Torrance. A scalar weight there is free;
//   - the same albedo-dependent weight applied AFTER the loop is free.
// So the loop sums the lights with no surface colour in it and the albedo meets the two
// sums once, in the return. Folding the weight back into the loop, or into diffuseTerm,
// gives the same picture 8-10% slower. Nothing in the arithmetic explains a cost that
// size (it is one vec3 multiply per lit pixel); it is how the program compiles. The same
// rearrangement of Cook-Torrance itself did NOT recover the time.
// What it costs: while the frame ACCUMULATES (camera still) this shape is 1.5-3.6% slower
// than either other model, which are level there. Against Cook-Torrance, over the lit
// pixels of 14 scenes: exposure 0 to -8% (within 2% on 12), brightest tenth -4% to +3%.
// @see docs/adr/0139-cook-torrance-is-the-direct-specular-model.md
export const getLightingPBRFastFresnel = (stochasticShadows: boolean) => `
// ------------------------------------------------------------------
// PBR HELPERS (Blinn-Phong, Fresnel-weighted)
// ------------------------------------------------------------------
${getLoopOpen(stochasticShadows, `
    float fwShininess = max(0.01, 2.0 / (ggxA2 + 1.0e-4) - 2.0);
    float fwSpecNorm  = (fwShininess + 2.0) * (1.0 / (8.0 * PI));
    vec3  LoSpec      = vec3(0.0);
`)}
        vec3 h = normalize(l + v);
        float NdotH = max(0.0, dot(n, h));
        float spec = pow(NdotH, fwShininess) * fwSpecNorm;

        // No surface colour in here — see the note on this function.
        vec3 lit = radiance * NdotL;
        Lo     += lit;
        LoSpec += lit * spec;
    }

    return Lo * (diffuseTerm * (vec3(1.0) - F0)) + LoSpec * F0 * uSpecular;
}
`;

// Backwards compat constants (stochastic enabled — full codepath)
export const LIGHTING_PBR_SIMPLE = getLightingPBRSimple(true);
export const LIGHTING_PBR_FULL = getLightingPBRFull(true);
export const LIGHTING_PBR = LIGHTING_PBR_SIMPLE;
