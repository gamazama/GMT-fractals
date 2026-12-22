import { FILM_WHITE_NM } from '../../features/coloring/layerUniforms';
/**
 * THE SURFACE'S NORMAL and its CAVITY, through one call of the distance in a loop the compiler cannot
 * unroll (chunks/opaque_loop.ts). Also in the histogram's program (ShaderBuilder), so a layer that reads
 * them shows its real values there. It fills g_surface, which the mappings read (coloring/MappingModes.ts).
 *  - The normal in path tracing: a tetrahedron's corners, symmetric, a little wider after the camera's hit.
 *    One estimator for all bounces: choosing between two at run time compiled both. @see docs/adr/0075-pt-single-normal-estimator.md
 *  - In Direct: the point and a step along each axis, wider against noise. The point's own sample is
 *    load-bearing: the ray stops at DE < threshold, so DE(p) is a small positive residual, and without
 *    taking it off every normal leans toward +X+Y+Z ("only one quadrant lit").
 *  - Cavity: how much of the room it should have the surface has, along its normal, at three sizes. Its
 *    samples run only while a layer reads it.
 *  - MAP_BUMP (features/gradientMaps.ts, while a Map drives Bump): the normal's samples also give the slope
 *    of the Map's brightness over the surface. They then go through map(), which keeps the orbit's readings:
 *    2 to 4% of the frame, or 11% of Direct's Fastest with a loop of its own (2026-12-22).
 */
export const SURFACE_NORMAL = `
// What a Gradient Map's mapping reads for the orbit's length: Potential its length at escape, the others
// its closest approach. (Layers 1 and 2 share the one map() returned.)
vec4 mapInput(float mode, vec4 result) {
    return vec4(result.x, abs(mode - 8.0) < 0.1 ? g_orbitEnds.x : g_orbitEnds.y, result.zw);
}
// A layer's place on its gradient, from its mapping's value and its Twist. look: mapping, scale, offset, gamma.
float layerPosition(vec4 look, float v, float spiral) { return pow(abs(fract(mod(v * look.y + look.z + spiral, 1.0))), look.w); }

vec3 surfaceNormal(vec3 p_ray, vec3 p_fractal, float eps, bool camera) {
#ifdef RENDER_MODE_PATHTRACING
    float reach = camera ? eps : eps * 1.5;
#define NORMAL_SAMPLE(i) (i == 0 ? vec3(1.0, -1.0, -1.0) : i == 1 ? vec3(-1.0, -1.0, 1.0) : i == 2 ? vec3(-1.0, 1.0, -1.0) : vec3(1.0))
#else
    float reach = eps * 1.5;
#define NORMAL_SAMPLE(i) vec3(i == 1 ? 1.0 : 0.0, i == 2 ? 1.0 : 0.0, i == 3 ? 1.0 : 0.0)
#endif
    float dist = length(p_ray);
    vec3 n = vec3(0.0);
    float d0 = 0.0, open = 0.0;
    int first = uOpaqueZero, last = uCavityOn > 0.5 ? 7 : 4;   // 0-3: the normal; 4-6: Cavity
#ifdef NUMERIC_DE
    vec3 numeric = numericNormal(p_ray + uCameraPosition, reach);   // @see docs/adr/0085
#ifndef MAP_BUMP
    first = 4; n = numeric;
#endif
#endif
#ifdef MAP_BUMP
    // map() writes the orbit's readings at each sample; the layers want the surface's own.
    vec4 orbitTrap = g_orbitTrap; vec2 orbitEnds = g_orbitEnds; float geomTrap = g_geomTrapFinal;
    int b = int(uMapBump.y + 0.5);
    vec4 look = uLayerLook[b];
    vec3 slope = vec3(0.0);
    float h0 = 0.0;
#endif
    for (int i = first; i < last; i++) {
        float room = dist * uCavitySize * (i == 4 ? 0.004 : i == 5 ? 0.012 : 0.036);
        vec3 o = i < 4 ? NORMAL_SAMPLE(i) : n;
        vec3 at = o * (i < 4 ? reach : room);
#ifdef MAP_BUMP
        vec4 there = DE(p_ray + at);
        float d = there.x;
#else
        float d = DE_Dist(p_ray + at);
#endif
        if (i > 3) { open += clamp(d / room, 0.0, 1.0) / 3.0; continue; }
#ifdef MAP_BUMP
        vec3 there3 = uLayerFrame[b] * (p_fractal + at);
        float v = getMappingValue(look.x, there3, mapInput(look.x, there), vec3(0.0, 1.0, 0.0), 1.0);
        float h = textureLod0(uMapGradients, vec2(layerPosition(look, v, gmt_colorSpiral(there3, uLayerMore[b].x, uLayerMore[b].y)), uMapPaint[b].w)).a;
#ifndef RENDER_MODE_PATHTRACING
        if (i == 0) h0 = h;
#endif
        slope += o * (h - h0);
#endif
#ifndef RENDER_MODE_PATHTRACING
        if (i == 0) d0 = d;
#endif
        n += o * (d - d0);
        if (i == 3) {
#ifdef NUMERIC_DE
            n = numeric;
#else
            n = dot(n, n) < 1.0e-20 ? vec3(0.0, 1.0, 0.0) : normalize(n);
#endif
        }
    }
#ifdef MAP_BUMP
    g_orbitTrap = orbitTrap; g_orbitEnds = orbitEnds; g_geomTrapFinal = geomTrap;
#ifdef RENDER_MODE_PATHTRACING
    slope *= 0.25;
#endif
    if (camera) {
        slope *= dist * uMapBump.x * 0.02 / reach;   // in proportion to the distance: the same at every zoom
        n = normalize(n - (slope - n * dot(slope, n)));
    }
#endif
    g_surface = vec4(abs(dot(n, p_ray)) / max(dist, 1.0e-20), dist, uCavityOn > 0.5 ? open : 1.0, 0.5);
    return n;
}
`;

export const generateMaterialEval = (injectedCode: string = "") => `
// ------------------------------------------------------------------
// SHARED SURFACE EVALUATION
// ------------------------------------------------------------------

vec3 GetNormal(vec3 p_ray, float eps) {
#ifdef NUMERIC_DE
    // Numerical estimator: the DE is a finite difference, so finite-differencing it
    // again (below) gives difference-of-difference noise. Use the escape-time gradient
    // directly, probed at the pixel footprint eps to avoid speckle. @see docs/adr/0085
    return numericNormal(p_ray + uCameraPosition, eps);
#else
    // High Quality: Tetrahedron Normal (4 taps), for the reflections' footprint (features/reflections).
    // The 4 taps through ONE DE_Dist call site (the formula inlined once, not four times).
    // uOpaqueZero keeps it a loop. @see docs/adr/0149-one-call-site-in-an-opaque-loop.md
    vec2 k = vec2(1.0, -1.0);
    vec3 n = vec3(0.0);
    for (int i = 0; i < 4 + uOpaqueZero; i++) {
        vec3 o = i == 0 ? k.xyy : i == 1 ? k.yyx : i == 2 ? k.yxy : k.xxx;
        n += o * DE_Dist(p_ray + o * eps);
    }
    
    if (dot(n, n) < 1.0e-20) return vec3(0.0, 1.0, 0.0);

    return normalize(n);
#endif
}

${SURFACE_NORMAL}
#ifdef MAP_SURFACE
// While a Map drives one of them (features/gradientMaps.ts): the surface's own Metallic, Reflectivity and
// Coat, set by getSurfaceMaterial. Every reader after it reads them by the sliders' names (below it).
// They stay live through the light's march, which is why no other program has them.
vec3 g_mapSurface = vec3(0.0);
#endif

// The Thin Film's thickness at the surface last evaluated, in nanometres (materials.ts MATERIAL_LOGIC).
// A global: the lighting reads it after getSurfaceMaterial, whose outputs every caller spells out.
//
// Switches are worked out on the CPU and the shader only adds (coloring/layerUniforms.ts): uFilmNm is 0
// without a film, uLayer3Amount is Layer 3's strength, nudged when a mapping reads the noise and the layer
// is not mixed in. As conditions here (one more || term in useL2 or useL3 was enough) they made Direct's
// frame 27% slower with the film off, and path tracing's 60-70% (ADR-0155). Time both modes' boot scene and
// the PT Lab heroes after any edit here.
float g_filmNm = 0.0;
// THE GROUND PLANE has none of the fractal's Metallic, Coat or Rim. The lighting tells it by its normal,
// uGroundPlane.xyz, a millionth longer than a unit vector (ground_plane.ts), so that no face of a fractal
// equals it. Not by a flag: one kept across Direct's shadow march cost 20% of the frame with the floor off.
float surfRim(vec3 n)   { return n == uGroundPlane.xyz ? 0.0 : uRim; }
float surfFilmNm(vec3 n, float nm) { return n == uGroundPlane.xyz ? 0.0 : nm; }   // a film of 0 nm has no colour

// Evaluate surface properties (Albedo, Normal, Roughness, Emission)
// Used by both Direct Lighting and Path Tracer
void getSurfaceMaterial(vec3 p_ray_in, vec3 p_fractal_in, vec4 result, float d, out vec3 albedo, out vec3 n, out vec3 emission, out float roughness, bool highQuality) {
    // Initialize outputs to satisfy strict compilers (X4000)
    albedo = vec3(0.0);
    n = vec3(0.0, 1.0, 0.0);
    emission = vec3(0.0);
    roughness = 0.5;

    float distFromFractalOrigin = length(p_fractal_in);
    float pixelSizeScale = uPixelSizeBase / uInternalScale;
    
    // Matches trace.ts precision floor — PRECISION_RATIO_HIGH of distance from fractal origin
    float floatLimit = max(1.0e-20, distFromFractalOrigin * PRECISION_RATIO_HIGH);
    
    float orthoPixelFootprint = (uCamType > 0.5 && uCamType < 1.5) ? pixelSizeScale : pixelSizeScale * d;
    float visualLimit = orthoPixelFootprint * (1.0 / uDetail);
    
    float eps = max(floatLimit, visualLimit);

    // Alias inputs (No Retreat/Modification)
    vec3 p_ray = p_ray_in;
    vec3 p_fractal = p_fractal_in;
    
    n = surfaceNormal(p_ray, p_fractal, eps, highQuality);

    // --- Layer 3: Procedural Noise & Bump Mapping ---
    // Calculate if needed for Surface OR Emission (Mode 3) OR a mapping that reads it
    float noiseVal = 0.0;
    vec3 noiseP = p_fractal * uLayer3Scale;
    bool useL3 = (uLayer3Amount > 0.0 || abs(uLayer3Bump) > 0.0 || abs(uEmissionMode - 3.0) < 0.1);
    
    if (useL3) {
        // The value (k = 0) and the three bump taps (k = 1-3, along x, y, z) through ONE getLayer3Noise
        // call site, in a loop the compiler cannot unroll: written out there were four, over a second of
        // path tracing's cold compile each, and 1.2 s of Direct's together. The bump on the camera's hit only.
        // @see docs/adr/0149-one-call-site-in-an-opaque-loop.md
        bool l3Bump = abs(uLayer3Bump) > 0.001 && highQuality;
        vec3 l3Grad = vec3(0.0);
        for (int k = 0; k < (l3Bump ? 4 : 1) + uOpaqueZero; k++) {
            vec3 axis = vec3(k == 1 ? 1.0 : 0.0, k == 2 ? 1.0 : 0.0, k == 3 ? 1.0 : 0.0);
            float v = getLayer3Noise(noiseP + axis * 0.01);   // a fixed step, in the noise's own space
            if (k == 0) noiseVal = v; else l3Grad += axis * (v - noiseVal);
        }
        if (l3Bump) n = normalize(n - l3Grad * uLayer3Bump * 10.0);   // 10x, to show at world scale
    }

    g_surface.w = noiseVal * 0.5 + 0.5;

    // --- THE LAYERS: Layer 1 (0), Layer 2 (1) and the Gradient Maps that are on (2 to uLayerCount) ---
    // Each: its mapping, its place on its gradient (coloring/layerUniforms.ts packs them), and the gradient's
    // colour, or for a Map also its brightness as picked (a), into what it drives. ONE mapping call for all,
    // in a loop whose count the compiler cannot see: one call per layer was 0.3 to 0.4 s of cold compile each
    // time the mappings grew. A Map's weights are 0 for all it does not drive.
    vec3 col1 = vec3(0.0), col2 = vec3(0.0);
    // Layer 2 is worked out for the colour OR for Self-illumination (Emission Source Layer 2)
    bool useL2 = (uBlendOpacity > 0.01 || abs(uEmissionMode - 2.0) < 0.1);
    float mapRough = uRoughness, mapFilm = uFilmNm;
    vec3 mapGlow = vec3(0.0);
#ifdef MAP_SURFACE
    g_mapSurface = vec3(uReflection, uSpecular, uCoat);
#endif
    for (int i = 0; i < uLayerCount; i++) {
        if (i != 1 || useL2) {
            vec4 look = uLayerLook[i];
            vec3 at = uLayerFrame[i] * p_fractal;   // the layer's Rotation
            float v = look.x > 22.5 ? dot(albedo, vec3(0.2126, 0.7152, 0.0722))
                : getMappingValue(look.x, at, i < 2 ? result : mapInput(look.x, result), uLayerFrame[i] * n, 1.0);
            float t = layerPosition(look, v, gmt_colorSpiral(at, uLayerMore[i].x, uLayerMore[i].y));
            vec3 over = vec3(0.0); vec2 how = vec2(0.0);   // a colour to blend in: opacity, mode
            if (i == 0) {
#ifdef USE_TEXTURE
                // Compile-gated: uUseTexture is a checkbox (default off), but ANGLE predicates the runtime
                // if() and runs getTextureColor() anyway.
                if (uUseTexture > 0.5) col1 = getTextureColor(p_fractal, n, result); else
#endif
                col1 = textureLod0(uGradientTexture, vec2(t, 0.5)).rgb;
                albedo = col1;
            } else if (i == 1) {
                col2 = textureLod0(uGradientTexture2, vec2(t, 0.5)).rgb;
                over = col2; how = vec2(uBlendOpacity > 0.01 ? uBlendOpacity : 0.0, uBlendMode);
            } else {
                vec4 paint = uMapPaint[i], g = textureLod0(uMapGradients, vec2(t, paint.w));
                over = g.rgb; how = paint.xy;
                mapGlow += g.rgb * paint.z;
                mapRough = mix(mapRough, g.a, uMapDrive[i].x);
#ifdef MAP_SURFACE
                g_mapSurface = mix(g_mapSurface, vec3(g.a), uMapDrive[i].yzw);
#endif
                mapFilm = mix(mapFilm, g.a * ${FILM_WHITE_NM.toFixed(1)}, uLayerMore[i].z);
            }
            if (how.x > 0.0) albedo = blendColors(albedo, over, how.x, how.y);
        }
        // The noise's colour (Layer 3) goes over Layers 1 and 2 and under the Maps.
        if (i == 1 && uLayer3Amount > 0.001) albedo = mix(albedo, uLayer3Color, (noiseVal * 0.5 + 0.5) * uLayer3Amount);
    }

    // --- FEATURE INJECTION: MATERIAL PROPERTIES ---
    // Inject Emission, Roughness, and other surface logic here.
    // Features use builder.addMaterialLogic() to inject code at this point.
    // Variables in scope: albedo, n, emission, roughness, p_fractal, result
    ${injectedCode}
#ifdef MAP_SURFACE
    // Water and the Ground Plane (result.w past the fractal's 0 to 1) have materials of their own.
    if (result.w > 1.5) g_mapSurface = vec3(uReflection, uSpecular, uCoat);
#endif
}
#ifdef MAP_SURFACE
#undef uReflection
#undef uSpecular
#undef uCoat
#define uReflection g_mapSurface.x
#define uSpecular g_mapSurface.y
#define uCoat g_mapSurface.z
#endif
float surfMetal(vec3 n) { return n == uGroundPlane.xyz ? 0.0 : uReflection; }
float surfCoat(vec3 n)  { return n == uGroundPlane.xyz ? 0.0 : uCoat; }
`;
