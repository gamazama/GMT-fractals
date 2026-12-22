/**
 * Turning the Ground Plane on puts it under what is on screen: a floor at a fixed height would be out
 * of sight, or through the middle, in most scenes.
 *
 * The rendered frame holds each pixel's depth, so the lowest point in view along the floor's up is one
 * small readback away (FractalEngine captureLinear). Only while Height is still its default: a height the
 * user or a scene set is kept. Runs only on a user's toggle in a panel (store/userEditRegistry.ts), never
 * on scene load, undo or animation. The height lands a moment after the toggle, outside its undo entry:
 * undoing the toggle turns the floor off and leaves the height, which does nothing then.
 */
import * as THREE from 'three';
import { useEngineStore } from '../../store/engineStore';
import { registerUserEditHandler } from '../../store/userEditRegistry';
import { getProxy } from '../engine/worker/WorkerProxy';
import { GROUND_HEIGHT_DEFAULT } from './ground_plane';

/** A miss's depth and beyond: sky (math.ts MISS_DIST, less main.ts's margin). */
const SKY_DEPTH = 900;

interface GroundStore {
    groundPlane?: { active?: boolean; height?: number };
    materials?: { envRotationX?: number; envRotation?: number; envRotationZ?: number };
    setGroundPlane: (u: { height: number }) => void;
}
// The feature slices are typed per app; these are the ones this needs.
const groundStore = () => useEngineStore.getState() as unknown as GroundStore;

/** The height, along the Environment's up, of the lowest thing in view; null with nothing in view. */
async function lowestInView(): Promise<number | null> {
    // Asked for before anything else runs: the frame read is the last one drawn without the floor.
    const [frame, u] = await Promise.all([getProxy().captureLinear(192), getProxy().getUniformsSnapshot()]);
    if (!frame || !u) return null;
    const v = (k: string) => new THREE.Vector3(...(u[k] as [number, number, number]));
    const right = v('uCamBasisX'), upB = v('uCamBasisY'), fwd = v('uCamForward');
    const type = Number(u.uCamType) || 0;
    if (type > 1.5) return null;   // 360: the floor is everywhere around
    const m = groundStore().materials ?? {};
    const up = new THREE.Vector3(0, 1, 0).applyEuler(new THREE.Euler(m.envRotationX ?? 0, m.envRotation ?? 0, m.envRotationZ ?? 0, 'YXZ'));
    const camera = up.dot(v('uSceneOffsetHigh')) + up.dot(v('uSceneOffsetLow'));
    const heights: number[] = [];
    const ray = new THREE.Vector3();
    for (let y = 0; y < frame.height; y++) for (let x = 0; x < frame.width; x++) {
        const depth = frame.data[(y * frame.width + x) * 4 + 3];
        if (!(depth > 0 && depth < SKY_DEPTH)) continue;
        const nx = (x + 0.5) / frame.width * 2 - 1, ny = (y + 0.5) / frame.height * 2 - 1;
        ray.copy(fwd);
        if (type > 0.5) ray.normalize().multiplyScalar(depth).addScaledVector(right, nx).addScaledVector(upB, ny);
        else ray.addScaledVector(right, nx).addScaledVector(upB, ny).normalize().multiplyScalar(depth);
        heights.push(camera + up.dot(ray));
    }
    if (!heights.length) return null;
    heights.sort((a, b) => a - b);
    return heights[Math.floor(heights.length * 0.002)];   // not one stray pixel
}

export function installGroundTurnOn(): () => void {
    return registerUserEditHandler({
        id: 'gmt.ground-turn-on',
        featureId: 'groundPlane',
        param: 'active',
        onEdit: (value, previous) => {
            if (value !== true || previous === true) return;
            if (Math.abs((groundStore().groundPlane?.height ?? GROUND_HEIGHT_DEFAULT) - GROUND_HEIGHT_DEFAULT) > 1e-9) return;
            void lowestInView().then((h) => {
                const g = groundStore();
                if (h === null || !g.groundPlane?.active || Math.abs((g.groundPlane.height ?? 0) - GROUND_HEIGHT_DEFAULT) > 1e-9) return;
                g.setGroundPlane({ height: Number(h.toPrecision(4)) });
            });
        },
    });
}
