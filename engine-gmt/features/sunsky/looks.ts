/**
 * The Environment's looks: whole set-ups to pick by their picture (the strip in the light bar's Environment
 * popup, components/widgets/EnvironmentLooks.tsx).
 *
 * A look is the environment and the Sun lights that belong to it. Picking one replaces those: it sets
 * every value that decides how the environment looks, takes the scene's Sun lights out and brings its own,
 * placed from where the camera is. The other lights stay (the owner's call, 2026-12-27), and so do the
 * environment's Rotation, the floor and the render settings.
 *
 * Their pictures are `public/looks/<id>.jpg`, the boot scene in that look (debug/capture-looks.mts makes them).
 */
import { useEngineStore } from '../../../store/engineStore';
import { MAX_LIGHTS } from '../../../data/constants';
import { CameraUtils } from '../../utils/CameraUtils';
import type { LightParams } from '../../types';
import type { SunShape } from '../../types/graphics';
import type { GradientStop } from '../../../types';
import { lightTypePatch, sunShapePatch } from '../lighting/utils/lightMenuUtils';
import { skyPhotoPatch } from './skyPhotos';
import { lightFrom } from './environmentTurn';

export const LOOK_PICTURES = '/looks/';

interface LookSun {
    /** Degrees to the right of where the camera looks (180: behind it), and above the horizon. */
    bearing: number;
    elevation: number;
    power: number;
    shape?: SunShape;
    /** Degrees; the shape's own when left out. */
    size?: number;
    color?: string;
}

export interface EnvironmentLook {
    id: string;
    name: string;
    /** The environment's params, over PLAIN. */
    env: Record<string, unknown>;
    /** The Solid ground's colour. */
    color?: string;
    suns: LookSun[];
}

/** What a look starts from: no Sky, no clouds, lit and seen as it is. */
const PLAIN = { skyEnabled: false, groundLit: false, envIntensity: 1, envVisible: 1, skyTurbidity: 3, skyHorizon: 0, cloudCover: 0, cloudSize: 1.5, cloudDensity: 0.5, cloudDrift: 0, skyStars: 1 };
/** The Sky over a lit ground of one colour. */
const SKY = { skyEnabled: true, groundLit: true, envSource: 2 };
const EARTH = '#8a7c6c';

const gradient = (...stops: [number, string][]) => ({
    envSource: 1,
    envGradientStops: stops.map(([position, color], i): GradientStop => ({ id: `look-${i}`, position, color, bias: 0.5, interpolation: 'smooth' })),
});

export const ENVIRONMENT_LOOKS: EnvironmentLook[] = [
    { id: 'noon', name: 'Noon', env: { ...SKY, skyTurbidity: 2, envIntensity: 2 }, color: EARTH, suns: [{ bearing: -140, elevation: 52, power: 2 }] },
    { id: 'golden', name: 'Golden', env: { ...SKY, skyTurbidity: 4, envIntensity: 3 }, color: EARTH, suns: [{ bearing: -112, elevation: 12, power: 6 }] },
    { id: 'sunset', name: 'Sunset', env: { ...SKY, skyTurbidity: 6, envIntensity: 3.5, cloudCover: 0.35 }, color: EARTH, suns: [{ bearing: 38, elevation: 3, power: 7 }] },
    { id: 'overcast', name: 'Overcast', env: { ...SKY, envIntensity: 2.6, cloudCover: 1, cloudDensity: 0.6 }, color: EARTH, suns: [{ bearing: -125, elevation: 50, power: 2.6 }] },
    { id: 'moonlight', name: 'Moonlight', env: { ...SKY, skyTurbidity: 2, envIntensity: 1, skyStars: 1.6 }, color: EARTH, suns: [{ bearing: -128, elevation: 30, power: 0.6, shape: 'Moon' }] },
    { id: 'dark-studio', name: 'Dark studio', env: { ...gradient([0, '#050607'], [1, '#101417']), envIntensity: 0.75 },
        suns: [{ bearing: -140, elevation: 40, power: 3.3, shape: 'Softbox', size: 45 }, { bearing: 100, elevation: 15, power: 3, shape: 'Strip', size: 60 }] },
    { id: 'light-studio', name: 'Light studio', env: gradient([0, '#3b3d40'], [0.5, '#b9bcc0'], [1, '#e9ebee']), suns: [{ bearing: -120, elevation: 45, power: 0.6, shape: 'Softbox', size: 60 }] },
    { id: 'blue', name: 'Blue', env: gradient([0, '#223344'], [1, '#88ccff']), suns: [] },
    { id: 'field', name: 'Field', env: skyPhotoPatch('sky-cloudy'), suns: [] },
    { id: 'room', name: 'Room', env: skyPhotoPatch('studio-natural'), suns: [] },
    { id: 'softbox', name: 'Softbox', env: skyPhotoPatch('studio-softbox'), suns: [] },
    { id: 'window', name: 'Window', env: skyPhotoPatch('studio-window'), suns: [] },
];

interface LookStore {
    materials: Record<string, unknown> & { envRotationX?: number; envRotation?: number; envRotationZ?: number };
    atmosphere: { fogColor?: unknown };
    lighting: { lights: LightParams[] };
    setMaterials: (u: Record<string, unknown>) => void;
    setAtmosphere: (u: { fogColor: string }) => void;
    addLight: () => void;
    removeLight: (index: number) => void;
    updateLight: (u: { index: number; params: Partial<LightParams> }) => void;
}
// The feature slices are typed per app; these are the ones a look writes.
const store = () => useEngineStore.getState() as unknown as LookStore;

/** Put a look on the scene. The caller brackets it (handleInteractionStart / End) as one undo entry. */
export function applyLook(look: EnvironmentLook): void {
    const s = store(), camera = CameraUtils.getRotationFromEngine();
    for (let i = s.lighting.lights.length - 1; i >= 0; i--) if (s.lighting.lights[i].type === 'Sun') s.removeLight(i);
    s.setMaterials({ ...PLAIN, ...look.env });
    if (look.color) s.setAtmosphere({ fogColor: look.color });
    for (const sun of look.suns) {
        if (store().lighting.lights.length >= MAX_LIGHTS) return;
        s.addLight();
        const lights = store().lighting.lights, index = lights.length - 1, light = lights[index];
        const asSun = { ...light, ...lightTypePatch(light, 'Sun') } as LightParams;
        s.updateLight({ index, params: { ...lightTypePatch(light, 'Sun'), ...sunShapePatch(asSun, sun.shape ?? 'Sun'), intensity: sun.power, visible: true,
            ...(sun.size ? { size: sun.size } : {}), ...(sun.color ? { color: sun.color } : {}),
            rotation: lightFrom(sun.bearing, sun.elevation, camera, s.materials, Number(look.env.skyHorizon ?? 0)) } });
    }
}
