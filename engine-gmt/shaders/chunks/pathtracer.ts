
import { getVNDFSamplerGLSL } from './vndf';
import { MAX_SHADOW_STEPS, hardMarchStepGLSL } from './lighting/shadows';

/**
 * medium: the fog as a participating medium (volumetric.ptVolumetric, ShaderBuilder.enablePathMedium).
 * Every piece of it is emitted through M() below, so with it off the program is byte-identical to
 * the path tracer before the medium existed (debug/test-trace-refine.mts block F proves it).
 * @see docs/adr/0151-fog-reach-path-traced-fog-as-a-medium.md
 */
export const getPathTracerGLSL = (isMobile: boolean, maxLights: number, stochasticShadows: boolean = true, medium: boolean = false,
    bounceGlow: boolean = false) => {
    const M = (glsl: string) => (medium ? glsl : '');
    // bounceGlow: the bounce march sums the glow (ShaderBuilder.addBounceGlow, the atmosphere feature
    // when glow is compiled); the path tracer adds it, so glow lights what it surrounds. Off (no
    // glow compiled), nothing is emitted for it. @see docs/adr/0151-fog-reach-path-traced-fog-as-a-medium.md
    const G = (glsl: string) => (bounceGlow ? glsl : '');

    // The lighting feature passes shadowsCompiled here (features/lighting, grep stochasticShadows).
    const shadowsCompiled = stochasticShadows;
    const loopLimit = isMobile ? '2' : 'maxBounces';
    // PT shadows are ALWAYS a single binary-visibility march (neeVisibility, GetHardShadow's math):
    // delta lights (point/directional) are physically hard-shadowed, and sphere
    // area lights aim lDir/distToLight at the per-frame surface sample (NEE), so
    // a hard test toward it is correct — their penumbra comes from accumulation,
    // not an analytic march. @see docs/adr/0074
    //
    // The stochastic JITTER (Soft Shadow Jitter, fake-soft for Point lights) is
    // now a RUNTIME toggle (`uAreaLights`), not a compile gate. The old design
    // emitted two separate marches behind `if (uAreaLights)` and feared ANGLE
    // would predicate both. Here the jitter is only a cheap perturbation of the
    // shadow-ray DIRECTION computed before the march — there is structurally ONE
    // march, so there is nothing to predicate: FPS is identical
    // when off, and toggling jitter needs no recompile. `jitterCapable` is the
    // remaining compile gate (ptStochasticShadows / mobile) for whether the
    // jitter ALU is compiled in at all.
    const jitterCapable = stochasticShadows && !isMobile;
    // The bounce's QMC loop draws no number for a decision that is not compiled in.
    const qmcSkipJitter = jitterCapable ? '' : `
            if (q == 2) continue;   // no shadow jitter compiled in`;
    // The light's shadow ray, for NEE's visibility march (neeVisibility). It is marched only when
    // the shadow feature is compiled (shadowsCompiled): the march it replaced, GetHardShadow, is
    // a stub returning 1.0 (visible) otherwise.
    const shadowLogic = (!jitterCapable ? `
        vec3 shadowDir = lDir;
        float shadowDist = distToLight;
    ` : `
        vec3 shadowDir = lDir;
        float shadowDist = distToLight;
        if (uAreaLights > 0.5) {
            // Stochastic jitter (runtime): perturb the ray within the light's
            // disc; softness emerges from accumulating jittered samples.
            vec2 jitter = jitterSample;
            vec3 sT, sB;
            buildTangentBasis(lDir, sT, sB);

            float spread = 2.0 / max(uShadowSoftness, 0.1);
            float r = sqrt(jitter.x) * spread;
            float theta = jitter.y * TAU;

            vec3 offsetDir = sT * cos(theta) * r + sB * sin(theta) * r;
            shadowDir = normalize(lDir + offsetDir);

            if (!isDirectional) {
                float radius = spread * distToLight;
                vec3 jitterOffset = (sT * cos(theta) + sB * sin(theta)) * sqrt(jitter.x) * radius;
                vec3 targetPos = uLightPos[lightIdx] + jitterOffset;
                vec3 tVec = targetPos - p_ray;
                shadowDist = length(tVec);
                shadowDir = tVec / max(1.0e-5, shadowDist);
            }

            #ifdef PT_AREA_LIGHTS
            // Sphere: shadow straight toward the NEE sphere sample — re-jittering
            // (uLightPos-based) would defeat sphere sampling.
            if (uLightType[lightIdx] > 1.5) { shadowDir = lDir; shadowDist = distToLight; }
            #endif
        }
    `) + `
        lightRay = NEERay(shadowRo, shadowDir, shadowDist, uShadowSteps, epsRateNEE * dot(shadowDir, viewDirNEE), ${shadowsCompiled});
    `;

    // NEE's light ray, in the two forms of the NEE block below (grep neeVisibility): its set-up
    // (lightIdx given), and its contribution once the march has found lightVisible.
    const neeLightDecls = `
                int lightIdx = 0;
                bool isDirectional = false;
                vec3 lDir = vec3(0.0, 1.0, 0.0);
                float distToLight = 0.0;
                bool lightShadowed = false;
                NEERay lightRay = NEE_NO_RAY;
                #ifdef PT_AREA_LIGHTS
                bool isSphere = false;
                float pdfSphereDir = 0.0;
                float sphereCenterDist = 0.0;
                #endif`;
    const neeLightSetup = `
                isDirectional = uLightType[lightIdx] > 0.5 && uLightType[lightIdx] < 1.5;
                // Footprint-relative bias (the old additive uShadowBias was
                // absolute — kills shadows at high zoom). Same ×500 mapping as pbr.ts.
                vec3 shadowRo = p_ray + n * (biasEps * (2.0 + uShadowBias * 500.0));

                vec3 lVec;
                #ifdef PT_AREA_LIGHTS
                // Sphere area light NEE: sample a direction uniformly inside the
                // cone the sphere subtends and aim the shadow ray at the point
                // where it meets the sphere. pdfSphereDir is the per-direction
                // PDF in solid-angle measure, already divided by light-selection
                // probability — the MIS pdf_light estimator.
                //
                // The radiance that makes the unoccluded total equal the light's
                // power under its own Falloff / Range is power·att / solidAngle,
                // and it cancels against 1/pdf. So the contribution below IS the
                // Point-light term, aimed at a point on the sphere: one distance
                // law for both light types and both render modes.
                //
                // Until 2026-10-13 this sampled the sphere's SURFACE and divided
                // the power by its area. Only the area cancelled against that pdf;
                // its d²/|cos| did not, so a built-in inverse-square was applied
                // on top of the light's own falloff — in the path tracer only.
                // @see docs/adr/0138-sphere-lights-follow-the-lights-falloff.md
                isSphere = uLightType[lightIdx] > 1.5 && uLightType[lightIdx] < 2.5;
                if (isSphere) {
                    vec2 areaNoise = sphereSample;
                    // When PT_NEE_ALL_LIGHTS, every light is evaluated so there's
                    // no selection-probability divisor — pass 1.
                    int pdfSel;
                    #ifdef PT_NEE_ALL_LIGHTS
                        pdfSel = 1;
                    #else
                        pdfSel = activeCount;
                    #endif
                    vec3 toCenter = uLightPos[lightIdx] - p_ray;
                    sphereCenterDist = max(1.0e-5, length(toCenter));
                    float lr = sphereLightApparentRadius(lightIdx, sphereCenterDist);
                    float coneExtent = sphereLightConeExtent(sphereCenterDist, lr);
                    // 1 - cos(theta), uniform in [0, coneExtent] = uniform in solid angle.
                    // sin² from the product form: stable where 1 - cos² is not.
                    float oneMinusCos = areaNoise.x * coneExtent;
                    float cosT = 1.0 - oneMinusCos;
                    float sin2T = oneMinusCos * (2.0 - oneMinusCos);
                    float sinT = sqrt(max(0.0, sin2T));
                    float phi = TAU * areaNoise.y;
                    vec3 coneAxis = toCenter / sphereCenterDist;
                    vec3 coneT, coneB;
                    buildTangentBasis(coneAxis, coneT, coneB);
                    vec3 coneDir = coneT * (cos(phi) * sinT) + coneB * (sin(phi) * sinT) + coneAxis * cosT;
                    // Where that direction meets the near side of the sphere.
                    float halfChord = sqrt(max(0.0, lr * lr - sphereCenterDist * sphereCenterDist * sin2T));
                    distToLight = max(1.0e-5, sphereCenterDist * cosT - halfChord);
                    lVec = coneDir * distToLight;
                    pdfSphereDir = 1.0 / (max(1.0e-12, TAU * coneExtent) * float(pdfSel));
                } else
                #endif
                if (isDirectional) {
                    lVec = uLightDir[lightIdx]; // Already "toward light" from uniform manager
                    distToLight = DIR_LIGHT_DIST;
                } else {
                    lVec = uLightPos[lightIdx] - p_ray;
                    distToLight = length(lVec);
                }

                lDir = isDirectional ? normalize(lVec) : lVec / max(1.0e-5, distToLight);

                lightShadowed = uShadows > 0.5 && uLightShadows[lightIdx] > 0.5;
                if (lightShadowed) {
                    ${shadowLogic}
                }`;
    const neeLightContrib = `
                float shadow = 1.0;
                if (lightShadowed) shadow = mix(1.0, lightVisible ? 1.0 : 0.0, uShadowIntensity);
                if (shadow > 0.01) {
                    float ndotl = max(0.0, dot(n, lDir));

                    // Branchless attenuation (see pbr.ts LOOP_OPEN). A sphere falls
                    // off from its CENTRE, as it does in Direct mode, not from
                    // whichever surface point this sample landed on.
                    float attDist = distToLight;
                    #ifdef PT_AREA_LIGHTS
                    if (isSphere) attDist = sphereCenterDist;
                    #endif
                    float att = 1.0;
                    if (!isDirectional && (uLightFalloff[lightIdx] + uLightFalloffType[lightIdx]) > 0.001) {
                        float d2_att = attDist * attDist;
                        att = 1.0 / (1.0 + uLightFalloff[lightIdx] * d2_att + uLightFalloffType[lightIdx] * attDist);
                    }

                    // The glossy lobes, the base's and the Coat's (layeredSpec), and the matte base;
                    // msComp and diffuseLayer already carry what the coat passes.
                    float ndotl_s = max(0.001, ndotl);
                    vec3 spec = layeredSpec(n, viewDir, lDir, NdotV, ndotl_s, a_ggx, F0, msComp, a_coat, coatF0, coatLobe);

                    vec3 kD_nee = diffuseLayer;

                    // Compensation factor = 1 / light-selection PDF: one of N picked
                    // uniformly → activeCount; PT_NEE_ALL_LIGHTS evaluates every
                    // light → 1. Sphere lights take the same factor: their
                    // radiance / pdfSphereDir has already cancelled to the
                    // Point-light term (see the NEE comment above).
                    float pdf;
                    #ifdef PT_NEE_ALL_LIGHTS
                        pdf = 1.0;
                    #else
                        pdf = float(activeCount);
                    #endif

                    vec3 lightFlux = uLightColor[lightIdx] * uLightIntensity[lightIdx];
                    vec3 directContrib = (kD_nee * albedo * uDiffuse / PI + spec) * lightFlux * ndotl * shadow * att * ao * pdf;${M(`
                    // In the fog: the phase function instead of the BSDF and its cosine. From either, the
                    // light arrives through the fog between (mediumTransmittance; a sun's ray runs out).
                    if (inMedium) directContrib = hgPhase(dot(currentRd, lDir), uVolAnisotropy) * lightFlux * shadow * att * pdf;
                    directContrib *= mediumTransmittance(p_ray, lDir, isDirectional ? 1.0e30 : distToLight);`)}

                    // For delta lights (point/directional), pdf_light is a delta
                    // and pdf_bsdf is bounded → w_nee = 1, no weighting needed.
                    // Sphere lights have finite densities on both sides.
                    float w_nee = 1.0;
                    #ifdef PT_AREA_LIGHTS
                    if (isSphere) {
                        float pdf_bsdf_nee = pdfBSDF(n, viewDir, lDir, roughness, probSpec, coatRough, coatShare);${M(`
                        if (inMedium) pdf_bsdf_nee = hgPhase(dot(currentRd, lDir), uVolAnisotropy);`)}
                        w_nee = misPower2(pdfSphereDir, pdf_bsdf_nee);
                    }
                    #endif

                    radiance += clampByLuminance(w_nee * directContrib * throughput);
                }`;


    // THE SURFACE'S BSDF STATE for NEE and the bounce: F0, the lobes' energies (the base's reflection
    // and the Coat's), their weights and the lobe probabilities. Set AFTER NEE's visibility march
    // (the NEE block, grep neeVisibility), not before it, so none of it is carried across the march:
    // with the Coat's state added before the march, a path-traced frame ran 35-60% slower with the
    // Coat at 0, on bonetower or metallonian depending on how the coat's pass was folded in (the
    // march's live set crossing a register limit; GPU timer, RTX 5070 Ti, 2026-12-21). Set after it,
    // both were level with the program before the Coat. Under PT_NEE_ALL_LIGHTS each light is marched
    // in the loop that uses this, so there it is set before NEE. Text emitted at one place per build.
    // @see docs/adr/0150-the-coat-a-clear-layer-over-the-material.md
    const bsdfState = `
            F0 = mix(vec3(0.04) * uSpecular, albedo, uReflection);  // 0.04 = standard dielectric F0 (4% reflectance at normal incidence)

            // GGX alpha. The BRDF's masking is exact Smith G2 = G1(V)·G1(L)
            // (sampleGGXVNDFG1): the same BRDF the bounce sampler's weight assumes.
            a_ggx = roughness * roughness;

            // THE COAT (materials.coat): a clear layer over all of the base. It reflects coatAlb
            // of the light (a white GGX lobe, Fresnel from its IOR, its own roughness, regularised
            // per bounce as the base's is); the surface under it gets the rest, tinted by its Color
            // (coatPass), which scales the base's two lobes wherever they are weighted: light
            // sampling, env NEE, the bounce. Coat 0: coatPass 1, no coat lobe, the BSDF as before.
            coatRough = max(max(uCoatRoughness, 0.04), 0.1 * float(bounce));
            a_coat = coatRough * coatRough;
            coatF0 = (uCoatIor - 1.0) / (uCoatIor + 1.0);
            coatF0 *= coatF0;

            // The two lobes' energies (shared.ts ggxLobeEnergy), the base's reflection's and the
            // Coat's, through ONE read of the albedo table in a loop fxc cannot unroll: as a second
            // read, the coat's made a path-traced frame 68% slower with the Coat at 0 (boot scene,
            // RTX 5070 Ti, GPU timer, 2026-12-21). @see docs/adr/0149-one-call-site-in-an-opaque-loop.md
            vec2 ebBase = vec2(1.0, 0.0), ebCoat = vec2(1.0, 0.0);
            for (int k = 0; k < 2 + uOpaqueZero; k++) {
                vec2 eb = ggxAlbedoAt(NdotV, k == 0 ? roughness : coatRough);
                if (k == 0) ebBase = eb; else ebCoat = eb;
            }
            vec3 specAlbedo, coatMs, coatAlbV;
            ggxLobeEnergyFrom(ebBase, F0, msComp, specAlbedo);
            ggxLobeEnergyFrom(ebCoat, vec3(coatF0), coatMs, coatAlbV);
            diffuseLayer = (vec3(1.0) - specAlbedo) * (1.0 - uReflection);   // what the base's reflection leaves the matte base

            float coatAlb = uCoat * coatAlbV.x;    // the share of the light the coat reflects
            coatLobe = uCoat * coatMs.x;     // its GGX lobe's scale
            vec3 coatPass = (1.0 - coatAlb) * mix(vec3(1.0), uCoatColor, uCoat);
            // Folded into the base's two lobe weights here, once: msComp and diffuseLayer carry
            // what the coat passes from now on (see bsdfState's note on where this runs).
            vec3 specAlbedoPass = specAlbedo * coatPass;
            msComp *= coatPass;
            diffuseLayer *= coatPass;

            // probSpec: MIS reads the same mixture density that the bounce-direction
            // sampler uses below: the lobes' albedos (the base's
            // reflection, specAlbedo, the matte base's share of what it leaves, and the
            // coat's). probSpec is the glossy picks, coat and base reflection together;
            // coatShare is the coat's part of them.
            vec3 weightSpec = specAlbedoPass;
            weightDiff = diffuseLayer * albedo * uDiffuse;
            float lumSpec = luminance(weightSpec);
            float lumDiff = luminance(weightDiff);
            probSpec = (lumSpec + coatAlb) / max(0.0001, lumSpec + lumDiff + coatAlb);
            float smoothness = 1.0 - (coatAlb > 0.0 ? min(roughness, coatRough) : roughness);
            probSpec = mix(probSpec, 1.0, smoothness * 0.4);
            probSpec = clamp(probSpec, 0.05, 0.95);
            coatShare = coatAlb / max(0.0001, coatAlb + lumSpec);
`;

    // THE FOG AS A MEDIUM (volumetric.ptVolumetric; emitted only with it, through M()). It fills the
    // ball of radius Reach (uVolReach) around the camera, which sits at the origin of the camera-local
    // frame: extinction uVolDensity · exp(-Height Falloff · |world y - Height Origin|) (the Direct god
    // rays' density, volumetric_scatter.ts), single-scattering albedo clamp(Scatter Tint, 0, 1),
    // Henyey-Greenstein phase with g = Anisotropy. The height is linear along a ray, so the optical
    // depth has a closed form: free flights are drawn by inverting it and shadow rays take exp(-depth),
    // both exact, one number per segment and no loop (delta and ratio tracking against the majorant
    // estimate the same thing with a loop of random steps). @see docs/adr/0151-fog-reach-path-traced-fog-as-a-medium.md
    // @invariant a white fog (albedo 1) around a white object in a uniform sky changes nothing, object
    //   or sky, and a black fog dims the sky to exactly exp(-Density · Reach) — proven by: npm run test:pt-furnace
    // @invariant with Volume Scatter not compiled, no text of the medium is emitted — proven by: npm run test:refine
    const mediumGLSL = `// ------------------------------------------------------------------
// THE FOG AS A MEDIUM (volumetric.ptVolumetric, ADR-0151)
// ------------------------------------------------------------------
// Height above Height Origin of a camera-local point, in world units (volumetric_scatter.ts's).
float mediumHeight(vec3 p) {
    return (p + uCameraPosition + uSceneOffsetHigh + uSceneOffsetLow).y - uVolHeightOrigin;
}

// The stretch [x, y] of o + w·t, t in [0, tEnd], inside the fog's ball (radius Reach around the
// camera). Empty when x >= y (intersectSphere's miss is (1, 0)).
vec2 mediumSpan(vec3 o, vec3 w, float tEnd) {
    vec2 s = intersectSphere(o, w, uVolReach);
    return vec2(max(s.x, 0.0), min(s.y, tEnd));
}

// Optical depth of the fog along o + w·t over [ta, tb]. With Height Falloff k the density is
// uVolDensity·exp(-k·|h|), h linear in t: the integral of exp(-k|h|) over [h0, h1] is
// |e0 - e1| / k on one side of h = 0, (2 - e0 - e1) / k across it (e = exp(-k|h|)).
float mediumDepth(vec3 o, vec3 w, float ta, float tb) {
    if (tb <= ta) return 0.0;
    float k = uVolHeightFalloff;
    if (k <= 0.001) return uVolDensity * (tb - ta);
    float h0 = mediumHeight(o + w * ta);
    float dh = w.y * (tb - ta);
    // Near level the closed form cancels; the mid-point density is exact to (k·dh)² / 24.
    if (abs(dh) * k < 1.0e-3) return uVolDensity * exp(-k * abs(h0 + 0.5 * dh)) * (tb - ta);
    float h1 = h0 + dh;
    float e0 = exp(-k * abs(h0)), e1 = exp(-k * abs(h1));
    float I = h0 * h1 >= 0.0 ? abs(e0 - e1) : 2.0 - e0 - e1;
    return uVolDensity * I / k * (tb - ta) / abs(dh);
}

// How much light gets through the fog from o along w over t in [0, tEnd]: exp(-depth).
float mediumTransmittance(vec3 o, vec3 w, float tEnd) {
    if (uVolEnabled < 0.5 || uVolDensity <= 0.001) return 1.0;
    vec2 s = mediumSpan(o, w, tEnd);
    return exp(-mediumDepth(o, w, s.x, s.y));
}

// Where the segment o + w·t, t in [0, tEnd], first scatters in the fog, drawn from the fog's own
// free-flight distribution with the uniform number u (the depth reached is -log(1 - u), solved for
// t), or -1 when it gets through: that happens with probability exp(-depth), the transmittance.
// Sampled so, a collision's weight is the albedo and a pass's is 1.
float mediumFlight(vec3 o, vec3 w, float tEnd, float u) {
    vec2 s = mediumSpan(o, w, tEnd);
    if (s.x >= s.y) return -1.0;
    float tau = -log(1.0 - u);
    float len = s.y - s.x;
    float k = uVolHeightFalloff;
    float t;
    if (k <= 0.001) {
        t = tau / uVolDensity;
    } else {
        float h0 = mediumHeight(o + w * s.x);
        float dh = w.y * len;
        if (abs(dh) * k < 1.0e-3) {
            t = tau / (uVolDensity * exp(-k * abs(h0 + 0.5 * dh)));   // as mediumDepth near level
        } else {
            // F(h) = sign(h)·(1 - exp(-k|h|)) / k is the integral of exp(-k|h|) from 0: odd, rising,
            // bounded by 1/k. The depth from h0 to h is |F(h) - F(h0)|·uVolDensity / |w.y|.
            float Ft = sign(h0) * (1.0 - exp(-k * abs(h0))) / k + sign(dh) * tau * abs(w.y) / uVolDensity;
            float kF = k * abs(Ft);
            if (kF >= 1.0) return -1.0;   // more depth than the fog holds that way
            t = (sign(Ft) * -log(1.0 - kF) / k - h0) / w.y;
        }
    }
    return t < len ? s.x + t : -1.0;
}

// Henyey-Greenstein, cosT the cosine between the light's direction of travel and where it scatters
// to (g > 0 scatters forward). Its value is also sampleHG's pdf.
float hgPhase(float cosT, float g) {
    float d = max(1.0e-6, 1.0 + g * g - 2.0 * g * cosT);
    return (1.0 - g * g) / (4.0 * PI * d * sqrt(d));
}

// A direction scattered from travel direction wIn, drawn from hgPhase (inverted CDF): its weight,
// phase / pdf, is 1.
vec3 sampleHG(vec3 wIn, float g, vec2 u) {
    float cosT = 1.0 - 2.0 * u.x;
    if (abs(g) > 1.0e-3) {
        float s = (1.0 - g * g) / (1.0 - g + 2.0 * g * u.x);
        cosT = clamp((1.0 + g * g - s * s) / (2.0 * g), -1.0, 1.0);
    }
    float sinT = sqrt(max(0.0, 1.0 - cosT * cosT));
    float phi = TAU * u.y;
    vec3 t, b;
    buildTangentBasis(wIn, t, b);
    return normalize(t * (sinT * cos(phi)) + b * (sinT * sin(phi)) + wIn * cosT);
}

`;

    return `
// ------------------------------------------------------------------
// MONTE CARLO PBR PATH TRACER
// ------------------------------------------------------------------

float luminance(vec3 c) {
    return dot(c, vec3(0.2126, 0.7152, 0.0722));
}

// HDR firefly suppression with a SOFT knee. A hard clamp (min(1, max/l)) maps
// every bright sample to exactly uPTMaxLuminance, collapsing bright reflected
// regions into a flat plateau. Instead, pass through luminance ≤ t unchanged
// and smoothly compress the excess toward an asymptote of 2·t — monotonic, so
// brighter stays brighter (relative contrast preserved) while rare extreme
// spikes are still bounded (≤ 2·t). Less biased than the hard clamp; raise
// uPTMaxLuminance to push the knee up. Applied AFTER throughput. @see docs/adr/0071
vec3 clampByLuminance(vec3 c) {
    float l = luminance(c);
    float t = uPTMaxLuminance;
    if (l <= t) return c;
    float ln = t + t * (1.0 - exp(-(l - t) / t));   // -> 2·t as l -> inf
    return c * (ln / max(l, 0.001));
}

// seedVec must be uniform: the throughput weight assumes exactly the cosine pdf.
// (Until 2026-12 seedVec.x went through fract(x * phi), which is not uniform: it
// sampled within ~52° of the normal twice as densely as the rest, unweighted.)
vec3 cosineSampleHemisphere(vec3 n, vec2 seedVec) {
    float r = seedVec.x;
    float angle = seedVec.y * TAU;
    vec2 p = vec2(sqrt(r) * cos(angle), sqrt(r) * sin(angle));
    vec3 t, b;
    buildTangentBasis(n, t, b);
    float rz = sqrt(max(0.0, 1.0 - dot(p, p)));
    return normalize(t * p.x + b * p.y + n * rz);
}

// GGX VNDF bounce sampler — bounded spherical caps, shared with the raymarched
// reflection path via one emitter (no duplicate algorithm). The previous Heitz
// 2018 routine is superseded: spherical caps is cheaper, never samples below the
// horizon, and the bound trims occluded normals on rough surfaces. The bounce
// seed (qmc2) is passed straight through. @see docs/adr/0068
${getVNDFSamplerGLSL('sampleGGXVNDF')}

#ifdef PT_AREA_LIGHTS
// A sphere light's distance law is the light's own Falloff / Range — the same
// one a Point light has, applied the same way Direct mode applies it (pbr.ts
// shades a Sphere as a Point at its centre). The sphere contributes SHAPE only:
// a penumbra from its real extent, and a highlight on glossy surfaces.
// @see docs/adr/0138-sphere-lights-follow-the-lights-falloff.md
//
// The radius it presents to a receiver distC from its centre is capped at a 30°
// half-angle: closer than two radii, the receiver sees a sphere of radius
// distC/2. Without the cap a surface INSIDE the light's radius (routine in a
// close-up: a new Sphere light defaults to radius 0.5) is lit only from the
// sphere's far inner wall, which its own surroundings occlude — measured 0.004
// against a Point light's 0.046. NEE, the bounce-ray hit test and the env-NEE
// blocker all take the radius from here, so both MIS halves describe one light.
float sphereLightApparentRadius(int i, float distC) {
    return min(uLightRadius[i], 0.5 * distC);
}

// Closest-hit test against type-2 sphere area lights for the path tracer's
// geometric integration of the light surface. Distinct from
// intersectLightSphere() in shared.ts, which renders the visible emitter
// (chord-thickness shading, halo softness) and is gated on type-0 only.
// ro is the receiver the ray left, which is what makes the apparent radius
// above well defined here.
float intersectAreaLight(vec3 ro, vec3 rd, float tMax, out int outIdx) {
    float tBest = tMax;
    outIdx = -1;
    for (int i = 0; i < MAX_LIGHTS; i++) {
        if (i >= uLightCount) break;
        if (uLightType[i] < 1.5 || uLightType[i] > 2.5) continue;
        if (uLightIntensity[i] < 0.01) continue;
        if (uLightRadius[i] < 0.001) continue;

        vec3 fromLight = ro - uLightPos[i];
        vec2 hit = intersectSphere(fromLight, rd, sphereLightApparentRadius(i, length(fromLight)));
        if (hit.x > hit.y) continue;                       // miss sentinel
        float t = hit.x > 1.0e-4 ? hit.x : hit.y;          // pick exit if origin inside
        if (t < 1.0e-4 || t >= tBest) continue;
        tBest = t; outIdx = i;
    }
    return outIdx >= 0 ? tBest : -1.0;
}

// 1 - cos(half-angle) of the cone a sphere light subtends from distC away; TAU
// times it is the solid angle. radius is the APPARENT radius, so
// radius <= distC/2 always holds and the receiver is never inside. Written
// x / (1 + sqrt(1 - x)), not 1 - sqrt(1 - x): the direct form cancels to 0 in
// float32 for a small or distant light, and the pdf divides by the solid angle.
float sphereLightConeExtent(float distC, float radius) {
    float s2 = (radius * radius) / max(distC * distC, 1.0e-20);
    return s2 / (1.0 + sqrt(1.0 - s2));
}
#endif

// Veach 1995 power-heuristic (β=2): w_A = pdf_A² / (pdf_A² + pdf_B²).
// Caller picks which estimator's PDF goes in pdfA — pass yours first.
float misPower2(float pdfA, float pdfB) {
    float a2 = pdfA * pdfA;
    float b2 = pdfB * pdfB;
    return a2 / max(1.0e-20, a2 + b2);
}

// QMC dimension ids (blue_noise.ts qmc2): one per random decision per bounce.
// QMC_LENS (0) is the camera's.
const int QMC_PT_FIRST      = 1;
const int QMC_PT_PER_BOUNCE = ${medium ? 7 : 6};   // +0 light pick / lobe, +1 sphere-light point, +2 shadow jitter, +3 env-NEE direction, +4 bounce direction, +5 Russian roulette${M(', +6 the fog\'s free flight')}

#ifdef PT_ENV_MIS
#ifdef PT_ENV_MIS_IS
// Env-map luminance importance sampling. Two-LUT inverse CDF (Pharr/Jakob/
// Humphreys §13.6.5): binary search the marginal for a row, then binary
// search that row's conditional for a column, then place the direction inside
// that cell with the rest of the seed (continuous, not the cell centre).
//
// CPU side (features/reflections/env_cdf.buildEnvCDF) computes the CDFs
// from a downsampled env map weighted by sin(θ). The GLSL is just lookup +
// arithmetic; no per-frame rebuild.
//
// PDF (Pharr §14.2.4): pdf(ω) = (W·H · L_ij) / (TAU·PI · sin(θ) · lumIntegral).
// L_ij is recovered from successive-difference of the conditional CDF row,
// which avoids carrying a third texture.

const int ENV_CDF_SEARCH_STEPS = 9;  // log2(256) + 1 — covers up to W=256 rows/cols

int binarySearchCDF1D(sampler2D cdf, float target, int N, float fixedX) {
    int lo = 0;
    int hi = N - 1;
    for (int k = 0; k < ENV_CDF_SEARCH_STEPS; k++) {
        if (lo >= hi) break;
        int mid = (lo + hi) >> 1;
        // 1D lookup: y axis is the search axis when fixedX=0.5/W and the
        // texture is laid out as 1×H. Conditional row uses fixedX = (j+0.5)/H
        // and searches along x.
        vec2 uv = vec2(fixedX, (float(mid) + 0.5) / float(N));
        float v = textureLod(cdf, uv, 0.0).r;
        if (v < target) lo = mid + 1; else hi = mid;
    }
    return lo;
}

int binarySearchCDFRow(sampler2D cdf, float target, int W, float row_v) {
    int lo = 0;
    int hi = W - 1;
    for (int k = 0; k < ENV_CDF_SEARCH_STEPS; k++) {
        if (lo >= hi) break;
        int mid = (lo + hi) >> 1;
        vec2 uv = vec2((float(mid) + 0.5) / float(W), row_v);
        float v = textureLod(cdf, uv, 0.0).r;
        if (v < target) lo = mid + 1; else hi = mid;
    }
    return lo;
}

vec3 sampleEnvImportance(vec2 seed, out float pdf) {
    int W = int(uEnvCDFSize.x);
    int H = int(uEnvCDFSize.y);

    // Stub guard — when the CDF hasn't been built (or env source is gradient/
    // procedural), fall back to uniform sphere so the call site stays safe.
    if (W <= 1 || H <= 1) {
        float z = 1.0 - 2.0 * seed.x;
        float r = sqrt(max(0.0, 1.0 - z * z));
        float phi = TAU * seed.y;
        pdf = 1.0 / (4.0 * PI);
        return vec3(r * cos(phi), r * sin(phi), z);
    }

    // 1. Marginal search → row index j.
    int j = binarySearchCDF1D(uEnvCDFMarginal, seed.x, H, 0.5);
    float row_v = (float(j) + 0.5) / float(H);

    // 2. Conditional search within row j → column index i.
    int i = binarySearchCDFRow(uEnvCDFConditional, seed.y, W, row_v);

    // 3. The cell's steps in the two CDFs: its probability, and where the seed fell.
    float c1 = textureLod(uEnvCDFConditional, vec2((float(i) + 0.5) / float(W), row_v), 0.0).r;
    float c0 = i > 0 ? textureLod(uEnvCDFConditional, vec2((float(i - 1) + 0.5) / float(W), row_v), 0.0).r : 0.0;
    float m1 = textureLod(uEnvCDFMarginal, vec2(0.5, row_v), 0.0).r;
    float m0 = j > 0 ? textureLod(uEnvCDFMarginal, vec2(0.5, (float(j - 1) + 0.5) / float(H)), 0.0).r : 0.0;
    float du = c1 - c0;
    float dv = m1 - m0;

    // 4. A point INSIDE the cell, placed by where the seed fell within the cell's
    //    CDF steps (PBRT's continuous 2D distribution: uniform in (u, v) over the
    //    cell). The cell centre alone (until 2026-12-17) saw a sun smaller than a
    //    cell only if the sun covered the centre — NEE had read a blurred mip to
    //    hide that, which blurred the sun's shadows to a whole cell.
    //    Convention, as env.ts: θ = v · π, φ = (u - 0.5) · TAU,
    //      dir.x = cos(φ) sin(θ) ; .y = -cos(θ) ; .z = sin(φ) sin(θ)
    float fu = clamp((seed.y - c0) / max(du, 1.0e-12), 0.0, 0.999999);
    float fv = clamp((seed.x - m0) / max(dv, 1.0e-12), 0.0, 0.999999);
    // 4b. The SUB-CELL (env_cdf.ts EnvCDFTextures): the cell's own K x K distribution picks a
    //     sub-row, then a sub-column, from where the seed fell within the cell's steps, so a
    //     sample aimed at a cell holding a sun lands on the sun rather than anywhere in the cell.
    float subP = 1.0;   // the sub-cell's share of its cell x K² (1 when there is no sub-level)
    int K = int(uEnvCDFSubK + 0.5);
    if (K > 1) {
        int r = K - 1; float s0 = 0.0, s1 = 1.0;
        for (int t = 0; t < 7; t++) {           // the last sub-row's CDF is 1: no fetch
            if (t >= K - 1) break;
            float c = texelFetch(uEnvCDFSubMarginal, ivec2(i, j * K + t), 0).r;
            if (fv < c) { r = t; s1 = c; break; }
            s0 = c;
        }
        int q = K - 1; float q0 = 0.0, q1 = 1.0;
        for (int t = 0; t < 7; t++) {
            if (t >= K - 1) break;
            float c = texelFetch(uEnvCDFSubConditional, ivec2(i * K + t, j * K + r), 0).r;
            if (fu < c) { q = t; q1 = c; break; }
            q0 = c;
        }
        fv = (float(r) + clamp((fv - s0) / max(s1 - s0, 1.0e-12), 0.0, 0.999999)) / float(K);
        fu = (float(q) + clamp((fu - q0) / max(q1 - q0, 1.0e-12), 0.0, 0.999999)) / float(K);
        subP = (s1 - s0) * (q1 - q0) * float(K * K);
    }
    float u = (float(i) + fu) / float(W);
    float v = (float(j) + fv) / float(H);
    float theta = v * PI;
    float phi   = (u - 0.5) * TAU;
    float sinT = sin(theta);
    float cosT = cos(theta);
    // Direction in CDF (pre-rotation env) space; rotate back to world so
    // shadow-trace and BSDF eval are in the right basis. GetEnvMap will
    // re-apply the forward rotation when sampling the texture, returning
    // to CDF space — no double-rotation.
    vec3 dir = vec3(cos(phi) * sinT, -cosT, sin(phi) * sinT);
    // Inverse rotation = transpose. v*M in GLSL = M^T * v (row-vector
    // convention), giving the inverse without an explicit transpose().
    dir = dir * uEnvRotationMatrix;

    // 5. pdf per solid angle at this point (Pharr/Jakob/Humphreys §14.2.4):
    //      du · dv = probability of the cell = L_ij · sin(θ_j) / S
    //      uniform in (u, v) over a cell of area 1/(W·H) → dω = sin(θ) · TAU·π / (W·H)
    //      pdf(ω) = (du · dv · W·H) / (TAU·π · sin(θ))   — sinθ of THIS point,
    //    as pdfEnvImportance evaluates it for any direction.
    pdf = (du * dv * subP * float(W) * float(H)) / (TAU * PI * max(1.0e-6, sinT));
    if (pdf <= 1.0e-10) pdf = 1.0 / (4.0 * PI);

    return dir;
}

float pdfEnvImportance(vec3 dir) {
    int W = int(uEnvCDFSize.x);
    int H = int(uEnvCDFSize.y);
    if (W <= 1 || H <= 1) return 1.0 / (4.0 * PI);

    // Forward map: direction → (i, j). Inverse of the convention in
    // sampleEnvImportance. Apply uEnvRotationMatrix here too — the CDF
    // lives in pre-rotation env space, the BSDF-side dir is in world.
    vec3 d = uEnvRotationMatrix * dir;
    float theta = acos(clamp(-d.y, -1.0, 1.0));
    float phi   = atan(d.z, d.x);
    float v = theta / PI;
    float u = phi / TAU + 0.5;
    int i = clamp(int(u * float(W)), 0, W - 1);
    int j = clamp(int(v * float(H)), 0, H - 1);

    float row_v = (float(j) + 0.5) / float(H);
    float c1 = textureLod(uEnvCDFConditional, vec2((float(i) + 0.5) / float(W), row_v), 0.0).r;
    float c0 = i > 0 ? textureLod(uEnvCDFConditional, vec2((float(i - 1) + 0.5) / float(W), row_v), 0.0).r : 0.0;
    float m1 = textureLod(uEnvCDFMarginal, vec2(0.5, row_v), 0.0).r;
    float m0 = j > 0 ? textureLod(uEnvCDFMarginal, vec2(0.5, (float(j - 1) + 0.5) / float(H)), 0.0).r : 0.0;

    float du = c1 - c0;
    float dv = m1 - m0;
    // The sub-cell's share (see sampleEnvImportance 4b).
    float subP = 1.0;
    int K = int(uEnvCDFSubK + 0.5);
    if (K > 1) {
        int q = clamp(int((u * float(W) - float(i)) * float(K)), 0, K - 1);
        int r = clamp(int((v * float(H) - float(j)) * float(K)), 0, K - 1);
        float s1 = r < K - 1 ? texelFetch(uEnvCDFSubMarginal, ivec2(i, j * K + r), 0).r : 1.0;
        float s0 = r > 0 ? texelFetch(uEnvCDFSubMarginal, ivec2(i, j * K + r - 1), 0).r : 0.0;
        float q1 = q < K - 1 ? texelFetch(uEnvCDFSubConditional, ivec2(i * K + q, j * K + r), 0).r : 1.0;
        float q0 = q > 0 ? texelFetch(uEnvCDFSubConditional, ivec2(i * K + q - 1, j * K + r), 0).r : 0.0;
        subP = (s1 - s0) * (q1 - q0) * float(K * K);
    }
    float pdf = (du * dv * subP * float(W) * float(H)) / (TAU * PI * max(1.0e-6, sin(theta)));
    return pdf > 1.0e-10 ? pdf : 1.0 / (4.0 * PI);
}
#endif

// Procedural-sky sun importance sampling. The procedural sky has no luminance
// CDF (that's texture-only), so its concentrated sun lobe — proceduralSunDir(),
// pow(cos,100) in env.ts — was sampled only by the uniform sphere, hitting the
// ~7° sun cone <1% of the time → noise on rough/diffuse surfaces. Sample a
// MIXTURE: probability PROC_SUN_PROB a uniform cone around the sun, else a
// uniform sphere. The mixture pdf keeps the env-vs-BSDF MIS exactly correct
// (sampleEnvDirection and pdfEnvSample return the SAME density). @see docs/adr/0070
const float PROC_SUN_COS_MAX = 0.98;  // ~11° cone — covers the bright sun lobe
const float PROC_SUN_PROB    = 0.5;   // mixture weight for the sun branch

float pdfProceduralEnv(vec3 dir) {
    float coneInside = (dot(dir, proceduralSunDir()) >= PROC_SUN_COS_MAX)
        ? 1.0 / (TAU * (1.0 - PROC_SUN_COS_MAX)) : 0.0;
    return PROC_SUN_PROB * coneInside + (1.0 - PROC_SUN_PROB) * (1.0 / (4.0 * PI));
}

vec3 sampleProceduralEnv(vec2 seed, out float pdf) {
    vec3 sunDir = proceduralSunDir();
    vec3 dir;
    if (seed.x < PROC_SUN_PROB) {
        // Uniform cone around the sun. Reuse seed.x (rescaled) as a sample dim.
        float u1 = seed.x / PROC_SUN_PROB;
        float cosT = 1.0 - u1 * (1.0 - PROC_SUN_COS_MAX);
        float sinT = sqrt(max(0.0, 1.0 - cosT * cosT));
        float ph = TAU * seed.y;
        vec3 t, b; buildTangentBasis(sunDir, t, b);
        dir = normalize(t * (sinT * cos(ph)) + b * (sinT * sin(ph)) + sunDir * cosT);
    } else {
        float u1 = (seed.x - PROC_SUN_PROB) / (1.0 - PROC_SUN_PROB);
        float z = 1.0 - 2.0 * u1;
        float r = sqrt(max(0.0, 1.0 - z * z));
        float ph = TAU * seed.y;
        dir = vec3(r * cos(ph), r * sin(ph), z);
    }
    pdf = pdfProceduralEnv(dir);  // full mixture density, not the chosen branch's
    return dir;
}

// Direction sampling + PDF for the env estimator. Procedural sky → analytic sun
// mixture; texture env under PT_ENV_MIS_IS → luminance CDF; otherwise uniform
// sphere (Marsaglia 1972, pdf = 1/(4π)). Same call sites, runtime-selected.
vec3 sampleEnvDirection(vec2 seed, out float pdf) {
    // The procedural sky's own sampler only when it is the whole environment: with the overlay
    // on (Sky or Sun lights, ADR-0144) the importance map holds the composite, procedural ground included.
    if (uEnvSource < 0.5 && uUseEnvMap < 0.5 && uEnvOverlayOn < 0.5) return sampleProceduralEnv(seed, pdf);
#ifdef PT_ENV_MIS_IS
    return sampleEnvImportance(seed, pdf);
#else
    float z = 1.0 - 2.0 * seed.x;
    float r = sqrt(max(0.0, 1.0 - z * z));
    float phiU = TAU * seed.y;
    pdf = 1.0 / (4.0 * PI);
    return vec3(r * cos(phiU), r * sin(phiU), z);
#endif
}

// PDF lookup for the BSDF-side MIS weight at the !hit branch. Argument is
// the world-space direction the bounce ray escaped along. Must mirror
// sampleEnvDirection's density branch-for-branch or MIS goes biased.
float pdfEnvSample(vec3 dir) {
    if (uEnvSource < 0.5 && uUseEnvMap < 0.5 && uEnvOverlayOn < 0.5) return pdfProceduralEnv(dir);
#ifdef PT_ENV_MIS_IS
    return pdfEnvImportance(dir);
#else
    return 1.0 / (4.0 * PI);
#endif
}

#endif

// An NEE ray to march for visibility: a light's shadow ray or the env-NEE ray. limit is its
// step budget; march false means nothing to march (it counts as visible).
struct NEERay { vec3 ro; vec3 rd; float maxDist; int limit; float epsRate; bool march; };
const NEERay NEE_NO_RAY = NEERay(vec3(0.0), vec3(0.0, 1.0, 0.0), 0.0, 0, 0.0, false);

// Geometry-only any-hit visibility march for NEE rays: TWO rays, marched one after the
// other in ONE loop (a's steps, then b's), so the formula is inlined once in the bounce
// loop for both the light's shadow ray and the env-NEE ray. It also runs faster than two
// marches: a lane done with a starts b at once instead of idling while its neighbours
// finish a (measured 2026-12-18: PT ms/spp -12% at the boot scene, same pixels).
// @see docs/adr/0149-one-call-site-in-an-opaque-loop.md
//
// Each ray's step is GetHardShadow's, the light rays' march until 2026-12-18: both emit
// hardMarchStepGLSL (shadows.ts), the MB3D-faithful dynamics (ADR-0092) and the
// footprint hit threshold (ADR-0093), so NEE rays converge on the surfaces the primary
// trace does. A ray is visible when it clears maxDist, or when its step budget runs out. Cheaper than routing NEE through tracePTBounce /
// traceSceneLean, which also compute the color, trap, glow and volumetric data NEE then
// discards. The env-NEE ray is marched whether or not the shadow feature is compiled:
// GetHardShadow is stubbed to 1.0 then, which would leak the environment straight
// through solid geometry. @see docs/adr/0070
void neeVisibility(NEERay a, NEERay b, float surfEps, out bool visA, out bool visB) {
    visA = true;
    visB = true;
    if (!a.march && !b.march) return;
    bool onB = !a.march;
    NEERay r = a;               // (WebGL: no ?: on structs)
    if (onB) r = b;
    float fudge = uFudgeFactor;
    float t = 0.0;
    float rLastDE = 0.0;
    float rLastStep = 0.0;
    float rSF = 1.0;
    bool  primed = false;
    int   i = 0;
    for (int k = 0; k < ${2 * MAX_SHADOW_STEPS}; k++) {
        bool done = i >= min(r.limit, ${MAX_SHADOW_STEPS});   // the step budget: visible
        bool vis = true;
        if (!done) {
            // Occluded on a hit; visible once it clears maxDist.
${hardMarchStepGLSL('r.ro + r.rd * t', 'r.epsRate', 'done = true; vis = false;', 'done = t > r.maxDist;')}
            i++;
        }
        if (done) {
            if (onB) { visB = vis; break; }
            visA = vis;
            if (!b.march) break;
            onB = true;                                  // a is done: march b from its start
            r = b;
            t = 0.0;
            rLastDE = 0.0;
            rLastStep = 0.0;
            rSF = 1.0;
            primed = false;
            i = 0;
        }
    }
}

// Solid-angle pdf of a specular bounce direction L — the density sampleGGXVNDF
// actually draws (the BOUNDED cap, chunks/vndf.ts). The textbook VNDF pdf
// D·G1(V)/(4·NdotV) is a different density; MIS with it was biased.
float pdfVNDF(vec3 nrm, vec3 v, vec3 l, float roughness) {
    return sampleGGXVNDFPdf(nrm, v, l, roughness);
}

// The GGX lobe's energy, from uGGXAlbedo (ggxAlbedoTable.ts, measured from this sampler):
//  msComp      multiple-scattering compensation (Turquin 2019, Filament's form). Single
//              scattering returns E(NdotV) of the light and loses the rest between
//              microfacets; scaling the lobe by 1 + F0·(1 − E)/E gives it back, so a white
//              metal returns all of it at every roughness.
//  specAlbedo  the share of light the lobe returns under Schlick's F, compensation included:
//              F0·(E − B) + F90·B (B: the albedo with F = (1 − V·H)^5). The matte base under
//              the coat gets what it leaves, 1 − specAlbedo — in light sampling and bounces
//              alike — so a white plastic returns all its light too (Kulla & Conty 2017).
// ggxLobeEnergy: chunks/lighting/shared.ts (Direct mode's Cook-Torrance uses it too).

// Mixture density combining VNDF specular lobe + cosine-weighted diffuse lobe.
// MUST match the bounce-direction sampler's mixture (search "BOUNCE DIRECTION
// SELECTION" below). If probSpec calculation changes there, update here in
// lockstep or MIS goes biased on rough surfaces.
// With a Coat, the glossy picks (probSpec) split between the base's lobe and the coat's
// (coatShare of them, at coatRough). Written out, not looped: for a body this small the opaque
// loop of ADR-0149 cost more cold compile than the second inline (paired bench, 2026-12-21).
float pdfBSDF(vec3 nrm, vec3 v, vec3 l, float roughness, float probSpec, float coatRough, float coatShare) {
    float NdotL = max(0.0, dot(nrm, l));
    float pSpec = pdfVNDF(nrm, v, l, roughness);
    if (coatShare > 0.0) pSpec = mix(pSpec, pdfVNDF(nrm, v, l, coatRough), coatShare);
    float pDiff = NdotL / PI;
    return probSpec * pSpec + (1.0 - probSpec) * pDiff;
}

// The layered BSDF's glossy part at l: the base's GGX lobe (F0, alpha a_base, weighted baseW: its
// multiple-scattering compensation under what the coat passes) and the Coat's (white, Fresnel from
// coatF0, alpha a_coat, weighted coatLobe), written out as pdfBSDF's are. Light sampling and env NEE
// both call it. Masking is exact Smith, G1(V)·G1(L).
float ggxDG(float ndoth, float NdotV, float ndotl, float a) {
    float a2 = a * a;
    float den = ndoth * ndoth * (a2 - 1.0) + 1.0;
    float D = a2 / (PI * den * den + GGX_EPSILON);
    return D * sampleGGXVNDFG1(NdotV, a) * sampleGGXVNDFG1(ndotl, a) / max(0.001, 4.0 * NdotV * ndotl);
}
vec3 layeredSpec(vec3 n, vec3 v, vec3 l, float NdotV, float ndotl, float a_base, vec3 F0, vec3 baseW,
                 float a_coat, float coatF0, float coatLobe) {
    vec3 h = normalize(l + v);
    float ndoth = max(0.0, dot(n, h));
    float hdotv = max(0.0, dot(h, v));
    vec3 spec = ggxDG(ndoth, NdotV, ndotl, a_base) * fresnelSchlick(hdotv, F0) * baseW;
    if (coatLobe > 0.0) spec += ggxDG(ndoth, NdotV, ndotl, a_coat) * fresnelSchlick(hdotv, vec3(coatF0)).x * coatLobe;
    return spec;
}

// Bounce-ray trace that also tests sphere area lights. Reuses traceSceneLean
// untouched. Sphere-light intersection runs alongside the fractal march; the
// closer of the two wins.
//
// Returns:
//   true                   → fractal hit (use d, result for shading)
//   false, lightHit >= 0   → sphere light hit at distance d
//   false, lightHit  < 0   → ray escaped (caller adds env contribution)
//
// Without PT_AREA_LIGHTS this is just a passthrough — single function avoids
// duplicating the call sites between gated/ungated builds.
bool tracePTBounce(
    vec3 ro, vec3 rd,
    out float d, out vec4 result, inout vec3 glow,
    float traceSeed, inout float volumetric, out vec3 fogScatter,
    out int lightHit
) {
#ifdef PT_AREA_LIGHTS
    int   tmpIdx;
    float tLight = intersectAreaLight(ro, rd, MAX_DIST, tmpIdx);
    bool hit = traceSceneLean(ro, rd, d, result, glow, traceSeed, volumetric, fogScatter);

    if (tmpIdx >= 0 && (!hit || tLight < d)) {
        // Light closer than fractal — overwrite distance so fog/volumetric
        // accumulators see the correct path length to the light surface.
        d = tLight;
        lightHit = tmpIdx;
        return false;
    }
    // Fractal occluded the light, or no light hit. Either way ignore the light.
    lightHit = -1;
    return hit;
#else
    lightHit = -1;
    return traceSceneLean(ro, rd, d, result, glow, traceSeed, volumetric, fogScatter);
#endif
}

${M(mediumGLSL)}// The n-th light the path tracer samples (intensity above 0.01), as a light slot. Found by
// counting, not from a list: a local int array filled and read at run-time indices is an
// indexable register array on ANGLE's D3D11 backend, and the 8-slot list (2026-12-17) cost
// the whole path tracer a third of its speed (PT Lab bonetower 18.3 -> 24.6 ms/spp).
int ptActiveLight(int n) {
    int seen = 0;
    for (int i = 0; i < MAX_LIGHTS; i++) {
        if (i >= uLightCount) break;
        if (uLightIntensity[i] > 0.01) {
            if (seen == n) return i;
            seen++;
        }
    }
    return 0;
}

// @invariant a white non-absorbing diffuse surface in a uniform sky renders exactly as
//   bright as the sky (no bias in lobe choice, roulette or env MIS) — proven by: npm run test:pt-furnace
${M(`// A camera ray that misses still crosses the fog: main() draws its free flight (cameraFlight, bounce
// 0's number) and hands in whether it scatters (camScatters, d_init then the collision); one that gets
// through returns its backdrop (missCol) before the bounce loop. A hit's flight is drawn in the loop as
// every segment's. hit starts true as without the fog, and camScatters is spent before the loop
// (lightHit -2): misses entering the loop with hit false made a path-traced frame 32% slower with the
// fog compiled in and off (kleinsideoutside, GPU timer, 2026-12-21).
float cameraFlight(vec3 ro, vec3 rd, float tEnd) {
    if (uVolEnabled < 0.5 || uVolDensity <= 0.001) return -1.0;
    return mediumFlight(ro, rd, tEnd, qmc2(QMC_PT_FIRST + QMC_PT_PER_BOUNCE - 1).x);   // bounce 0's flight dimension
}

`)}vec3 calculatePathTracedColor(vec3 ro, vec3 rd, float d_init, vec4 result_init, float seed${M(', bool camScatters, bool hitInit, vec3 missCol')}) {
    vec3 radiance = vec3(0.0);
    vec3 throughput = vec3(1.0);
    vec3 currentRo = ro;
    vec3 currentRd = rd;
    float d = d_init;
    vec4 result = result_init;
    bool hit = true;${M(`
    if (!hitInit && !camScatters) return missCol;   // through the fog: the backdrop`)}
    int maxBounces = uPTBounces;

    // Carried across bounce iterations so the next iter's !hit branch can
    // inspect what the previous iter's trace saw. Unconditional declaration
    // keeps the loop shape stable; compiler DCEs writes when the gate is off.
    int   lightHit = ${medium ? 'camScatters ? -2 : -1;   // -2: the camera ray scatters in the fog at d_init' : '-1;'}
    // Surface state from the bounce that EMITTED the ray now potentially hitting
    // a light — needed by BSDF-side MIS, which weights against the BSDF PDF
    // evaluated at the previous bounce's surface, not the light's surface.
    vec3  n_prev = vec3(0.0, 1.0, 0.0);
    vec3  viewDir_prev = vec3(0.0, 0.0, 1.0);
    float roughness_prev = 1.0;
    float probSpec_prev = 0.0;
    float coatRough_prev = 1.0;
    float coatShare_prev = 0.0;${M(`
    bool  inMediumPrev = false;   // that vertex was in the fog: its pdf is the phase function's`)}

    // How many lights the path tracer samples (loop-invariant, uniforms only); the
    // next-iter !hit branch's MIS reuses it. Every light, up to MAX_LIGHTS, as Direct
    // mode: until 2026-12-17 only the first three, so lights 4-8 vanished in path
    // tracing. Which one a sample picks: ptActiveLight (no local array, see there).
    int activeCount = 0;
    for (int i = 0; i < MAX_LIGHTS; i++) {
        if (i >= uLightCount) break;
        if (uLightIntensity[i] > 0.01) activeCount++;
    }

    for (int bounce = 0; bounce < 8; bounce++) {
        if (bounce >= ${loopLimit}) break;

        // This bounce's random numbers: each decision draws from its own QMC dimension,
        // qmcDim + the offset QMC_PT_PER_BOUNCE lists, through ONE qmc2 call site. In the
        // bounce loop each qmc2 inline cost the cold compile about half a second, and there
        // were five. Every compiled-in decision's number is drawn, read or not: skipping the
        // unread ones at run time cost 0.2 s of compile and no measurable ms/spp.
        // uOpaqueZero keeps it a loop. @see docs/adr/0149-one-call-site-in-an-opaque-loop.md
        int qmcDim = QMC_PT_FIRST + bounce * QMC_PT_PER_BOUNCE;
        vec2 pickSample = vec2(0.0);    // +0: .x picks the light, .y the lobe
        vec2 sphereSample = vec2(0.0);  // +1: the point on a sphere light
        vec2 jitterSample = vec2(0.0);  // +2: the shadow ray's jitter
        vec2 envSample = vec2(0.0);     // +3: the env-NEE direction
        vec2 dirSample = vec2(0.0);     // +4: the bounce direction
        vec2 rrSample = vec2(0.0);      // +5: Russian roulette (.x)${M(`
        vec2 flightSample = vec2(0.0);  // +6: the fog's free flight (.x)`)}
        for (int q = 0; q < QMC_PT_PER_BOUNCE + uOpaqueZero; q++) {
#ifndef PT_AREA_LIGHTS
            if (q == 1) continue;   // no sphere lights compiled in
#endif${qmcSkipJitter}
#ifndef PT_ENV_MIS
            if (q == 3) continue;   // no env NEE compiled in
#endif
            vec2 qs = qmc2(qmcDim + q);
            if (q == 0) pickSample = qs;
            else if (q == 1) sphereSample = qs;
            else if (q == 2) jitterSample = qs;
            else if (q == 3) envSample = qs;
            else if (q == 4) dirSample = qs;
            else ${medium ? `if (q == 5) rrSample = qs;
            else flightSample = qs;` : 'rrSample = qs;'}
        }
${M(`
        // THE FOG (ADR-0151): the segment arriving here, from currentRo along currentRd to its surface
        // or sphere light at d (or out of the scene), may scatter in the fog first (mediumFlight; a
        // missing camera ray's was drawn by main(), which marks a scatter with lightHit -2 at d). Then this
        // vertex is in the fog: the albedo weights the path, and the code below runs it as a hit with
        // no surface (inMedium), its NEE and next direction by the phase function.
        bool inMedium = lightHit == -2;
        if (!inMedium && uVolEnabled > 0.5 && uVolDensity > 0.001) {
            float tc = mediumFlight(currentRo, currentRd, (hit || lightHit >= 0) ? d : 1.0e30, flightSample.x);
            if (tc >= 0.0) {
                inMedium = true;
                d = tc;
            }
        }
        if (inMedium) {
            hit = true;
            lightHit = -1;
            throughput *= clamp(uVolScatterTint, 0.0, 1.0);
        }
`)}
        // ONE environment-light read per bounce: envLight inlines the sky image's bicubic and
        // the Sky and Sun overlays, and the miss ray and the env-NEE sample both read it. They
        // never run in the same bounce (a miss ends the path), so each sets the arguments
        // below and envLight is called once, where the two paths join.
        // @see docs/adr/0149-one-call-site-in-an-opaque-loop.md
        vec3  envLDir = currentRd;
        float envLRough = 0.0, envLScale = 0.0, envLSun = 1.0;
        bool  envLRead = false;
        // The env-NEE sample's contribution but for its light, applied after the join.
        bool  envNEEOpen = false;
        vec3  envNEEPre = vec3(0.0), envNEEThroughput = vec3(0.0);
        float envNEENdotL = 0.0, envNEEPdf = 1.0;${G(`
        vec3  glowTint = uGlowColor;   // the colour of the glow this bounce's ray gathers (Surface: the surface's)`)}
        // Last-bounce skip: bounce-direction selection, the next-bounce trace,
        // and RR all only matter for the *next* iteration. On the final bounce,
        // their outputs are written and never read. The fog block is the one
        // exception — it adds a real radiance contribution along the bounce
        // ray — so we keep the loop running when fog is enabled.
        bool lastBounce = bounce + 1 >= maxBounces && uFogDensity < 0.001;

        if (!hit) {
#ifdef PT_AREA_LIGHTS
            // BSDF-side direct light hit: bounce ray landed on a sphere light.
            // MIS combines this with NEE's contribution at the previous bounce.
            // pdf_light carries the light-selection divisor; pdfBSDF does not
            // (the BSDF doesn't pick which light). Active-count from the
            // PREVIOUS bounce isn't tracked, so we read the current count —
            // exact when the light set is stable across bounces.
            if (lightHit >= 0) {
                int  pdfSelBsdf;
                #ifdef PT_NEE_ALL_LIGHTS
                    pdfSelBsdf = 1;
                #else
                    pdfSelBsdf = activeCount;
                #endif
                // Mirror of the NEE site below (read its comment first):
                // pdf_light and the radiance must be the pair NEE used, or the
                // two MIS halves stop summing to one. currentRo is the surface
                // the bounce left — the receiver.
                float distC = length(uLightPos[lightHit] - currentRo);
                float solidAngle = max(1.0e-12, TAU * sphereLightConeExtent(distC, sphereLightApparentRadius(lightHit, distC)));
                float pdf_light = 1.0 / (solidAngle * float(pdfSelBsdf));
                float attHit = 1.0;
                if ((uLightFalloff[lightHit] + uLightFalloffType[lightHit]) > 0.001) {
                    attHit = 1.0 / (1.0 + uLightFalloff[lightHit] * distC * distC + uLightFalloffType[lightHit] * distC);
                }
                vec3 emission = uLightColor[lightHit] * uLightIntensity[lightHit] * (attHit / solidAngle);
                float pdf_bsdf  = pdfBSDF(n_prev, viewDir_prev, currentRd,
                                          roughness_prev, probSpec_prev, coatRough_prev, coatShare_prev);${M(`
                if (inMediumPrev) pdf_bsdf = hgPhase(dot(-viewDir_prev, currentRd), uVolAnisotropy);`)}
                float w_bsdf = misPower2(pdf_bsdf, pdf_light);
                radiance += clampByLuminance(w_bsdf * emission * throughput);
                break;
            }
#endif
            // The miss ray's environment light, read where the paths join (below).
            envLDir = currentRd;
            // Primary-ray sky gets the camera-blur softening (mip-LOD scaled by
            // DoF aperture, additive on the jittered ray); indirect bounce
            // misses keep a sharp env. Mirrors main.ts — fourth-root curve
            // calibrated to the log aperture slider (supersedes ADR-0072's
            // subtle cap; owner: background blur must be meaningful).
            envLRough = (bounce == 0) ? min(0.85, pow(uDOFStrength, 0.25) * 0.9) : 0.0;
            // The intensity scales the sky only (envLight) — light-sphere overlays
            // (sampleMissOver) keep their physical brightness regardless of env strength.
            envLScale = (bounce == 0) ? uEnvBackgroundStrength : uEnvStrength;
            // Sun lights live in the environment (ADR-0144): a bounce sees them at full
            // strength, whatever Strength is; a camera ray at Visible.
            envLSun = (bounce == 0) ? uEnvVisible : 1.0;
            envLRead = true;
        } else {
            vec3 p_ray = currentRo + currentRd * d;
            vec3 p_fractal = p_ray + uCameraPosition + uSceneOffsetLow + uSceneOffsetHigh;
            vec3 albedo, n, emission;
            float roughness;
            ${M(`// In the fog there is no surface: a stand-in normal back along the ray (no rim, no emission;
            // the BSDF terms below are computed and then replaced by the phase function's).
            if (inMedium) { albedo = vec3(0.0); n = -currentRd; emission = vec3(0.0); roughness = 1.0; }
            else `)}getSurfaceMaterial(p_ray, p_fractal, result, d, albedo, n, emission, roughness, bounce == 0);

            // AO removed from PT path: it's a screen-space approximation of multi-
            // bounce GI, which the bounce loop computes for real. Keeping it would
            // double-shade corners. Saves ~5 DE_Dist taps per primary pixel.
            float ao = 1.0;

            if (bounce == 0 && uRim > 0.01) {
                float NdotV_rim = max(0.0, dot(n, -currentRd));
                float rimFactor = pow(1.0 - NdotV_rim, uRimExponent) * uRim;
                emission += uRimColor * rimFactor;
            }

            roughness = max(roughness, 0.04);  // Minimum roughness — prevents NaN in GGX distribution denominator
            // Roughness regularization (Kaplanyan & Dachsbacher 2013, Cycles "Filter
            // Glossy"). Widen the GGX lobe progressively on indirect bounces so
            // sharp-specular caustic-style paths NEE can never catch don't dominate
            // variance. Bounce 0 unaffected; bounce N gets +0.1*N floor.
            roughness = max(roughness, 0.1 * float(bounce));
            float emissionMult = (bounce == 0) ? 1.0 : uPTEmissionMult;
            radiance += (emission * ao * emissionMult) * throughput;

            // --- Shared state for NEE and bounce selection ---
            vec3 viewDir = -currentRd;
            float NdotV = max(0.001, dot(n, viewDir));
            // The surface's BSDF state (bsdfState, above): declared here, set where NEE's march
            // has run, or here when every light is marched in a loop.
            vec3 F0; float a_ggx; float coatRough; float a_coat; float coatF0; vec3 msComp;
            vec3 diffuseLayer; float coatLobe; vec3 weightDiff; float probSpec; float coatShare;
            #ifdef PT_NEE_ALL_LIGHTS
${bsdfState}
            #endif

            // --- NEXT EVENT ESTIMATION ---
            // activeCount + activeIndices hoisted to function scope (above this
            // for-loop). Loop-invariant so we don't rebuild per bounce. PT_VOLUMETRIC
            // and the next-iter BSDF-MIS branch share the same arrays.

            // Bias epsilon — hoisted so PT_ENV_NEE can reuse it
            // Use camera-to-point distance for pixel footprint (not bounce travel distance).
            // Bounce rays that hit nearby geometry have small d, which would collapse the bias
            // and cause self-intersection on the next bounce. p_ray is in camera-local space,
            // so length(p_ray) gives the true camera distance for correct pixel footprint scaling.
            float cameraDist = length(p_ray);
            float distFromFractalOrigin = length(p_fractal);
            float floatLimitNEE = max(1.0e-20, distFromFractalOrigin * PRECISION_RATIO_HIGH);
            // The threshold the primary march resolved this surface at (trace.ts
            // finalEps; pbr.ts surfEps is its Direct twin). uPixelThreshold is part
            // of it: without that factor the shadow ray's hit threshold is
            // 1/uPixelThreshold times coarser than the surface it leaves, and it
            // self-shadows on that surface's own resolved detail.
            // uPTShadowTolerance (default 1) is the ratio to that threshold. It
            // scales the whole epsilon — shadow and env-visibility thresholds and
            // the shadow / env / bounce origin offsets — as the pre-fix ratio did.
            // (Migration v8 pinned old path-traced scenes to that ratio until
            // 2026-12-17; now every scene loads matched, at 1.)
            bool orthoNEE = uCamType > 0.5 && uCamType < 1.5;
            float epsPerDistNEE = uPixelSizeBase * (uPixelThreshold / (uDetail / uInternalScale)) * uPTShadowTolerance;
            float visualLimitNEE = orthoNEE ? epsPerDistNEE : epsPerDistNEE * cameraDist;
            float biasEps = max(floatLimitNEE, visualLimitNEE);

            // Zoom-aware shadow-march precision (@see shadows.ts + docs/adr/0093):
            // biasEps doubles as the shadow ray's surface eps; epsRateNEE is the
            // footprint growth per world unit of camera distance, projected per-ray
            // via dot(shadowDir, viewDirNEE). d/dt |p + rd·t| at t=0 IS that dot,
            // so this stays correct for bounce rays too.
            float epsRateNEE = orthoNEE ? 0.0 : epsPerDistNEE;
            vec3 viewDirNEE = p_ray / max(cameraDist, 1.0e-12);

            // --- ENVIRONMENT NEE WITH MIS ---
            // Sample env as a direct light using the env PDF (uniform sphere, or
            // luminance-CDF under PT_ENV_MIS_IS); paired with the BSDF-side env
            // hit at the next iter's !hit branch via balance heuristic. Glossy /
            // mirror surfaces get a full BSDF * Le * NdotL / pdf_env contribution
            // per bounce, not the diffuse-only Lambertian we had before MIS.
            // Its set-up comes first: its visibility is marched with the light's shadow ray.
            NEERay envRay = NEE_NO_RAY;
            bool envOpen = false;
            float pdf_env_nee = 0.0;
            vec3 envDir = vec3(0.0, 1.0, 0.0);
            float envNdotL = 0.0;
            #ifdef PT_ENV_MIS
            // Sun lights are in the environment (ADR-0144), so it lights the scene with Environment
            // Light at 0 too.
            if (uEnvStrength > 0.001 || uEnvSunsOn > 0.5) {
                vec2 envSeed = envSample;
                envDir = sampleEnvDirection(envSeed, pdf_env_nee);
                envNdotL = max(0.0, dot(n, envDir));${M(`
                if (inMedium) envNdotL = 1.0;   // the phase function has no cosine`)}
                envOpen = envNdotL > 0.001 && pdf_env_nee > 1.0e-10;
                if (envOpen) {
                    // Cheap geometry-only visibility (was a full tracePTBounce that
                    // discarded its color/glow/volumetric work). Env is added only
                    // when nothing intercepts: no geometry AND no sphere light.
                    envRay = NEERay(p_ray + n * (biasEps * 2.0), envDir, MAX_DIST, min(uShadowSteps, 256),
                                    epsRateNEE * dot(envDir, viewDirNEE), true);
                }
            }
            #endif
            bool envVisible = true;

            // --- NEXT EVENT ESTIMATION: the lights ---
            // Default: sample one random light with PDF compensation (unbiased,
            // faster) — a plain block, so the compiler has no loop to unroll. Its
            // shadow ray and the env-NEE ray go through ONE visibility march
            // (neeVisibility: one loop, the formula inlined once).
            // PT_NEE_ALL_LIGHTS: evaluate every active light per bounce (a loop),
            // each light's ray marched alone, then the env-NEE ray alone.
            #ifdef PT_NEE_ALL_LIGHTS
            for (int nee_i = 0; nee_i < MAX_LIGHTS; nee_i++) {
                if (nee_i >= activeCount) break;
${neeLightDecls}
                lightIdx = ptActiveLight(nee_i);
${neeLightSetup}
                bool lightVisible, noVisible;
                neeVisibility(lightRay, NEE_NO_RAY, biasEps, lightVisible, noVisible);
${neeLightContrib}
            }
            {
                bool noVisible;
                neeVisibility(NEE_NO_RAY, envRay, biasEps, noVisible, envVisible);
            }
            #else
            {
${neeLightDecls}
                if (activeCount > 0) {
                    lightIdx = ptActiveLight(clamp(int(pickSample.x * float(activeCount)), 0, activeCount - 1));
${neeLightSetup}
                }
                bool lightVisible;
                neeVisibility(lightRay, envRay, biasEps, lightVisible, envVisible);
${bsdfState}
                if (activeCount > 0) {
${neeLightContrib}
                }
            }
            #endif

            #ifdef PT_ENV_MIS
            if (envOpen) {
                bool envBlocked = !envVisible;
                #ifdef PT_AREA_LIGHTS
                    // A sphere light across the env ray suppresses the env
                    // contribution — its emission is delivered by the light-NEE
                    // block / BSDF-side hit, not double-counted here.
                    if (!envBlocked) {
                        int envLightIdx;
                        if (intersectAreaLight(envRay.ro, envDir, MAX_DIST, envLightIdx) > 0.0) envBlocked = true;
                    }
                #endif
                if (!envBlocked) {
                    // Full BSDF eval at envDir (matches the bounce-direction
                    // sampler's mixture: VNDF specular + Lambert diffuse).
                    vec3 spec_env = layeredSpec(n, viewDir, envDir, NdotV, envNdotL, a_ggx, F0, msComp, a_coat, coatF0, coatLobe);

                    vec3 kD_env = diffuseLayer;

                    vec3 brdf_eval = kD_env * albedo * uDiffuse / PI + spec_env;

                    // MIS power-heuristic: pdf_env vs pdf_bsdf at envDir.
                    float pdf_bsdf_nee = pdfBSDF(n, viewDir, envDir, roughness, probSpec, coatRough, coatShare);${M(`
                    if (inMedium) { pdf_bsdf_nee = hgPhase(dot(currentRd, envDir), uVolAnisotropy); brdf_eval = vec3(pdf_bsdf_nee); }`)}
                    float w_nee = misPower2(pdf_env_nee, pdf_bsdf_nee);

                    // The light: the same sharp sky the BSDF-side !hit branch reads, as
                    // both MIS halves must estimate one integrand. (Until 2026-12-17 this
                    // read a CDF-resolution mip, which blurred the sun's shadows to a CDF
                    // cell and, under the sRGB / inverse-ACES sky profiles, darkened the
                    // light — the profile is not linear. The CDF cells now hold area
                    // averages, so the sharp Le cannot outrun the pdf.) It is read where
                    // the paths join (below), and the contribution added there.
                    envLDir = envDir; envLRough = 0.0; envLScale = uEnvStrength; envLSun = 1.0;
                    envLRead = true;
                    envNEEOpen = true;
                    envNEEPre = w_nee * brdf_eval${M(' * mediumTransmittance(p_ray, envDir, 1.0e30)')};
                    envNEENdotL = envNdotL;
                    envNEEPdf = pdf_env_nee;
                    envNEEThroughput = throughput;
                }
            }
            #endif

            // The next bounce's direction: not on the last bounce (lastBounce, above).
            if (!lastBounce) {
                // --- BOUNCE DIRECTION SELECTION ---
                // probSpec, weightSpec, weightDiff hoisted above NEE (see header of this
                // bounce iteration). Reused here for direction sampling.
                // Lobe choice must be uniform for the 1/probSpec weights below to hold.
                // (Until 2026-12 it was fract(x * 1.618): the specular lobe came up 1.24x
                // as often as its weight assumed, the diffuse one correspondingly less.)
                float randType = pickSample.y;
                vec2 dirSeed = dirSample;

                ${M(`if (inMedium) {
                    currentRd = sampleHG(currentRd, uVolAnisotropy, dirSeed);   // weight phase / pdf = 1
                } else `)}if (randType < probSpec) {
                    // Which glossy lobe: the Coat's for coatShare of the glossy picks (randType
                    // is uniform in [0, probSpec) here), else the base's reflection.
                    bool coatPick = randType < probSpec * coatShare;
                    float rPick = coatPick ? coatRough : roughness;
                    // Bounded VNDF sampling (chunks/vndf.ts). The sample's weight f·cosθl/pdf,
                    // Fresnel aside, is sampleGGXVNDFWeight: F·G1(L) is the UNBOUNDED cap's
                    // weight and overstated rough specular by up to ~90% (until 2026-12-17).
                    vec3 H = sampleGGXVNDF(n, viewDir, rPick, dirSeed);
                    vec3 newDir = reflect(currentRd, H);
                    currentRd = newDir;
                    // Fresnel at the SAMPLED half-vector, as light sampling and the lobe's albedo
                    // (specAlbedo) take it: then the layers return exactly what arrives.
                    float vdh = max(0.0, dot(viewDir, H));
                    vec3 lobeW = coatPick ? fresnelSchlick(vdh, vec3(coatF0)) * (coatLobe / coatShare)
                                          : fresnelSchlick(vdh, F0) * msComp / (1.0 - coatShare);
                    throughput *= lobeW * sampleGGXVNDFWeight(n, viewDir, newDir, rPick) / probSpec;
                    // Below-horizon fallback: rare, but VNDF can still produce L below
                    // the surface for very rough surfaces + grazing views.
                    if (dot(currentRd, n) < 0.0) currentRd = cosineSampleHemisphere(n, dirSeed);
                } else {
                    currentRd = cosineSampleHemisphere(n, dirSeed);
                    throughput *= weightDiff / (1.0 - probSpec);
                }

                throughput *= uPTGIStrength;
                currentRo = p_ray + n * (biasEps * 2.0);${M(`
                if (inMedium) currentRo = p_ray;   // no surface to step off`)}

                // Snapshot for BSDF-side MIS at the next iter's light-hit branch.
                // Cheap unconditional writes — compiler DCEs when the gate is off.
                n_prev = n;
                viewDir_prev = viewDir;
                roughness_prev = roughness;
                probSpec_prev = probSpec;
                coatRough_prev = coatRough;
                coatShare_prev = coatShare;${M(`
                inMediumPrev = inMedium;`)}${G(`
                // Glow Source Surface: the surface's colour, as the camera ray's glow takes the
                // gradient's; set here, after NEE's march, so it is not carried across it.
                if (uGlowMode < 0.5${medium ? ' && !inMedium' : ''}) glowTint = albedo;`)}
            }
        }

        // The paths join: this bounce's ONE environment-light read (envLRead, above).
        vec3 envL = vec3(0.0);
        if (envLRead) envL = envLight(envLDir, envLRough, envLScale, envLSun);

        if (!hit) {
            // The miss ray's fog radiance is read ONCE: a light sphere's own fog
            // (sampleMissOver) and the backdrop fog below share it, one fogRadiance
            // inline in the bounce loop instead of two.
            // @see docs/adr/0149-one-call-site-in-an-opaque-loop.md
            vec3 missFog = fogRadiance(currentRd);
            vec3 env = sampleMissOver(envL, currentRo, currentRd, envLRough, missFog);
            if (bounce == 0 && uFogFar < 1000.0) {
                float fogFactor = smoothstep(uFogNear, uFogFar, uFogFar * 0.95);
                env = mix(env, missFog, fogFactor * 0.5);
            }

            // BSDF-side MIS weight when the bounce ray escaped to env. Pairs
            // with the per-bounce NEE block above. Bounce 0's primary-ray sky
            // has no surface BSDF source — pass through unweighted AND
            // unclamped (it's the literal scene backdrop, not a path-traced
            // contribution). Indirect bounces (≥1) read the previous surface's
            // snapshotted BSDF state and get firefly-clamped — that's where
            // shiny multi-bounce chains catch sun discs.
            if (bounce == 0) {
                radiance += env * throughput;
            } else {
                #ifdef PT_ENV_MIS
                    float pdf_bsdf = pdfBSDF(n_prev, viewDir_prev, currentRd, roughness_prev, probSpec_prev, coatRough_prev, coatShare_prev);${M(`
                    if (inMediumPrev) pdf_bsdf = hgPhase(dot(-viewDir_prev, currentRd), uVolAnisotropy);`)}
                    float pdf_env  = pdfEnvSample(currentRd);
                    float w_bsdf   = misPower2(pdf_bsdf, pdf_env);
                    radiance += clampByLuminance(w_bsdf * env * throughput);
                #else
                    radiance += clampByLuminance(env * throughput);
                #endif
            }
            break;
        }
        // The env-NEE sample's contribution, in the order it was always summed.
        if (envNEEOpen) radiance += clampByLuminance(envNEEPre * envL * envNEENdotL / envNEEPdf * envNEEThroughput);

        if (lastBounce) break;
        float bounceVol = 0.0;
        vec3 bounceGlow = vec3(0.0);
        vec3 bounceScatter = vec3(0.0);

        hit = tracePTBounce(currentRo, currentRd, d, result, bounceGlow, seed + float(bounce), bounceVol, bounceScatter, lightHit);${G(`
        // Glow lights what it surrounds (ADR-0151): the glow this ray passed through, summed as the
        // camera ray's is (atmosphere/shader.ts GLOW_FACTOR) and scaled by Glow Strength as there.
        radiance += throughput * glowTint * (bounceGlow.x * uGlowIntensity);`)}

        // Absorption-only fog on bounce paths (Beer-Lambert with actual march distance).
        // Primary-ray scatter (god rays) is accumulated in traceScene on the camera ray.
        if (uFogDensity > 0.001) {
            float trans = exp(-uFogDensity * d);
            radiance += uFogColorLinear * (1.0 - trans) * throughput;
            throughput *= trans;
        }

        // Russian roulette: standard form (PBRT §13.7, Arvo & Kirk 1990).
        // Survival probability scales with current throughput; survivors get 1/q
        // reweighting so the estimator stays unbiased. Bright paths survive freely
        // (q→1), dim paths terminate stochastically. Starts at bounce 1 — primary
        // direct lighting always evaluates, but indirect contributions are subject
        // to RR from the first bounce.
        if (bounce >= 1) {
            float maxThroughput = max(throughput.r, max(throughput.g, throughput.b));
            float q = clamp(maxThroughput, 0.05, 1.0);  // 5% floor prevents pathological 1/q boost
            float rrRand = rrSample.x;
            if (rrRand > q) break;
            throughput /= q;
        }
        // No throughput cap here: VNDF + Schlick keep the per-bounce multiplier
        // bounded, so accumulated throughput can't run away on its own. HDR
        // fireflies come from Le, not throughput, and are clamped at each
        // radiance-contribution site via clampByLuminance.
    }
    return radiance;
}
`;
};
