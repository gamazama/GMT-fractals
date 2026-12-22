/**
 * What the colour layers and the Gradient Maps need worked out on the CPU, once a frame: each layer's
 * rotation as a matrix, the Maps that are on packed first in their arrays, and whether any layer reads
 * Cavity (the one mapping that costs distance samples). The shader then loops over what is on and adds;
 * it asks no questions (ADR-0155: a condition in getSurfaceMaterial can cost a quarter of the frame).
 *
 * Read by UniformManager for the picture and by WorkerHistogram for the histogram's own uniforms.
 * @see docs/adr/0160-gradient-maps.md
 */
import * as THREE from 'three';
import { DEFAULT_MAPPING, MAPPING } from './MappingModes';

/** How many Gradient Maps there are; also the rows of their texture. A power of two: rows are read at
 *  their centres, where a linear filter takes nothing from the next. */
export const MAP_COUNT = 4;

/** What a Map drives (`maps.target1`…). The numbers are saved. */
export const MAP_TARGET = { off: 0, color: 1, glow: 2, roughness: 3, bump: 4, metallic: 5, reflectivity: 6, coat: 7, film: 8 } as const;

/** The Thin Film's thickness where a Map is white, nm: the Thickness slider's own top. */
export const FILM_WHITE_NM = 1200;

type Uniforms = Record<string, { value: unknown } | undefined>;

const euler = new THREE.Euler();
const turn = new THREE.Matrix4();
/** World to layer: the layer's Rotation turns its pattern, so a point is turned back. */
const setFrame = (m: THREE.Matrix3, x: number, y: number, z: number): void => {
    if (!x && !y && !z) { m.identity(); return; }
    m.setFromMatrix4(turn.makeRotationFromEuler(euler.set(x, y, z))).transpose();
};

export function syncColorLayers(uniforms: Uniforms): void {
    const num = (key: string, fallback = 0): number => {
        const v = Number(uniforms[key]?.value);
        return Number.isFinite(v) ? v : fallback;
    };
    const look = uniforms['uLayerLook']?.value as THREE.Vector4[] | undefined;
    const frames = uniforms['uLayerFrame']?.value as THREE.Matrix3[] | undefined;
    const more = uniforms['uLayerMore']?.value as THREE.Vector4[] | undefined;
    const paint = uniforms['uMapPaint']?.value as THREE.Vector4[] | undefined;
    const drive = uniforms['uMapDrive']?.value as THREE.Vector4[] | undefined;
    const bump = uniforms['uMapBump']?.value as THREE.Vector4 | undefined;
    if (!look || !frames || !more || !paint || !drive || !bump) return;

    // Layers 1 and 2: always there, first.
    ['', '2'].forEach((s, i) => {
        look[i].set(num(`uColorMode${s}`), num(`uColorScale${s}`, 1), num(`uColorOffset${s}`), num(`uGradientBias${s}`, 1));
        more[i].set(num(`uColorTwist${s}`), num(`uColorTwistArms${s}`), 0, 0);
        setFrame(frames[i], num(`uColorRotX${s}`), num(`uColorRotY${s}`), num(`uColorRotZ${s}`));
    });
    (uniforms['uColorFrame']!.value as THREE.Matrix3).copy(frames[0]);   // Layer 1's, in the air (glow, Color Haze)

    const hasFilm = num('uFilm') > 0;
    let on = 2;
    bump.set(0, 2, 0, 0);
    for (let k = 1; k <= MAP_COUNT; k++) {
        const target = Math.round(num(`uMapTarget${k}`));
        if (target === MAP_TARGET.off) continue;
        // Repeats and Phase over the histogram's range, as the colour layers' Scale and Offset are.
        const lo = num(`uMapMin${k}`), span = num(`uMapMax${k}`, 1) - lo;
        const scale = num(`uMapRepeats${k}`, 1) / (Math.abs(span) < 1e-6 ? 1e-6 : span);
        const amount = Math.min(1, Math.max(0, num(`uMapAmount${k}`, 1)));
        const is = (t: number, v: number) => (target === t ? v : 0);
        look[on].set(num(`uMapMode${k}`, DEFAULT_MAPPING), scale, num(`uMapPhase${k}`) - lo * scale, num(`uMapGamma${k}`, 1));
        more[on].set(num(`uMapTwist${k}`), num(`uMapArms${k}`), hasFilm ? is(MAP_TARGET.film, amount) : 0, 0);
        paint[on].set(is(MAP_TARGET.color, amount), num(`uMapBlend${k}`), is(MAP_TARGET.glow, num(`uMapGlow${k}`)), (k - 0.5) / MAP_COUNT);
        drive[on].set(is(MAP_TARGET.roughness, amount), is(MAP_TARGET.metallic, amount), is(MAP_TARGET.reflectivity, amount), is(MAP_TARGET.coat, amount));
        setFrame(frames[on], num(`uMapRotX${k}`), num(`uMapRotY${k}`), num(`uMapRotZ${k}`));
        // One bump: the first Map set to it. x: its height, y: which layer.
        if (target === MAP_TARGET.bump && bump.x === 0) bump.set(num(`uMapHeight${k}`), on, 0, 0);
        on++;
    }
    uniforms['uLayerCount']!.value = on;

    const reads = (m: number) => look.some((v, i) => i < on && Math.round(v.x) === m);
    uniforms['uCavityOn']!.value = reads(MAPPING.cavity) ? 1 : 0;
    // Layer 3's noise must be worked out for a layer that reads it, even when it is not mixed into the
    // colour: at a strength under what is mixed (material_eval.ts, useL3).
    uniforms['uLayer3Amount']!.value = Math.max(reads(MAPPING.noise) ? 0.0005 : 0, num('uLayer3Strength'));
    // No film, no thickness: the shader needs no switch (material_eval.ts, g_filmNm).
    uniforms['uFilmNm']!.value = hasFilm ? Math.max(0, num('uFilmThickness')) : 0;
}

/** True while a Map sets Roughness, so the slider is not every point's. */
export const roughnessVaries = (uniforms: Uniforms): boolean =>
    ((uniforms['uMapDrive']?.value as THREE.Vector4[] | undefined) ?? []).some((v, i) => i > 1 && i < Number(uniforms['uLayerCount']?.value) && v.x > 0);

/** The histogram's own layer: 0 and 1 are the colour layers, then the Maps, on or off. Its mapping and
 *  frame go to uHistogramMode and uHistogramFrame. */
export function syncHistogramLayer(uniforms: Uniforms): void {
    syncColorLayers(uniforms);
    const layer = Math.round(Number(uniforms['uHistogramLayer']?.value) || 0), k = layer - 1;
    const num = (key: string) => Number(uniforms[key]?.value) || 0;
    const mode = layer === 0 ? num('uColorMode') : layer === 1 ? num('uColorMode2') : num(`uMapMode${k}`);
    uniforms['uHistogramMode']!.value = mode;
    const frame = uniforms['uHistogramFrame']!.value as THREE.Matrix3;
    if (layer < 2) frame.copy((uniforms['uLayerFrame']!.value as THREE.Matrix3[])[layer]);
    else setFrame(frame, num(`uMapRotX${k}`), num(`uMapRotY${k}`), num(`uMapRotZ${k}`));
    if (Math.round(mode) === MAPPING.cavity) uniforms['uCavityOn']!.value = 1;
}
