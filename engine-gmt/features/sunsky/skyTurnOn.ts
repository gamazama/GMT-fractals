/**
 * Turning the Sky on makes it seen and lit (the owner's calls, 2026-12-18): a first-time user would
 * otherwise see nothing and not know why.
 * - **It comes into view**: Sky Visibility (`materials.envBackgroundStrength`) and Env. Light
 *   (`materials.envStrength`) both default to 0; each that is 0 is set to 1. One above 0 is the
 *   user's chosen level and is left alone. Written through the materials setter (same feature).
 * - **It gets a Sun**: with no Sun light, one is added (a Sky with no sun is dark).
 *
 * Runs only on a user's toggle of `materials.skyEnabled` in a panel (store/userEditRegistry.ts):
 * never on scene load, undo / redo, preset apply, share link or animation. The handler runs inside
 * the toggle's interaction bracket, so the toggle, the two levels and the new light are ONE undo
 * entry. No Sun is added when a Sun light exists (shown or hidden) or all MAX_LIGHTS slots are
 * used; the levels are set either way.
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

interface SkyTurnOnStore {
    lighting?: { lights?: LightParams[] };
    materials?: { envRotationX?: number; envRotation?: number; envRotationZ?: number; skyHorizon?: number;
        envBackgroundStrength?: number; envStrength?: number };
    setMaterials: (u: { envBackgroundStrength?: number; envStrength?: number }) => void;
    addLight: () => void;
    updateLight: (u: { index: number; params: Partial<LightParams> }) => void;
}

export function installSkyTurnOn(): () => void {
    return registerUserEditHandler({
        id: 'gmt.sky-turn-on',
        featureId: 'materials',
        param: 'skyEnabled',
        onEdit: (value, previous) => {
            if (value !== true || previous === true) return;
            // The feature slices are typed per app; these are the ones this needs.
            const s = useEngineStore.getState() as unknown as SkyTurnOnStore;
            const m = s.materials ?? {};
            const levels: { envBackgroundStrength?: number; envStrength?: number } = {};
            if (!((m.envBackgroundStrength ?? 0) > 0)) levels.envBackgroundStrength = 1;
            if (!((m.envStrength ?? 0) > 0)) levels.envStrength = 1;
            if (Object.keys(levels).length) s.setMaterials(levels);
            const before = s.lighting?.lights ?? [];
            if (before.some((l) => l.type === 'Sun') || before.length >= MAX_LIGHTS) return;
            s.addLight();
            const after = (useEngineStore.getState() as unknown as SkyTurnOnStore).lighting?.lights ?? [];
            if (after.length <= before.length) return;
            const index = after.length - 1;
            s.updateLight({ index, params: skySunPatch(after[index], m) });
        },
    });
}
