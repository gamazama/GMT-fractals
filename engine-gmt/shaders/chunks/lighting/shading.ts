
import { ENV_OCT_GLSL } from '../envPasses';
import { DIRECT_BAKED_SUN_ROUGH } from '../../../features/sunsky/sunShapes';

export const getShadingGLSL = (reflectionCode: string = '') => {
    // If no feature injects reflection code, use simple env-map fallback
    const reflectionBlock = reflectionCode || `
        // --- REFLECTIONS OFF (default) ---
        // Fog wraps the raw env radiance before the surface response (Fspec) —
        // same treatment as the ENV-mode injection; the dome sits at the fog far plane.
        vec3 envColor = applyEnvFog(GetEnvMap(reflDir, envSpecRoughness(roughness)) * uEnvStrength, reflDir);
        envReflection = envColor * Fspec;
    `;

    return `
// ------------------------------------------------------------------
// DIRECT LIGHTING INTEGRATOR (Multi-Bounce)
// ------------------------------------------------------------------

// Apply fog to environment samples (treat as being at fog far plane).
// dir = the direction the env was sampled along — the in-scatter colour is
// per-direction (fogRadiance, ADR-0097), so a fogged sky keeps its gradient.
//
// 'env' is always surface-received IRRADIANCE — the sky sample already scaled by
// uEnvStrength (every caller passes '... * uEnvStrength', or sampleMiss(...,
// uEnvStrength)). fogRadiance is DELIBERATELY unscaled (env.ts) because it is the
// visible fog-VOLUME colour for the background / distance fog. Using it raw here
// re-injected the sky at FULL strength through the fog channel, so with the dome
// light dimmed/off a little fog "switched the env light back on" — a hard pop from
// 0 → 0.1 (owner repro). Scale the fog target by uEnvStrength too: fog now TINTS
// the received irradiance toward the fog colour without adding energy the dome
// never emitted. Identical to before at uEnvStrength 1. @see docs/adr/0097
vec3 applyEnvFog(vec3 env, vec3 dir) {
    if (uFogIntensity < 0.001 || uFogFar >= 1000.0) return env;
    return mix(env, fogRadiance(dir) * uEnvStrength, uFogIntensity);
}

// The environment's light arriving on a surface facing n, over pi: Direct's ambient (Stage H). The
// irradiance pass (chunks/envPasses.ts ENV_IRRADIANCE_FRAG) projects the lit Ground under the Sky,
// world frame, on nine spherical harmonics with the cosine lobe folded in; this sums them at n. A
// radiance, as the GetEnvMap(n, 1.0) it replaced (a uniform environment of radiance L gives L), but
// directional: an underside takes the Ground's light, a top the Sky's, as path tracing has them
// (within 1% on the Stage H balls). Nine texel reads, about 30 ALU. Clamped at 0: a band-limited sum
// can ring below 0 opposite a small bright patch. @see docs/adr/0148
vec3 envIrradiance(vec3 n) {
    vec3 e = texelFetch(uEnvIrradiance, ivec2(0, 0), 0).rgb
           + texelFetch(uEnvIrradiance, ivec2(1, 0), 0).rgb * n.y
           + texelFetch(uEnvIrradiance, ivec2(2, 0), 0).rgb * n.z
           + texelFetch(uEnvIrradiance, ivec2(3, 0), 0).rgb * n.x
           + texelFetch(uEnvIrradiance, ivec2(4, 0), 0).rgb * (n.x * n.y)
           + texelFetch(uEnvIrradiance, ivec2(5, 0), 0).rgb * (n.y * n.z)
           + texelFetch(uEnvIrradiance, ivec2(6, 0), 0).rgb * (3.0 * n.z * n.z - 1.0)
           + texelFetch(uEnvIrradiance, ivec2(7, 0), 0).rgb * (n.x * n.z)
           + texelFetch(uEnvIrradiance, ivec2(8, 0), 0).rgb * (n.x * n.x - n.y * n.y);
    return max(e, vec3(0.0));
}

// The roughness to hand GetEnvMap for a specular reflection's environment lookup along the mirror
// direction (Direct's split sum: the coat's albedo times the environment prefiltered around R).
// GetEnvMap reads the box-filtered mip at lod = roughness * maxMip, about 2 mips sharper than the
// GGX lobe. The box that matches the lobe's width is at about maxMip - 1.2 + 2 log2(roughness): the
// Stage H report (section 5) gives 1.3 from the lobe's half-maximum width, and 1.2 fits the GGX
// integral best at roughness 0.2-0.4. Past roughness ~0.4 that lod enters the last four mips, where
// the Sky and an image blend toward the environment's average colour (env.ts envSampleCore), so the
// lod is held to maxMip - 4.6 + 2.1 * roughness there, fitted under the Stage H sky. A metal ball's
// regions then read within 4% of the GGX integral at roughness 0.2-0.4 and within 10% up to 1,
// where the linear mapping read up to 1.9x at 0.8-1 and the matched lod alone up to 1.9x at 0.5-1
// (the top, which sees the dark zenith; debug/scratch/stage-h2/model_scan4.py, git-ignored). The
// Gradient ground has no such blend and takes the matched width whole. maxMip is the visible
// ground's: an image's own chain, else the 1024-wide overlay's, the width the Gradient's blur is
// measured against. GetEnvMap's own mapping stays: fogRadiance and the path tracer's backdrop blur
// assume it. Lookups along a sampled (VNDF) direction keep the plain roughness.
// @see docs/adr/0148-direct-lights-with-the-environment-as-the-path-tracer-does.md
float envSpecRoughness(float roughness) {
    bool imageGround = uEnvSource < 0.5 && uUseEnvMap > 0.5;
    float maxMip = max(imageGround ? uEnvMaxMip : uEnvOverlayMaxMip, 1.0);
    float lod = maxMip - 1.2 + 2.0 * log2(max(roughness, 1.0e-4));
    if (imageGround || uEnvOverlayOn > 0.5) lod = min(lod, maxMip - 4.6 + 2.1 * roughness);
    return clamp(lod / maxMip, 0.0, 1.0);
}

// The octahedral map's encoding (envPasses.ts ENV_OCT_GLSL): the large Sun lights' highlight (step 5b).
${ENV_OCT_GLSL}
// The environment for a reflection's miss ray, with fog and feature overrides, for the raymarched
// reflection block. The flat far-plane env fog spares the fraction covered by a self-fogged overlay
// (light spheres fog themselves by their own distance inside sampleMiss and report coverage via
// g_missSelfFogCover) — otherwise reflected emitters wipe to fog colour at full intensity even when
// they sit right next to the reflector. Fog-hoisted: takes the
// caller's precomputed fog radiance + weight instead of running the per-direction
// applyEnvFog -> fogRadiance -> env-sample chain per call site. fxc inlines that
// chain at EVERY call site (~260ms each cold, section 2.6.2) — the reflection block
// samples fog once at reflDir and shares it. fogW MUST be 0.0 when fog is inactive
// (callers replicate applyEnvFog's uFogIntensity/uFogFar gate).
vec3 sampleMissEnvPre(vec3 ro, vec3 rd, float roughness, vec3 throughput, vec3 fogRad, float fogW) {
    g_missSelfFogCover = 0.0;
    vec3 raw = sampleMiss(ro, rd, roughness, uEnvStrength, 1.0);
    vec3 fogged = mix(raw, fogRad, fogW);
    return mix(fogged, raw, g_missSelfFogCover) * throughput;
}

vec3 calculateShading(vec3 ro, vec3 rd, float d, vec4 result, float stochasticSeed) {
    vec3 p_ray = ro + rd * d;
    vec3 p_fractal = p_ray + uCameraPosition + uSceneOffsetLow + uSceneOffsetHigh;

    vec3 albedo, n, emission;
    float roughness;

    // 1. Primary Surface — 3-tap forward-difference (GetFastNormal). With
    // shadows dominating cost on the corrected bench, this is statistically
    // tied with 4-tap tetra (within run-to-run noise) but ~5% theoretically
    // cheaper on math-only scenes. Visually indistinguishable for default
    // Mandelbulb. Audit Tier 1 #2.
    getSurfaceMaterial(p_ray, p_fractal, result, d, albedo, n, emission, roughness, false);

    vec3 v = normalize(-rd);

    // 2. Direct Light (Primary)
    vec3 directLighting = calculatePBRContribution(p_ray, n, v, albedo, roughness, uReflection, stochasticSeed, true);
#ifdef SPECULAR_COOK_TORRANCE
    // The coat's energy at this surface, from the call above (pbr.ts): read now, as a raymarched
    // reflection's hit calls calculatePBRContribution again in step 5.
    vec3 ggxSpecAlbedo = g_ggxSpecAlbedo, ggxMsComp = g_ggxMsComp;
    float coatAlb = g_coatAlb;
    vec3 F0 = g_F0;   // mix(0.04 * Specular, albedo, Reflection), and its Thin Film
    vec3 coatPass = g_coatPass;
#endif

    // 3. Ambient Occlusion (Primary): how much of the environment this point sees. It shades the
    // environment's light only (step 8), so with Strength 0 it has nothing to shade and is skipped.
    float ao = 1.0;
    if (uEnvStrength > 0.001 || uAOAllLight > 0.5) ao = GetAO(p_ray, n, stochasticSeed);

    // 4. Fresnel & Reflection Setup. F is the share of the environment the coat reflects, and the
    // matte base takes what it leaves (step 7); Fspec is the reflection's weight, Specular included.
    float NdotV = max(0.0, dot(n, v));
#ifdef SPECULAR_COOK_TORRANCE
    // Cook-Torrance takes the path tracer's material split (pathtracer.ts, grep diffuseLayer): F0
    // carries Specular, and F is the GGX lobe's directional albedo (ggxLobeEnergy), multiple
    // scattering included, so a Specular 0 surface reflects nothing and its base loses nothing.
    // @see docs/adr/0148-direct-lights-with-the-environment-as-the-path-tracer-does.md
    vec3 F = ggxSpecAlbedo;
    vec3 Fspec = F;
#else
    vec3 F0 = mix(vec3(0.04), albedo, uReflection);
    // Schlick-Roughness: clamps grazing Fresnel so rough surfaces don't over-reflect
    // (distinct from per-light Schlick in PBR which uses HdotV for specular response).
    // The Legacy and Fast models scale the reflection by Specular after the fact.
    vec3 F = F0 + (max(vec3(1.0 - roughness), F0) - F0) * pow(1.0 - NdotV, 5.0);
    vec3 Fspec = F * uSpecular;
#endif

    // 5. Reflection, in two parts (step 8 treats them apart):
    //  - reflectionLighting: what a reflection ray TRACED (raymarched hits and the sky its misses
    //    see), its visibility already found by the trace;
    //  - envReflection: the environment looked up along the reflection with no trace, which the AO
    //    shades as it shades the ambient.
    vec3 reflectionLighting = vec3(0.0);
    vec3 envReflection = vec3(0.0);
    vec3 ambient = vec3(0.0);

    // Cache un-jittered reflection direction (reused for env fallback)
    vec3 reflDir = reflect(-v, n);

    // --- FEATURE INJECTION: REFLECTION EVALUATION ---
    // Variables in scope: p_ray, p_fractal, v, n, albedo, roughness, F0, F, Fspec, NdotV,
    //   reflDir, reflectionLighting and envReflection (outputs), stochasticSeed, d, uReflection, uSpecular;
    //   ggxMsComp under SPECULAR_COOK_TORRANCE
    // Functions available: GetEnvMap, applyEnvFog, sampleMissEnvPre, getSurfaceMaterial,
    //   calculatePBRContribution, getBlueNoise4, traceReflectionRay (if injected)
    ${reflectionBlock}

    // 5b. The large Sun lights' highlight on a smooth surface (a Softbox, Strip or Ring, under
    // roughness ${DIRECT_BAKED_SUN_ROUGH}: sunShapes.ts DIRECT_BAKED_SUN_ROUGH, where pbr.ts drops their own): their
    // shape, read along the reflection from the environment's bake of them, as the path tracer reads
    // every Sun from its own; a mirror showed a dot. The bake is copied onto a 512 x 512 octahedral
    // map (uEnvSunsOct, live while uEnvSunsOn: MaterialController, grep DIRECT_BAKED_SUN), read at the
    // mip that matches the GGX lobe (envSpecRoughness's mapping; the map's texel is ~0.2 of a mip
    // coarser than the 1024 equirect's at its equator, and it has no rough-end average). It is
    // environment light to the path tracer, and the AO is Direct's visibility for that (step 8): a
    // shadow handed out of the light loop cost ~0.05 s of cold compile. @see docs/adr/0148
    vec3 sunsHighlight = vec3(0.0);
    if (uEnvSunsOn > 0.5 && roughness < ${DIRECT_BAKED_SUN_ROUGH.toFixed(2)}) {
        float sunsLod = clamp(9.0 - 1.2 - 0.2 + 2.0 * log2(max(roughness, 1.0e-4)), 0.0, 9.0);
        sunsHighlight = textureLod(uEnvSunsOct, envOctUv(uEnvRotationMatrix * reflDir), sunsLod).rgb * uEnvSunsScale * Fspec;
    }

    // 6. Rim
    float fresnelTerm = pow(1.0 - NdotV, uRimExponent);
    vec3 rimColor = uRimColor * fresnelTerm * uRim;

    // 7. Ambient IBL — the environment acting as a dome light, its cosine-weighted
    // irradiance at n (envIrradiance). Fog wraps the raw irradiance BEFORE the surface
    // response (kD·albedo): in heavy fog the dome light reaching a surface dims/tints
    // toward the fog colour, matching the fogged sky behind it — otherwise surfaces glow
    // unfogged against the fog. (applyEnvFog is identity when fog is off.)
    if (uEnvStrength > 0.001) {
        vec3 envIrr = applyEnvFog(envIrradiance(n) * uEnvStrength, n);
        vec3 kD = (vec3(1.0) - F) * (1.0 - uReflection);   // Cook-Torrance: (1 - specAlbedo), as path traced
        ambient = kD * albedo * envIrr * uDiffuse;
    }

    // 8. Compose. AO is the environment's visibility, so it shades the environment's light only:
    // the ambient, the untraced environment reflection and the large Suns' baked highlight (5b, the
    // environment's to the path tracer). The lights (their own shadows), the
    // traced reflection, the rim and emission are left as they are; path tracing has no AO at all.
    // AO Tint: black = classic darkening. Custom color = tinted occlusion. @see docs/adr/0148
    vec3 aoTerm = mix(uAOColor, vec3(1.0), ao);
#ifdef SPECULAR_COOK_TORRANCE
    // The Coat (pbr.ts, grep coatPass): the environment's light on the surface under it is what the
    // coat passes (directLighting has it already), and the coat's own reflection of the environment,
    // at its roughness, joins the part the AO shades. Read without the base filter (the bicubic near
    // mip 0) and unfogged: as GetEnvMap it cost 0.29 s of Direct's cold compile, and fogging it would
    // inline a second fogRadiance chain (~0.26 s, sampleMissEnvPre's note). Sharing GetEnvMap's call
    // in a loop with the base's lookup cost +1.8 s (paired benches, 2026-12-21).
    vec3 coatEnv = vec3(0.0);
    if (coatAlb > 0.0) coatEnv = envSampleCore(reflDir, envSpecRoughness(max(uCoatRoughness, 0.04)), false) * (uEnvStrength * coatAlb);
    reflectionLighting *= coatPass;
    ambient = ambient * coatPass;
    envReflection = envReflection * coatPass + coatEnv;
    sunsHighlight *= coatPass;
#endif
    // An old Direct scene (ao.aoAllLight) keeps the AO on everything, as it was lit.
    return (directLighting + reflectionLighting + rimColor + emission) * mix(vec3(1.0), aoTerm, uAOAllLight) + (ambient + envReflection + sunsHighlight) * aoTerm;
}
`;
};
