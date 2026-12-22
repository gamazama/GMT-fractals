import { FeatureDefinition } from '../../engine/FeatureSystem';
import * as THREE from 'three';

/**
 * COLOR HAZE: the gradient's colour field glowing in the air, gathered along the camera ray, in Direct
 * and in path tracing. Until 2026-12-21 it was Volume Scatter's "Surface Color Scatter" (the
 * `volumetric` feature's volEmissive): its emission was multiplied by the fog's Density
 * (max(Density, 0.001)) and dimmed by exp(-Density · d), so a save calibrated at Density 0.001 went
 * 100x brighter at Density 0.1, and the slider started at 0.05 with no gentle range. Now Strength
 * alone sets it: one unit of Strength is the old Surface Color Scatter 1 at Density 0.001 (migration
 * v12, app-gmt/migrations.ts, folds max(Density, 0.001) / 0.001 into old saves' Strength), and the
 * slider runs from 0 (off) on a square scale.
 *
 * Integration: its own compile switch (`hazeCompile`); the march body below goes into the camera
 * ray's march (ShaderBuilder.addVolumeTracing) and sums into `accScatter`, which the trace hands out
 * as `fogScatter` and the post-process adds. Its uniforms are declared only by programs that compile
 * it (`uniformBackingOnly`), so every other program is byte-identical. With Physical Fog compiled in
 * path tracing, the fog dims what each step adds by the transmittance from the camera
 * (ShaderBuilder's step weight, `mediumTransmittance`), as it dims the camera ray's glow.
 * @see docs/adr/0152-physical-fog-color-haze-and-distance-fog.md
 */

/** One unit of Strength in the march: the old Surface Color Scatter 1 at fog Density 0.001, whose
 *  emission carried that density and thinned with distance by exp(-0.001 d). Both are kept, as
 *  constants: without the thinning the owner's saves came out up to 4% brighter (the far march). */
const HAZE_UNIT = '0.001';

/** The camera-march body. Variables in scope (traceScene): d, h, p, stochasticSeed, accScatter.
 *  Sampled at a stochastic 1/128 to 1/8 of the steps (Quality; capped at 1/32 while moving) and
 *  weighted by the inverse, so every Quality converges to the same picture; Step Jitter 0 fixes
 *  the sampled steps (the sliced look). The sampling is the old Surface Color Scatter's, unchanged. */
const COLOR_HAZE_BODY = `
    // --- COLOR HAZE (features/colorHaze) ---
    if (uHazeEnabled > 0.5 && uHazeStrength > 0.0) {
        float _hzSeed = mix(0.5, stochasticSeed, uHazeStepJitter);
        float _hzRate = exp2(-7.0 + 4.0 * uHazeQuality);
        if (uBlendFactor >= 0.99) _hzRate = min(_hzRate, 0.03125);
        if (fract(_hzSeed * 7.43 + d * 1.0) < _hzRate) {
            vec3 _hzP = uColorFrame * (p + uCameraPosition + uSceneOffsetHigh + uSceneOffsetLow);
            float _hzMap = getMappingValue(uColorMode, _hzP, h, uColorFrame * vec3(0.0, 1.0, 0.0), uColorScale);
            float _hzT = _hzMap * uColorScale + uColorOffset + gmt_colorSpiral(_hzP, uColorTwist, uColorTwistArms);
            _hzT = pow(abs(fract(mod(_hzT, 1.0))), uGradientBias);
            vec3 _hzCol = textureLod0(uGradientTexture, vec2(_hzT, 0.5)).rgb;
            float _hzNear = uHazeFalloff > 0.001 ? exp(-uHazeFalloff * h.x) : 1.0;
            accScatter += _hzCol * uHazeTint * (uHazeStrength * ${HAZE_UNIT} * exp(-${HAZE_UNIT} * d) * _hzNear / _hzRate);
        }
    }
`;

/** Added over the picture (post.ts applyPostProcessing, the veil). */
const COLOR_HAZE_POST = `
    // --- COLOR HAZE ---
    veil.rgb += fogScatter;
`;

export interface ColorHazeState {
    hazeCompile: boolean;
    hazeEnabled: boolean;
    hazeStrength: number;
    hazeFalloff: number;
    hazeTint: THREE.Color;
    hazeQuality: number;
    hazeStepJitter: number;
}

/** Its uniforms, declared by the programs that compile it (all `uniformBackingOnly`). */
const HAZE_UNIFORMS: Array<[string, string]> = [
    ['uHazeEnabled', 'float'], ['uHazeStrength', 'float'], ['uHazeFalloff', 'float'],
    ['uHazeTint', 'vec3'], ['uHazeQuality', 'float'], ['uHazeStepJitter', 'float'],
];

export const ColorHazeFeature: FeatureDefinition = {
    id: 'colorHaze',
    shortId: 'chz',
    name: 'Color Haze',
    category: 'Rendering',
    engineConfig: {
        toggleParam: 'hazeCompile',
        mode: 'compile',
        label: 'Color Haze',
        description: 'The gradient\'s colours glowing in the air around the fractal, in both modes.',
        groupFilter: 'engine_settings',
    },
    panelConfig: {
        compileParam: 'hazeCompile',
        runtimeToggleParam: 'hazeEnabled',
        label: 'Color Haze',
        compileMessage: 'Compiling Color Haze...',
        helpId: 'render.colorHaze',
    },
    params: {
        hazeCompile: {
            type: 'boolean', default: false, label: 'Color Haze', shortId: 'hzc',
            group: 'engine_settings', noAccumReset: true,
            onUpdate: 'compile',
        },
        hazeEnabled: {
            type: 'boolean', default: false, label: 'Enabled', shortId: 'hze', uniform: 'uHazeEnabled', uniformBackingOnly: true,
            hidden: true,
        },
        hazeStrength: {
            type: 'float', default: 1.0, label: 'Strength', shortId: 'hzs', uniform: 'uHazeStrength', uniformBackingOnly: true,
            min: 0, max: 20, step: 0.01, scale: 'square',
            condition: { param: 'hazeCompile', bool: true },
            description: 'How bright the haze is. 0 = none.',
            helpId: 'render.colorHaze',
        },
        hazeFalloff: {
            type: 'float', default: 0.0, label: 'Falloff', shortId: 'hzf', uniform: 'uHazeFalloff', uniformBackingOnly: true,
            min: 0, max: 5.0, step: 0.01, scale: 'log',
            parentId: 'hazeStrength', condition: { gt: 0.0 },
            description: 'Gathers the haze close to the fractal\'s surface.',
            helpId: 'render.colorHaze',
        },
        hazeTint: {
            type: 'color', default: new THREE.Color(1, 1, 1), label: 'Tint', shortId: 'hzt', uniform: 'uHazeTint', uniformBackingOnly: true,
            parentId: 'hazeStrength', condition: { gt: 0.0 },
            description: 'Tints the haze\'s gradient colours.',
            helpId: 'render.colorHaze',
        },
        hazeQuality: {
            type: 'float', default: 0.0, label: 'Quality', shortId: 'hzq', uniform: 'uHazeQuality', uniformBackingOnly: true,
            min: 0.0, max: 1.0, step: 0.01,
            condition: { param: 'hazeCompile', bool: true },
            dynamicVisible: (s) => s.hazeStrength > 0,
            description: '0 = cheap per frame, clean after many frames. 1 = ~16x the per-frame cost, clean sooner. Same final picture.',
            helpId: 'render.colorHaze',
        },
        hazeStepJitter: {
            type: 'float', default: 1.0, label: 'Step Jitter', shortId: 'hzj', uniform: 'uHazeStepJitter', uniformBackingOnly: true,
            min: 0.0, max: 1.0, step: 0.01,
            condition: { param: 'hazeCompile', bool: true },
            dynamicVisible: (s) => s.hazeStrength > 0,
            description: '1 = smooth. 0 = fixed slices through the haze (a deliberate look).',
            helpId: 'render.colorHaze',
        },
    },
    inject: (builder, config, variant) => {
        if (variant !== 'Main') return;
        const state = config.colorHaze as ColorHazeState | undefined;
        if (!state?.hazeCompile) return;
        for (const [name, type] of HAZE_UNIFORMS) builder.addUniform(name, type);
        builder.addVolumeTracing(COLOR_HAZE_BODY, '');
        builder.addPostProcessLogic(COLOR_HAZE_POST);
    },
};
