import { FeatureDefinition } from '../../engine/FeatureSystem';
import * as THREE from 'three';

/**
 * PHYSICAL FOG (feature id `volumetric` and its param keys kept, so saves load unchanged): fog as a
 * participating medium in the path tracer (chunks/pathtracer.ts, grep mediumFlight). Path tracing
 * only: in Direct the switch compiles nothing at all, and the section says so (panels.ts labelFn).
 * The inject arms the medium (ShaderBuilder.enablePathMedium); only the path tracer's generator
 * emits it, its `uVolReach` declaration included, so Direct and the lighting-off preview are
 * byte-identical to Physical Fog off.
 *
 * Until 2026-12-21 this was "Volume Scatter": Direct's single-scatter god rays (a light loop with a
 * shadow march per sample, in the camera ray's march) plus "Surface Color Scatter". The god rays are
 * gone; Surface Color Scatter is the Color Haze feature (features/colorHaze), and Light Sources,
 * Quality and Step Jitter left with them. retiredParams keeps old share links decodable so migration
 * v12 (app-gmt/migrations.ts) can move their values.
 * @see docs/adr/0151-fog-reach-path-traced-fog-as-a-medium.md
 * @see docs/adr/0152-physical-fog-color-haze-and-distance-fog.md
 */
export interface VolumetricState {
    ptVolumetric: boolean;
    volEnabled: boolean;
    volDensity: number;
    volReach: number;
    volAnisotropy: number;
    volScatterTint: THREE.Color;
    volHeightFalloff: number;
    volHeightOrigin: number;
}

export const VolumetricFeature: FeatureDefinition = {
    id: 'volumetric',
    shortId: 'vol',
    name: 'Physical Fog',
    category: 'Rendering',
    engineConfig: {
        toggleParam: 'ptVolumetric',
        mode: 'compile',
        label: 'Physical Fog',
        description: 'Path tracing only: fog as a real medium that scatters, dims what is behind it and is lit by every light and the sky.',
        groupFilter: 'engine_settings'
    },
    panelConfig: {
        compileParam: 'ptVolumetric',
        runtimeToggleParam: 'volEnabled',
        label: 'Physical Fog',
        compileMessage: 'Compiling Physical Fog...',
        helpId: 'render.volumetric',
    },
    // Removed 2026-12-21 (ADR-0152); their old share-link aliases still decode for migration v12.
    retiredParams: { volMaxLights: 'vml', volEmissive: 'ves', volEmissiveFalloff: 'vef', volQuality: 'vq', volStepJitter: 'vsj' },
    params: {
        // --- COMPILE-TIME TOGGLE ---
        ptVolumetric: {
            type: 'boolean', default: false, label: 'Physical Fog', shortId: 'pvs',
            group: 'engine_settings', noAccumReset: true,
            onUpdate: 'compile',
        },

        // --- RUNTIME TOGGLE (instant on/off, hidden — controlled by CompilableFeatureSection) ---
        volEnabled: {
            type: 'boolean', default: false, label: 'Enabled', shortId: 'ven', uniform: 'uVolEnabled',
            hidden: true,
        },

        volDensity: {
            type: 'float', default: 0.01, label: 'Density', shortId: 'vd', uniform: 'uVolDensity',
            min: 0.001, max: 5.0, step: 0.01, scale: 'log',
            condition: { param: 'ptVolumetric', bool: true },
            description: 'How thick the fog is: how much of the light it stops per unit of distance.',
            helpId: 'render.volumetric',
        },
        // The fog fills the ball of this radius around the camera (pathtracer.ts mediumSpan). Its
        // uniform is declared by the path tracer's medium text only. @see docs/adr/0151-fog-reach-path-traced-fog-as-a-medium.md
        volReach: {
            type: 'float', default: 10.0, label: 'Reach', shortId: 'vrc', uniform: 'uVolReach', uniformBackingOnly: true,
            min: 0.1, max: 100.0, step: 0.1, scale: 'log',
            parentId: 'volDensity', condition: { gt: 0.0 },
            description: 'How far from the camera the fog reaches. Past it, no more fog.',
            helpId: 'render.volumetric',
        },
        volAnisotropy: {
            type: 'float', default: 0.3, label: 'Anisotropy (g)', shortId: 'va', uniform: 'uVolAnisotropy',
            min: -0.99, max: 0.99, step: 0.01,
            parentId: 'volDensity', condition: { gt: 0.0 },
            description: '0 = scatters every way. Above 0, forward: a glow around lights you look toward. Below 0, back.',
            helpId: 'render.volumetric',
        },
        volScatterTint: {
            type: 'color', default: new THREE.Color(1, 1, 1), label: 'Color', shortId: 'vst', uniform: 'uVolScatterTint',
            parentId: 'volDensity', condition: { gt: 0.0 },
            description: 'The share of light each scattering keeps: white loses none, darker fog absorbs.',
            helpId: 'render.volumetric',
        },
        volHeightFalloff: {
            type: 'float', default: 0.0, label: 'Height Falloff', shortId: 'vhf', uniform: 'uVolHeightFalloff',
            min: 0, max: 10.0, step: 0.01,
            parentId: 'volDensity', condition: { gt: 0.0 },
            description: 'Thins the fog away from Height Origin: ground fog, rising mist.',
            helpId: 'render.volumetric',
        },
        volHeightOrigin: {
            type: 'float', default: 0.0, label: 'Height Origin', shortId: 'vho', uniform: 'uVolHeightOrigin',
            min: -5, max: 5, step: 0.01,
            parentId: 'volHeightFalloff', condition: { gt: 0.0 },
            description: 'The height (world Y) where the fog is thickest.',
            helpId: 'render.volumetric',
        },
    },

    inject: (builder, config, variant) => {
        if (variant !== 'Main') return;
        const state = config.volumetric as VolumetricState;
        // Arms the medium; only the path tracer's generator emits it (claimPathMedium), so a Direct
        // program, or the lighting-off preview, compiles nothing for Physical Fog. @see docs/adr/0152-physical-fog-color-haze-and-distance-fog.md
        if (state?.ptVolumetric) builder.enablePathMedium();
    }
};
