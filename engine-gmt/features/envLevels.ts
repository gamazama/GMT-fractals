/**
 * The environment's two levels (the owner's design, 2026-12-18), the first two rows of the light
 * bar's Environment popup (ENVIRONMENT_ITEMS in engine-gmt/panels.ts):
 *
 * - **Strength** (`materials.envIntensity`, default 1): how bright the world around the fractal is.
 *   It lights the scene (the Ground and the Sky; Sun lights keep their own Power and are not
 *   scaled by it) and it is what the camera sees.
 * - **Visible** (`materials.envVisible`, default 1): how much of it the camera sees, as a
 *   MULTIPLIER of Strength. 1 = you see what lights you; 0 = lit by it, black behind.
 *
 * The owner's rule for Strength 0: nothing is lit and Visible alone sets the backdrop, so a
 * background that lights nothing stays possible. `envBackdropScale` is THE one place that rule is
 * written. The shader reads two plain scales, as it did before: the lighting scale
 * `uEnvStrengthSlider` (Strength itself, the param's uniform) and the backdrop scale
 * `uEnvBackgroundStrength`, which UniformManager.syncFrame derives from the two here every frame
 * (grep envBackdropScale). Sun discs seen in the backdrop scale by Visible alone (`uEnvVisible`).
 *
 * This module also converts the pre-overhaul pair, Env. Light (`envStrength`, E) and Sky
 * Visibility (`envBackgroundStrength`, B; both defaulted to 0). The app-gmt v11 migration and the
 * script that rewrote the built-in scenes (debug/rewrite-env-levels.mts) both call
 * `convertLegacyEnvLevels`, so the two cannot disagree. Pure and node-importable: no three, no DOM.
 *
 * Direct mode lit with a third of Strength until Stage H (`LEGACY_DIRECT_ENV_SCALE`); it now lights
 * as path tracing does, so a scene authored in Direct converts with that factor folded in, and the
 * built-in scenes authored in Direct were rescaled by it (debug/rescale-direct-env.mts).
 *
 * Pitfall: the black Solid of the "everything off" case is `atmosphere.fogColor`, the one colour
 * that is both the Solid ground and the custom fog colour (ADR-0098). It is used only where it
 * changes nothing else on screen (`blackSolidKeepsTheLook`); elsewhere "off" stays Strength 0,
 * Visible 0, which is exact everywhere.
 */

/** The backdrop's scale: Strength x Visible, with Strength 0 read as 1 (the owner's rule above). */
export const envBackdropScale = (strength: number, visible: number): number =>
    (strength > 0 ? strength : 1) * visible;

/** Visible's ceiling for a converted path-traced scene (its slider runs 0 to 4; typed values may go
 *  past). A scene authored in Direct gets this / LEGACY_DIRECT_ENV_SCALE (envLevelsFromLegacy). */
export const VISIBLE_CONVERTED_MAX = 100;

/**
 * Direct mode's old environment-light factor: until Stage H (2026-12-18) its lighting read
 * Strength x 0.33 (materials.ts MAIN_HEADER, a `#define` from the GMT 0.8.4 import with no reason
 * recorded), while path tracing read Strength itself. Direct now reads Strength as path tracing does
 * (the owner's call, "match the PT"), so whatever was authored against Direct's old scale keeps its
 * look by taking this factor: Strength x 0.33 and Visible / 0.33, the backdrop (Strength x Visible)
 * unchanged. Readers: the v11 conversion below, debug/rescale-direct-env.mts (the built-in scenes),
 * the Mandelbulb3D importer (utils/mb3d/mapLighting.ts).
 * @see docs/adr/0148-direct-lights-with-the-environment-as-the-path-tracer-does.md
 */
export const LEGACY_DIRECT_ENV_SCALE = 0.33;

/** A preset was saved path traced (the lighting slice's renderMode 1, or the legacy top-level
 *  'PathTracing'); absent means Direct, the param's default. Migration v9 reads it the same way. */
export const presetIsPathTraced = (p: Record<string, any> | null | undefined): boolean =>
    p?.features?.lighting?.renderMode === 1 || p?.renderMode === 'PathTracing';

const SOLID = 2;

/** Pre-overhaul param keys (retired from the schema; still decoded from old share links). */
export const LEGACY_ENV_KEYS = { light: 'envStrength', backdrop: 'envBackgroundStrength' } as const;

const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);
/** Seven significant digits: the converted value reproduces B to below float32 precision. */
const round7 = (v: number): number => Number(v.toPrecision(7));

/** A serialized colour param ('#rrggbb', or {r,g,b} in 0..1); absent = the black default.
 *  'Black-ish' is within 3/255 per channel, the threshold of the v5 migration (app-gmt). */
const channels = (c: unknown): [number, number, number] | null => {
    if (c === undefined || c === null) return [0, 0, 0];
    if (typeof c === 'string') {
        const hex = c.trim().replace('#', '');
        if (!/^[0-9a-f]{6}$/i.test(hex)) return null;
        return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
    }
    if (typeof c === 'object') {
        const o = c as { r?: number; g?: number; b?: number };
        return [o.r ?? 0, o.g ?? 0, o.b ?? 0].map((x) => Math.round(x * 255)) as [number, number, number];
    }
    return null;
};
const isBlackish = (c: unknown): boolean => { const ch = channels(c); return !!ch && ch.every((x) => x <= 3); };
const isBlack = (c: unknown): boolean => { const ch = channels(c); return !!ch && ch.every((x) => x === 0); };

/** What a preset holds besides the two levels that decides whether a black Solid is exact. */
interface LegacyEnvContext {
    envSource: number;
    skyEnabled: boolean;
    fogColor: unknown;
    fogIntensity: number;
    fogTint: number;
    hasSunLight: boolean;
    /** A keyframe track, LFO or modulation rule drives E or B. */
    driven: boolean;
    /** Saved path traced (`presetIsPathTraced`): its lighting read E itself, not E x 0.33. */
    pathTraced: boolean;
}

/**
 * "Off" (E = 0, B = 0) as a black Solid at Strength 1, Visible 1 (the owner's call) changes nothing
 * on screen only when nothing else reads the environment's colour or its levels:
 * - no Sky and no Sun light: the Sky would show and light at Strength 1, and a path-traced Sun's
 *   disc would show at Visible 1 (both were hidden at B = 0);
 * - the fog colour is black already (it IS the Solid's colour), and the fog does not follow the
 *   old ground: fog off, or Fog Tint at the custom colour, or the ground already Solid;
 * - neither level is animated.
 * Otherwise "off" stays Strength 0, Visible 0.
 */
const blackSolidKeepsTheLook = (c: LegacyEnvContext): boolean =>
    !c.driven && !c.skyEnabled && !c.hasSunLight && isBlackish(c.fogColor)
    && (c.fogIntensity <= 0.001 || c.fogTint >= 0.999 || c.envSource > 1.5);

/** The new levels for an old pair. `envSource` / `fogColor` are set only for the black Solid. */
export interface ConvertedEnvLevels {
    envIntensity: number;
    envVisible: number;
    envSource?: number;
    fogColor?: string;
}

/** The factor a legacy scene's Env. Light converts with: 1 path traced, 0.33 in Direct. */
const legacyLightScale = (pathTraced: boolean): number => (pathTraced ? 1 : LEGACY_DIRECT_ENV_SCALE);

/**
 * The mapping (exact: the lighting scale and the backdrop scale before and after are equal), with
 * k the old lighting factor, 1 path traced and LEGACY_DIRECT_ENV_SCALE in Direct:
 * - E > 0:          Strength E k, Visible B / (E k)  (backdrop E k x B/(E k) = B)
 * - E = 0, B > 0:   Strength 0, Visible B      (the Strength-0 rule: backdrop 1 x B)
 * - E = 0, B = 0:   a black Solid, Strength 1, Visible 1 (lights nothing, shows black) where that is
 *                   exact (blackSolidKeepsTheLook), else Strength 0, Visible 0.
 * The ceiling is on the old ratio B / E, so Visible's is VISIBLE_CONVERTED_MAX / k: a Direct scene's
 * backdrop stays exact for exactly the files whose path-traced twin's does (B up to 100 x E).
 */
export function envLevelsFromLegacy(E: number, B: number, ctx: LegacyEnvContext): ConvertedEnvLevels {
    const e = num(E), b = num(B);
    const k = legacyLightScale(ctx.pathTraced);
    if (e > 0) {
        const strength = k === 1 ? e : round7(e * k);
        return { envIntensity: strength, envVisible: Math.min(VISIBLE_CONVERTED_MAX / k, round7(b / (e * k))) };
    }
    if (b > 0) return { envIntensity: 0, envVisible: Math.min(VISIBLE_CONVERTED_MAX, b) };
    if (!blackSolidKeepsTheLook(ctx)) return { envIntensity: 0, envVisible: 0 };
    const out: ConvertedEnvLevels = { envSource: SOLID, envIntensity: 1, envVisible: 1 };
    if (!isBlack(ctx.fogColor)) out.fogColor = '#000000';
    return out;
}

// ── Preset level ──────────────────────────────────────────────────────────────────────────────

type AnyPreset = Record<string, any>;

const TARGET = { light: `materials.${LEGACY_ENV_KEYS.light}`, backdrop: `materials.${LEGACY_ENV_KEYS.backdrop}` };
const NEW_TARGET = { light: 'materials.envIntensity', backdrop: 'materials.envVisible' };

/** The keyframe tracks, LFOs and modulation rules of a preset that name `target`. */
const drivers = (p: AnyPreset, target: string) => ({
    track: p?.sequence?.tracks && typeof p.sequence.tracks === 'object' ? p.sequence.tracks[target] : undefined,
    lfos: (Array.isArray(p?.animations) ? p.animations : []).filter((a: any) => a?.target === target),
    rules: (Array.isArray(p?.features?.modulation?.rules) ? p.features.modulation.rules : []).filter((r: any) => r?.target === target),
});
const isDriven = (p: AnyPreset, target: string): boolean => {
    const d = drivers(p, target);
    return !!d.track || d.lfos.length > 0 || d.rules.length > 0;
};

/** Move what drives an old level onto its new key, values times `scale` (keyframe values and
 *  their handles' heights, an LFO's base, amplitude and range, a modulation rule's gain and offset:
 *  each is in the param's units, added to or replacing its value). Shared with migration v12
 *  (app-gmt/migrations.ts: Volume Scatter's haze keys move to Color Haze). */
export const retarget = (p: AnyPreset, from: string, to: string, scale: number): void => {
    const d = drivers(p, from);
    if (d.track) {
        const tr = d.track;
        if (scale !== 1 && Array.isArray(tr.keyframes)) {
            for (const k of tr.keyframes) {
                if (typeof k?.value === 'number') k.value *= scale;
                for (const h of [k?.leftTangent, k?.rightTangent]) if (h && typeof h.y === 'number') h.y *= scale;
            }
        }
        if (typeof tr.id === 'string') tr.id = to;
        p.sequence.tracks[to] = tr;
        delete p.sequence.tracks[from];
    }
    for (const a of d.lfos) {
        a.target = to;
        if (scale === 1) continue;
        for (const k of ['baseValue', 'amplitude', 'min', 'max']) if (typeof a[k] === 'number') a[k] *= scale;
    }
    for (const r of d.rules) {
        r.target = to;
        if (scale === 1) continue;
        for (const k of ['gain', 'offset']) if (typeof r[k] === 'number') r[k] *= scale;
    }
};

/**
 * Convert a preset from the old pair to the new one, in place; true when it did. A preset that
 * names neither old key (new data, or a sparse preset that takes the new defaults) is left alone.
 * One that names a new key is in the new model already: it keeps it, and a stray old key is
 * dropped. Absent old keys read as their old default, 0. A scene saved in Direct converts with
 * Direct's old factor (`envLevelsFromLegacy`'s k). Animation on the old keys moves to the new ones,
 * times k for Env. Light: exact while Env. Light itself is not animated (Visible's keys are B's
 * divided by the static E k; with E animated they are divided by k alone, so the backdrop is off by
 * E(t) in both modes).
 */
export function convertLegacyEnvLevels(p: AnyPreset): boolean {
    const m = p?.features?.materials;
    if (!m || typeof m !== 'object') return false;
    const hasOld = LEGACY_ENV_KEYS.light in m || LEGACY_ENV_KEYS.backdrop in m;
    if (!hasOld) return false;
    const E = num(m[LEGACY_ENV_KEYS.light]), B = num(m[LEGACY_ENV_KEYS.backdrop]);
    delete m[LEGACY_ENV_KEYS.light];
    delete m[LEGACY_ENV_KEYS.backdrop];
    if ('envIntensity' in m || 'envVisible' in m) return false;   // already in the new model

    const a = p.features.atmosphere ?? {};
    const lights = [p.features.lighting?.lights, p.lights].find(Array.isArray) ?? [];
    const lightDriven = isDriven(p, TARGET.light);
    const pathTraced = presetIsPathTraced(p);
    const k = legacyLightScale(pathTraced);
    const out = envLevelsFromLegacy(E, B, {
        envSource: typeof m.envSource === 'number' ? m.envSource : 1,
        skyEnabled: !!m.skyEnabled,
        fogColor: a.fogColor,
        fogIntensity: num(a.fogIntensity),
        fogTint: num(a.fogTint),
        hasSunLight: lights.some((l: any) => l?.type === 'Sun'),
        driven: lightDriven || isDriven(p, TARGET.backdrop),
        pathTraced,
    });
    m.envIntensity = out.envIntensity;
    m.envVisible = out.envVisible;
    if (out.envSource !== undefined) m.envSource = out.envSource;
    if (out.fogColor !== undefined) {
        if (!p.features.atmosphere || typeof p.features.atmosphere !== 'object') p.features.atmosphere = {};
        p.features.atmosphere.fogColor = out.fogColor;
    }
    retarget(p, TARGET.light, NEW_TARGET.light, k);
    retarget(p, TARGET.backdrop, NEW_TARGET.backdrop, !(E > 0) ? 1 : lightDriven ? 1 / k : 1 / (E * k));
    return true;
}
