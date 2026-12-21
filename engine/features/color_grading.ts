
import { FeatureDefinition } from '../FeatureSystem';

export interface ColorGradingState {
    exposure: number;
    active: boolean;
    toneMapping: number;
    saturation: number;
    levelsMin: number;
    levelsMax: number;
    levelsGamma: number;
}

export const ColorGradingFeature: FeatureDefinition = {
    id: 'colorGrading',
    shortId: 'cg',
    name: 'Color Grading',
    category: 'Post Process',
    customUI: [
        {
            componentId: 'scene-histogram',
            group: 'grading',
            parentId: 'active',
            condition: { param: 'active', bool: true }
        }
    ],
    params: {
        // Camera exposure, in photographic stops, on the linear picture before tone
        // mapping. Not under Color Correction: like a camera's, it is always in effect.
        exposure: {
            type: 'float',
            default: 0.0,
            label: 'Exposure',
            shortId: 'ex',
            uniform: 'uExposure',
            min: -6.0, max: 6.0, step: 0.01,
            group: 'grading',
            noAccumReset: true,
            format: (v) => `${v > 0 ? '+' : ''}${v.toFixed(2)} EV`,
            description: 'Brightness of the whole picture in stops (EV), before tone mapping: +1 doubles the light, -1 halves it.',
        },
        toneMapping: {
            // Neutral (Khronos PBR Neutral) for new scenes since 2026-12-17: picked colours
            // display as picked (ColorChecker in white light: mean CIEDE2000 1.4, against 9.1 for
            // ACES and 8.9 for AgX) and hold their hue when pushed bright. Saves carry their own
            // value, so old scenes keep ACES. Only GMT's post pass reads it today.
            // Not under Color Correction either: the post pass tone maps every frame, the switch
            // or not (grep applyToneMapping), so it sits with Exposure.
            // @see docs/adr/0141-new-scenes-are-linear-and-neutral.md
            type: 'float',
            default: 3.0,
            label: 'Tone Mapping',
            shortId: 'tm',
            uniform: 'uToneMapping',
            group: 'grading',
            noAccumReset: true,
            options: [
                { label: 'ACES', value: 0.0 },
                { label: 'AgX', value: 1.0 },
                { label: 'Reinhard', value: 2.0 },
                { label: 'Neutral', value: 3.0 },
                { label: 'None', value: 4.0 }
            ]
        },
        active: {
            type: 'boolean',
            default: false,
            label: 'Color Correction',
            shortId: 'ac',
            uniform: 'uGradingActive',
            group: 'grading',
            noAccumReset: true
        },
        saturation: {
            type: 'float',
            default: 1.0,
            label: 'Saturation',
            shortId: 'sa',
            uniform: 'uSaturation',
            min: 0.0, max: 2.0, step: 0.01,
            group: 'grading',
            parentId: 'active',
            condition: { bool: true },
            noAccumReset: true
        },
        levelsMin: {
            type: 'float',
            default: 0.0,
            label: 'Black Point',
            shortId: 'ln',
            uniform: 'uLevelsMin',
            min: 0.0, max: 1.0, step: 0.01,
            group: 'grading',
            parentId: 'active',
            condition: { bool: true },
            noAccumReset: true, 
            hidden: true 
        },
        levelsMax: {
            type: 'float',
            default: 1.0,
            label: 'White Point',
            shortId: 'lx',
            uniform: 'uLevelsMax',
            min: 0.0, max: 2.0, step: 0.01,
            group: 'grading',
            parentId: 'active',
            condition: { bool: true },
            noAccumReset: true,
            hidden: true 
        },
        levelsGamma: {
            type: 'float',
            default: 1.0,
            label: 'Gamma',
            shortId: 'lg',
            uniform: 'uLevelsGamma',
            min: 0.1, max: 3.0, step: 0.01,
            group: 'grading',
            parentId: 'active',
            condition: { bool: true },
            noAccumReset: true,
            hidden: true 
        }
    },
    postShader: {
        functions: `
            vec3 applyColorGrading(vec3 col) {
                col = max(vec3(0.0), col - uLevelsMin);
                col /= max(0.0001, uLevelsMax - uLevelsMin);
                if (abs(uLevelsGamma - 1.0) > 0.001) {
                    col = pow(max(vec3(0.0), col), vec3(1.0 / uLevelsGamma));
                }
                float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
                col = mix(vec3(luma), col, uSaturation);
                return col;
            }
        `,
        main: `
            col *= exp2(uExposure);
            if (uGradingActive > 0.5) {
                col = applyColorGrading(col);
            }
        `
    }
};
