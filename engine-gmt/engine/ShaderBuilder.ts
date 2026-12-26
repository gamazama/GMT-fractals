
// SHADER ASSEMBLY ORDER (position matters for GLSL function ordering):
//
//  1. Defines            — addDefine()
//  2. Uniforms           — addUniform()
//  3. Headers            — addHeader()
//  4. Math               — (core, always present)
//  5. Blue Noise         — (core)
//  6. Coloring           — (core)
//  7. Preambles          — addPreamble()
//  8. Pre-DE Functions   — addFunction()
//  9. DE (map/mapDist)   — setFormula(), setDistOverride(), addPerIterInject()
//                          + addPostMapCode() / addPostDistCode() [accumulative, injected inside map/mapDist]
// 10. Post-DE Functions  — addPostDEFunction()         [can call map()/mapDist()]
// 11. Material Eval      — addMaterialLogic()          [inside getSurfaceMaterial()]
// 12. Miss Handler       — addMissLogic()              [inside sampleMiss()]
// 13. Ray Generation     — (core)
// 14. Trace              — (core, with addVolumeTracing() body/finalize injected inside trace loop)
// 15. Integrators        — addIntegrator()             [after trace, can call everything above]
//                          + requestShading()           [deferred: generates calculateShading() with addShadingLogic() code]
//                          + addDeferredIntegrator()    [deferred: the path tracer, which claims enablePathMedium()]
// 16. Post Processing    — addPostProcessLogic()  [inside applyPostProcessing(), fully feature-injected]
// 17. Main Fragment      — addCompositeLogic()         [inside renderPixel(), after integrator]
//
// Physics variant:   1-9 + a simplified inline trace. Position 10 (post-DE
//                    functions) is NOT emitted — nothing above 9 survives.
// Histogram variant: 1-10 + trace + ray (no lighting/material/post).
//
// CAVEAT — the numbered list above is the MAIN variant's emit order verbatim.
// The Physics and Histogram templates in buildFragment() emit addHeader() output
// (position 3) AFTER Coloring (position 6) rather than before Math, so headers
// and the Math/BlueNoise/Coloring chunks see each other in OPPOSITE orders
// depending on variant: a header that references anything those chunks declare
// compiles in Physics/Histogram but not Main, and a chunk-visible declaration
// made in a header works in Main but not the other two. Today's sole addHeader
// caller (engine-gmt/features/materials.ts → MAIN_HEADER, injected for every
// non-Mesh variant) is preprocessor-only (#define uEnvStrength …), which is
// order-independent, so the divergence is latent rather than live. Anything
// richer than a #define added via addHeader must be checked against BOTH
// orderings — or the three emit sites in buildFragment() aligned first.

import { UNIFORMS } from '../shaders/chunks/uniforms';
import { getMathGLSL, MESH_GLSL_UNIFORMS, GLSL_MATH_CONSTANTS, GLSL_SPHERE_FOLD, GLSL_BOX_FOLD, getSnoiseFunctions } from '../shaders/chunks/math';
import { DE_MASTER } from '../shaders/chunks/de';
import type { DEMasterOptions } from '../shaders/chunks/de';
import type { KernelFeatures } from '../shaders/chunks/kernel';
import { generateMaterialEval, SURFACE_NORMAL } from '../shaders/chunks/material_eval';
import { getFragmentMainGLSL } from '../shaders/chunks/main';
import { getRayGLSL } from '../shaders/chunks/ray';
import { getTraceGLSL } from '../shaders/chunks/trace';
import { COLORING } from '../shaders/chunks/coloring';
import { getPostGLSL } from '../shaders/chunks/post';
import { getShadingGLSL } from '../shaders/chunks/lighting/shading';
import { pinUniformsGLSL } from '../shaders/chunks/opaque_loop';
import { BLUE_NOISE } from '../shaders/chunks/blue_noise';
import { PATH_MEDIUM_STEP_WEIGHT } from '../shaders/chunks/pathtracer';

export type RenderVariant = 'Main' | 'Physics' | 'Histogram' | 'Mesh';


export class ShaderBuilder {
    // 1. Storage
    private defines: Map<string, string> = new Map();
    private uniforms: Map<string, { type: string; arraySize?: number }> = new Map();
    private preDEFunctions: string[] = [];     // Position 8: Functions before DE (formulas, utilities)
    private postDEFunctions: string[] = [];    // Position 10: Functions after DE (shadows, AO, reflections)
    private integrators: Array<string | (() => string)> = [];   // Position 15: Late-stage functions (lighting, path tracer); a function is generated at buildFragment
    private headers: string[] = [];
    private preambles: string[] = [];          // Position 7: Global code before functions

    // 2. Logic Hooks (injected into specific shader locations)
    private postMapCode: string[] = [];        // Position 9: Inside map(), after fractal DE, before return
    private postDistCode: string[] = [];       // Position 9: Inside mapDist(), after fractal DE, before return
    private materialLogic: string[] = [];      // Position 11: Inside getSurfaceMaterial()
    private compositeLogic: string[] = [];     // Position 17: Inside renderPixel(), after integrator
    private missLogic: string[] = [];          // Position 12: Inside sampleMiss(), overrides env
    private volumeBody: string[] = [];         // Position 14: Inside trace loop (per-step volumetric)
    private volumeFinalize: string[] = [];     // Position 14: After trace loop (volumetric finalization)
    private postProcessLogic: string[] = [];   // Position 16: Inside applyPostProcessing(), after glow
    private shadingReflectionCode: string[] = []; // Position 15: Injected into calculateShading() reflection block
    private needsShading: boolean = false;        // Set by requestShading(); triggers getShadingGLSL() in buildFragment()
    private pathMedium: boolean = false;          // Set by enablePathMedium(); the path tracer and main() carry the medium
    private pathMediumClaimed: boolean = false;   // The path tracer's generator emitted it (claimPathMedium)
    private perIterInject: string[] = [];      // Position 9: top of each DE iteration, before the formula (burning mix, geom-trap accum)

    // 3. Distance Estimator Configuration
    private formulaLoopBody: string = "";
    private formulaInit: string = "";
    private formulaDist: string = "";
    private distOverrideInit: string = '';
    private distOverrideInLoopFull: string = '';
    private distOverrideInLoopGeom: string = '';
    private distOverridePostFull: string = '';
    private distOverridePostGeom: string = '';

    // 4. Config State
    private useRotation: boolean = true;
    private renderMode: 'Direct' | 'PathTracing' = 'Direct';
    private isLite: boolean = false;
    private precisionMode: number = 0;
    private maxLights: number = 0;
    // Post-hit surface refinement (damped bisection at the first hit). Compile-gated:
    // armed by the quality feature's inject() only when refineSteps > 0, so the Main
    // trace kernel emits the refine loop only when asked. @see docs/adr/0084
    private enableRefine: boolean = false;
    // Numerical (finite-difference) DE. Armed by coreMath inject() when estimator===7.
    // map()/mapDist() then estimate distance from the escape-radius gradient instead of
    // an analytic dr (for formulas with no/wrong analytic DE). @see docs/adr/0085
    private numericDE: boolean = false;
    private is4D: boolean = false;
    // (The mb3dFaithful gate was retired by ADR-0092 — the MB3D-faithful step
    // is now THE marcher, emitted unconditionally by getTraceGLSL.)
    // Depth output is always enabled for MRT - removes shader recompilation issue
    
    // 5. Variant Specific
    private physicsRayGen: string = `
    // Standard Linear Projection
    vec2 uv = vUv * 2.0 - 1.0;
    vec3 rd = normalize(uCamForward + uv.x * uCamBasisX + uv.y * uCamBasisY);
    `;

    constructor(public variant: RenderVariant) {}

    // --- Configuration API ---

    public setRotation(enabled: boolean) {
        this.useRotation = enabled;
    }

    public setRenderMode(mode: 'Direct' | 'PathTracing') {
        this.renderMode = mode;
    }

    public setQuality(isLite: boolean, precisionMode: number) {
        this.isLite = isLite;
        this.precisionMode = precisionMode;
    }

    /** Arms compile-gated post-hit surface refinement for the Main trace kernel.
     *  Called from the quality feature's inject() when refineSteps > 0. The Physics
     *  probe + path-tracer lean trace deliberately never refine. @see docs/adr/0084 */
    public enableRefinement(enabled: boolean) {
        this.enableRefine = enabled;
    }

    /** Arms the numerical (finite-difference) DE. Called from coreMath inject() when
     *  estimator===7. map()/mapDist() then estimate distance from the escape-radius
     *  gradient (re-iterating perturbed seeds) instead of the analytic dr. @see docs/adr/0085 */
    public enableNumericDE(enabled: boolean) {
        this.numericDE = enabled;
    }

    /** Marks the formula as 4D (MB3D deOption 5/6 — z.w is a real 4th spatial coordinate).
     *  DE_MASTER then uses the 4D radius for the DE numerator + escape bailout instead of
     *  length(z.xyz), so w-direction surface detail isn't flattened. Called from coreMath
     *  inject() when the def declares `render:de-4d`. */
    public enableIs4D(enabled: boolean) {
        this.is4D = enabled;
    }

    public setMaxLights(n: number) {
        this.maxLights = n;
    }

    /** The armed kernel feature gates as one object — the single seam threaded into
     *  the kernel chunk builders (DE_MASTER reads numericDE; getTraceGLSL reads
     *  refine). @see shaders/chunks/kernel.ts */
    private kernelFeatures(): KernelFeatures {
        return { refine: this.enableRefine, numericDE: this.numericDE };
    }

    /** The builder's accumulated injection state as DE_MASTER's options bag. */
    private deMasterOptions(kernel: KernelFeatures): DEMasterOptions {
        return {
            loopInit: this.formulaInit,
            perIterInject: this.perIterInject.join('\n'),
            distOverrideInit: this.distOverrideInit,
            distOverrideInLoopFull: this.distOverrideInLoopFull,
            distOverrideInLoopGeom: this.distOverrideInLoopGeom,
            distOverridePostFull: this.distOverridePostFull,
            distOverridePostGeom: this.distOverridePostGeom,
            postMapCode: this.postMapCode.join('\n'),
            postDistCode: this.postDistCode.join('\n'),
            kernel,
            is4D: this.is4D,
        };
    }
    


    // --- Injection API ---

    addDefine(name: string, value: string = '1') {
        this.defines.set(name, value);
    }

    /**
     * @assumption Keyed on `name` alone and `Map.set` is last-wins — NOT
     *   idempotent on `(name, type)`. Two features adding the same name with
     *   different `type`/`arraySize` yield ONE declaration carrying whichever
     *   was added last, silently. Deliberately weaker than the schema layer:
     *   `UniformSchema` THROWS on a name collision at module load, but that
     *   check only spans `BASE_SCHEMA` + `getUniformDefinitions()` — it cannot
     *   see builder-time `addUniform` calls made from `inject()`. Mirrors
     *   `engine/ShaderBuilder.ts`'s `addUniform`.
     * @assumption GMT-SPECIFIC: this builder APPENDS to an already-complete
     *   declaration block — `buildUniformsString()` starts from the static
     *   `UNIFORMS` chunk (every non-`backingOnly` schema entry) and
     *   `buildMeshSDFLibrary()` starts from `MESH_GLSL_UNIFORMS` plus its
     *   hardcoded DE_MASTER stub list. Re-adding a name that block already
     *   declares emits a DUPLICATE `uniform …;` line, which is a GLSL
     *   redefinition error, not a silent overwrite. Engine-core cannot hit
     *   this — its `buildUniformsBlock()` has no static prefix. The legitimate
     *   uses are therefore exactly (a) the `backingOnly` pattern — R10 in
     *   `docs/policy/uniform-plugin-contract.md`, worked example
     *   `engine-gmt/features/core_math.ts` (`uModularParams`) — and (b) the
     *   Mesh variant, whose prefix is the much smaller `MESH_GLSL_UNIFORMS`;
     *   `engine-gmt/features/weave.ts:142-155` gates its whole `addUniform`
     *   loop on `variant === 'Mesh'` for precisely this reason.
     * @assumption Neither emit site checks `backingOnly` — like engine-core, an
     *   `addUniform` entry ALWAYS produces a GLSL declaration. The flag is
     *   honoured only by `engine-gmt/shaders/chunks/uniforms.ts`.
     */
    addUniform(name: string, type: string, arraySize?: number) {
        this.uniforms.set(name, { type, arraySize });
    }

    addHeader(code: string) {
        this.headers.push(code);
    }

    /**
     * Adds global code at global scope, before functions (e.g. for pre-calculation).
     *
     * @assumption Dedupes by string-equality (`includes(code)`). Two
     *   features emitting semantically identical but TEXTUALLY different
     *   strings BOTH inject → duplicate function definitions → GL
     *   compile error. Convention: each feature emits a single canonical
     *   chunk constant, not a per-call template. Same rule applies to
     *   `addFunction`, `addPostDEFunction`, `addIntegrator`.
     */
    addPreamble(code: string) {
        if (!this.preambles.includes(code)) {
            this.preambles.push(code);
        }
    }

    /** Position 8: Pre-DE functions — cannot call map()/mapDist().
     *  Used for: formula functions, math utilities, water/geometry helpers. */
    addFunction(code: string) {
        if (!this.preDEFunctions.includes(code)) {
            this.preDEFunctions.push(code);
        }
    }

    /** Position 10: Post-DE functions — CAN call map()/mapDist().
     *  Used for: shadows, AO, reflections, geometry intersection tests. */
    addPostDEFunction(code: string) {
        if (!this.postDEFunctions.includes(code)) {
            this.postDEFunctions.push(code);
        }
    }

    /** Position 15: Late-stage functions — after trace, can call everything above.
     *  Used for: lighting integrators, path tracer, shading pipeline. */
    addIntegrator(code: string) {
        if (!this.integrators.includes(code)) {
            this.integrators.push(code);
        }
    }

    /** Position 15, generated late: `make` runs in buildFragment(), after every feature's inject(),
     *  and its text takes this call's place among the integrators. For an integrator that reads a
     *  seam a feature registered after its own arms (the path tracer claims the medium). */
    addDeferredIntegrator(make: () => string) {
        this.integrators.push(make);
    }

    /** Arms the path tracer's participating medium. Called by the volumetric feature's inject() when
     *  Volume Scatter is compiled. It is emitted only if the path tracer's generator claims it
     *  (`claimPathMedium`), and main() hands camera misses to the path tracer only then: a program
     *  with no real path tracer (the lighting-off preview stub) keeps the old main(). Claimed, the camera
     *  ray's volume bodies and main()'s composite are dimmed by the fog too (ADR-0152). Off, nothing is
     *  emitted for it. @see docs/adr/0151-fog-reach-path-traced-fog-as-a-medium.md */
    enablePathMedium() {
        this.pathMedium = true;
    }

    /** For the path tracer's generator (deferred): whether to emit the medium, recorded for main(). */
    claimPathMedium(): boolean {
        this.pathMediumClaimed = this.pathMedium;
        return this.pathMedium;
    }

    // --- Specific Logic Slots ---

    setFormula(loopBody: string, init: string, distFunc: string) {
        this.formulaLoopBody = loopBody;
        this.formulaInit = init;
        this.formulaDist = distFunc;
    }

    /** Overrides the distance estimator loop with custom init/loop/post code.
     *  Used by Modular formula for custom distance functions. */
    setDistOverride(opts: {
        init?: string;
        inLoopFull?: string;    // Inside map() loop iteration
        inLoopGeom?: string;    // Inside mapDist() loop iteration
        postFull?: string;      // After map() loop, before return
        postGeom?: string;      // After mapDist() loop, before return
    }) {
        this.distOverrideInit = opts.init ?? '';
        this.distOverrideInLoopFull = opts.inLoopFull ?? '';
        this.distOverrideInLoopGeom = opts.inLoopGeom ?? '';
        this.distOverridePostFull = opts.postFull ?? '';
        this.distOverridePostGeom = opts.postGeom ?? '';
    }

    /** Position 9: code injected at the TOP of each DE iteration loop, before the
     *  main formula step. Used by geometry (burning-mode abs mix) and coloring
     *  (geometric orbit-trap accumulation). */
    addPerIterInject(code: string) {
        if (code) this.perIterInject.push(code);
    }

    /** Position 11: Code injected inside getSurfaceMaterial() for material property overrides.
     *  Variables in scope: albedo, n, emission, roughness, p_fractal, result.
     *  Used for: emission modes, water material, custom material overrides. */
    addMaterialLogic(code: string) {
        this.materialLogic.push(code);
    }

    /** Position 9 (accumulative): Code injected inside map() after fractal distance is computed.
     *  Variables in scope: p_fractal, finalD, decomp, smoothIter, outTrap.
     *  Used for: water plane, ground plane, or any geometry that modifies the full DE result. */
    addPostMapCode(code: string) {
        this.postMapCode.push(code);
    }

    /** Position 9 (accumulative): Code injected inside mapDist() after fractal distance is computed.
     *  Variables in scope: p_fractal, finalD.
     *  Used for: water plane, ground plane — geometry-only distance override for shadows/AO. */
    addPostDistCode(code: string) {
        this.postDistCode.push(code);
    }

    /** Position 16: Code injected inside applyPostProcessing(). All post-processing is feature-injected.
     *  It runs before the integrator, on the veil (main.ts, grep THE VEIL): dim and add, never read the picture.
     *  Variables in scope: veil (modifiable), d, rd (primary ray direction — per-direction fog via
     *  fogRadiance(dir, envScale), ADR-0097), glow, volumetric, fogScatter.
     *  Injection order follows feature registration: Atmosphere (fog+glow) → Volumetric (scatter) → others.
     *  Used for: fog, glow, volumetric scatter, custom atmosphere effects. */
    addPostProcessLogic(code: string) {
        this.postProcessLogic.push(code);
    }

    /** Signals that the direct lighting integrator (calculateShading) should be generated.
     *  Called by LightingFeature. The actual GLSL is generated in buildFragment() so that
     *  reflection code from other features (via addShadingLogic) is available. */
    requestShading() {
        this.needsShading = true;
    }

    /** Position 15 (inside calculateShading): Code injected into the reflection evaluation block.
     *  Variables in scope: p_ray, p_fractal, v, n, albedo, roughness, F0, F, Fspec (the reflection's
     *    weight, Specular included), NdotV, ggxMsComp (under SPECULAR_COOK_TORRANCE),
     *    reflDir, reflectionLighting and envReflection (outputs: traced / untraced environment,
     *    which the AO shades), stochasticSeed, d, uReflection, uSpecular.
     *  Functions available: GetEnvMap, applyEnvFog, sampleMissEnvPre, getSurfaceMaterial,
     *    calculatePBRContribution, getBlueNoise4, traceReflectionRay (if injected).
     *  Used for: reflection modes (env map, raymarched). */
    addShadingLogic(code: string) {
        this.shadingReflectionCode.push(code);
    }

    /** Position 17: Compositing code injected inside renderPixel(), before the integrator (on the veil:
     *  main.ts, grep THE VEIL) and before applyPostProcessing — composited surfaces must fix up d / volumetric so the
     *  post-process fog sees the depth of what is actually visible.
     *  Variables in scope: ro, rd, veil, d, hit, volumetric, stochasticSeed.
     *  Used for: light sphere compositing, overlay effects. */
    addCompositeLogic(code: string) {
        this.compositeLogic.push(code);
    }

    /** Position 12: Code injected inside sampleMiss() to override the environment color.
     *  Variables in scope: ro, rd, roughness, env (modifiable vec3 — already scaled by the
     *  caller's envScale; overlays mix in unscaled emitter colour on top).
     *  Used for: light sphere rendering on miss, portals, custom skyboxes. */
    addMissLogic(code: string) {
        this.missLogic.push(code);
    }

    // Generates sampleMiss() — called by integrators when a ray misses geometry.
    // Features inject code via addMissLogic() to override env before it's returned.
    // Injected code has access to: ro, rd, roughness, env (modifiable).
    //
    // The path tracer gets sampleMissOver() instead (its only caller is pathtracer.ts):
    // the same injections over an environment light and a fog radiance its miss branch
    // has already read, so each is inlined once in the bounce loop. Inside it an
    // injection's fogRadiance(rd, envScale) IS that missFog (a scoped macro).
    // @assumption a miss injection fogs along rd only (today: light spheres,
    //   shared.ts LIGHT_SPHERE_MISS_GLSL); fogRadiance(otherDir, …) there would read missFog.
    // @see docs/adr/0149-one-call-site-in-an-opaque-loop.md
    private buildMissHandler(isPathTracing: boolean): string {
        const injectedCode = this.missLogic.join('\n');
        if (isPathTracing) return `
float g_missSelfFogCover = 0.0;   // see the Direct form (ShaderBuilder.buildMissHandler)

// A miss ray's composite in the path tracer: env is the environment light along rd and
// missFog the fog radiance along it, both read once by the caller's miss branch
// (pathtracer.ts). The injections run over env as in sampleMiss.
#define fogRadiance(dir, envScale) missFog
vec3 sampleMissOver(vec3 env, vec3 ro, vec3 rd, float roughness, vec3 missFog) {
    // --- FEATURE INJECTION: MISS RAY OVERRIDE ---
    ${injectedCode}

    return env;
}
#undef fogRadiance
`;
        return `
// Coverage [0..1] of the last sampleMiss() ray by an overlay that already fogged
// ITSELF by its own distance (light spheres). The flat far-plane env fog that
// callers apply (the fog mix in sampleMissEnvPre) reads this to SPARE that fraction —
// otherwise a near emitter seen in a reflection is wiped to pure fog colour at
// full fog intensity (it isn't at the far plane). Callers reset before the call;
// injections that self-fog set it.
float g_missSelfFogCover = 0.0;

// envScale: the caller's env-strength factor, applied to the SKY SAMPLE ONLY —
// injected overlays (light spheres) mix in unscaled, physical emitter colour on
// top, matching the primary-view composite (a light's brightness must not track
// the env/dome strength slider). sunScale: the same for the Sun lights the path
// tracer keeps in the environment (envLight, env.ts; ADR-0144) — 1 for a bounce,
// Visible for a camera ray (features/envLevels.ts).
vec3 sampleMiss(vec3 ro, vec3 rd, float roughness, float envScale, float sunScale) {
    vec3 env = envLight(rd, roughness, envScale, sunScale);

    // --- FEATURE INJECTION: MISS RAY OVERRIDE ---
    ${injectedCode}

    return env;
}
`;
    }

    /** Position 14: Volumetric code injected inside the trace loop.
     *  marchCode runs per-step, finalizeCode runs after the loop ends.
     *  Used for: volumetric scatter (god rays), atmospheric effects. */
    addVolumeTracing(marchCode: string, finalizeCode: string) {
        if(marchCode) this.volumeBody.push(marchCode);
        if(finalizeCode) this.volumeFinalize.push(finalizeCode);
    }

    // --- Assembly ---

    private buildDefinesString(): string {
        let out = "";
        this.defines.forEach((val, key) => {
            out += `#define ${key} ${val}\n`;
        });
        return out;
    }

    private buildUniformsString(): string {
        // Start with the standard schema (pre-generated in UNIFORMS chunk)
        let out = UNIFORMS + "\n";
        
        // Append extra injected uniforms
        this.uniforms.forEach((info, name) => {
            if (info.arraySize) {
                out += `uniform ${info.type} ${name}[${info.arraySize}];\n`;
            } else {
                out += `uniform ${info.type} ${name};\n`;
            }
        });
        return out;
    }

    /**
     * Returns a GLSL library (no #version, no void main) for the mesh SDF pass.
     * The GPU pipeline wraps this with #version 300 es + pass-specific uniforms + void main.
     *
     * @assumption Emits no `#version`, no `void main` — Mesh variant
     *   returns a GLSL LIBRARY, not a complete shader. Callers (mesh-
     *   export `gpu-pipeline.ts`) wrap it. Reached via either
     *   `variant === 'Mesh'` on `buildFragment` or
     *   `ShaderFactory.generateMeshSDFLibrary`.
     */
    buildMeshSDFLibrary(): string {
        // Build feature-injected uniforms (mesh weave params etc.) from addUniform() calls
        let injectedUniforms = '';
        this.uniforms.forEach((info, name) => {
            if (info.arraySize) {
                injectedUniforms += `uniform ${info.type} ${name}[${info.arraySize}];\n`;
            } else {
                injectedUniforms += `uniform ${info.type} ${name};\n`;
            }
        });

        // Mesh SDF library: no kernel gates (numeric DE / refine / MB3D march are
        // viewport-trace concerns; the mesh path keeps the analytic kernel).
        const de = DE_MASTER(this.formulaLoopBody, this.formulaDist, this.deMasterOptions({}));

        // Base mesh helpers — sphereFold/boxFold/getLength/rotation stubs/snoise.
        // Does NOT include SHARED_TRANSFORMS_GLSL — that arrives via geometry.inject()
        // calling builder.addPreamble(SHARED_TRANSFORMS_GLSL), ensuring no duplication.
        const meshBaseHelpers = `
${GLSL_SPHERE_FOLD}
${GLSL_BOX_FOLD}

float getLength(vec3 p) { return length(p); }

void applyPreRotation(inout vec3 p) {}
void applyPostRotation(inout vec3 p) {}
void applyWorldRotation(inout vec3 p) {}

${getSnoiseFunctions('_')}
`;

        return `
#define MAX_HARD_ITERATIONS 100

// Math constants shared with the main renderer (PI, TAU, INV_TAU, INV_PI, phi)
${GLSL_MATH_CONSTANTS}

${MESH_GLSL_UNIFORMS}

// Stub uniforms required by DE_MASTER generated code (map + mapDist reference these;
// only mapDist is called in the mesh SDF path but both functions must compile).
// Any uniform referenced by features' perIterInject injections also goes here.
uniform vec3  uSceneOffsetLow;
uniform vec3  uSceneOffsetHigh;
uniform vec3  uCameraPosition;
uniform float uColorIter;
uniform float uColorMode;
uniform float uColorMode2;
uniform float uUseTexture;
uniform float uTextureModeU;
uniform float uTextureModeV;
uniform float uBurningEnabled;

// Feature-injected uniforms (e.g. weave bank params from the weave feature's Mesh inject)
${injectedUniforms}

// Precision offset stub — mesh SDF operates in local space (no camera offset needed)
vec3 applyPrecisionOffset(vec3 p, vec3 lo, vec3 hi) { return p; }

// Base mesh helpers (sphereFold, boxFold, getLength, rotation stubs, snoise)
${meshBaseHelpers}

// Preambles from feature inject() calls (e.g. SHARED_TRANSFORMS_GLSL from Geometry)
${this.preambles.join('\n')}

// Pre-DE functions (formula functions, incl. fused weave slot fns)
${this.preDEFunctions.join('\n')}

// Distance estimator — generates map(vec3 p) -> vec4 and mapDist(vec3 p) -> float
${de}

// Mesh SDF entry point — wraps mapDist() which is a pure function of position
float formulaDE(vec3 pos) {
    return mapDist(pos);
}
`;
    }

    // Returns the fully assembled shader string based on the variant
    buildFragment(): string {
        if (this.variant === 'Mesh') return this.buildMeshSDFLibrary();
        const defines = this.buildDefinesString();
        const uniforms = this.buildUniformsString();
        const headers = this.headers.join('\n');
        const preambles = this.preambles.join('\n');
        const userFunctions = this.preDEFunctions.join('\n');
        const postDEFunctions = this.postDEFunctions.join('\n');

        // Generate shading integrator if requested (deferred so reflection code is available)
        if (this.needsShading) {
            const reflCode = this.shadingReflectionCode.join('\n');
            this.integrators.push(getShadingGLSL(reflCode));
        }

        const integrators = this.integrators.map((c) => (typeof c === 'function' ? c() : c)).join('\n');
        const math = getMathGLSL(this.useRotation);

        // Core DE
        const de = DE_MASTER(this.formulaLoopBody, this.formulaDist, this.deMasterOptions(this.kernelFeatures()));

        // --- VARIANT: PHYSICS (Distance Measurement) ---
        if (this.variant === 'Physics') {
            // Simplified trace function for physics probe (fewer steps, no extra features)
            const simplifiedTraceGLSL = `
bool traceScene(vec3 ro, vec3 rd, out float d, out vec4 result) {
    d = 0.0;
    result = vec4(0.0);

    // 1. Bounding Sphere
    vec3 sphereCenter = -(uSceneOffsetHigh + uSceneOffsetLow);
    vec2 bounds = intersectSphere(ro - sphereCenter, rd, BOUNDING_RADIUS);
    if (bounds.x > bounds.y) return false;
    
    d = max(0.0, bounds.x);
    
    int limit = 100; // Reduced from uMaxSteps for faster probing
    float maxMarch = 100.0; // Reduced max distance
    
    vec4 h = vec4(0.0);

    for (int i = 0; i < MAX_HARD_ITERATIONS; i++) {
        if (i >= limit) break;

        vec3 p = ro + rd * d;
        h = map(p + uCameraPosition);
        
        // Simple hit detection (no refinement)
        float distFromFractalOrigin = length(p + uCameraPosition + uSceneOffsetLow + uSceneOffsetHigh);
        float floatPrecision = max(1.0e-5, distFromFractalOrigin * 1.0e-5);
        
        if (h.x < floatPrecision) {
            result = h;
            return true;
        }
        
        // Simple step advance (fixed step size)
        d += max(h.x, floatPrecision * 0.5) * 0.9;
        
        if (d > maxMarch) break;
    }
    
    return false;
}
`;
            
            return `
${defines}
${uniforms}
${math}
${BLUE_NOISE}
${COLORING}
${headers}
${preambles}
${userFunctions}
${de}

${simplifiedTraceGLSL}

layout(location = 0) out vec4 pc_fragColor;

void main() {
    ${this.physicsRayGen}

    vec3 ro = vec3(0.0);
    float d = 0.0;
    vec4 result = vec4(0.0);

    bool hit = traceScene(ro, rd, d, result);

    if (hit) {
        pc_fragColor = vec4(d, 0.0, 0.0, 1.0);
    } else {
        pc_fragColor = vec4(-1.0, 0.0, 0.0, 1.0);
    }
}
`;
        }

        // --- VARIANT: HISTOGRAM (Data Analysis) ---
        if (this.variant === 'Histogram') {
            const traceGLSL = getTraceGLSL({ precisionMode: this.precisionMode });
            const rayGLSL = getRayGLSL('Direct'); // Use direct ray generation for sampling

            // Update: Use actual mapping value for accuracy
            return `
${defines}
${uniforms}
${math}
${BLUE_NOISE}
${COLORING}
${headers}
${preambles}
${userFunctions}
${de}
${postDEFunctions}

${traceGLSL}
${rayGLSL}
${SURFACE_NORMAL}

layout(location = 0) out vec4 pc_fragColor;

void main() {
    vec3 ro, rd, roClean, rdClean;
    float stochasticSeed;
    getCameraRay(vUv, ro, rd, stochasticSeed, roClean, rdClean);

    vec3 glow = vec3(0.0);
    vec3 fogScatter = vec3(0.0);
    float volumetric = 0.0;
    float d = 0.0;
    vec4 result = vec4(0.0);

    bool hit = traceScene(ro, rd, d, result, glow, 0.0, volumetric, fogScatter);

    if (hit) {
        // The layer the histogram shows (coloring/layerUniforms.ts syncHistogramLayer): its mapping, with
        // what the surface's own shading would hand it.
        vec3 p = ro + rd * d;
        vec3 p_fractal = p + uCameraPosition + uSceneOffsetLow + uSceneOffsetHigh;
        vec4 orbit = uHistogramLayer > 1 ? mapInput(uHistogramMode, result) : result;

        vec3 n = surfaceNormal(p, p_fractal, d * 0.001, true);
        if (abs(uHistogramMode - 20.0) < 0.1) g_surface.w = getLayer3Noise(p_fractal * uLayer3Scale) * 0.5 + 0.5;

        float val = getMappingValue(uHistogramMode, uHistogramFrame * p_fractal, orbit, uHistogramFrame * n, 1.0);

        pc_fragColor = vec4(val, 0.0, 0.0, 1.0);
    } else {
        pc_fragColor = vec4(-1.0, 0.0, 0.0, 1.0);
    }
}
`;
        }

        // --- VARIANT: MAIN (Full Render) ---
        const materialEval = generateMaterialEval(this.materialLogic.join('\n'));
        const isPathTracing = this.renderMode === 'PathTracing';
        const missHandler = this.buildMissHandler(isPathTracing);

        const traceGLSL = getTraceGLSL({
            isMobile: this.isLite, enableGlow: true, precisionMode: this.precisionMode,
            volumeBodyCode: this.volumeBody.join('\n'), volumeFinalizeCode: this.volumeFinalize.join('\n'),
            kernel: this.kernelFeatures(), groundPlane: true,
            // Physical Fog (path tracing): the fog dims what the camera ray's volume bodies add (ADR-0152).
            ...(this.pathMediumClaimed ? { volumeStepWeight: PATH_MEDIUM_STEP_WEIGHT } : {}),
        });
        // The lean PT trace deliberately takes NO kernel gates (no refine). It still
        // marches with the MB3D-faithful step — that's the unconditional marcher (ADR-0092).
        // Under the numerical DE its cone grows from the bounce, not from the camera: that estimate reads
        // too small near a surface, and against the camera's cone every bounce hit the surface it had just
        // left, so a sky-lit scene lost its sky (one of the owner's saves, brightness 135 to 64, 2026-12-22).
        const traceLeanGLSL = isPathTracing
            ? getTraceGLSL({ isMobile: this.isLite, precisionMode: this.precisionMode, functionName: 'traceSceneLean', footprintFromCamera: !this.numericDE, groundPlane: true })
            : "";
        const mainGLSL = getFragmentMainGLSL(isPathTracing, this.maxLights, this.compositeLogic.join('\n'), isPathTracing && this.pathMediumClaimed);
        const rayGLSL = getRayGLSL(this.renderMode);
        const postGLSL = getPostGLSL(this.postProcessLogic.join('\n'));

        return `
${defines}
${uniforms}
${isPathTracing ? pinUniformsGLSL(uniforms) : ''}
${headers}
${math}
${BLUE_NOISE}
${COLORING}

${preambles}

${userFunctions}

${de}

${postDEFunctions}

${materialEval}

${missHandler}

${rayGLSL}

${traceGLSL}
${traceLeanGLSL}

${integrators}

${postGLSL}
${mainGLSL}
`;
    }
}
