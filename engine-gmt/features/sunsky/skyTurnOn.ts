/**
 * Turning the Sky on makes it seen and lit (the owner's calls, 2026-12-18): a first-time user would
 * otherwise see nothing and not know why.
 * - **It comes into view**: if Strength (`materials.envIntensity`) is 0 it is set to 1, and if
 *   Visible (`materials.envVisible`) is 0 it is set to 1 (both default to 1; features/envLevels.ts).
 *   One above 0 is the user's chosen level and is left alone. Written through the materials setter
 *   (same feature).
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
 *
 * **Sun & Sky (replace)**, in the light bar's "+" menu (CenterHUD), is the same set-up from
 * scratch: `replaceWithSunAndSky` deletes every light, adds that one Sun, and turns on the Sky,
 * Strength 1, Visible 1 and the Ground's Lit (the physical ground under a physical sky). The Sky's
 * own look (Haze, Horizon, Clouds, Stars, Rotation) and the render settings are left alone. The
 * caller brackets it as one undo entry.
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
        envIntensity?: number; envVisible?: number };
    setMaterials: (u: { envIntensity?: number; envVisible?: number; skyEnabled?: boolean; groundLit?: boolean }) => void;
    addLight: () => void;
    removeLight: (index: number) => void;
    updateLight: (u: { index: number; params: Partial<LightParams> }) => void;
}

// The feature slices are typed per app; these are the ones this needs.
const skyStore = () => useEngineStore.getState() as unknown as SkyTurnOnStore;

/** Adds a light and makes it the Sky's Sun (`skySunPatch`); nothing at MAX_LIGHTS. */
function addSkySun(m: NonNullable<SkyTurnOnStore['materials']>): void {
    const s = skyStore();
    const before = s.lighting?.lights?.length ?? 0;
    if (before >= MAX_LIGHTS) return;
    s.addLight();
    const after = skyStore().lighting?.lights ?? [];
    if (after.length <= before) return;
    const index = after.length - 1;
    s.updateLight({ index, params: skySunPatch(after[index], m) });
}

/** Sun & Sky (replace): every light deleted, one Sun, the Sky on, seen, lit, over a lit Ground.
 *  The caller brackets it (handleInteractionStart / End) as one undo entry. */
export function replaceWithSunAndSky(): void {
    const s = skyStore();
    const m = s.materials ?? {};
    for (let i = (s.lighting?.lights?.length ?? 0) - 1; i >= 0; i--) s.removeLight(i);
    s.setMaterials({ skyEnabled: true, envIntensity: 1, envVisible: 1, groundLit: true });
    addSkySun(m);
}

export function installSkyTurnOn(): () => void {
    return registerUserEditHandler({
        id: 'gmt.sky-turn-on',
        featureId: 'materials',
        param: 'skyEnabled',
        onEdit: (value, previous) => {
            if (value !== true || previous === true) return;
            const s = skyStore();
            const m = s.materials ?? {};
            const levels: { envIntensity?: number; envVisible?: number } = {};
            if (!((m.envIntensity ?? 1) > 0)) levels.envIntensity = 1;
            if (!((m.envVisible ?? 1) > 0)) levels.envVisible = 1;
            if (Object.keys(levels).length) s.setMaterials(levels);
            if ((s.lighting?.lights ?? []).some((l) => l.type === 'Sun')) return;
            addSkySun(m);
        },
    });
}
