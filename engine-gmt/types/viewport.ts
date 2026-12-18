
// GMT Shader Compiler profiles — the app-specific DATA for the engine-core
// Shader Compiler system (engine-core owns the mechanism; this registers GMT's
// switch subsystems + profiles). The subsystem defs name GMT feature params
// (lighting.shadowAlgorithm, reflections.reflectionMode, …) so they live here,
// not in engine-core. Registered via `registerGmtShaderCompilerProfiles()` from
// app-gmt/registerFeatures.ts, BEFORE createEngineStore().
// @see docs/adr/0079-shader-compiler-profile-seam.md
//
// User-facing name: "Viewport Quality" (the topbar dropdown). The switches it
// flips are baked into the shader at compile time (recompile + wait) vs runtime
// sliders. Per-switch COST lives on the feature params' `estCompileMs`
// annotations (features/*) — the single source the estimator sums; tiers carry
// only the OVERRIDES + an optional non-per-param adjustment (the Preview strip).

import type { SubsystemDefinition, ScalabilityPreset, ScalabilityState } from '../../types/viewport';
import { registerShaderCompilerProfiles } from '../../types/viewport';

// ─── Subsystem Definitions ──────────────────────────────────

export const SUBSYSTEM_SHADOWS: SubsystemDefinition = {
    id: 'shadows',
    label: 'Shadows',
    renderContext: 'direct',
    controlledParams: [
        'lighting.shadowsCompile',
        'lighting.shadowAlgorithm',
    ],
    tiers: [
        {
            label: 'Off',
            desc: 'No shadows — fastest.',
            overrides: {
                lighting: { shadows: false, shadowsCompile: false },
            },
        },
        {
            // Lite soft (shadowAlgorithm 1.0) — step-floored march. MEASURED ~2×
            // faster than Hard (2026-06-20: ~2.1–3.0ms vs Hard ~4.8–5.9ms @1280×720
            // Mandelbulb) AND it has a penumbra, so it dominates Hard on both speed
            // and looks. The old "Hard" tier was dropped as redundant; Hard
            // (shadowAlgorithm 2.0, crisp/binary) stays a manual shadowAlgorithm
            // option for the sharp-shadow aesthetic. The jitter ALU is compiled in
            // with the march (runtime "Shadow Jitter" uAreaLights toggle).
            label: 'Soft',
            desc: 'Lite soft shadows — fast march with a soft penumbra. Best FPS with shadows.',
            overrides: {
                lighting: { shadows: true, shadowsCompile: true, shadowAlgorithm: 1.0 },
            },
        },
        {
            // Robust soft (shadowAlgorithm 0.0) — analytic IQ+Aaltonen penumbra,
            // the accurate (slowest) option.
            label: 'Soft HQ',
            desc: 'Robust soft shadows — accurate analytic penumbra. Slowest, cleanest.',
            overrides: {
                lighting: { shadows: true, shadowsCompile: true, shadowAlgorithm: 0.0 },
            },
        },
    ],
};

export const SUBSYSTEM_REFLECTIONS: SubsystemDefinition = {
    id: 'reflections',
    label: 'Reflections (Direct)',
    renderContext: 'direct',
    controlledParams: [
        'reflections.reflectionMode',
        'reflections.bounceShadows',
    ],
    tiers: [
        {
            label: 'Off',
            desc: 'No reflections.',
            overrides: { reflections: { reflectionMode: 0.0, bounceShadows: false } },
        },
        {
            label: 'Env Map',
            desc: 'Cheap environment-map reflections (sky only, not the scene).',
            overrides: { reflections: { reflectionMode: 1.0, bounceShadows: false } },
        },
        {
            label: 'Raymarched',
            desc: 'Marched reflections of the actual scene.',
            overrides: { reflections: { reflectionMode: 3.0, bounceShadows: false } },
        },
        {
            // Direct reflections are single-bounce by design (multi-bounce removed
            // 2026-07-10 — PT owns bounce recursion); Full = + shadows on reflected
            // surfaces (~free compile, +39% reflection frame cost on mirror scenes).
            label: 'Full',
            desc: 'Marched reflections with shadows on reflected surfaces. Slowest.',
            overrides: { reflections: { reflectionMode: 3.0, bounceShadows: true } },
        },
    ],
};

export const SUBSYSTEM_LIGHTING: SubsystemDefinition = {
    id: 'lighting_quality',
    label: 'Lighting',
    isAdvanced: true,
    controlledParams: [
        'lighting.specularModel',
        'lighting.ptEnabled',
    ],
    tiers: [
        {
            // Preview-only: strips advanced lighting for instant compile.
            // Used by the Preview preset — not normally selectable standalone.
            label: 'Preview',
            desc: 'Flat preview shading — strips advanced lighting for an instant compile.',
            overrides: { lighting: { advancedLighting: false, ptEnabled: false } },
            // Non-per-param adjustment: stripping advancedLighting drops the whole
            // PBR/shading pipeline (~2.5s) that BASE_COMPILE_MS bakes in — the
            // per-param model can't express it, so it lives here. @see ADR-0079.
            estCompileMs: -2500,
        },
        {
            // The Fastest preset's tier: a Fresnel-weighted Blinn-Phong (specularModel 2,
            // ADR-0139). Cook-Torrance costs ~9% more of a light frame while moving
            // (0.63 vs 0.69 ms at 1280x720 on the default Mandelbulb under Fastest);
            // this model measures the same as the legacy Blinn-Phong there (and 1.5%
            // over both once the camera stops and the frame accumulates). Its exposure
            // was within 2% of Cook-Torrance's on 12 of 14 test scenes and 8% under on
            // the other two, where the legacy model ran from 12% under to 4x over.
            label: 'Fast',
            desc: 'Fresnel-weighted Blinn-Phong highlights — close to the full model, a little cheaper while moving. For live playback.',
            overrides: { lighting: { specularModel: 2.0, ptEnabled: true, advancedLighting: true } },
        },
        {
            label: 'Path Traced',
            desc: 'Full PBR shading + path-tracer capability (free until you switch to PT render mode).',
            overrides: { lighting: { specularModel: 1.0, ptEnabled: true, advancedLighting: true } },
        },
    ],
};

// NOTE (2026-07-10, owner decision): volumetric.ptVolumetric is deliberately NOT
// tier-controlled. Volumetric scatter is an explicit opt-in with its own compile
// prompt (the feature panel's CompilableFeatureSection) — the user pays its cost
// when they turn it on. Tier control was wrong twice over: presets silently
// compiled it in (then even runtime-off it taxes every frame ~2.2× via register
// pressure — policy doc §2.6.3), and tier switches silently stomped a user's
// opted-in compile. Quality tiers manage glow only; the old top 'Volumetric'
// tier is gone (out-of-range stored tier indices clamp in applyTierOverrides).
export const SUBSYSTEM_ATMOSPHERE: SubsystemDefinition = {
    id: 'atmosphere_quality',
    label: 'Atmosphere',
    controlledParams: [
        'atmosphere.glowEnabled',
        'atmosphere.glowQuality',
    ],
    tiers: [
        {
            label: 'Off',
            desc: 'No glow.',
            overrides: {
                atmosphere: { glowEnabled: false },
            },
        },
        {
            label: 'Fast Glow',
            desc: 'Cheap bloom-style glow.',
            overrides: {
                atmosphere: { glowEnabled: true, glowQuality: 1.0 },
            },
        },
        {
            label: 'Color Glow',
            desc: 'Higher-quality coloured glow.',
            overrides: {
                atmosphere: { glowEnabled: true, glowQuality: 0.0 },
            },
        },
    ],
};

/** All subsystems in display order */
export const ALL_SUBSYSTEMS: SubsystemDefinition[] = [
    SUBSYSTEM_SHADOWS,
    SUBSYSTEM_REFLECTIONS,
    SUBSYSTEM_LIGHTING,
    SUBSYSTEM_ATMOSPHERE,
];

// ─── Master Presets ─────────────────────────────────────────
// User-facing quality bundles (the "Viewport Quality" dropdown). They set all
// subsystem tiers at once. Users can override individual subsystems, which marks
// the state as "customized."

export const SCALABILITY_PRESETS: ScalabilityPreset[] = [
    {
        id: 'preview',
        label: 'Preview',
        description: 'Instant preview shader — navigate without waiting for compile.',
        subsystems: {
            shadows: 0,              // Off
            reflections: 0,          // Off
            lighting_quality: 0,     // Preview (no advanced lighting)
            atmosphere_quality: 0,   // Off
        },
    },
    {
        id: 'fastest',
        label: 'Fastest',
        // Highest FPS that still has shadows (it's the VJ preset — shadows are
        // wanted). Uses Lite soft shadows (the measured-fastest shadow, ~2× Hard),
        // no reflection march, no glow, Fresnel-weighted Blinn-Phong highlights (the only preset on
        // them — see the Fast lighting tier). Keeps the path-tracer capability
        // (ptEnabled, free in Direct). Preview is the bare/instant one; this is
        // the fast-but-lit-with-shadows one. Compile time ≈ the others (that's
        // fine — the differentiation here is FPS, not compile).
        description: 'Highest FPS — Lite soft shadows, fast highlights, no reflections / glow.',
        subsystems: {
            shadows: 1,              // Soft (Lite) — fastest shadow, ~2× faster than Hard
            reflections: 0,          // Off
            lighting_quality: 1,     // Fast (Fresnel-weighted Blinn-Phong + ptEnabled capability)
            atmosphere_quality: 0,   // Off
        },
    },
    {
        id: 'balanced',
        label: 'Balanced',
        description: 'Soft shadows, env map reflections, color glow.',
        subsystems: {
            shadows: 2,              // Soft
            reflections: 1,          // Env Map
            lighting_quality: 2,     // Path Traced
            atmosphere_quality: 2,   // Color Glow
        },
    },
    {
        id: 'full',
        label: 'Full',
        description: 'Soft shadows, raymarched reflections, color glow.',
        subsystems: {
            shadows: 2,              // Soft
            reflections: 3,          // Full (raymarched + bounce shadows)
            lighting_quality: 2,     // Path Traced
            atmosphere_quality: 2,   // Color Glow (volumetric is feature-panel opt-in only)
        },
    },
];

/** Default scalability state (desktop) — Balanced. Referenced by id (not index)
 *  so preset list edits (e.g. removing 'lite') don't silently shift the default. */
export const DEFAULT_SCALABILITY: ScalabilityState = {
    activePreset: 'balanced',
    subsystems: { ...(SCALABILITY_PRESETS.find(p => p.id === 'balanced')!.subsystems) },
    isCustomized: false,
};

/** Register GMT's compile-switch subsystems + profiles into the engine-core
 *  Shader Compiler system. MUST be called before createEngineStore() (the
 *  scalability slice seeds its state from getDefaultScalability() at construction). */
export function registerGmtShaderCompilerProfiles(): void {
    registerShaderCompilerProfiles({
        subsystems: ALL_SUBSYSTEMS,
        presets: SCALABILITY_PRESETS,
        default: DEFAULT_SCALABILITY,
    });
}
