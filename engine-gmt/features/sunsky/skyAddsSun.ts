/**
 * Turning the Sky on with no Sun light adds one (the owner's call, 2026-12-18): a Sky with no sun
 * is black, and a first-time user would not know why.
 *
 * Runs only on a user's toggle of `materials.skyEnabled` in a panel (store/userEditRegistry.ts):
 * never on scene load, undo / redo, preset apply, share link or animation. The handler runs inside
 * the toggle's interaction bracket, so the toggle and the new light are ONE undo entry. Nothing is
 * added when a Sun light exists (shown or hidden) or all MAX_LIGHTS slots are used.
 *
 * The Sun: shape Sun, Power 1, white, 35 deg above the Horizon line from the upper left of the
 * view (lightMenuUtils.ts skySunPatch).
 * @see docs/adr/0145-every-sun-lights-the-sky.md
 */
import { useEngineStore } from '../../../store/engineStore';
import { registerUserEditHandler } from '../../../store/userEditRegistry';
import { MAX_LIGHTS } from '../../../data/constants';
import { skySunPatch } from '../lighting/utils/lightMenuUtils';
import type { LightParams } from '../../types';

interface SkySunStore {
    lighting?: { lights?: LightParams[] };
    materials?: { envRotationX?: number; envRotation?: number; envRotationZ?: number; skyHorizon?: number };
    addLight: () => void;
    updateLight: (u: { index: number; params: Partial<LightParams> }) => void;
}

export function installSkyAddsSun(): () => void {
    return registerUserEditHandler({
        id: 'gmt.sky-adds-sun',
        featureId: 'materials',
        param: 'skyEnabled',
        onEdit: (value, previous) => {
            if (value !== true || previous === true) return;
            // The feature slices are typed per app; these are the three this needs.
            const s = useEngineStore.getState() as unknown as SkySunStore;
            const before = s.lighting?.lights ?? [];
            if (before.some((l) => l.type === 'Sun') || before.length >= MAX_LIGHTS) return;
            s.addLight();
            const after = (useEngineStore.getState() as unknown as SkySunStore).lighting?.lights ?? [];
            if (after.length <= before.length) return;
            const index = after.length - 1;
            s.updateLight({ index, params: skySunPatch(after[index], s.materials ?? {}) });
        },
    });
}
