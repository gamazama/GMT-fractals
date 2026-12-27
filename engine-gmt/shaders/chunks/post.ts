
export const getPostGLSL = (injectedCode: string = '') => `
// ------------------------------------------------------------------
// POST PROCESSING (LINEAR ONLY)
// All fog, glow, and scatter code is feature-injected via addPostProcessLogic().
// Atmosphere feature: fog (distance + volumetric density) + glow
// Volumetric feature: scatter (god rays)
// ------------------------------------------------------------------
// It runs BEFORE the integrator, on the veil (main.ts, grep THE VEIL): rgb is the light added over the
// picture, a the share of the picture let through. A fog: veil = mix(veil, vec4(fogColor, 0.0), amount).
// A glow: veil.rgb += glow.
void applyPostProcessing(inout vec4 veil, float d, vec3 fogRad, vec3 glow, float volumetric, vec3 fogScatter) {

    // --- FEATURE INJECTION: POST-PROCESSING ---
    // Variables in scope: veil (modifiable; the picture itself is not there yet), d, fogRad (the fog's colour along the
    //   camera ray: env.ts fogRadiance, ADR-0097), glow, volumetric, fogScatter.
    // Uniforms available: uFogNear, uFogFar, uFogIntensity, uFogDensity,
    //   uFogColorLinear, uGlowIntensity, uEnvBackgroundStrength (the backdrop scale), MISS_DIST.
    ${injectedCode}

    // Tone Mapping is handled in the Display Shader
}
`;
