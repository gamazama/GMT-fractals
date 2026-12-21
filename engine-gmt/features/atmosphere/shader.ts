
// Inlined logic for ProcessVolume
// Expects variables in scope:
// float d (current distance)
// vec4 h (hit result: x=d, y=trap, z=iter, w=decomp)
// vec3 p (current ray position)
// inout vec3 accColor
// inout float accDensity
// inout float accAlpha (used for scalar glow accumulation)

/** The glow's per-step factor at a march point h.x from the surface: one source for the camera
 *  ray's glow (ATMOSPHERE_VOLUME_BODY) and the path tracer's bounce rays' (ATMOSPHERE_BOUNCE_GLOW_BODY). */
const GLOW_FACTOR = `        float dist = max(h.x, 0.0);
        // Aura mode: glow peaks AWAY from surface (tightness < 1)
        float k = max(uGlowSharpness, 0.01);
        float aura = dist * k * 2.718 * exp(-k * dist);
        // Standard mode: glow hugs the surface (tightness >= 1)
        float standard = exp(-uGlowSharpness * dist);
        // Blend between aura and standard in the 0.75-1.0 range
        float blend = smoothstep(0.75, 1.0, uGlowSharpness);
        float gFactor = mix(aura, standard, blend);
        gFactor *= uFudgeFactor * 0.4;
`;

export const ATMOSPHERE_VOLUME_BODY = `
    if (uGlowIntensity > 0.0001) {
${GLOW_FACTOR}        
        #ifdef GLOW_FAST
            // Fast Mode: Accumulate scalar intensity only
            accAlpha += gFactor;
        #else
            // Quality Mode: Accumulate full vector color
            if (gFactor > 1.0e-6) {
                vec3 p_fractal_glow = applyPrecisionOffset(p + uCameraPosition, uSceneOffsetLow, uSceneOffsetHigh);
                accColor += getGlowColor(p_fractal_glow, h) * gFactor;
            }
        #endif
    }

    // Volumetric Fog
    if (uFogDensity > 0.0001) {
        float stepVal = max(h.x, 0.0001);
        // Corrected density factor: Reduced from 0.05 to 0.0005 (100x reduction)
        accDensity += (1.0 / (stepVal * 5.0 + 0.1)) * uFogDensity * uFudgeFactor * 0.0005;
    }
`;

export const ATMOSPHERE_VOLUME_FINALIZE = `
    #ifdef GLOW_FAST
        if (accAlpha > 0.0001) {
            vec3 p_fractal_res = applyPrecisionOffset(p + uCameraPosition, uSceneOffsetLow, uSceneOffsetHigh);
            // Tint the accumulated intensity by the color at the hit point
            vec3 glowCol = getGlowColor(p_fractal_res, h);
            
            // Prevent blowout
            accColor += glowCol * min(accAlpha, 100.0);
        }
    #endif
`;

/** Glow on the path tracer's bounce rays (ShaderBuilder.addBounceGlow, injected into its bounce
 *  march, traceSceneLean): the camera ray's per-step factor, summed as a scalar in accColor.x.
 *  The path tracer adds it, tinted and scaled by Glow Strength, with the path's throughput, so
 *  glow lights what it surrounds. Scalar so the bounce march needs only the distance (no orbit-trap
 *  colour per step). @see docs/adr/0151-fog-reach-path-traced-fog-as-a-medium.md
 *  Variables in scope: h (h.x the distance estimate), accColor. */
export const ATMOSPHERE_BOUNCE_GLOW_BODY = `
    if (uGlowIntensity > 0.0001) {
${GLOW_FACTOR}        accColor.x += gFactor;
    }
`;
