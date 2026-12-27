
// Emits the PT compile-gated #defines (PT_ENV_MIS, PT_ENV_MIS_IS, PT_NEE_ALL_LIGHTS). These gates' bodies are the measured
// cold-compile hogs — their GLSL is the target of the compile-faster rewrites.
// @see docs/policy/shader-compile-optimization.md §2.3 + §8 (L5/L4)
import { FeatureDefinition } from '../../engine/FeatureSystem';
import { LightParams, generateLightId } from '../../types';
import { MAX_LIGHTS } from '../../../data/constants';
import { getShadowsGLSL } from '../../shaders/chunks/lighting/shadows';
import { getLightingPBRSimple, getLightingPBRFull, getLightingPBRFastFresnel } from '../../shaders/chunks/lighting/pbr';
import { LIGHTING_SHARED, LIGHTING_SHARED_CORE } from '../../shaders/chunks/lighting/shared';
import { getPathTracerGLSL, SPHERE_LIGHT_COUNT, SPHERE_LIGHT_IDX } from '../../shaders/chunks/pathtracer';
import { OPAQUE_ZERO, OPAQUE_ZERO_UNIFORM } from '../../shaders/chunks/opaque_loop';

import { QualityState } from '../quality';
import { Uniforms } from '../../engine/UniformNames';
import * as THREE from 'three';

export interface LightingState {
    advancedLighting: boolean;
    ptEnabled: boolean;
    renderMode: number;
    shadowsCompile: boolean;
    shadows: boolean;
    shadowAlgorithm: number;
    shadowSteps: number;
    shadowIntensity: number;
    shadowBias: number;
    ptBounces: number;
    ptGIStrength: number;
    ptStochasticShadows: boolean;
    areaLights: boolean;
    ptNEEAllLights: boolean;
    ptMaxLuminance: number;
    /** Path-traced shadow-ray threshold as a multiple of the surface's own hit
     *  threshold. 1 = matched (every scene loads there; the v8 pin is gone). */
    ptShadowTolerance: number;
    specularModel: number; // 0=legacy Blinn-Phong (older scenes), 1=Cook-Torrance GGX (the default), 2=Fresnel-weighted Blinn-Phong (Fastest preset)
    lights: LightParams[];
}

export interface LightingActions {
    updateLight: (payload: { index: number, params: Partial<LightParams> }) => void;
    addLight: () => void;
    removeLight: (index: number) => void;
    duplicateLight: (index: number) => void;
}

/**
 * An id no light in `lights` has. The counter behind `generateLightId` starts again every session
 * and a scene brings its lights' ids with it, so a plain new id can be one the scene already uses:
 * dragging in a new light then moved the first light with that id.
 */
function unusedLightId(lights: LightParams[]): string {
    let id: string;
    do id = generateLightId(); while (lights.some((l) => l.id === id));
    return id;
}

/**
 * Backfills fields the TS interface requires but legacy formula defaults / GMF
 * saves may omit (`id`, `type`, `position`, `rotation`). Returns the original
 * reference when nothing needs filling, so `===` callers can short-circuit.
 */
function normalizeLight(l: LightParams, lights: LightParams[]): LightParams {
    if (l.id && l.type && l.position && l.rotation) return l;
    return {
        ...l,
        id: l.id ?? unusedLightId(lights),
        type: l.type ?? 'Point',
        position: l.position ?? { x: 0, y: 0, z: 0 },
        rotation: l.rotation ?? { x: 0, y: 0, z: 0 },
    };
}

export function normalizeLights(lights: LightParams[]): LightParams[] {
    let firstBadIdx = -1;
    for (let i = 0; i < lights.length; i++) {
        const l = lights[i];
        if (!l.id || !l.type || !l.position || !l.rotation) { firstBadIdx = i; break; }
    }
    if (firstBadIdx === -1) return lights;
    const out = lights.slice();
    for (let i = firstBadIdx; i < out.length; i++) out[i] = normalizeLight(out[i], out);
    return out;
}

export const getLightFromSlice = (slice: LightingState | undefined, i: number): LightParams => {
    if (!slice || !slice.lights || i >= slice.lights.length) {
        return {
            id: '', type: 'Point',
            position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0 },
            color: '#ffffff', intensity: 0, falloff: 0,
            falloffType: 'Quadratic', fixed: false, visible: false, castShadow: true, radius: 0.0,
            range: 0, intensityUnit: 'raw'
        };
    }
    return normalizeLight(slice.lights[i], slice.lights);
};

// The rig a scene gets when it brings no lights of its own. Intensities are the
// pre-2026-10-13 rig (1.5 / 0.5 / 0.25) times 1.11: with Cook-Torrance as the default
// specular model the same rig on default materials read 11-14% darker, measured on the
// seven lightless Box Fold default scenes (ADR-0139).
// Sizes: the ones the default Hardness 16 gave their shadows (lightSize.ts sizePatchForHardness),
// for a camera orbiting the fractal's centre from 3.5 away, as those seven scenes do; balls hidden.
// @see docs/adr/0154-a-lights-size-is-its-shadows-softness.md
export const DEFAULT_LIGHTS: LightParams[] = [
    { id: generateLightId(), type: 'Point', position: { x: -2.0, y: 1.0, z: 2.0 }, rotation: { x: 0, y: 0, z: 0 }, color: '#fff4e6', intensity: 1.67, falloff: 0, falloffType: 'Quadratic', fixed: false, visible: true, castShadow: true, radius: 0.375, hideSphere: true, softness: 0.0, useTemperature: true, temperature: 5500 },
    { id: generateLightId(), type: 'Point', position: { x: 2.0, y: -1.0, z: 1.0 }, rotation: { x: 0, y: 0, z: 0 }, color: '#FFD6AA', intensity: 0.56, falloff: 0, falloffType: 'Quadratic', fixed: false, visible: false, castShadow: true, radius: 0.3062, hideSphere: true, softness: 0.0, useTemperature: true, temperature: 3500 },
    { id: generateLightId(), type: 'Point', position: { x: 0.0, y: -5.0, z: 2.0 }, rotation: { x: 0, y: 0, z: 0 }, color: '#E0EEFF', intensity: 0.28, falloff: 0, falloffType: 'Quadratic', fixed: true, visible: false, castShadow: true, radius: 0.9291, hideSphere: true, softness: 0.0, useTemperature: true, temperature: 7500 }
];

export const LightingFeature: FeatureDefinition = {
    id: 'lighting',
    shortId: 'l',
    name: 'Lighting',
    category: 'Rendering',
    tabConfig: {
        label: 'Light',
        condition: { param: '$advancedMode', bool: true }
    },
    viewportConfig: { componentId: 'overlay-lighting', renderOrder: 50, type: 'dom' },
    // True Area Lights (ptAreaLights) went when every Point got a Size (ADR-0153): an old share
    // link's 'pal2' still decodes, and nothing reads it. The Hardness (shadowSoftness) went when a
    // light's Size became its shadow's softness (ADR-0154): an old link's 'ss' still decodes, and
    // migration v14 converts it into the lights' Sizes.
    retiredParams: { ptAreaLights: 'pal2', shadowSoftness: 'ss' },
    engineConfig: {
        toggleParam: 'advancedLighting',
        mode: 'compile',
        label: 'Lighting Engine', 
        groupFilter: 'engine_settings'
    },
    groups: {
        shadows: {
            label: 'Shadows',
            description: 'Per-light shadow tracing and softness.',
            helpId: 'shadows',
        },
    },
    extraUniforms: [
        { name: Uniforms.LightCount, type: 'int', default: 0 },
        { name: Uniforms.LightType, type: 'float', arraySize: MAX_LIGHTS, default: new Float32Array(MAX_LIGHTS).fill(0) },
        { name: Uniforms.LightPos, type: 'vec3', arraySize: MAX_LIGHTS, default: new Array(MAX_LIGHTS).fill(new THREE.Vector3()) },
        { name: Uniforms.LightDir, type: 'vec3', arraySize: MAX_LIGHTS, default: new Array(MAX_LIGHTS).fill(new THREE.Vector3(0, -1, 0)) },
        { name: Uniforms.LightColor, type: 'vec3', arraySize: MAX_LIGHTS, default: new Array(MAX_LIGHTS).fill(new THREE.Color(1,1,1)) },
        { name: Uniforms.LightIntensity, type: 'float', arraySize: MAX_LIGHTS, default: new Float32Array(MAX_LIGHTS).fill(0) },
        { name: Uniforms.LightShadows, type: 'float', arraySize: MAX_LIGHTS, default: new Float32Array(MAX_LIGHTS).fill(0) },
        { name: Uniforms.LightFalloff, type: 'float', arraySize: MAX_LIGHTS, default: new Float32Array(MAX_LIGHTS).fill(0) },
        { name: Uniforms.LightFalloffType, type: 'float', arraySize: MAX_LIGHTS, default: new Float32Array(MAX_LIGHTS).fill(0) },
        { name: Uniforms.LightRadius, type: 'float', arraySize: MAX_LIGHTS, default: new Float32Array(MAX_LIGHTS).fill(0) },
        { name: Uniforms.LightSoftness, type: 'float', arraySize: MAX_LIGHTS, default: new Float32Array(MAX_LIGHTS).fill(0) },
        { name: Uniforms.LightHideEmitter, type: 'float', arraySize: MAX_LIGHTS, default: new Float32Array(MAX_LIGHTS).fill(0) },
        // Env map luminance CDF — populated by env_cdf.buildEnvCDF for the path tracer's sky sampling.
        // Defaults are 1×1 stubs so the GLSL declarations stay valid when no CDF has been built.
        { name: Uniforms.EnvCDFMarginal, type: 'sampler2D', default: null },
        { name: Uniforms.EnvCDFConditional, type: 'sampler2D', default: null },
        { name: Uniforms.EnvCDFSubMarginal, type: 'sampler2D', default: null },
        { name: Uniforms.EnvCDFSubConditional, type: 'sampler2D', default: null },
        { name: Uniforms.EnvCDFSubK, type: 'float', default: 1.0 },
        { name: Uniforms.GGXAlbedo, type: 'sampler2D', default: null },  // set once: MaterialController (ggxAlbedoTable.ts)
        { name: Uniforms.EnvCDFSize, type: 'vec2', default: new THREE.Vector2(1, 1) },
        { name: Uniforms.EnvLumIntegral, type: 'float', default: 1.0 },
        // Top mip level of the env map (floor(log2(max(W,H)))). Drives the
        // roughness→LOD env blur in GetEnvMap via textureLod (the texture()
        // bias form is clamped by GL_MAX_TEXTURE_LOD_BIAS, so rough reflections
        // stayed sharp — see ADR-0069). Set on env load; 8.0 is a safe pre-load
        // fallback (≈256px top mip).
        { name: Uniforms.EnvMaxMip, type: 'float', default: 8.0 },
        // sinθ-weighted solid-angle average of the env map (raw space), set on
        // env load. GetEnvMap blends rough reflections toward it instead of the
        // pole-biased box-mip top. (-1,-1,-1) = none yet → LOD-cap fallback.
        { name: Uniforms.EnvAvgColor, type: 'vec3', default: new THREE.Vector3(-1, -1, -1) },
        // Always 0, and the shader compiler cannot see it: the path tracer's loop trip counts carry
        // it so fxc compiles a repeated call once. @see chunks/opaque_loop.ts
        OPAQUE_ZERO_UNIFORM,
        // The path tracer's sized lights (Points with a Size), packed by UniformManager: how many,
        // and their slots. Declared by path-tracing programs only (pathtracer.ts). @see docs/adr/0153
        { name: SPHERE_LIGHT_COUNT, type: 'int', default: 0, backingOnly: true },
        { name: SPHERE_LIGHT_IDX, type: 'int', arraySize: MAX_LIGHTS, default: new Array(MAX_LIGHTS).fill(0), backingOnly: true },
        // Direct's large Sun lights on an octahedral map (MaterialController, grep DIRECT_BAKED_SUN);
        // declared by Direct programs only (inject). @see docs/adr/0148
        { name: 'uEnvSunsOct', type: 'sampler2D', default: null, backingOnly: true },
    ],
    params: {
        // --- ENGINE MASTER ---
        advancedLighting: {
            type: 'boolean', default: true, label: 'Light Engine', shortId: 'le', group: 'main',
            noAccumReset: true, hidden: true, onUpdate: 'compile',
            description: 'Master switch for lighting logic. Disabling provides stubs only.'
        },

        // --- PATH TRACING GROUP (Engine Panel) ---
        ptEnabled: {
            type: 'boolean', default: true, label: 'Path Tracing Core', shortId: 'pe', 
            group: 'engine_settings',
            ui: 'checkbox',
            description: 'Compiles the Path Tracing module. Disable to reduce shader size.',
            onUpdate: 'compile',
            noAccumReset: true,
            estCompileMs: 4400  // PT-integrator base 2500 + the always-on env MIS + IS 1700 (was the Env Sampling option's cost, measured +1683/+1873 cold, §2.5) + sized lights 200 (ADR-0153, measured +0.18 s cold, paired n=8, 2026-12-21). MEASURED 2026-06-20: ptEnabled is ~FREE in Direct render (2028 vs 2021ms — only adds #defines); the PT integrator's ~6.5s compiles ONLY when renderMode=PathTracing. So the estimator GATES this (and the rest of the PT family) on render mode — it's counted only in PT (estimateShaderCompilerCompileTime / estimateCompileTime in profiles.ts). @see docs/policy/shader-compile-optimization.md §2.5
        },
        renderMode: {
            type: 'float', default: 0.0, label: 'Active Mode', shortId: 'rm',
            group: 'engine_settings',
            parentId: 'ptEnabled',
            options: [{ label: 'Direct (Fast)', value: 0.0 }, { label: 'Path Tracing (GI)', value: 1.0 }],
            description: 'Switches between fast direct lighting and physically based Global Illumination.',
            onUpdate: 'compile',
            noAccumReset: true
        },
        ptBounces: { 
            type: 'int', default: 3, label: 'Max Bounces', shortId: 'pb', uniform: 'uPTBounces', 
            min: 1, max: 8, step: 1, 
            group: 'engine_settings',
            parentId: 'ptEnabled',
            ui: 'numeric',
            description: 'Recursion depth. Higher = Brighter interiors, Slower render.'
        },
        ptGIStrength: { 
            type: 'float', default: 1.0, label: 'GI Brightness', shortId: 'pg', uniform: 'uPTGIStrength', 
            min: 0.0, max: 5.0, step: 0.01, 
            group: 'engine_settings',
            parentId: 'ptEnabled',
            description: 'Artistic boost for bounced light intensity.'
        },

        // --- SPECULAR MODEL (Engine Panel) ---
        // Cook-Torrance is the model (ADR-0139): its highlight is weighted by Fresnel, as the
        // path tracer's is, so Direct and Path Tracing agree on how much of the light a
        // surface mirrors. Blinn-Phong reflects the highlight at full strength — at the same
        // settings its specular is several times Cook-Torrance's and veils the surface colour
        // in white. It stays for scenes authored under it, which name it or are pinned to it
        // by migration v10 (app-gmt/migrations.ts).
        // The Fastest quality preset runs a third model, a Fresnel-weighted Blinn-Phong:
        // Cook-Torrance costs ~9% more of a light frame while moving, the legacy model's
        // look is far from it, and this one has the legacy model's cost with
        // Cook-Torrance's weighting (grep `getLightingPBRFastFresnel` in pbr.ts).
        specularModel: {
            type: 'float', default: 1.0, label: 'Specular Model', shortId: 'sm',
            group: 'engine_settings',
            options: [
                { label: 'Blinn-Phong (Legacy)', value: 0.0, estCompileMs: 0 },
                { label: 'Cook-Torrance (Quality)', value: 1.0, estCompileMs: 70 },  // cold compile +53 / +86 ms on ~2.7 s, paired n=7, 2026-10-13
                { label: 'Fresnel Blinn-Phong (Fast)', value: 2.0, estCompileMs: 0 }
            ],
            description: 'How direct light makes highlights. Cook-Torrance weights them the way the path tracer does. Fresnel Blinn-Phong is a close, slightly cheaper stand-in that the Fastest quality preset uses. Legacy Blinn-Phong is much brighter and is kept for scenes made before Cook-Torrance became the default.',
            onUpdate: 'compile',
            noAccumReset: true
        },

        // --- SHADOWS COMPILER (Engine Panel) ---
        shadowsCompile: {
            type: 'boolean', default: true, label: 'Shadow Engine', shortId: 'sc', group: 'engine_settings',
            ui: 'checkbox',
            noAccumReset: true,
            onUpdate: 'compile',
            description: 'Compiles the shadow raymarching loop. Disable to save ~5s compile time.',
            estCompileMs: 500 // L6: shadow march over no-shadows ~500 cold (§2.6); was 1500
        },
        // Soft-shadow penumbra QUALITY — RUNTIME now (uniform uShadowQuality, no
        // recompile). Both Lite + HQ bodies compile into GetSoftShadow and a
        // uniform-coherent branch selects one (shadows.ts). Lite/HQ compile
        // identically, so this costs ~nothing to keep both available. Driven by
        // the "HQ" toggle in ShadowControls (next to Jitter). No noAccumReset —
        // changing quality changes the converged image, so accumulation resets.
        // (Old "Hard" binary option dropped — redundant: Lite is faster + softer,
        // and sharp shadows come from a light of Size 0, ADR-0154.)
        shadowAlgorithm: {
            type: 'float', default: 0.0, label: 'Shadow Quality', shortId: 'sa',
            group: 'shadows',
            parentId: 'shadowsCompile',
            uniform: 'uShadowQuality',
            hidden: true,
            options: [
                { label: 'Lite (Fast)', value: 1.0 },
                { label: 'HQ (Robust)', value: 0.0 },
            ],
            description: 'Soft-shadow penumbra quality (runtime): Lite = fast step-floor, HQ = accurate IQ penumbra (~2x slower). Toggle via the HQ button next to Jitter.',
        },
        // @deprecated VESTIGIAL — no longer gates anything. The jitter ALU is now
        // compiled in unconditionally whenever the shadow march is (see
        // `stochasticShadows = shadowsCompiled` below), so jitter availability is
        // tied to shadows, not to this flag. Kept (hidden, no onUpdate) only so
        // old scene files / tiers that still set it deserialize without error.
        // Was a `onUpdate:'compile'` gate that, preserved across setFormula, got
        // stuck false and hid the runtime Jitter button on some formulas.
        ptStochasticShadows: {
            type: 'boolean', default: true, label: 'Soft Shadow Jitter', shortId: 'ps',
            group: 'engine_settings',
            parentId: 'shadowsCompile',
            ui: 'checkbox',
            hidden: true,
            noAccumReset: true,
            description: 'Deprecated — jitter capability is always compiled with shadows now. Use the runtime Jitter button (areaLights). Retained for scene back-compat.'
        },

        // --- PATH TRACING QUALITY (Engine Panel) ---
        ptNEEAllLights: {
            type: 'boolean', default: false, label: 'Sample All Lights', shortId: 'pal',
            group: 'engine_settings', parentId: 'ptEnabled',
            ui: 'checkbox', onUpdate: 'compile', noAccumReset: true,
            estCompileMs: 80,  // L6: measured +77/247 cold over minimal PT (§2.5); was 832 (session-1, slower/fuller baseline)
            description: 'Evaluates every active light per bounce instead of one random light. Reduces shadow noise at the cost of N× more shadow rays.'
        },
        ptMaxLuminance: {
            // Default 10 → 2.5 (owner call 2026-07-10, with the reflection noise pass):
            // both soft-knee clamps (PT clampByLuminance + reflections clampReflLum,
            // ADR-0071) pass l ≤ t through untouched, so 10 only engaged on extreme
            // spikes and left reflected/bounced highlights noisy. Scenes that stored
            // the old value keep it (presets carry explicit params).
            type: 'float', default: 2.5, label: 'Firefly Clamp', shortId: 'pfl', uniform: 'uPTMaxLuminance',
            min: 0.5, max: 200.0, step: 0.5, scale: 'log',
            group: 'engine_settings', parentId: 'ptEnabled',
            description: 'Clamps per-sample luminance to suppress bright firefly spikes. Lower = cleaner but slightly biased. Raise to effectively disable.'
        },
        ptShadowTolerance: {
            // 1 = the shadow ray tests at the threshold the surface was resolved
            // at (trace.ts finalEps). Until 2026-10-13 the path tracer left
            // uPixelThreshold out of that threshold (pathtracer.ts, grep
            // visualLimitNEE), so its shadow rays ran 1/pixelThreshold times
            // coarser and self-shadowed on the surface they left. Migration v8
            // pinned scenes saved before the fix to that ratio (1/pixelThreshold,
            // which is why the range is 0.5–10); the pin was dropped 2026-12-17
            // and they load at 1 (app-gmt/migrations.ts, grep pt-shadow-tolerance).
            type: 'float', default: 1.0, label: 'Shadow Tolerance', shortId: 'pst', uniform: 'uPTShadowTolerance',
            min: 0.5, max: 10.0, step: 0.01, scale: 'log',
            group: 'engine_settings', parentId: 'ptEnabled',
            description: 'How close a shadow ray may pass to a surface before it counts as blocked, in multiples of the surface hit threshold. 1 = matched. Higher adds self-shadow on fine detail.'
        },
        // --- RUNTIME CONTROL ---
        shadows: {
            type: 'boolean', default: true, label: 'Enable', shortId: 'sh',
            group: 'main',
            uniform: 'uShadows',
            ui: 'checkbox',
            condition: { param: 'shadowsCompile', bool: true },
            description: 'Toggle shadow casting at runtime without recompiling.',
            helpId: 'shadows',
        },
        // NB: this is the "Jitter" toggle (Direct mode's stochastic soft shadows: a sized light's
        // shadow ray jittered within its size, the penumbra from accumulation instead of the
        // analytic march) — NOT area lights (a light's Size, ADR-0153). It does nothing in path
        // tracing, where a Size gives soft shadows and Size 0 crisp ones (ADR-0154), and the
        // Shadows popup hides it there. The param key stays `areaLights` for scene back-compat;
        // the user-facing name is "Shadow Jitter".
        areaLights: {
            type: 'boolean', default: false, label: 'Shadow Jitter', shortId: 'al', uniform: 'uAreaLights',
            group: 'shadows',
            hidden: true,
            condition: { param: 'shadowsCompile', bool: true },
            description: 'Direct mode: a sized light\'s soft shadow from jittered rays and accumulation, instead of the analytic penumbra. Lights of Size 0 stay crisp. Path tracing has no use for it: a light\'s Size gives it soft shadows.',
            helpId: 'shadows',
            // RUNTIME toggle (uAreaLights uniform) — no recompile. The jitter is a
            // cheap perturbation of the shadow-ray direction ahead of a SINGLE
            // shadow march (see pbr.ts), so both on/off states
            // share one compiled path with nothing for ANGLE to predicate.
            // NO noAccumReset: toggling jitter changes the converged image, so it MUST
            // reset accumulation — otherwise the old (jittered/un-jittered) frame
            // stays on screen and the toggle looks like it did nothing.
        },
        shadowIntensity: {
            type: 'float', default: 1.0, label: 'Opacity', shortId: 'si', uniform: 'uShadowIntensity',
            min: 0.0, max: 1.0, step: 0.01, group: 'shadows',
            condition: { bool: true },
            description: 'How dark the shadowed regions become (1 = fully black).',
            helpId: 'shadows',
        },
        shadowSteps: {
            type: 'int', default: 256, label: 'Max Shadow Steps', shortId: 'st',
            min: 16, max: 512, step: 16,
            group: 'shadows',
            // A cap, not a quality: rays that arrive sooner cost the same under any cap. Timed 2026-12-22,
            // 128 / 256 / 512: level on default scenes; at Step Size 0.2 128 leaks light into the shadows,
            // 256 costs 16% and does not. A scene that carries its own number keeps it.
            isAdvanced: true,
            condition: { bool: true },
            uniform: 'uShadowSteps',
            ui: 'numeric',
            description: 'How far a shadow ray may go before it gives up. Raise it if light leaks into shadows.',
            helpId: 'shadows',
        },
        shadowBias: {
            type: 'float', default: 0.002, label: 'Bias', shortId: 'sb', uniform: 'uShadowBias',
            min: 0.0, max: 1.0, step: 0.000001, group: 'shadows', scale: 'log',
            condition: { bool: true },
            isAdvanced: true,
            description: 'Too low: acne. Too high: detached.',
            helpId: 'shadows',
        },
        
        lights: { type: 'complex', default: DEFAULT_LIGHTS, label: 'Light List', shortId: 'll', group: 'data', hidden: true, noAccumReset: true, preserveOnApply: true }
    },
    inject: (builder, config, variant) => {
        if (variant !== 'Main') {
             builder.addPostDEFunction(`
             float GetSoftShadow(vec3 ro, vec3 rd, float k, float lightDist, float noise, float surfEps, float epsRate) { return 1.0; }
             float GetHardShadow(vec3 ro, vec3 rd, float lightDist, float surfEps, float epsRate) { return 1.0; }
             vec3 calculateShading(vec3 ro, vec3 rd, float d, vec4 result, float stochasticSeed) { return vec3(0.0); }
             vec3 calculatePathTracedColor(vec3 ro, vec3 rd, float d_init, vec4 result_init, float seed) { return vec3(0.0); }
             `);
             return;
        }
        
        builder.addDefine('MAX_LIGHTS', MAX_LIGHTS.toString());

        const state = config.lighting as LightingState;
        if (state && !state.advancedLighting) {
             builder.addDefine('MAX_LIGHTS', '0');
             builder.addPostDEFunction(`
             float GetSoftShadow(vec3 ro, vec3 rd, float k, float lightDist, float noise, float surfEps, float epsRate) { return 1.0; }
             float GetHardShadow(vec3 ro, vec3 rd, float lightDist, float surfEps, float epsRate) { return 1.0; }
             vec3 calculateShading(vec3 ro, vec3 rd, float d, vec4 result, float stochasticSeed) {
                 vec3 p = ro + rd * d;
                 vec3 p_fractal = p + uCameraPosition + uSceneOffsetLow + uSceneOffsetHigh;
                 float eps = max(d * 0.001, 1e-6);
                 vec2 e = vec2(eps, 0.0);
                 vec3 n = normalize(vec3(
                     DE_Dist(p + e.xyy),
                     DE_Dist(p + e.yxy),
                     DE_Dist(p + e.yyx)
                 ));

                 // Layer 1 gradient color (same as full shader)
                 float val1 = getMappingValue(uColorMode, uColorFrame * p_fractal, result, uColorFrame * n, uColorScale);
                 float t1Raw = val1 * uColorScale + uColorOffset;
                 float t1 = pow(abs(fract(mod(t1Raw, 1.0))), uGradientBias);
                 vec3 albedo = textureLod0(uGradientTexture, vec2(t1, 0.5)).rgb;

                 // Cheap high-contrast preview shading — pure ALU (no marches, so
                 // no shadow/AO cost and negligible compile impact). Key + weak cool
                 // fill + hemispheric ambient give form; a Blinn highlight and rim
                 // add pop the old flat N·L lacked.
                 vec3 view = -rd;
                 vec3 keyDir = normalize(vec3(-0.5, 1.0, 0.8));
                 float key = max(dot(n, keyDir), 0.0);
                 key = key * (key * 0.4 + 0.6);              // sharper terminator -> punchier form
                 vec3 fillDir = normalize(vec3(0.6, 0.25, -0.6));
                 float fill = max(dot(n, fillDir), 0.0);
                 float hemi = 0.5 + 0.5 * n.y;               // sky-above / darker-below ambient
                 vec3 ambient = mix(vec3(0.015, 0.017, 0.022), vec3(0.045, 0.05, 0.06), hemi);
                 vec3 h = normalize(keyDir + view);
                 float spec = pow(max(dot(n, h), 0.0), 28.0) * 0.35;
                 float rim = pow(1.0 - max(dot(n, view), 0.0), 3.0) * 0.14;
                 vec3 col = albedo * (ambient + key * 0.6 + fill * vec3(0.08, 0.10, 0.14));
                 col += spec * vec3(1.0, 0.98, 0.92);        // warm highlight
                 col += rim * vec3(0.85, 0.92, 1.0);         // cool edge
                 return col;
             }
             vec3 calculatePathTracedColor(vec3 ro, vec3 rd, float d_init, vec4 result_init, float seed) {
                 return calculateShading(ro, rd, d_init, result_init, seed);
             }
             `);
             return;
        }

        const shadowsCompiled = state?.shadowsCompile !== false;
        // Soft-shadow quality (Lite/HQ) is a RUNTIME uniform (uShadowQuality) now —
        // both bodies compile in, no per-quality compile variant. @see shadows.ts
        builder.addPostDEFunction(getShadowsGLSL(shadowsCompiled));

        if (!shadowsCompiled && !state?.shadows) {
            builder.addDefine('DISABLE_SHADOWS', '1');
        }

        // Light spheres: extracted to LightSpheresFeature (features/lighting/light_spheres.ts)

        if (state?.ptEnabled !== false) {
            builder.addDefine('PT_ENABLED', '1');
            if (state?.ptNEEAllLights) builder.addDefine('PT_NEE_ALL_LIGHTS', '1');

            // Sky sampling is always on: env MIS with importance sampling. It
            // changes only how fast the image clears, never what it converges
            // to, so there is no quality choice to make (the Path Tracer quality
            // tier and the Env Sampling param are gone). @see docs/adr/0143-the-path-tracer-has-one-quality.md
            builder.addDefine('PT_ENV_MIS', '1');
            builder.addDefine('PT_ENV_MIS_IS', '1');

            // Physical Fog: features/volumetric (path tracing only, ADR-0152)
        }

        // Direct's stochastic JITTER ALU is compiled in whenever the shadow march is
        // compiled — it is NOT gated on a separate compile toggle. Its on/off
        // state (`uAreaLights`) is a RUNTIME uniform, and a single shadow march
        // handles both states (the jitter only perturbs the ray direction ahead
        // of it — see pbr.ts), so there is nothing for ANGLE to predicate and no
        // recompile when the user toggles it. The ALU is ~44ms of Direct's compile
        // (sub-noise; §2.6), cheap enough to always pay so the runtime Jitter button
        // is ALWAYS available. Decoupling from the old `ptStochasticShadows` compile
        // gate also fixes the stuck-false quirk where that gate, preserved across
        // setFormula, hid the button forever. The path tracer has no jitter (a light's
        // Size softens its shadow, ADR-0154): it takes shadowsCompiled only.
        const stochasticShadows = shadowsCompiled;

        const isPathTracing = config.renderMode === 'PathTracing' || state?.renderMode === 1.0;
        const quality = config.quality as QualityState;
        const isLite = quality?.precisionMode === 1.0;

        if (isPathTracing) {
            builder.addIntegrator(LIGHTING_SHARED); // PT needs fresnelSchlick
            builder.setRenderMode('PathTracing');
            builder.addDefine('RENDER_MODE_PATHTRACING', '1');
            builder.addUniform(OPAQUE_ZERO, 'int');   // backingOnly; path-tracing code reads it (chunks/opaque_loop.ts)
            // Deferred: the volumetric feature (registered after this one) arms the medium.
            builder.addDeferredIntegrator(() => getPathTracerGLSL(isLite, MAX_LIGHTS, shadowsCompiled, builder.claimPathMedium()));
        } else {
            const useCookTorrance = state?.specularModel === 1.0;
            builder.addIntegrator(useCookTorrance ? LIGHTING_SHARED : LIGHTING_SHARED_CORE);
            // shading.ts and the reflections take the path tracer's material split under it (ADR-0148).
            if (useCookTorrance) builder.addDefine('SPECULAR_COOK_TORRANCE', '1');
            else builder.addDefine('SPEC_SCALE', state?.specularModel === 2.0 ? 'mix(uSpecular, 1.0, uReflection)' : 'uSpecular');
            builder.addUniform('uEnvSunsOct', 'sampler2D');   // backingOnly; shading.ts sunsHighlight reads it
            builder.setRenderMode('Direct');
            builder.addIntegrator(useCookTorrance ? getLightingPBRFull(stochasticShadows)
                : state?.specularModel === 2.0 ? getLightingPBRFastFresnel(stochasticShadows)
                : getLightingPBRSimple(stochasticShadows));
            // Shading integrator (calculateShading) is deferred to buildFragment() via requestShading()
            // so that reflection code from ReflectionsFeature is available at generation time.
            builder.requestShading();
        }

        // Light sphere GLSL injection handled by LightSpheresFeature
    },
    actions: {
        updateLight: (state: LightingState, payload: { index: number, params: Partial<LightParams> }) => {
            const { index, params } = payload;
            if (!state.lights || index >= state.lights.length) return {};
            const newLights = [...state.lights];
            newLights[index] = { ...newLights[index], ...params };
            return { lights: newLights };
        },
        addLight: (state: LightingState) => {
            if (state.lights.length >= MAX_LIGHTS) return {};
            const newLight: LightParams = {
                id: unusedLightId(state.lights),
                type: 'Point',
                position: { x: 0, y: 0, z: 2.0 }, rotation: { x: 0, y: 0, z: 0 },
                color: '#ffffff', intensity: 1.0, falloff: 0, falloffType: 'Quadratic', fixed: false, visible: true, castShadow: true, radius: 0.0,
                range: 0, intensityUnit: 'raw'
            };
            return { lights: [...state.lights, newLight] };
        },
        removeLight: (state: LightingState, index: number) => {
            if (index < 0 || index >= state.lights.length) return {};
            const newLights = [...state.lights];
            newLights.splice(index, 1);
            return { lights: newLights };
        },
        duplicateLight: (state: LightingState, index: number) => {
            if (index < 0 || index >= state.lights.length || state.lights.length >= MAX_LIGHTS) return {};
            const clone = { ...state.lights[index], id: unusedLightId(state.lights) };
            const newLights = [...state.lights];
            newLights.splice(index + 1, 0, clone);
            return { lights: newLights };
        }
    }
};
