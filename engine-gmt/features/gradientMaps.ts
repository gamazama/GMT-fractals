/**
 * GRADIENT MAPS — more gradient layers, each driving a property of the surface instead of only its colour.
 *
 * A Map is what a colour layer is: a Mapping (one of the fractal's own readings at the surface: orbit
 * trap, iterations, angle, cavity…), a range, Repeats and Phase over it, and a gradient of its own. What
 * it DRIVES is picked: the colour (blended over Layers 1 and 2), light the surface gives off, Roughness,
 * Bump. A property that is a number takes the gradient's brightness: black 0, white 1, and Amount fades
 * between the property's own slider and that. So a Map with nothing chosen changes nothing.
 *
 * COST. One loop and one mapping call, shared with Layers 1 and 2, and one texture (material_eval.ts, grep uLayerCount):
 * a Map that is off costs nothing, one that is on a lookup per hit. Two targets are compiled in when picked,
 * for what they cost everyone else: Bump (MAP_BUMP) and Metallic, Reflectivity or Coat (MAP_SURFACE). The gradients are the rows of
 * uMapGradients (MaterialController, grep mapGradients), whose alpha is the brightness as picked: a
 * Linear gradient's own mid grey is 0.21. Everything the shader reads is worked out on the CPU
 * (coloring/layerUniforms.ts), from these params' uniforms, which no program declares.
 *
 * BUMP is the slope of the gradient's brightness over the surface, from four samples of the fractal a
 * pixel apart, at the camera's own hit only. It is in proportion to the distance, so it looks the same
 * at every zoom. Facing, Cavity and Noise do not vary between those samples and give no bump.
 *
 * Left out of saves and share links while no Map is on (`omitFromPreset`).
 * @see docs/adr/0160-gradient-maps.md
 */
import * as THREE from 'three';
import type { FeatureDefinition, ParamConfig, ParamCondition } from '../../engine/FeatureSystem';
import type { GradientConfig, GradientStop } from '../types/graphics';
import { layerRotationParams } from './coloring';
import { DEFAULT_MAPPING, MAPPING_MODES, SURFACE_COLOR_MAPPING, TURNABLE_MAPPINGS } from './coloring/MappingModes';
import { MAP_COUNT, MAP_TARGET } from './coloring/layerUniforms';

/** Param keys end in the Map's number, 1 to MAP_COUNT. */
export type MapsState = Record<string, number | GradientStop[] | GradientConfig>;

export const MAP_TARGETS = [
    { label: 'Off', value: MAP_TARGET.off },
    { label: 'Color', value: MAP_TARGET.color },
    { label: 'Self-illumination', value: MAP_TARGET.glow },
    { label: 'Roughness', value: MAP_TARGET.roughness },
    { label: 'Metallic', value: MAP_TARGET.metallic },
    { label: 'Reflectivity', value: MAP_TARGET.reflectivity },
    { label: 'Coat', value: MAP_TARGET.coat },
    { label: 'Thin Film Thickness', value: MAP_TARGET.film },
    { label: 'Bump', value: MAP_TARGET.bump },
];

const MAPPINGS = [...MAPPING_MODES, SURFACE_COLOR_MAPPING].map((m) => ({ label: m.label, value: m.value }));

/** The properties a gradient's brightness is mixed into, by Amount. */
const MIXED = [MAP_TARGET.color, MAP_TARGET.roughness, MAP_TARGET.metallic, MAP_TARGET.reflectivity, MAP_TARGET.coat, MAP_TARGET.film];

/** Where a list shows all the Maps' settings together, each says whose it is, and only the Maps in use show. */
const named = (k: number, params: Record<string, ParamConfig>): Record<string, ParamConfig> => {
    for (const [key, p] of Object.entries(params)) {
        p.trackLabel = `Map ${k} ${p.label}`;
        if (key !== `target${k}`) p.dynamicVisible = (s: MapsState) => Number(s[`target${k}`]) > 0.5;
    }
    return params;
};

const mapParams = (k: number): Record<string, ParamConfig> => {
    const target = `target${k}`;
    const on: ParamCondition = { param: target, gt: 0.5 };
    const drives = (...targets: number[]): ParamCondition => ({ or: targets.map((eq) => ({ param: target, eq })) });
    const top = `map${k}_top`, out = `map${k}_out`;
    const map = { helpId: 'grad.maps', uniformBackingOnly: true } as const;
    return {
        [target]: {
            type: 'float', default: MAP_TARGET.off, label: 'Drives', shortId: `t${k}`, uniform: `uMapTarget${k}`, group: top,
            options: MAP_TARGETS, description: 'What this gradient controls.', ...map,
            // Bump, and Metallic, Reflectivity and Coat, are in the program only while a Map drives one
            // (inject, below): the others change its text by nothing, and nothing is compiled.
            onUpdate: 'compile', compilesAtOnce: true,
        },
        [`mode${k}`]: {
            type: 'float', default: DEFAULT_MAPPING, label: 'Mapping', shortId: `m${k}`, uniform: `uMapMode${k}`, group: top,
            options: MAPPINGS, condition: on, description: 'Which fractal quantity the gradient follows.', ...map, helpId: 'grad.mapping',
        },
        ...layerRotationParams(`${k}`, 'uMap', `q${k}`, top, { and: [on, { or: TURNABLE_MAPPINGS.map((eq) => ({ param: `mode${k}`, eq })) }] }),
        [`gradient${k}`]: {
            type: 'gradient', label: 'Gradient', shortId: `g${k}`, uniform: `uMapGradient${k}`, group: `map${k}_grad`, condition: on,
            default: { stops: [{ id: '1', position: 0.0, color: '#000000' }, { id: '2', position: 1.0, color: '#ffffff' }], colorSpace: 'linear' },
            ...map, helpId: 'grad.editor',
        },
        // The range, by the histogram (MapHistogram).
        [`min${k}`]: { type: 'float', default: 0.0, label: 'Range Min', shortId: `i${k}`, uniform: `uMapMin${k}`, group: `map${k}_hist`, hidden: true, ...map },
        [`max${k}`]: { type: 'float', default: 1.0, label: 'Range Max', shortId: `x${k}`, uniform: `uMapMax${k}`, group: `map${k}_hist`, hidden: true, ...map },
        [`gamma${k}`]: { type: 'float', default: 1.0, label: 'Gamma', shortId: `y${k}`, uniform: `uMapGamma${k}`, min: 0.1, max: 10, step: 0.01, group: `map${k}_hist`, hidden: true, ...map },
        [`repeats${k}`]: {
            type: 'float', default: 1.0, label: 'Repeats', shortId: `r${k}`, uniform: `uMapRepeats${k}`, min: 0.1, max: 100, step: 0.1, scale: 'log',
            group: out, condition: on, ...map, helpId: 'grad.params',
        },
        [`phase${k}`]: {
            type: 'float', default: 0.0, label: 'Phase', shortId: `p${k}`, uniform: `uMapPhase${k}`, min: -1, max: 1, step: 0.01,
            group: out, condition: on, ...map, helpId: 'grad.params',
        },
        [`twist${k}`]: {
            type: 'float', default: 0.0, label: 'Twist', shortId: `w${k}`, uniform: `uMapTwist${k}`, min: -5, max: 5, step: 0.05,
            group: out, condition: on, description: 'Winds the gradient into a spiral round the fractal\'s axis.', ...map, helpId: 'grad.escape',
        },
        [`arms${k}`]: {
            type: 'float', default: 0.0, label: 'Arms', shortId: `v${k}`, uniform: `uMapArms${k}`, min: -8, max: 8, step: 1,
            group: out, condition: on, description: 'How many arms the spiral has.', ...map, helpId: 'grad.escape',
        },
        [`blend${k}`]: {
            type: 'float', default: 0.0, label: 'Blend Mode', shortId: `b${k}`, uniform: `uMapBlend${k}`, group: out, condition: drives(MAP_TARGET.color),
            options: ['Mix', 'Add', 'Multiply', 'Overlay', 'Screen'].map((label, value) => ({ label, value })),
            description: 'How the gradient combines with the colour under it.', ...map,
        },
        [`amount${k}`]: {
            type: 'float', default: 1.0, label: 'Amount', shortId: `a${k}`, uniform: `uMapAmount${k}`, min: 0, max: 1, step: 0.01, group: out,
            condition: drives(...MIXED), description: 'How much of the property the gradient sets: black is 0, white is 1. The rest is its own slider\'s.', ...map,
        },
        [`glow${k}`]: {
            type: 'float', default: 1.0, label: 'Strength', shortId: `e${k}`, uniform: `uMapGlow${k}`, min: 0, max: 5, step: 0.001, scale: 'square', group: out,
            condition: drives(MAP_TARGET.glow), description: 'How brightly the surface gives off the gradient\'s colour. Black gives none.', ...map,
        },
        [`height${k}`]: {
            type: 'float', default: 0.3, label: 'Height', shortId: `h${k}`, uniform: `uMapHeight${k}`, min: -1, max: 1, step: 0.01, group: out,
            condition: drives(MAP_TARGET.bump), description: 'White stands out, black sinks in; below 0, the other way round.', ...map,
        },
    };
};

const maps = Array.from({ length: MAP_COUNT }, (_, i) => i + 1);
const LAYERS = MAP_COUNT + 2;
const array = <T>(make: () => T): T[] => Array.from({ length: LAYERS }, make);

/** True while a Map is on. */
export const anyMapOn = (state: MapsState | undefined): boolean => !!state && maps.some((k) => Number(state[`target${k}`]) > 0.5);

export const GradientMapsFeature: FeatureDefinition = {
    id: 'maps',
    shortId: 'gm',
    name: 'Gradient Maps',
    category: 'Visuals',
    dependsOn: ['coloring'],   // its mapping function and layer uniforms
    omitFromPreset: (state) => !anyMapOn(state as MapsState),
    customUI: maps.map((k) => ({ componentId: 'map-histogram', group: `map${k}_hist`, props: { map: k } })),
    params: Object.assign({}, ...maps.map((k) => named(k, mapParams(k)))),
    inject: (builder, config, variant) => {
        if (variant !== 'Main') return;
        const state = (config as { maps?: MapsState }).maps ?? {};
        const driven = maps.map((k) => Math.round(Number(state[`target${k}`]) || 0));
        if (driven.includes(MAP_TARGET.bump)) builder.addDefine('MAP_BUMP', '1');
        if (driven.some((t) => t === MAP_TARGET.metallic || t === MAP_TARGET.reflectivity || t === MAP_TARGET.coat)) builder.addDefine('MAP_SURFACE', '1');
    },
    extraUniforms: [
        { name: 'uMapGradients', type: 'sampler2D', default: null },
        // Every layer, packed (coloring/layerUniforms.ts): Layers 1 and 2, then the Maps that are on.
        { name: 'uLayerCount', type: 'int', default: 2 },
        // mapping, scale, offset, gamma
        { name: 'uLayerLook', type: 'vec4', arraySize: LAYERS, default: array(() => new THREE.Vector4(0, 1, 0, 1)) },
        // Twist, Arms, how much of the Thin Film's thickness it sets
        { name: 'uLayerMore', type: 'vec4', arraySize: LAYERS, default: array(() => new THREE.Vector4()) },
        // world to layer
        { name: 'uLayerFrame', type: 'mat3', arraySize: LAYERS, default: array(() => new THREE.Matrix3()) },
        // The Maps only. Colour opacity, colour blend mode, light given off, its row of uMapGradients
        { name: 'uMapPaint', type: 'vec4', arraySize: LAYERS, default: array(() => new THREE.Vector4()) },
        // how much of Roughness, Metallic, Reflectivity and Coat it sets
        { name: 'uMapDrive', type: 'vec4', arraySize: LAYERS, default: array(() => new THREE.Vector4()) },
        // height, which layer
        { name: 'uMapBump', type: 'vec4', default: new THREE.Vector4() },
    ],
};
