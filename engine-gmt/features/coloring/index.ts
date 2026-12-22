
import type { FeatureDefinition, ParamConfig } from '../../../engine/FeatureSystem';
import * as THREE from 'three';
import { GradientStop, GradientConfig } from '../../types/graphics';
import { MAPPING, MAPPING_MODES, TURNABLE_MAPPINGS, generateMappingShader } from './MappingModes';
import { MAP_COUNT } from './layerUniforms';
import { OPAQUE_ZERO } from '../../shaders/chunks/opaque_loop';

export interface ColoringState {
    gradient: GradientStop[] | GradientConfig;
    mode: number;
    scale: number;
    offset: number;
    repeats: number;
    phase: number;
    bias: number;
    twist: number;
    twistArms: number;
    escape: number;
    colorIter: number;
    gradient2: GradientStop[] | GradientConfig;
    mode2: number;
    scale2: number;
    offset2: number;
    repeats2: number;
    phase2: number;
    bias2: number;
    twist2: number;
    twistArms2: number;
    blendMode: number;
    blendOpacity: number;
    layer3Color: THREE.Color;
    layer3Scale: number;
    layer3Strength: number;
    layer3Bump: number;
    layer3Turbulence: number;
    layer3Enabled: boolean;
    trapEnabled: boolean;
    trapShape: number;
    trapCenter: THREE.Vector3;
    trapRadius: number;
    trapNormal: THREE.Vector3;
    trapOffset: number;
    rotX: number; rotY: number; rotZ: number;
    rotX2: number; rotY2: number; rotZ2: number;
    cavitySize: number;
}

const mappingOptions = MAPPING_MODES.map(m => ({ label: m.label, value: m.value }));

/** A layer's Rotation: three hidden angles and the row that shows them. It turns the space the layer's
 *  mapping reads (layerUniforms.ts packs it), so it shows for the mappings that read a direction. */
export const layerRotationParams = (
    suffix: string, uniform: string, shortId: string, group: string, condition: ParamConfig['condition'],
): Record<string, ParamConfig> => {
    const angle = (axis: 'X' | 'Y' | 'Z'): ParamConfig => ({
        type: 'float', default: 0.0, label: `Rotation ${axis}`, shortId: `${shortId}${axis.toLowerCase()}`,
        uniform: `${uniform}Rot${axis}${suffix}`, uniformBackingOnly: true,
        min: -Math.PI, max: Math.PI, step: 0.01, scale: 'pi', group, hidden: true,
    });
    return {
        [`rotX${suffix}`]: angle('X'), [`rotY${suffix}`]: angle('Y'), [`rotZ${suffix}`]: angle('Z'),
        [`rotation${suffix}`]: {
            type: 'vec3', default: new THREE.Vector3(0, 0, 0), label: 'Rotation',
            composeFrom: [`rotX${suffix}`, `rotY${suffix}`, `rotZ${suffix}`],
            min: -Math.PI, max: Math.PI, step: 0.01, scale: 'pi', group, condition,
            description: 'Turns the direction the mapping reads.',
            helpId: 'grad.mapping',
        },
    };
};
const reads = (param: string, values: readonly number[]) => ({ or: values.map((eq) => ({ param, eq })) });
/** True when a Gradient Map that is on reads one of `values` (the settings all layers share). */
const mapReads = (values: readonly number[]) => Array.from({ length: MAP_COUNT }, (_, i) => ({
    and: [{ param: `$maps.target${i + 1}`, gt: 0.5 }, reads(`$maps.mode${i + 1}`, values)],
}));

export const ColoringFeature: FeatureDefinition = {
    id: 'coloring',
    shortId: 'cl',
    name: 'Coloring',
    category: 'Visuals',
    tabConfig: {
        label: 'Gradient', // Renamed from Gradients
    },
    groups: {
        layer1_top:    { label: 'Mapping',     description: 'How fractal data feeds the gradient lookup.', helpId: 'grad.mapping' },
        layer1_grad:   { label: 'Gradient',                                                                helpId: 'grad.editor'  },
        layer1_hist:   { label: 'Histogram',                                                               helpId: 'grad.params'  },
        layer1_bottom: { label: 'Output',      description: 'Final adjustments applied after the gradient lookup.', helpId: 'grad.escape' },
        layer2_top:    { label: 'Mapping',     description: 'Layer 2 mapping mode and blend.',             helpId: 'grad.mapping' },
        layer2_grad:   { label: 'Gradient',                                                                helpId: 'grad.editor'  },
        layer2_hist:   { label: 'Histogram',                                                               helpId: 'grad.params'  },
        layer2_bottom: { label: 'Output',                                                                  helpId: 'grad.escape'  },
        noise:         { label: 'Noise',       description: 'High-frequency noise mixed into the surface colour.',  helpId: 'grad.noise'  },
        trap_geom:     { label: 'Geometric Orbit Trap',  description: 'Geometric shape for orbit trap accumulation (pairs with Geometric Orbit Trap mapping mode).' },
    },
    customUI: [
        {
            componentId: 'coloring-histogram',
            group: 'layer1_hist',
            props: { layer: 1 }
        },
        {
            componentId: 'coloring-histogram',
            group: 'layer2_hist',
            props: { layer: 2 }
        }
    ],
    extraUniforms: [
        // World to layer, from Layer 1's Rotation, for the glow and Color Haze; and whether a layer reads
        // Cavity (layerUniforms.ts).
        { name: 'uColorFrame', type: 'mat3', default: new THREE.Matrix3() },
        { name: 'uCavityOn', type: 'float', default: 0.0 },
        { name: 'uHistogramMode', type: 'float', default: 0.0 },
        { name: 'uHistogramFrame', type: 'mat3', default: new THREE.Matrix3() },
    ],
    params: {
        // --- LAYER 1 ---
        gradient: {
            type: 'gradient',
            // Output Mode Linear: picked colours render as picked (owner call 2026-12-17). A SAVED
            // gradient without colorSpace still reads as sRGB, so old scenes keep their look.
            // @see docs/adr/0141-new-scenes-are-linear-and-neutral.md
            default: { stops: [{ id: '2', position: 1.0, color: '#ffffff', bias: 0.5, interpolation: 'linear' }], colorSpace: 'linear' },
            label: 'Gradient',
            shortId: 'g1',
            uniform: 'uGradientTexture',
            group: 'layer1_grad',
            description: 'Colour ramp sampled by Layer 1 mapping values.',
            helpId: 'grad.editor',
        },
        mode: {
            type: 'float',
            default: 0.0,
            label: 'Mapping',
            shortId: 'm1',
            uniform: 'uColorMode',
            group: 'layer1_top',
            options: mappingOptions, // Dynamic options from Registry
            description: 'Which fractal quantity drives the gradient lookup.',
            helpId: 'grad.mapping',
        },
        ...layerRotationParams('', 'uColor', 'q1', 'layer1_top', reads('mode', TURNABLE_MAPPINGS)),
        scale: { type: 'float', default: 1.0, label: 'Scale', shortId: 's1', uniform: 'uColorScale', group: 'layer1_hist', hidden: true },
        offset: { type: 'float', default: 0.0, label: 'Offset', shortId: 'o1', uniform: 'uColorOffset', group: 'layer1_hist', hidden: true },
        
        repeats: { type: 'float', default: 1.0, label: 'Repeats', shortId: 'r1', min: 0.1, max: 100, step: 0.1, scale: 'log', group: 'layer1_hist', hidden: true },
        phase: { type: 'float', default: 0.0, label: 'Phase', shortId: 'p1', min: -1.0, max: 1.0, step: 0.01, group: 'layer1_hist', hidden: true },
        
        bias: { type: 'float', default: 1.0, label: 'Gamma', shortId: 'b1', uniform: 'uGradientBias', min: 0.1, max: 10.0, step: 0.01, group: 'layer1_hist', hidden: true },
        colorIter: {
            type: 'float',
            default: 0.0,
            label: 'Color Iterations',
            shortId: 'ci',
            uniform: 'uColorIter',
            min: 0, max: 24, step: 1,
            group: 'layer1_bottom',
            description: 'Stop orbit trap capture at this iteration (0 = use all iterations)',
            helpId: 'grad.escape',
            condition: {
                or: [
                    { param: 'mode', eq: 0.0 },   // Orbit Trap
                    { param: 'mode', eq: 1.0 },   // Iterations
                    { param: 'mode', eq: 7.0 },   // Raw Iterations
                    { param: 'mode', eq: 8.0 },   // Potential
                    { param: 'mode', eq: 9.0 },   // Flow
                    { param: 'mode', eq: 10.0 },  // Orbit X
                    { param: 'mode', eq: 11.0 },  // Orbit Y
                    { param: 'mode', eq: 12.0 },  // Orbit Z
                    { param: 'mode', eq: 13.0 },  // Orbit W
                    { param: 'mode', eq: 14.0 },  // Geometric Trap
                    { param: 'mode2', eq: 0.0 },
                    { param: 'mode2', eq: 1.0 },
                    { param: 'mode2', eq: 7.0 },
                    { param: 'mode2', eq: 8.0 },
                    { param: 'mode2', eq: 9.0 },
                    { param: 'mode2', eq: 10.0 },
                    { param: 'mode2', eq: 11.0 },
                    { param: 'mode2', eq: 12.0 },
                    { param: 'mode2', eq: 13.0 },
                    { param: 'mode2', eq: 14.0 },
                    { param: 'mode', eq: 21.0 },  // Orbit Angle
                    { param: 'mode', eq: 22.0 },  // Nearest Plane
                    { param: 'mode2', eq: 21.0 },
                    { param: 'mode2', eq: 22.0 },
                    ...mapReads([0, 1, 7, 8, 9, 10, 11, 12, 13, 14, 21, 22])
                ]
            }
        },
        twist: {
            type: 'float',
            default: 0.0,
            label: 'Twist',
            shortId: 'w1',
            uniform: 'uColorTwist',
            min: -5, max: 5, step: 0.05,
            group: 'layer1_bottom',
            description: 'Winds the gradient into a logarithmic spiral around the fractal axis. Scale-invariant (looks the same at any zoom). 0 = off. Pair with Arms for multi-armed spirals.',
            helpId: 'grad.escape',
        },
        twistArms: {
            type: 'float',
            default: 0.0,
            label: 'Arms',
            shortId: 'wa1',
            uniform: 'uColorTwistArms',
            min: -8, max: 8, step: 1,
            group: 'layer1_bottom',
            description: 'Number of angular colour arms. Integer values are seam-free. 0 = concentric rings; combine with Twist for N-armed spirals.',
            helpId: 'grad.escape',
        },
        escape: {
            type: 'float',
            default: 4.0,
            label: 'Escape Radius',
            shortId: 'e1',
            uniform: 'uEscapeThresh',
            min: 1, max: 1000, step: 0.1,
            scale: 'log',
            group: 'layer1_bottom',
            description: 'Orbit magnitude² at which a point is treated as escaped, used by the Potential, Decomposition and Green\'s-Flow coloring modes (and the smooth-iteration normalization). Purely a coloring control — the geometry bailout is the separate Quality → DE Bailout.',
            helpId: 'grad.escape',
            condition: {
                or: [
                    { param: 'mode', eq: 6.0 }, // Decomposition
                    { param: 'mode', eq: 8.0 }, // Potential
                    { param: 'mode', eq: 9.0 }, // Green's Flow
                    { param: 'mode2', eq: 6.0 },
                    { param: 'mode2', eq: 8.0 },
                    { param: 'mode2', eq: 9.0 },
                    ...mapReads([6, 8, 9]),
                    // Check Texture Mapping Modes ONLY if Texture is Active
                    {
                        and: [
                            { param: '$texturing.active', bool: true },
                            {
                                or: [
                                     { param: '$texturing.mapU', eq: 6.0 },
                                     { param: '$texturing.mapU', eq: 8.0 },
                                     { param: '$texturing.mapU', eq: 9.0 },
                                     { param: '$texturing.mapV', eq: 6.0 },
                                     { param: '$texturing.mapV', eq: 8.0 },
                                     { param: '$texturing.mapV', eq: 9.0 }
                                ]
                            }
                        ]
                    }
                ]
            }
        },

        // One size for every layer that reads Cavity.
        cavitySize: {
            type: 'float',
            default: 1.0,
            label: 'Cavity Size',
            shortId: 'cvs',
            uniform: 'uCavitySize',
            min: 0.1, max: 10, step: 0.01,
            scale: 'log',
            group: 'layer1_bottom',
            description: 'How wide a crevice still counts as one, on screen.',
            helpId: 'grad.mapping',
            condition: { or: [{ param: 'mode', eq: MAPPING.cavity }, { param: 'mode2', eq: MAPPING.cavity }, ...mapReads([MAPPING.cavity])] },
        },

        // --- LAYER 2 ---
        gradient2: {
            type: 'gradient',
            default: { stops: [{ id: '1', position: 0.0, color: '#000000' }, { id: '2', position: 1.0, color: '#ffffff' }], colorSpace: 'linear' },
            label: 'Gradient 2',
            shortId: 'g2',
            uniform: 'uGradientTexture2',
            group: 'layer2_grad',
            description: 'Colour ramp sampled by Layer 2 mapping values, blended over Layer 1.',
            helpId: 'grad.editor',
        },
        mode2: {
            type: 'float',
            default: 4.0,
            label: 'Mapping',
            shortId: 'm2',
            uniform: 'uColorMode2',
            group: 'layer2_top',
            options: mappingOptions,
            description: 'Which fractal quantity drives the Layer 2 gradient lookup.',
            helpId: 'grad.mapping',
        },
        ...layerRotationParams('2', 'uColor', 'q2', 'layer2_top', reads('mode2', TURNABLE_MAPPINGS)),
        scale2: { type: 'float', default: 1.0, label: 'Scale 2', shortId: 's2', uniform: 'uColorScale2', group: 'layer2_hist', hidden: true },
        offset2: { type: 'float', default: 0.0, label: 'Offset 2', shortId: 'o2', uniform: 'uColorOffset2', group: 'layer2_hist', hidden: true },
        
        repeats2: { type: 'float', default: 1.0, label: 'Repeats', shortId: 'r2', min: 0.1, max: 100, step: 0.1, scale: 'log', group: 'layer2_hist', hidden: true },
        phase2: { type: 'float', default: 0.0, label: 'Phase', shortId: 'p2', min: -1.0, max: 1.0, step: 0.01, group: 'layer2_hist', hidden: true },
        
        bias2: { type: 'float', default: 1.0, label: 'Gamma', shortId: 'b2', uniform: 'uGradientBias2', min: 0.1, max: 10.0, step: 0.01, group: 'layer2_hist', hidden: true },
        twist2: { type: 'float', default: 0.0, label: 'Twist', shortId: 'w2', uniform: 'uColorTwist2', min: -5, max: 5, step: 0.05, group: 'layer2_bottom',
            description: 'Winds Layer 2 into a logarithmic spiral around the fractal axis. Scale-invariant. 0 = off. Pair with Arms for multi-armed spirals.',
            helpId: 'grad.escape',
        },
        twistArms2: { type: 'float', default: 0.0, label: 'Arms', shortId: 'wa2', uniform: 'uColorTwistArms2', min: -8, max: 8, step: 1, group: 'layer2_bottom',
            description: 'Number of angular colour arms for Layer 2. Integer values are seam-free. 0 = concentric rings.',
            helpId: 'grad.escape',
        },
        blendMode: {
            type: 'float',
            default: 0.0,
            label: 'Blend Mode',
            shortId: 'bm',
            uniform: 'uBlendMode',
            group: 'layer2_bottom',
            options: [
                { label: 'Mix', value: 0.0 },
                { label: 'Add', value: 1.0 },
                { label: 'Multiply', value: 2.0 },
                { label: 'Overlay', value: 3.0 },
                { label: 'Screen', value: 4.0 }
            ],
            description: 'How Layer 2 combines with Layer 1 (mix, add, multiply, overlay, screen).',
            helpId: 'grad.escape',
        },
        blendOpacity: {
            type: 'float',
            default: 0.0,
            label: 'Blend Amount',
            shortId: 'bo',
            uniform: 'uBlendOpacity',
            min: 0.0, max: 1.0, step: 0.01,
            group: 'layer2_bottom',
            description: 'Strength of the Layer 2 blend over Layer 1.',
            helpId: 'grad.escape',
        },

        // --- LAYER 3 (NOISE) ---
        layer3Color: {
            type: 'color',
            default: new THREE.Color(1,1,1),
            label: 'Noise Color',
            shortId: 'n3c',
            uniform: 'uLayer3Color',
            group: 'noise',
            layout: 'embedded',
            description: 'Tint of the procedural noise overlay.',
            helpId: 'grad.noise',
        },
        layer3Scale: { type: 'float', default: 2.0, label: 'Noise Scale', shortId: 'n3s', uniform: 'uLayer3Scale', min: 0.1, max: 2000, step: 0.1, scale: 'log', group: 'noise',
            description: 'Frequency of the noise pattern; higher = finer detail.',
            helpId: 'grad.noise',
        },
        layer3Strength: { type: 'float', default: 0.0, label: 'Mix Strength', shortId: 'n3a', uniform: 'uLayer3Strength', min: 0, max: 1, step: 0.01, group: 'noise',
            description: 'How strongly the noise tint mixes into the surface colour.',
            helpId: 'grad.noise',
        },
        layer3Bump: { type: 'float', default: 0.0, label: 'Bump', shortId: 'n3b', uniform: 'uLayer3Bump', min: -1, max: 1, step: 0.01, group: 'noise',
            description: 'Perturbs surface normals with the noise pattern for fake displacement.',
            helpId: 'grad.noise',
        },
        layer3Turbulence: { type: 'float', default: 0.0, label: 'Turbulence', shortId: 'n3t', uniform: 'uLayer3Turbulence', min: 0, max: 2, step: 0.01, group: 'noise',
            description: 'Adds higher-frequency octaves on top of the base noise.',
            helpId: 'grad.noise',
        },

        // --- ENGINE (Compile-time) ---
        layer3Enabled: {
            type: 'boolean', default: true, label: 'Load Noise (Layer 3)', shortId: 'l3e',
            group: 'engine_settings',
            ui: 'checkbox',
            description: 'Compiles simplex noise into the shader. Disable to reduce compile time when Layer 3 is not needed.',
            onUpdate: 'compile',
            noAccumReset: true
        },

        // --- GEOMETRIC ORBIT TRAP ---
        trapEnabled: {
            type: 'boolean', default: false, label: 'Geometric Orbit Trap', shortId: 'ten',
            group: 'trap_geom',
            onUpdate: 'compile',
            description: 'Compiles per-iteration geometric trap distance into the shader. Select shape + mapping mode "Geometric Orbit Trap" to colour by trap distance.'
        },
        trapShape: {
            type: 'float', default: 1.0, label: 'Shape', shortId: 'tsh',
            uniform: 'uTrapShape',
            group: 'trap_geom',
            options: [
                { label: 'Point', value: 1.0 },
                { label: 'Sphere', value: 2.0 },
                { label: 'Cross', value: 3.0 },
                { label: 'Plane', value: 4.0 }
            ],
            description: 'Geometric shape to measure orbit distance against.'
        },
        trapCenter: {
            type: 'vec3', default: new THREE.Vector3(0, 0, 0), label: 'Center', shortId: 'tce',
            uniform: 'uTrapCenter', group: 'trap_geom', min: -10, max: 10, step: 0.01
        },
        trapRadius: {
            type: 'float', default: 1.0, label: 'Radius', shortId: 'tra',
            uniform: 'uTrapRadius', group: 'trap_geom', min: 0, max: 10, step: 0.01,
            condition: { param: 'trapShape', eq: 2.0 }
        },
        trapNormal: {
            type: 'vec3', default: new THREE.Vector3(0, 1, 0), label: 'Normal', shortId: 'tno',
            uniform: 'uTrapNormal', group: 'trap_geom', min: -1, max: 1, step: 0.01,
            condition: { param: 'trapShape', eq: 4.0 }
        },
        trapOffset: {
            type: 'float', default: 0.0, label: 'Offset', shortId: 'tof',
            uniform: 'uTrapOffset', group: 'trap_geom', min: -10, max: 10, step: 0.01,
            condition: { param: 'trapShape', eq: 4.0 }
        }
    },
    inject: (builder, config, variant) => {
        const state = config.coloring as ColoringState;
        if (state?.layer3Enabled !== false) {
            builder.addDefine('LAYER3_ENABLED', '1');
        }

        // Per-component orbit trap global — must be declared before getMappingValue (which reads it)
        // and before DE_MASTER (which writes it). Preambles come before both.
        builder.addPreamble('vec4 g_orbitTrap = vec4(1e10);');
        // Geometric trap accumulator — closest approach to the chosen shape, per iteration.
        // Two variables: `g_geomTrap` accumulates inside map() and mapDist()
        // (both reset it per call); `g_geomTrapFinal` holds the capped value
        // map() writes at its end. mapDist (normals/shadows/AO) leaves
        // g_geomTrapFinal untouched, so the colour sampler reads the value
        // captured at the actual ray-hit map() call rather than whatever
        // mapDist re-accumulated at offset positions.
        builder.addPreamble('float g_geomTrap = 1e10;');
        builder.addPreamble('float g_geomTrapFinal = 1e10;');
        // The same point's two readings of the orbit's length: at escape (Potential) and its closest
        // approach (Orbit Trap). map() returns one of them, by what Layers 1 and 2 ask for; a Gradient
        // Map takes the one its own mapping needs (material_eval.ts, grep mapInput).
        builder.addPreamble('vec2 g_orbitEnds = vec2(0.0, 1e10);');
        // What the surface being shaded knows beyond its place, orbit and normal, for the mappings that
        // read it (MappingModes.ts); in the air (glow, Color Haze) it is this.
        builder.addPreamble('vec4 g_surface = vec4(1.0, 0.0, 1.0, 0.5);');
        // Float accumulator used by some imported DEC formulas for orbit trap coloring
        builder.addPreamble('float escape = 0.0;');

        // Geometric trap: pre-formula injection (here) accumulates samples
        // with z BEFORE the formula step, with i=0 skipped to avoid
        // raw-ray-sample contamination. The de.ts post-formula inline block
        // (gated by TRAP_ENABLED) accumulates AFTER the formula step. Both
        // fire each iter (i >= 1 for pre-formula); g_geomTrap is a `min`
        // accumulator so additional candidates only refine the answer. The
        // post-formula block exists because pre-formula injection misses
        // iter 0's contribution: at iter=1's savedGeomTrap snapshot, the
        // pre-formula path has 0 samples and uColorIter=1 would freeze the
        // trap at 1e10. The post-formula block fills that gap.
        //
        // Self-contained formulas (MandelTerrain et al, marked with
        // SELF_CONTAINED_SDE) run their entire fractal iteration inside the
        // formula function and accumulate g_geomTrap from their inner loop
        // using the formula's own coordinate system (e.g. MandelTerrain
        // projects c-plane orbit to XZ with y=0). The outer-loop pre- and
        // post-formula blocks would then fire at outer iter >= 1 using
        // z.xyz from the post-formula state (3D scene-space with heightmap
        // mixed in) — wrong coordinate system, contaminates the inner
        // loop's clean min. Gate both outer blocks off for self-contained
        // so the inner loop is the sole writer.
        if (state?.trapEnabled) {
            builder.addDefine('TRAP_ENABLED', '1');
            builder.addPerIterInject(`
#ifndef SELF_CONTAINED_SDE
                if (i > 0) {
                    vec3 _zp = z.xyz;
                    vec3 _d = _zp - uTrapCenter;
                    float _td;
                    int _ts = int(uTrapShape + 0.1);
                    if (_ts == 1) _td = length(_d);
                    else if (_ts == 2) _td = abs(length(_d) - uTrapRadius);
                    else if (_ts == 3) _td = min(min(abs(_d.x), abs(_d.y)), abs(_d.z));
                    else _td = abs(dot(_zp, uTrapNormal) - uTrapOffset);
                    g_geomTrap = min(g_geomTrap, _td);
                }
#endif
            `);
        }

        builder.addUniform(OPAQUE_ZERO, 'int');   // the loops of coloring.ts and material_eval.ts (backing: the lighting feature)
        // Histogram variant needs the mapping logic to show meaningful data distributions
        if (variant === 'Main' || variant === 'Histogram') {
            builder.addFunction(generateMappingShader());
        } else {
            // Physics probe only needs distance/depth, so we can stub mapping
            builder.addFunction(`
                float getMappingValue(float mode, vec3 p, vec4 result, vec3 n, float repeatScale) { return 0.0; }
            `);
        }
    }
};

// Both layers' settings stand together in the modulation target list and on the timeline: each says whose it is.
for (const p of Object.values(ColoringFeature.params)) {
    const layer = /^layer([12])_/.exec(p.group ?? '')?.[1];
    if (layer) p.trackLabel = `Layer ${layer} ${p.label.replace(/ 2$/, '')}`;
}
