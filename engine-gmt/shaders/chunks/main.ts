

/** pathMedium: the path tracer carries the fog's medium (ShaderBuilder.enablePathMedium, ADR-0151).
 *  A camera ray that misses still crosses the fog: main() draws a miss's first free flight
 *  (cameraFlight, pathtracer.ts) and hands the path tracer every ray, with whether it scatters and the
 *  backdrop (col), which it returns before its bounce loop for a miss that gets through. One call
 *  site, as before. Off, the text is as before it existed. */
/** With Physical Fog: what is composited over the path traced picture (light spheres) sits in the
 *  fog, so its share of the veil is dimmed by the fog in front of it, to the depth it left in d. No
 *  composite, no text. @see docs/adr/0152-physical-fog-color-haze-and-distance-fog.md */
const compositeInFog = (compositeCode: string) => compositeCode.trim().length === 0 ? `    ${compositeCode}` : `    ${compositeCode}
    veil = mix(vec4(0.0, 0.0, 0.0, 1.0), veil, mediumTransmittance(ro, rd, d));   // Physical Fog in front of it`;

export const getFragmentMainGLSL = (enablePathTracing: boolean, maxLights: number, compositeCode: string = '', pathMedium: boolean = false) => {

    const shadingCall = enablePathTracing
        ? 'col = calculatePathTracedColor(ro, rd, dSurface, result, stochasticSeed);'
        : 'col = calculateShading(ro, rd, dSurface, result, stochasticSeed);';

    const integrator = pathMedium ? `
        // The path tracer's medium (ADR-0151): a miss that scatters in the fog is path traced too.
        float camFlight = hit ? -1.0 : cameraFlight(ro, rd, 1.0e30);   // a hit's is drawn in the path tracer
        col = calculatePathTracedColor(ro, rd, camFlight >= 0.0 ? camFlight : dSurface, result, stochasticSeed, camFlight >= 0.0, hit, col);
    ` : `
        if (hit) ${shadingCall}
    `;

    const veil = `
    // THE VEIL (ADR-0158): everything between the camera and the shaded picture (fog, glow, haze, light
    // spheres) dims it by one factor and adds light, so it is worked out BEFORE the shading, as a vec4: rgb the
    // light added, a the share of the picture let through. The shading then runs with those four numbers and the
    // depth held for it, where it was the ray twice over, the glow, the haze and the fog: about 17.
    // @see docs/adr/0158-fog-and-glow-are-worked-out-before-the-shading.md
    vec4 veil = vec4(0.0, 0.0, 0.0, 1.0);
    // --- FEATURE INJECTION: COMPOSITING ---
${pathMedium ? compositeInFog(compositeCode) : `    ${compositeCode}`}
    applyPostProcessing(veil, d, fogRad, glow, volumetric, fogScatter);
    // Project hit point onto clean (un-jittered) ray for stable depth readback
    // When DoF is off, roClean==ro and rdClean==rd so this equals d
    outDepth = dot(ro + rd * d - roClean, rdClean);
`;

    return `
// ------------------------------------------------------------------
// MAIN RENDER LOOP
// ------------------------------------------------------------------

// Output Layout for GLSL 3.00 ES - single color output
layout(location = 0) out vec4 pc_fragColor;

// Safety to prevent NaNs/Infs from poisoning the accumulation buffer — NOT a
// firefly clamp (that is the path tracer's Firefly Clamp, clampByLuminance).
// The ceiling is the half-float accumulation buffer's range (65504; mobile).
// It was 200 until 2026-12-17: a hidden second clamp that cut a real HDR sun
// (~60000, seen or reflected) to 200 and capped the Firefly Clamp setting
// itself. The PT Lab measured it: sun + sky scenes lost ~52% of their light.
vec3 sanitizeColor(vec3 col) {
    return min(max(col, vec3(0.0)), vec3(65000.0));
}

// THE BACKDROP (Stage G): what a camera ray sees behind the fractal, rendered for this frame by the
// environment's own backdrop pass at the full output's pixel centres, at full detail (the Ground,
// the Sky and its clouds, the Sun lights' shapes, the stars; Strength x Visible; the camera blur's
// softening: EnvironmentPasses, chunks/envPasses.ts) and looked up here where this ray points, so
// sub-pixel jitter and the lens land on the right texels. The texture covers uBackdropRect
// (full-output pixels: origin, size; the frame or a bucket, plus a margin for the lens); a ray
// beyond it reads its edge (clamped). An orthographic view has one direction: its own pixel.
vec3 backdropAt(vec3 rd, vec2 uvCoord) {
    vec2 uvFull = (uCamType > 0.5 && uCamType < 1.5)
        ? uImageTileOrigin + uvCoord * uImageTileSize
        : cameraNdcOf(rd) * 0.5 + 0.5;
    vec2 px = uvFull * uFullOutputResolution - uBackdropRect.xy;
    return textureLod(uBackdrop, clamp(px, vec2(0.5), uBackdropRect.zw - 0.5) * uBackdropTexel, 0.0).rgb * uBackdropScale;
}

vec3 renderPixel(vec2 uvCoord, float seedOffset, out float outDepth) {
    vec3 ro = vec3(0.0);
    vec3 rd = vec3(0.0, 0.0, 1.0);
    float stochasticSeed = 0.0;
    vec3 roClean, rdClean;

    getCameraRay(uvCoord, ro, rd, stochasticSeed, roClean, rdClean);

    // Background = THE SKY (the backdrop pass: the Ground, the Sky, the Sun lights at Visible, the
    // stars) at the backdrop scale, uEnvBackgroundStrength = Strength x Visible (Strength 0 reads
    // as 1, features/envLevels.ts envBackdropScale); 0 → black backdrop (ADR-0098). The camera
    // blur's softening of the sky (main.ts until Stage G: a mip-LOD blur by the DoF aperture on top
    // of the lens-jittered ray) is in the pass; the lens jitter is this ray's own (backdropAt).
    // Looked up before the trace, though it is held through it: after it, each pixel waits for the fetch
    // and Balanced's frame took 10% longer (2026-12-26), as main() found for the history.
    vec3 backdrop = backdropAt(rd, uvCoord);
    float d = 0.0;
    vec4 result = vec4(0.0);

    vec3 glow = vec3(0.0);
    vec3 fogScatter = vec3(0.0);
    float volumetric = 0.0;

    // Primary Ray Trace
    bool hit = traceScene(ro, rd, d, result, glow, stochasticSeed, volumetric, fogScatter);
    hit = groundHit(ro, rd, hit, d, result);   // the Ground Plane (features/ground_plane.ts)

    if (!hit && d < 0.001) d = MISS_DIST;
    float dSurface = d;   // what is shaded; a light sphere in front of it moves d to itself

    // The fog's colour along this ray (fogRadiance, ADR-0097), once: the veil and the backdrop both take it.
    vec3 fogRad = fogRadiance(rd, uFogSeen);
    vec3 col = mix(backdrop, fogRad, clamp(uFogIntensity, 0.0, 1.0));

${veil}
    ${integrator}

    return col * veil.a + veil.rgb;
}

void main() {
    // Read at the top, though it is held to the last line: read there instead, each pixel waits for the
    // fetch with nothing else to do, and Direct's frame took 7 to 9% longer (Fastest, Balanced; ADR-0158).
    vec4 history = texture(uHistoryTexture, vUv); // texture() in GLSL 3

    // --- Region Check ---
    if (vUv.x < uRegionMin.x || vUv.y < uRegionMin.y || vUv.x > uRegionMax.x || vUv.y > uRegionMax.y) {
        pc_fragColor = history;
        return;
    }

    // --- Normal rendering for all pixels ---
    float depth;
    vec3 col = renderPixel(vUv, 0.0, depth);
    col = sanitizeColor(col);
    vec3 safeHistory = history.rgb;

    vec3 finalCol = mix(safeHistory, col, uBlendFactor);

    // Alpha channel write:
    //   Beauty / depth passes store the projected depth (the physics probe reads it,
    //   and the depth post-process branch normalizes it).
    //   Alpha pass stores per-sample binary coverage (1.0 for a surface hit, 0.0 for sky).
    //   Accumulating that binary signal across the Halton-jittered sub-pixel samples averages
    //   out to fractional coverage — i.e. properly anti-aliased edges in the final mask, for
    //   free from the existing TAA pipeline.
    //
    //   Hit threshold is MISS_DIST minus a safety margin: depth is a projection of d along the
    //   un-jittered ray, so DoF jitter can push genuine hits slightly past MISS_DIST. The
    //   margin absorbs that without flipping real hits to "sky".
    //   Beauty with camera blur stores MINUS the pixel's sharpness, 1 / its blur in pixels (1 = in focus),
    //   averaged over its samples: a tenth of it in focus makes it a fairly sharp one. The display smooths
    //   by it (post_process.ts pictureAt). Negative, so nobody takes it for a distance; that is one ray
    //   without the lens (PickingController.depthSource).
    //   Its history is read here, with a return of its own: held from the read above through the march, or
    //   read here under a plain if, that one number made Balanced 6 to 11% slower with the camera blur off
    //   (GPU timer, 2026-12-27), and in a loop of one or none the path tracer compiled 0.2 s longer.
    float alphaOut = (uOutputPass > 0.5 && uOutputPass < 1.5)
        ? step(depth, MISS_DIST - 100.0)
        : depth;
    if (uDOFStrength > 0.0 && uOutputPass < 0.5) {
        pc_fragColor = vec4(finalCol, mix(textureLod(uHistoryTexture, vUv, 0.0).a, -1.0 / max(cameraBlurPx(depth), 1.0), uBlendFactor));
        return;
    }
    pc_fragColor = vec4(finalCol, alphaOut);
}
`;
};
