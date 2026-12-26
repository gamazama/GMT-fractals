

// Core helpers needed by all lighting paths (Direct + PT)
export const LIGHTING_SHARED_CORE = `
void buildTangentBasis(vec3 n, out vec3 t, out vec3 b) {
    vec3 up = abs(n.y) > 0.9 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
    t = normalize(cross(n, up));
    b = cross(n, t);
}
`;

// Fresnel helper — only needed by Cook-Torrance and Path Tracing
export const LIGHTING_SHARED_FRESNEL = `
// Schlick with the grazing value F90 taken from F0 (Filament): an F0 under ~2%
// (Specular < 0.5) also dims the grazing reflection, so Specular 0 is a purely
// diffuse surface. Plain Schlick reaches 100% at grazing whatever F0 is, so a
// "matte" surface still mirrored the sky at its rim (PT Lab, 2026-12-17).
// F0 >= 0.02 — the default Specular 1 (F0 0.04) and every metal — is unchanged.
vec3 fresnelSchlick(float cosTheta, vec3 F0) {
    float f90 = clamp(dot(F0, vec3(50.0 * 0.33)), 0.0, 1.0);
    return F0 + (vec3(f90) - F0) * pow(1.0 - cosTheta, 5.0);
}

// THIN FILM (materials.film): the reflectance of a film nm nanometres thick, IOR uFilmIor,
// on a surface that reflects F0, seen at cosT, as the F0 that gives it back through fresnelSchlick at
// that angle: everything downstream (the lobe, its energy, what the matte base gets) follows unchanged.
// Belcour & Barla 2017 in the form glTF's KHR_materials_iridescence uses: Schlick at both sides, the
// eye's response as Gaussians in wavelength, one order of interference (a second changed the error below
// by under 0.01). Rms error per channel against the exact Airy sum over the spectrum, thickness 100 to
// 1000 nm: on a non-metal 0.004 facing the camera and 0.025 at N.V 0.3; on a metal 0.025, 0.06 at N.V
// 0.5 and 0.15 at 0.3, where Schlick itself is off. Per surface, not per light: evaluated once, at N.V.
// The interference term at optical path opd (nm), linear sRGB: the four Gaussians' cosines, in XYZ, times
// the matrix, written with the constants folded.
vec3 filmInterference(float opd) {
    float ph = 2.0e-9 * PI * opd;
    vec4 g = vec4(0.846590, 1.000222, 1.001122, 0.153868) * cos(vec4(1.6810e+06, 1.7953e+06, 2.2084e+06, 2.2399e+06) * ph)
           * exp(-ph * ph * vec4(4.3278e+09, 9.3046e+09, 6.6121e+09, 4.5282e+09));
    float x = g.x + g.w;
    return vec3(dot(vec3(x, g.yz), vec3(3.2404542, -1.5371385, -0.4985314)), dot(vec3(x, g.yz), vec3(-0.9692660, 1.8760108, 0.0415560)),
                dot(vec3(x, g.yz), vec3(0.0556434, -0.2040259, 1.0572252)));
}
vec3 thinFilmF0(vec3 F0, float cosT, float nm) {
    float n1 = max(uFilmIor, 1.0001);
    float cosF = sqrt(max(1.0 - (1.0 - cosT * cosT) / (n1 * n1), 0.0));   // inside the film
    // A metal under the film reflects 60% of its colour, as steel and titanium do: over a perfect
    // mirror (a white gradient at Metallic 1) a film has nothing to interfere with and shows no colour.
    vec3 sF = sqrt(clamp(F0 * (1.0 - 0.4 * uReflection), 0.0, 0.9999));
    vec3 n2 = (1.0 + sF) / (1.0 - sF);                                      // the surface's IOR, from its F0
    float r01 = (n1 - 1.0) / (n1 + 1.0);
    vec3  r12 = (n2 - n1) / (n2 + n1);
    float graze = pow(1.0 - cosT, 5.0);
    float R01 = mix(r01 * r01, 1.0, graze);                                 // the film's outer side
    vec3  R12 = mix(r12 * r12, vec3(1.0), pow(1.0 - cosF, 5.0));            // the surface, from inside the film
    float T = 1.0 - R01;
    // Half a wave is lost at each side that meets a denser medium: at the outer one always, at the
    // surface where it is denser than the film, and then the two cancel.
    vec3 sgn = 1.0 - 2.0 * step(n1, n2);
    vec3 R = clamp(R01 * R12, 1.0e-5, 0.9999);
    vec3 Rs = T * T * R12 / (1.0 - R);
    vec3 I = R01 + Rs + 2.0 * (Rs - T) * sqrt(R) * sgn * filmInterference(2.0 * n1 * nm * cosF);
    // fresnelSchlick undone: the F0 (its grazing value 1) that reads I at cosT.
    return clamp((I - graze) / max(1.0 - graze, 1.0e-3), 0.0, 1.0);
}

// Exact Smith masking for GGX, G1 = 2 / (1 + sqrt(1 + a^2 tan^2)): the lobe the multiple-
// scattering table (uGGXAlbedo, ggxAlbedoTable.ts) was measured with. The path tracer's twin
// is vndf.ts <fn>G1.
float ggxSmithG1(float NdotX, float alpha) {
    float c2 = max(NdotX * NdotX, 1.0e-8);
    return 2.0 / (1.0 + sqrt(1.0 + alpha * alpha * (1.0 - c2) / c2));
}

// The GGX lobe's energy, both render modes (the path tracer since 2026-12-17, Direct mode's
// Cook-Torrance from the same day):
//   msComp     — Turquin 2019 multiple-scattering compensation, 1 + F0 (1/E - 1), E the lobe's
//                single-scattering albedo at (NdotV, roughness) from uGGXAlbedo. Without it a
//                rough metal loses up to ~60% of its light (white-metal furnace, roughness 1).
//   specAlbedo — the light the coat reflects: F0·(E − B) + F90·B (B: the albedo with
//                F = (1 − V·H)^5). The matte base under the coat gets what it leaves, 1 − specAlbedo
//                (Kulla & Conty 2017) — both modes use it (Direct's Cook-Torrance per light and for the
//                environment, ADR-0148; the Legacy and Fast models keep their per-light kD).
// ggxAlbedoAt reads the table's (E, B); ggxLobeEnergyFrom turns them into the two outputs. Apart so
// the path tracer can read its two lobes' (the base's reflection and the Coat's) through one read.
vec2 ggxAlbedoAt(float NdotV, float roughness) {
    // The table's grid includes both ends: map onto texel centres (32 x 32).
    return textureLod(uGGXAlbedo, vec2(NdotV, roughness) * (31.0 / 32.0) + 0.5 / 32.0, 0.0).rg;
}
void ggxLobeEnergyFrom(vec2 EB, vec3 F0, out vec3 msComp, out vec3 specAlbedo) {
    msComp = vec3(1.0) + F0 * (1.0 / max(EB.x, 0.1) - 1.0);
    float f90 = clamp(dot(F0, vec3(50.0 * 0.33)), 0.0, 1.0);   // as fresnelSchlick
    specAlbedo = (F0 * (EB.x - EB.y) + f90 * EB.y) * msComp;
}
void ggxLobeEnergy(vec3 F0, float NdotV, float roughness, out vec3 msComp, out vec3 specAlbedo) {
    ggxLobeEnergyFrom(ggxAlbedoAt(NdotV, roughness), F0, msComp, specAlbedo);
}
`;

// Combined export for paths that need everything (Cook-Torrance, PT)
export const LIGHTING_SHARED = LIGHTING_SHARED_CORE + LIGHTING_SHARED_FRESNEL;

// ---------------------------------------------------------------------------
// LIGHT SPHERES — fully self-contained, injected by the lighting feature.
// All GLSL below is gated by #ifdef LIGHT_SPHERES (compile-time toggle).
// ---------------------------------------------------------------------------

// Core ray-sphere intersection — returns vec3(fade, lightIndex, insideFlag)
export const LIGHT_SPHERE_INTERSECTION_GLSL = `
#ifdef LIGHT_SPHERES
vec3 intersectLightSphere(vec3 ro, vec3 rd, float radiusJitter) {
    for (int i = 0; i < MAX_LIGHTS; i++) {
        if (i >= uLightCount) break;
        // Skip directional lights (type 1) — they have no position; a Point with a
        // Size (type 2) renders its ball as one of no size does (same data, same look).
        if (uLightIntensity[i] < 0.01 || uLightRadius[i] < 0.001) continue;
        if (uLightType[i] > 0.5 && uLightType[i] < 1.5) continue;
        // A Point's hidden ball (hideSphere): it still lights as its Size (an area
        // light, ADR-0153); only the rendered glowing ball goes.
        if (uLightHideEmitter[i] > 0.5) continue;

        vec3 oc = ro - uLightPos[i];
        float distSq = dot(oc, oc);
        float r = uLightRadius[i] * (1.0 + radiusJitter);
        float soft = uLightSoftness[i];

        // Halo: soft > 1 extends test radius beyond sphere
        float testR = r * max(1.0, soft);

        // Inside sphere: tint view
        if (distSq < testR * testR) {
            float dist = sqrt(distSq);
            float fade = 1.0 - dist / testR;
            fade = fade * fade * (3.0 - 2.0 * fade);
            if (fade > 0.001) return vec3(fade, float(i), 1.0);
        }

        // Ray-sphere intersection — chord-based thickness for volumetric look
        float b = dot(rd, oc);
        if (-b < 0.001) continue;

        float c = distSq - testR * testR;
        float disc = b * b - c;
        if (disc > 0.0) {
            // thickness: 0 at edge, 1 at center — gives natural 3D sphere falloff
            float thickness = sqrt(disc) / testR;

            // soft 0: solid orb, sharp edge (low exponent flattens brightness)
            // soft 1: gentle gradient, center-to-edge
            // soft 2: concentrated core, extended glow
            float fade = pow(thickness, 0.15 + soft * 1.4);

            // Energy conservation: as halo expands beyond r, dim proportionally
            // so it reads as "softer" not "bigger". r/testR = 1 when soft<=1.
            fade *= min(1.0, r / testR);

            if (fade > 0.001) return vec3(fade, float(i), 0.0);
        }
    }
    return vec3(0.0, -1.0, 0.0);
}
#endif
`;

// Miss logic — injected via builder.addMissLogic() into sampleMiss()
// Has access to: ro, rd, roughness, envScale (the sky's scale along this ray), env (modifiable)
export const LIGHT_SPHERE_MISS_GLSL = `
#ifdef LIGHT_SPHERES
{
    vec3 _lsHit = intersectLightSphere(ro, rd, 0.0);
    if (_lsHit.x > 0.0) {
        int _li = int(_lsHit.y);
        vec3 _lc = uLightColor[_li] * uLightIntensity[_li];
        // Fog the sphere by ITS OWN distance from the ray origin (same intersection
        // math as compositeLightSpheres) — the caller's applyEnvFog is a flat
        // far-plane mix that would wipe a NEAR emitter at full fog intensity.
        // Report the coverage via g_missSelfFogCover so that flat fog spares us.
        vec3 _oc = ro - uLightPos[_li];
        float _b = dot(rd, _oc);
        float _r = uLightRadius[_li];
        float _disc = _r * _r - (dot(_oc, _oc) - _b * _b);
        float _lsD = _disc > 0.0 ? max(0.001, -_b - sqrt(_disc)) : max(0.001, -_b);
        _lc = mix(_lc, fogRadiance(rd, envScale), smoothstep(uFogNear, uFogFar, _lsD) * uFogIntensity);
        env = mix(env, _lc, _lsHit.x);
        g_missSelfFogCover = _lsHit.x;
    }
}
#endif
`;

// Primary ray compositing — injected via builder.addCompositeLogic(), on the veil (main.ts, grep THE VEIL)
export const getLightSphereCompositeGLSL = () => `
#ifdef LIGHT_SPHERES
void compositeLightSpheres(vec3 ro, vec3 rd, inout vec4 veil, inout float d, bool hit, inout float volumetric, float seed) {
    // Stochastic radius jitter: +-2% per frame, accumulation averages into smooth AA edges.
    // Applied in navigation too so the seed frame's edge matches the converged one;
    // 'seed' (stochasticSeed) is frozen while moving (stable blue noise), so the
    // jittered edge stays put rather than shimmering.
    float radiusJitter = (fract(seed * 91.3) - 0.5) * 0.04;

    vec3 lsHit = intersectLightSphere(ro, rd, radiusJitter);
    if (lsHit.x > 0.001) {
        int li = int(lsHit.y);
        vec3 lc = uLightColor[li] * uLightIntensity[li];

        if (lsHit.z > 0.5) {
            // Inside sphere: tint the entire view like a glowing fog volume
            float cover = lsHit.x * 0.6;
            veil = mix(veil, vec4(lc, 0.0), cover);
            // The glow medium surrounds the camera (near field) — spare the tinted
            // fraction from the whole-path fog the post-process applies, same
            // rationale as the depth-tested branch below. d pulls toward the light
            // radius, not 0: the Main depth output feeds the navigation probe.
            volumetric *= 1.0 - cover;
            d = mix(d, min(d, uLightRadius[li]), cover);
        } else {
            // Outside: depth-test against fractal surface
            vec3 oc = ro - uLightPos[li];
            float b = dot(rd, oc);
            float r = uLightRadius[li] * (1.0 + radiusJitter);
            float disc = r * r - (dot(oc, oc) - b * b);
            float lightD = disc > 0.0 ? max(0.001, -b - sqrt(disc)) : max(0.001, -b);

            if (!hit || lightD < d) {
                veil = mix(veil, vec4(lc, 0.0), lsHit.x);
                // Fog correctness: traceScene integrated fog density along its FULL
                // march (to the geometry hit, or the miss exit ~MAX_DIST) — it never
                // knew this emitter sits in front. Without a rescale, the volumetric
                // fog term (applyPostProcessing runs AFTER this composite) paints that
                // whole-path fog over the sphere and wipes it. Rescale the accumulated
                // density to the sphere's depth (uniform-density approximation),
                // blended by sphere coverage so a faint halo keeps the fog behind it.
                // Distance fog needs no such fix — it reads d, updated below.
                volumetric *= mix(1.0, clamp(lightD / max(d, lightD), 0.0, 1.0), lsHit.x);
                d = lightD;
            }
        }
    }
}
#endif
`;
