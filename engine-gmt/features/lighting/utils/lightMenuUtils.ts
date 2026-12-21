
import * as THREE from 'three';
import type { ContextMenuItem } from '../../../types/help';
import type { LightParams } from '../../../types';
import type { FalloffType, IntensityUnit, LightType, SunShape } from '../../../types/graphics';
import { getLightFromSlice } from '../index';
import { useEngineStore } from '../../../../store/engineStore';
import { getViewportCamera } from '../../../engine/worker/ViewportRefs';
import { CameraUtils } from '../../../utils/CameraUtils';
import { SUN_SHAPES, MOON_POWER, MOON_COLOR, sunShapeOf } from '../../sunsky/sunShapes';
import { fromAboveHorizon } from '../../sunsky/sunSky';
import { padCoordToLightEuler } from './GizmoMath';
import { MAX_LIGHTS } from '../../../../data/constants';
import { getProxy } from '../../../engine/worker/WorkerProxy';
import {
    DEFAULT_HARDNESS, directionalSizeForHardness, lightToOrbitDistance, orbitFrame, pointRadiusForHardness, type OrbitFrame,
} from '../lightSize';

/**
 * The patch that makes a light a Sun (ADR-0144): world-anchored (a camera-attached light keeps
 * its direction on screen as it becomes so), shaped like the real sun unless it was a Sun before.
 */
export function sunTypePatch(light: LightParams): Partial<LightParams> {
    const s = sunShapeOf(light);
    const fresh = !light.shape;
    // A Directional light's Size is its own (ADR-0154, its shadow's softness): a light that was
    // never a Sun, or carries Size 0, takes the shape's size.
    const patch: Partial<LightParams> = {
        type: 'Sun', fixed: false, shape: s.shape, size: !fresh && s.size > 0 ? s.size : SUN_SHAPES[s.shape].size,
        aspect: s.aspect, roll: s.roll,
        softness: fresh ? SUN_SHAPES[s.shape].softness : s.softness,
    };
    const cam = light.fixed ? getViewportCamera() : null;
    if (cam) {
        const r = light.rotation;
        const dir = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(r.x, r.y, r.z, 'YXZ')).applyQuaternion(cam.quaternion);
        const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, -1), dir), 'YXZ');
        patch.rotation = { x: e.x, y: e.y, z: e.z };
    }
    return patch;
}

/**
 * The patch for a Sun's new Shape: that shape's defaults. A Moon is dim (MOON_POWER of its Power
 * as a sun) and cool white, and gives both back when it stops being one.
 */
export function sunShapePatch(light: LightParams, shape: SunShape): Partial<LightParams> {
    const d = SUN_SHAPES[shape];
    const patch: Partial<LightParams> = { shape, size: d.size, aspect: d.aspect, roll: d.roll, softness: d.softness };
    const wasMoon = sunShapeOf(light).shape === 'Moon', isMoon = shape === 'Moon';
    if (wasMoon !== isMoon) {
        const k = isMoon ? MOON_POWER : 1 / MOON_POWER;
        patch.intensity = light.intensityUnit === 'ev' ? light.intensity + Math.log2(k) : light.intensity * k;
        patch.color = isMoon ? MOON_COLOR : '#ffffff';
        patch.useTemperature = false;
    }
    return patch;
}

/**
 * The patch that turns `light` into a light of `type`: the ONE source for it, read by the Light
 * Type menu (buildCoreLightMenuItems) and the light bar's "+" menu (CenterHUD).
 */
export function lightTypePatch(light: LightParams, type: LightType): Partial<LightParams> {
    switch (type) {
        // (An area light is a Point with a Size, ADR-0153: the Sphere type and its case here went.)
        case 'Sun':
            return light.type === 'Sun' ? {} : sunTypePatch(light);
        default:
            return { type };
    }
}

/** Where a Directional or Sun light added from the "+" menu comes from, in direction-pad
 *  coordinates (padCoordToLightEuler: +x right, +y down, 1 = 90 deg): above and to the left of
 *  the view, about 35 deg off its axis each way, so it lights the side the camera sees. */
const NEW_LIGHT_PAD = { x: -0.35, y: -0.35 };

/** The live camera's frame: where it is, how it turns, and the point it orbits (the surface
 *  distance Navigation orbits at: the last probe, else the stored targetDistance). */
export function liveOrbitFrame(): OrbitFrame {
    const cam = CameraUtils.getUnifiedFromEngine();
    const q = CameraUtils.getRotationFromEngine();
    const measured = getProxy().lastMeasuredDistance;
    const stored = (useEngineStore.getState() as { targetDistance?: number }).targetDistance;
    const dist = measured > 0 && measured < 1000 ? measured : (stored && stored > 0 ? stored : 3.5);
    return orbitFrame({ x: cam.x, y: cam.y, z: cam.z }, { x: q.x, y: q.y, z: q.z, w: q.w }, dist);
}

/**
 * A new light's Size (ADR-0154): the one the old default Hardness gave, so a light added in Direct
 * casts the shadow it always did. A Point: the radius 2·d / 16 for its distance d to the point the
 * camera orbits, its ball hidden; a Directional light: the angle whose tan(half) is 2 / 16 (14.25
 * deg). Read by the "+" menu (newLightPatch), the light panel's Add and the drag that places a new
 * light (useInteractionManager, at each move: the distance is where it lands).
 */
export function newLightSizePatch(light: Pick<LightParams, 'type' | 'position' | 'fixed'>): Partial<LightParams> {
    if (light.type === 'Directional') return { size: directionalSizeForHardness(DEFAULT_HARDNESS) };
    if (light.type !== 'Point') return {};
    const { radius } = pointRadiusForHardness(lightToOrbitDistance(light, liveOrbitFrame()), DEFAULT_HARDNESS);
    return { radius, hideSphere: true };
}

/** The ids of the lights the light bar's "+" is dragging into place (CenterHUD): their Size follows
 *  where they land (`newLightSizePatch`); an existing light dragged keeps its own. */
const placingNewLights = new Set<string>();
export const markNewLightPlacing = (id: string | undefined, on: boolean): void => {
    if (!id) return;
    if (on) placingNewLights.add(id); else placingNewLights.delete(id);
};
export const isNewLightPlacing = (id: string | null | undefined): boolean => !!id && placingNewLights.has(id);

/**
 * The patch for a light just added as `type` from the "+" menu: `lightTypePatch`, its Size
 * (`newLightSizePatch`), and a Directional or Sun is aimed from the camera as the direction pad
 * would aim it (world space). A new light's rotation (0,0,0) sends its light along world -Z:
 * head-on (flat) in the default view, which looks along -Z, and from behind the fractal once the
 * camera turns round (measured 2026-12-18: orbited ~104 deg, the view was nearly black).
 */
export function newLightPatch(light: LightParams, type: LightType): Partial<LightParams> {
    const patch = { ...lightTypePatch(light, type), ...newLightSizePatch({ ...light, type }) };
    if (type === 'Directional' || type === 'Sun') {
        patch.rotation = padCoordToLightEuler(NEW_LIGHT_PAD.x, NEW_LIGHT_PAD.y, !!light.fixed, CameraUtils.getRotationFromEngine());
    }
    return patch;
}

/** A Sun the Sky adds for itself: this many degrees above the Sky's horizon line (afternoon). */
const SKY_SUN_ELEVATION = 35;

/**
 * The patch for the Sun that turning the Sky on adds when there is none (sunsky/skyTurnOn.ts):
 * a real sun (shape Sun, Power 1, white), coming from the upper left of the view like a Sun
 * from the "+" menu (`newLightPatch`), then set SKY_SUN_ELEVATION above the Sky's horizon line
 * in the environment's frame (`materials` gives its Rotation and Horizon), keeping its bearing.
 */
export function skySunPatch(light: LightParams, materials: { envRotationX?: number; envRotation?: number; envRotationZ?: number; skyHorizon?: number }): Partial<LightParams> {
    const patch: Partial<LightParams> = { ...lightTypePatch(light, 'Sun'), shape: 'Sun', ...SUN_SHAPES.Sun,
        intensity: light.intensityUnit === 'ev' ? 0 : 1, color: '#ffffff', useTemperature: false, visible: true };
    const camQ = CameraUtils.getRotationFromEngine();
    const r = padCoordToLightEuler(NEW_LIGHT_PAD.x, NEW_LIGHT_PAD.y, false, camQ);
    const toward = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(r.x, r.y, r.z, 'YXZ')).negate();
    // Into the environment's frame (its Rotation turns it into the world: Euler YXZ, grep envFrame).
    const env = new THREE.Quaternion().setFromEuler(new THREE.Euler(materials.envRotationX ?? 0, materials.envRotation ?? 0, materials.envRotationZ ?? 0, 'YXZ'));
    const d = toward.applyQuaternion(env.clone().invert());
    let bx = d.x, bz = d.z;
    if (Math.hypot(bx, bz) < 1e-3) {
        // The view looks straight up or down the environment's axis: the bearing of its forward.
        const f = new THREE.Vector3(0, 0, -1).applyQuaternion(camQ).applyQuaternion(env.clone().invert());
        bx = -f.x; bz = -f.z;
        if (Math.hypot(bx, bz) < 1e-3) { bx = 1; bz = 0; }
    }
    const n = Math.hypot(bx, bz), e = fromAboveHorizon(SKY_SUN_ELEVATION, materials.skyHorizon ?? 0) * Math.PI / 180;
    d.set(Math.cos(e) * bx / n, Math.sin(e), Math.cos(e) * bz / n).applyQuaternion(env);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, -1), d.negate());
    const eu = new THREE.Euler().setFromQuaternion(q, 'YXZ');
    patch.rotation = { x: eu.x, y: eu.y, z: eu.z };
    return patch;
}

/**
 * The light's own actions, Duplicate and Delete: ONE list for both of its menus, the ☰ in its
 * popup (LightSettingsContent) and the right-click on its orb (CenterHUD), so the two cannot
 * drift apart again. Each action is one undo entry. Duplicate is off at MAX_LIGHTS, Delete on the
 * last light.
 */
export function buildLightActionItems(index: number): ContextMenuItem[] {
    const s = useEngineStore.getState();
    const count = s.lighting?.lights?.length ?? 0;
    const asOneEdit = (fn: () => void) => { s.handleInteractionStart('param'); fn(); s.handleInteractionEnd(); };
    return [
        { label: 'Light', isHeader: true },
        { label: 'Duplicate', disabled: count >= MAX_LIGHTS, action: () => asOneEdit(() => s.duplicateLight(index)) },
        { label: 'Delete', danger: true, disabled: count <= 1, action: () => asOneEdit(() => s.removeLight(index)) },
    ];
}

/**
 * Builds the shared core context-menu sections for a single light:
 * Light Type, Intensity Unit, Falloff Curve.
 *
 * @param index     Index into lighting.lights
 * @param onUpdate  Called with param patches. Caller wraps with handleInteractionStart/End.
 */
export function buildCoreLightMenuItems(
    index: number,
    onUpdate: (params: Partial<LightParams>) => void
): ContextMenuItem[] {
    const light = getLightFromSlice(useEngineStore.getState().lighting, index);

    return [
        { label: 'Light Type', isHeader: true },
        {
            label: 'Point',
            checked: light.type === 'Point',
            action: () => onUpdate(lightTypePatch(light, 'Point'))
        },
        {
            label: 'Directional',
            checked: light.type === 'Directional',
            action: () => onUpdate(lightTypePatch(light, 'Directional'))
        },
        {
            // A light at infinity with a size and a Shape (sun, moon, softbox, strip, ring), part
            // of the environment: the Sky follows the first one (ADR-0144).
            label: 'Sun',
            checked: light.type === 'Sun',
            action: () => onUpdate(lightTypePatch(light, 'Sun'))
        },
        { label: 'Intensity Unit', isHeader: true },
        {
            label: 'Raw (Linear)',
            checked: (light.intensityUnit ?? 'raw') === 'raw',
            action: () => {
                const l = getLightFromSlice(useEngineStore.getState().lighting, index);
                if (l.intensityUnit === 'ev') {
                    const linear = Math.pow(2, l.intensity);
                    onUpdate({ intensityUnit: 'raw' as IntensityUnit, intensity: Math.round(linear * 100) / 100 });
                } else {
                    onUpdate({ intensityUnit: 'raw' as IntensityUnit });
                }
            }
        },
        {
            label: 'Exposure (EV)',
            checked: light.intensityUnit === 'ev',
            action: () => {
                const l = getLightFromSlice(useEngineStore.getState().lighting, index);
                if ((l.intensityUnit ?? 'raw') === 'raw') {
                    const ev = l.intensity > 0 ? Math.max(-4, Math.min(10, Math.log2(l.intensity))) : 0;
                    onUpdate({ intensityUnit: 'ev' as IntensityUnit, intensity: Math.round(ev * 10) / 10 });
                } else {
                    onUpdate({ intensityUnit: 'ev' as IntensityUnit });
                }
            }
        },
        // A Sun is at infinity: it has no falloff.
        ...(light.type === 'Sun' ? [] : [
            { label: 'Falloff Curve', isHeader: true },
            {
                label: 'Quadratic (Smooth)',
                checked: (light.falloffType ?? 'Quadratic') === 'Quadratic',
                action: () => onUpdate({ falloffType: 'Quadratic' as FalloffType })
            },
            {
                label: 'Linear (Artistic)',
                checked: light.falloffType === 'Linear',
                action: () => onUpdate({ falloffType: 'Linear' as FalloffType })
            },
        ]),
    ];
}
