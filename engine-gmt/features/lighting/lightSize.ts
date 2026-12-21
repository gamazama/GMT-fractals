/**
 * A light's Size carries its shadow's softness, in both render modes (ADR-0154). The global
 * Hardness (`lighting.shadowSoftness`, uniform `uShadowSoftness`, share id 'ss') went on
 * 2026-12-21; this file is the one place a Hardness becomes a Size, and the one reading of a
 * Directional light's Size.
 *
 * - **A Point**: its Size is a radius (ADR-0153). Direct's penumbra is k = 2 / tan, with
 *   tan = radius / distance capped at POINT_TAN_CAP (chunks/lighting/pbr.ts, grep `tanHalf`), so
 *   the radius 2·d / H gives k = H at distance d. A save's d is the light's distance to the point
 *   the camera orbits (`orbitFrameOfPreset`): its Hardness is matched there, and the penumbra
 *   widens nearer the light and narrows beyond it, as a real light's does.
 * - **A Directional light**: its Size is an angle, its angular diameter in degrees, as a Sun's
 *   (`size`, sunsky/sunShapes.ts sunHalfAngle). tan(half angle) = 2 / H: no distance.
 * - **Size 0 is crisp in both modes**: Direct marches a Size-0 light with CRISP_SHADOW_K, the path
 *   tracer has a delta light.
 *
 * Read by: migration v14 (app-gmt/migrations.ts, grep `hardness-to-size`) for saves and share
 * links; the light bar's new lights (lightMenuUtils.ts newLightSizePatch); UniformManager
 * (`directionalTanHalf`); the default rig (features/lighting/index.ts DEFAULT_LIGHTS) and the
 * formula presets were written out with it once.
 *
 * Node-reachable on purpose (no three, no store): migrations and debug scripts import it.
 * @see docs/adr/0154-a-lights-size-is-its-shadows-softness.md
 */
import type { LightParams } from '../../types/graphics';
import { presetIsPathTraced } from '../envLevels';

/** Direct's shadow march k for a light of Size 0: crisp. The old Hardness slider's top, and the k
 *  Direct's Shadow Jitter marches its jittered ray with. pbr.ts writes it as a literal (grep
 *  CRISP_SHADOW_K there). */
export const CRISP_SHADOW_K = 2000;
/** The Hardness the default scene and new lights take their Size from: the old default. */
export const DEFAULT_HARDNESS = 16;
/** Direct's cap on a sized Point's tan = radius / distance, the path tracer's apparent radius
 *  (half the distance, pathtracer.ts sphereLightApparentRadius): no Hardness below 2 / 0.5 = 4
 *  can be matched. */
export const POINT_TAN_CAP = 0.5;
/** A Point's radius at or below this is no Size (UniformManager reads `radius > 0.001`). */
export const POINT_SIZE_MIN = 0.001;
/** A Directional light's smallest Size above 0, degrees: the Size slider's (the Sun's) lowest
 *  angle. A Hardness above about 4600 gives less, and converts to 0 (crisp). */
export const DIRECTIONAL_SIZE_MIN = 0.05;

const DEG = Math.PI / 180;

type V3 = { x: number; y: number; z: number };

/** The camera a scene was saved with, and the point it orbits. */
export interface OrbitFrame {
    /** World position of the camera (sceneOffset, high + low, plus cameraPos). */
    camera: V3;
    /** Rotation, a unit quaternion. */
    rot: { x: number; y: number; z: number; w: number };
    /** Distance to the orbit point along the view axis (targetDistance). */
    distance: number;
    /** World position of the orbit point. */
    orbit: V3;
}

const num = (v: unknown, d: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : d);

/** The view's forward axis, q·(0, 0, -1) (the camera looks down -Z). */
const forwardOf = (q: OrbitFrame['rot']): V3 => ({
    x: -2 * (q.x * q.z + q.w * q.y),
    y: -2 * (q.y * q.z - q.w * q.x),
    z: -(1 - 2 * (q.x * q.x + q.y * q.y)),
});

/** A frame from a camera's world position, rotation and orbit distance. */
export function orbitFrame(camera: V3, rot: OrbitFrame['rot'], distance: number): OrbitFrame {
    const n = Math.hypot(rot.x, rot.y, rot.z, rot.w) || 1;
    const q = { x: rot.x / n, y: rot.y / n, z: rot.z / n, w: rot.w / n };
    const f = forwardOf(q);
    return { camera, rot: q, distance, orbit: { x: camera.x + f.x * distance, y: camera.y + f.y * distance, z: camera.z + f.z * distance } };
}

/**
 * The frame a preset's camera fields give, as loading reads them: the camera at sceneOffset (high +
 * low) plus cameraPos (utils/defaultPresetFields.ts absorbs cameraPos into sceneOffset), turned by
 * cameraRot, orbiting the point targetDistance ahead. A missing field takes the value the load
 * would give a scene without it (cameraSlice.ts getFormulaDefaultCamera: identity rotation,
 * distance 3.5).
 */
export function orbitFrameOfPreset(p: any): OrbitFrame {
    const so = p?.sceneOffset ?? {};
    const cp = p?.cameraPos ?? {};
    const camera = {
        x: num(so.x, 0) + num(so.xL, 0) + num(cp.x, 0),
        y: num(so.y, 0) + num(so.yL, 0) + num(cp.y, 0),
        z: num(so.z, 0) + num(so.zL, 0) + num(cp.z, 0),
    };
    const r = p?.cameraRot ?? {};
    const rot = { x: num(r.x ?? r._x, 0), y: num(r.y ?? r._y, 0), z: num(r.z ?? r._z, 0), w: num(r.w ?? r._w, 1) };
    const t = num(p?.targetDistance, 0);
    return orbitFrame(camera, rot, t > 0 ? t : 3.5);
}

/** A light's distance to the frame's orbit point. A fixed (camera-attached) light's position is in
 *  camera space, looking down -Z (VirtualSpace getLightShaderVector), where the orbit point is
 *  (0, 0, -distance). */
export function lightToOrbitDistance(light: Pick<LightParams, 'position' | 'fixed'>, f: OrbitFrame): number {
    const p = light.position ?? { x: 0, y: 0, z: 0 };
    if (light.fixed) return Math.hypot(num(p.x, 0), num(p.y, 0), num(p.z, 0) + f.distance);
    return Math.hypot(num(p.x, 0) - f.orbit.x, num(p.y, 0) - f.orbit.y, num(p.z, 0) - f.orbit.z);
}

/** A Point's radius whose Direct penumbra at distance d is Hardness h's: k = 2·d / radius = h,
 *  the radius held to POINT_TAN_CAP·d (`clamped`, h below 4), and 0 below POINT_SIZE_MIN. */
export function pointRadiusForHardness(d: number, h: number): { radius: number; clamped: boolean } {
    if (!(d > 0) || !(h > 0)) return { radius: 0, clamped: false };
    let radius = 2 * d / h;
    const clamped = radius > POINT_TAN_CAP * d;
    if (clamped) radius = POINT_TAN_CAP * d;
    return { radius: radius > POINT_SIZE_MIN ? radius : 0, clamped };
}

/** A Directional light's Size (angular diameter, degrees) whose tan(half angle) is 2 / h; 0 below
 *  DIRECTIONAL_SIZE_MIN. */
export function directionalSizeForHardness(h: number): number {
    if (!(h > 0)) return 0;
    const size = 2 * Math.atan(2 / h) / DEG;
    return size >= DIRECTIONAL_SIZE_MIN ? size : 0;
}

/** tan of a Directional light's half angle, from its Size (degrees): Direct's penumbra (pbr.ts) and
 *  the path tracer's cone of directions read it from uLightRadius. 0 for Size 0. */
export function directionalTanHalf(light: Pick<LightParams, 'size'>): number {
    const size = num(light.size, 0);
    return size > 0 ? Math.tan(Math.min(size, 179) * 0.5 * DEG) : 0;
}

/** What `sizePatchForHardness` did to a light, for the census and the tests. */
export type HardnessConversion = 'point' | 'point-clamped' | 'point-below-min' | 'directional' | 'directional-below-min' | 'unchanged';

/**
 * The patch that gives `light` the Size Hardness `h` gave its shadow, in frame `f`, or null where it
 * keeps what it has: a light that casts no shadow, a Point that already has a Size, a Sun (its Size
 * is its shape's). A converted Point's ball is hidden (`hideSphere`): it showed none. A Directional
 * light's `size` did nothing before this change (one that had been a Sun kept its Sun's), so it is
 * replaced, with 0 where the Hardness gives less than DIRECTIONAL_SIZE_MIN.
 */
export function sizePatchForHardness(light: Partial<LightParams>, h: number, f: OrbitFrame): { patch: Partial<LightParams> | null; kind: HardnessConversion } {
    if (!light || light.castShadow === false) return { patch: null, kind: 'unchanged' };
    const type = light.type ?? 'Point';
    if (type === 'Directional') {
        const size = directionalSizeForHardness(h);
        return { patch: { size }, kind: size > 0 ? 'directional' : 'directional-below-min' };
    }
    if (type !== 'Point') return { patch: null, kind: 'unchanged' };
    if (num(light.radius, 0) > POINT_SIZE_MIN) return { patch: null, kind: 'unchanged' };
    const { radius, clamped } = pointRadiusForHardness(lightToOrbitDistance(light as LightParams, f), h);
    if (!(radius > 0)) return { patch: null, kind: 'point-below-min' };
    return { patch: { radius, hideSphere: true }, kind: clamped ? 'point-clamped' : 'point' };
}

/**
 * How a scene drew its shadows before the Hardness went, which decides what its lights become
 * (the owner's call: each save keeps the look of the mode it was saved in):
 * - 'direct': Direct mode, shadows on: every shadow-casting light took the Hardness. Converted.
 * - 'pt-jitter': path traced with Shadow Jitter (`areaLights`) on: its penumbra came from the
 *   Hardness's cone. Converted.
 * - 'pt': path traced, Jitter off: crisp delta-light shadows, which Size 0 keeps (Direct becomes
 *   crisp for it). Not converted.
 * - 'no-shadows': shadows off, or the shadow march not compiled. Not converted.
 * The mode as the earlier migrations read it (envLevels.ts presetIsPathTraced: the lighting slice's
 * renderMode 1, or a version-5 save's top-level 'PathTracing'), the switches as loading reads them
 * (the features' defaults for what a scene leaves out).
 */
export type HardnessCase = 'direct' | 'pt-jitter' | 'pt' | 'no-shadows';

export function hardnessCaseOfPreset(p: any): HardnessCase {
    const L = p?.features?.lighting ?? {};
    if (L.shadows === false || L.shadowsCompile === false) return 'no-shadows';
    if (presetIsPathTraced(p)) return L.areaLights === true ? 'pt-jitter' : 'pt';
    return 'direct';
}

/**
 * Gives a preset's lights the Sizes its Hardness `h` gave their shadows (`sizePatchForHardness`, in
 * the preset's own orbit frame), for a scene whose case converts. Every Directional light's `size`
 * is rewritten either way: it did nothing before, so where the case does not convert (or the light
 * casts no shadow) a size it carries goes to 0, keeping the crisp shadow it had. Edits the lights in
 * place, both homes (`features.lighting.lights` and the legacy top-level `lights`). Returns the
 * case and what each light became, for the census and the formula presets' one-off rewrite.
 */
export function convertPresetHardness(p: any, h: number): { kase: HardnessCase; kinds: HardnessConversion[] } {
    const kase = hardnessCaseOfPreset(p);
    const converts = kase === 'direct' || kase === 'pt-jitter';
    const f = orbitFrameOfPreset(p);
    const kinds: HardnessConversion[] = [];
    for (const lights of [p?.features?.lighting?.lights, p?.lights]) {
        if (!Array.isArray(lights)) continue;
        for (const light of lights) {
            if (!light || typeof light !== 'object') continue;
            const { patch, kind } = converts ? sizePatchForHardness(light, h, f) : { patch: null, kind: 'unchanged' as const };
            if (patch) Object.assign(light, patch);
            else if (light.type === 'Directional' && num(light.size, 0) > 0) light.size = 0;
            kinds.push(kind);
        }
    }
    return { kase, kinds };
}
