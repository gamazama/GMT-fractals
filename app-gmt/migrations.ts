/**
 * app-gmt slice migrations.
 *
 * Each migration maps a pre-restructure preset shape onto the current
 * slice layout. Run once at preset-load time by @engine/migrations
 * (applyMigrations runs inside engineStore.loadPreset BEFORE any feature
 * setter dispatches, so every load path — GMF text, PNG-embedded scenes,
 * plain JSON, share-string/URL, bundled library GMFs, gallery scenes, and
 * formula defaultPresets on formula switch — funnels through here).
 *
 * Apps register their own migrations; the engine only provides the
 * apply-at-load machinery. Imported as a side-effect from main.tsx.
 *
 * History
 *   v1 (2026-05-28) — Escape Radius is a coloring-only threshold:
 *       Once the raymarch DE got its own bailout (quality.deBailout /
 *       uDeBailout), the escape radius (uEscapeThresh) no longer affects
 *       geometry for per-iteration formulas — it only drives the Potential/
 *       Decomposition/Flow coloring modes and smooth-iteration normalization.
 *       So it lives on the `coloring` feature.
 *
 *       - A brief earlier dev build housed it at features.quality.escape;
 *         route that back to features.coloring.escape. Legacy files already
 *         store it at features.coloring.escape and are left untouched.
 *       - MandelTerrain (self-contained) used the escape radius AS its
 *         geometry bail before the split. Preserve old files' surface by
 *         seeding quality.deBailout from the escape value, so they bail where
 *         they always did instead of falling back to the deBailout default.
 */

import { registerMigration, renameSlice, flagMigrationNotice } from '../engine/migrations';
import { convertLegacyEnvLevels, presetIsPathTraced, retarget } from '../engine-gmt/features/envLevels';
import { migrateLegacyWeavePreset } from '../engine-gmt/utils/weaveMigration';
import { convertPresetHardness, DEFAULT_HARDNESS } from '../engine-gmt/features/lighting/lightSize';

registerMigration({
    version: 1,
    id: 'app-gmt.escape-radius-to-coloring',
    apply: (p: any) => {
        if (!p?.features) return p;

        // Route a stray quality.escape (earlier dev build) back to coloring.
        // Capture the effective escape value wherever it lives so the
        // MandelTerrain bail-preservation below can use it.
        let escapeVal: number | undefined;
        const q = p.features.quality;
        if (q && q.escape !== undefined) {
            escapeVal = q.escape;
            delete q.escape;
            if (!p.features.coloring) p.features.coloring = {};
            if (p.features.coloring.escape === undefined) {
                p.features.coloring.escape = escapeVal;
            }
        } else if (p.features.coloring && p.features.coloring.escape !== undefined) {
            escapeVal = p.features.coloring.escape;
        }

        // MandelTerrain bailed its self-contained loop at the escape radius
        // before deBailout existed. Seed deBailout so the geometry is unchanged.
        if (escapeVal !== undefined && p.formula === 'MandelTerrain') {
            if (!p.features.quality) p.features.quality = {};
            if (p.features.quality.deBailout === undefined) {
                p.features.quality.deBailout = escapeVal;
            }
        }

        return p;
    },
});

// v2 (2026-06-20) — the "Engine" feature/panel was renamed to "Shader Compiler"
// to kill the overload with the engine-core/engine-gmt code LAYERS. The DDFS
// feature id `engineSettings` (which serializes its `showEngineTab` flag into
// saved scenes + a handful of formula defaultPresets) becomes `shaderCompiler`.
// @see docs/adr/0079-shader-compiler-profile-seam.md
registerMigration({
    version: 2,
    id: 'app-gmt.engineSettings-to-shaderCompiler',
    apply: (p: any) => {
        renameSlice(p, 'engineSettings', 'shaderCompiler');
        return p;
    },
});

// v3 (2026-07-04) — legacy weave-system absorption (ADR-0089 P4.4/P4.5).
// `features.interlace` (and, with P4.5, Hybrid Box interleaved state) converts
// into a registered 2-slot native weave + `features.weave` state at load;
// legacy state is cleared post-migration (owner decision: no double-apply;
// files on disk untouched until re-save — accepted one-way door). Keyframed
// tracks/LFOs retarget to the weave keys. Non-representable scenes are left
// untouched with a console warning (they load as their base formula).
// @see engine-gmt/utils/weaveMigration.ts · docs/adr/0089 P4.4 update block
registerMigration({
    version: 3,
    id: 'app-gmt.legacy-weave-absorption',
    apply: (p: any) => migrateLegacyWeavePreset(p),
});

// v4 (2026-07-05) — the MB3D-faithful marcher became THE marcher (ADR-0092).
// The legacy plain sphere step, the mb3dFaithful compile gate, and the separate
// mb3dStepDiv param/uniform are retired; quality.fudgeFactor is the unified
// step divisor (MB3D sZstepDiv ↔ fudgeFactor, a 1:1 mapping).
//  - Scenes that marched faithfully (mb3dFaithful truthy) carried their REAL
//    step divisor in mb3dStepDiv (fudgeFactor only paced shadow/visibility rays
//    there) — move it onto fudgeFactor so the primary march is unchanged.
//  - Scenes with the gate off/absent had inert mb3dStepDiv/mb3dDEsub values
//    (uniforms unread) — drop them so the now-always-live safety-subtraction
//    doesn't suddenly bite.
//  - Keyframe tracks / LFOs targeting quality.mb3dStepDiv retarget to
//    quality.fudgeFactor (pure key rename); mb3dFaithful had no uniform and
//    compile params aren't animatable in practice — any stray reference is
//    left to fall through as an unknown target (warned by the engine).
// Non-black test for a serialized colour param (presets store '#rrggbb'
// strings; be defensive about {r,g,b} 0..1 objects from older/odd paths).
// Absent = default black.
const isNonBlackColor = (c: any): boolean => {
    if (typeof c === 'string') {
        const hex = c.replace('#', '');
        if (hex.length < 6) return false;
        const r = parseInt(hex.slice(0, 2), 16);
        const g = parseInt(hex.slice(2, 4), 16);
        const b = parseInt(hex.slice(4, 6), 16);
        return (r || 0) > 3 || (g || 0) > 3 || (b || 0) > 3;
    }
    if (c && typeof c === 'object') {
        return (c.r ?? 0) > 0.012 || (c.g ?? 0) > 0.012 || (c.b ?? 0) > 0.012;
    }
    return false;
};

registerMigration({
    version: 4,
    id: 'app-gmt.faithful-marcher-unification',
    apply: (p: any) => {
        const q = p?.features?.quality;
        if (q && typeof q === 'object') {
            const faithful = !!q.mb3dFaithful;
            if (faithful) {
                // Saves can omit default-valued params; the old param default was 0.5.
                q.fudgeFactor = typeof q.mb3dStepDiv === 'number' ? q.mb3dStepDiv : 0.5;
            } else if (q.mb3dDEsub !== undefined) {
                delete q.mb3dDEsub; // was inert behind the off gate
            }
            delete q.mb3dFaithful;
            delete q.mb3dStepDiv;
        }

        // Retarget animation routing (LFO targets + sequence tracks) — pure rename.
        const RENAME: Record<string, string> = { 'quality.mb3dStepDiv': 'quality.fudgeFactor' };
        if (Array.isArray(p?.animations)) {
            for (const a of p.animations) {
                if (a && typeof a.target === 'string' && RENAME[a.target]) a.target = RENAME[a.target];
            }
        }
        const tracks = p?.sequence?.tracks;
        if (tracks && typeof tracks === 'object') {
            for (const key of Object.keys(tracks)) {
                const next = RENAME[key];
                if (!next) continue;
                const tr = tracks[key];
                if (tr && typeof tr === 'object' && typeof tr.id === 'string') tr.id = next;
                tracks[next] = tracks[key];
                delete tracks[key];
            }
        }
        return p;
    },
});

// v5 (2026-07-10) — the backdrop IS the sky (ADR-0098). Sky Visibility became a
// plain brightness dial (0 → BLACK; the "fall back to the flat Background Color"
// rule is gone), and the flat-colour backdrop moved into the sky source enum as
// 'Solid' (envSource 2 — GetEnvMap returns the shared Sky/Fog colour, so it also
// dome-lights and reflects). Scenes that showed a coloured flat backdrop the old
// way (sky hidden + non-black fogColor) convert to a Solid sky at visibility 1 —
// but ONLY when the environment light is off too: the source is shared, and
// swapping a lit Gradient/Image dome to Solid would change the lighting. That
// rare combo keeps its lighting and gets a black backdrop (accepted trade,
// ADR-0098). Default scenes (black fogColor) are bit-identical either way.
registerMigration({
    version: 5,
    id: 'app-gmt.solid-sky-backdrop',
    apply: (p: any) => {
        const f = p?.features;
        if (!f) return p;
        // A scene in v11's model (Strength / Visible) is past this: the version tag is not
        // persisted, so this runs on every load and must not read its absent old keys as 0.
        if (f.materials && ('envIntensity' in f.materials || 'envVisible' in f.materials)) return p;
        const bg = f.materials?.envBackgroundStrength ?? 0;    // absent = old default 0
        const light = f.materials?.envStrength ?? 0;           // absent = default 0
        if (bg > 0.001 || light > 0.001) return p;
        if (!isNonBlackColor(f.atmosphere?.fogColor)) return p;
        if (!f.materials) f.materials = {};
        f.materials.envSource = 2.0;
        f.materials.envBackgroundStrength = 1.0;
        return p;
    },
});

// v6 (2026-07-10) — Fog Tint inversion (ADR-0097 update #4, owner design). The
// former fogEnvTint ('Sky Tint', 0 = flat fog colour, 1 = sky-derived) inverts
// into fogTint ('Fog Tint', 0 = fog follows the sky — the new default and the
// physically-right aerial perspective; 1 = the custom Fog Color).
//
// NARROW on purpose (owner correction, same day): only scenes with fog
// actually ON (fogIntensity > 0) get pinned to their old flat-colour look —
// they authored that fog. Everything else is left at the new default, so when
// a user turns fog on for the first time they get SKY-COLOURED fog, not the
// mystery-black flat default colour. (The first cut of this migration pinned
// fogTint=1 onto every loaded preset with an atmosphere slice — which made
// every scene's fog flat black-by-default again.)
// Animation retargeting is skipped on purpose: fogEnvTint shipped for a few
// hours on an unpushed branch, and its keyed values would be inverted anyway.
registerMigration({
    version: 6,
    id: 'app-gmt.fog-tint-inversion',
    apply: (p: any) => {
        const a = p?.features?.atmosphere;
        if (a && typeof a === 'object') {
            // Idempotent by key, as v7 and v9 are: the version tag is not persisted, so every
            // load replays this chain. Only a pre-inversion scene converts: one still carrying
            // fogEnvTint, or one naming no fogTint at all (fogEnvTint's default 0 then). A scene
            // saved since writes fogTint with the whole slice and keeps it. Until 2026-12-18 this
            // reset Fog Tint to 1 on every load of a scene with fog on.
            const legacy = typeof a.fogEnvTint === 'number' || a.fogTint === undefined;
            const old = typeof a.fogEnvTint === 'number' ? a.fogEnvTint : 0;
            delete a.fogEnvTint;
            if (legacy && (a.fogIntensity ?? 0) > 0.001) {
                a.fogTint = 1 - Math.min(1, Math.max(0, old));
            }
        }
        return p;
    },
});

// v7 (2026-07-25) — modulation rule bands move from a fraction of nyquist to
// real Hz. @see docs/adr/0106-modulation-bands-in-hz.md
//
// The stored fraction was `hz / (sampleRate/2)`, and the AUTHORING sample rate
// was never recorded. 48 kHz is ASSUMED rather than read from the loading
// device, for two reasons: it is the common Web Audio rate on desktop, and —
// decisively — a share link has to mean the same thing everywhere. Using the
// local rate would make one link decode to different frequencies on different
// machines, and would freeze a 44.1 kHz reader's already-misread bands as if
// they had been intended. Worst case on a genuinely 44.1 kHz-authored scene is
// an 8.8% shift, about 1.5 semitones.
const LEGACY_NYQUIST_HZ = 24000;

registerMigration({
    version: 7,
    id: 'app-gmt.modulation-band-to-hz',
    apply: (p: any) => {
        const rules = p?.features?.modulation?.rules;
        if (!Array.isArray(rules)) return p;
        for (const r of rules) {
            if (!r || typeof r !== 'object') continue;
            // Idempotent: a rule already carrying Hz is left alone, so a re-run
            // (or a mixed-vintage scene) cannot double-convert.
            if (typeof r.lowHz === 'number' || typeof r.highHz === 'number') continue;
            if (typeof r.freqStart === 'number') r.lowHz = r.freqStart * LEGACY_NYQUIST_HZ;
            if (typeof r.freqEnd === 'number') r.highHz = r.freqEnd * LEGACY_NYQUIST_HZ;
            delete r.freqStart;
            delete r.freqEnd;
        }
        return p;
    },
});

// v8 (app-gmt.pt-shadow-tolerance, 2026-10-13) pinned scenes saved path traced before the
// shadow-ray threshold fix to Shadow Tolerance = 1/pixelThreshold: the false self-shadow they
// were lit against. Dropped 2026-12-17 (owner call): once the sky's importance sampling worked,
// that shadow sat on most of the light and darkened those scenes (gallery `bonetower` -3.7%).
// They now load at the default 1. A scene re-saved in between keeps its explicit value; the
// slider resets it. Version 8 stays unused. @see docs/adr/0093-zoom-normalized-shadow-march.md

// v9 (2026-10-13) — a Sphere light's distance law is its own Falloff / Range
// (ADR-0138). The path tracer used to give Sphere lights a built-in
// inverse-square ON TOP of that falloff — about power / (2·d²) — which Direct
// mode never applied. It is gone: a Sphere light now reads the same in both
// render modes, and the same as a Point light with the same settings.
//
// A scene SAVED path traced was lit against that extra term, so its Sphere
// lights are rewritten to keep their look under the one model: Quadratic
// falloff, a Range short enough that the curve is inverse-square across the
// scene, and Power rescaled to match in the far field
// (P' · R² / (99·d²) = P / (2·d²)). Approximate, and accepted as such (owner,
// 2026-10-13):
//  - measured on a close-up scene, within 2–3% of the old image;
//  - a light that ALREADY had a falloff of its own had two falloffs multiplied,
//    which one curve cannot express. Its own falloff is folded into the Power
//    at the one distance a preset records — the surface under the screen
//    centre — so it matches there, and is dimmer nearer the light and brighter
//    beyond;
//  - a light whose Power or falloff is keyframed, LFO-driven or audio-driven is
//    left as it is: those tracks are in the old units, and rescaling the static
//    value under them would break the animation. It just loses the extra term.
// A scene saved in Direct never showed the extra term; its lights are only marked.
//
// `unifiedFalloff` on the light is that mark. The version tag is not persisted
// (a save/reload replays this chain), so without it the rewrite would compound
// on every load; everything that made a light a Sphere since set it
// (lightMenuUtils.ts). Lights are stored whole even in share links, so old
// links convert too. (v13, 2026-12-21, turns every Sphere into a Point after
// this has run, and deletes the mark: nothing reads it on a Point.)
// @see docs/adr/0138-sphere-lights-follow-the-lights-falloff.md

/** Quadratic falloff is `1 / (1 + k·d²)` with `k = 99 / range²` — 1% at `range`;
 *  Linear is `1 / (1 + k·d)` with `k = 99 / range`. With no Range, `k` is the
 *  raw `falloff`. Grep `99.0 / (range * range)` in
 *  engine-gmt/engine/managers/UniformManager.ts — this mirrors that packing. */
const FALLOFF_RANGE_K = 99;
const ownAttenuation = (light: any, d: number): number => {
    const range = typeof light.range === 'number' ? light.range : 0;
    const linear = light.falloffType === 'Linear';
    const k = range > 0.001
        ? FALLOFF_RANGE_K / (linear ? range : range * range)
        : Math.max(0, typeof light.falloff === 'number' ? light.falloff : 0);
    return 1 / (1 + k * (linear ? d : d * d));
};

/** Distance from a light to the surface under the screen centre, or undefined
 *  when the preset lacks the camera fields. A fixed light is a headlamp: its
 *  position is in camera space, looking down -Z
 *  (grep `getLightShaderVector` in engine/plugins/navigation/core/VirtualSpace.ts). */
const lightToSubjectDistance = (p: any, light: any): number | undefined => {
    const t = p?.targetDistance;
    const pos = light?.position;
    if (!(typeof t === 'number' && t > 0) || !pos) return undefined;
    if (light.fixed) return Math.hypot(pos.x, pos.y, pos.z + t);
    const q = p.cameraRot;
    const so = p.sceneOffset;
    if (!q || !so) return undefined;
    // forward = q · (0, 0, -1); the camera sits at sceneOffset.
    const fx = -2 * (q.x * q.z + q.w * q.y);
    const fy = -2 * (q.y * q.z - q.w * q.x);
    const fz = -(1 - 2 * (q.x * q.x + q.y * q.y));
    return Math.hypot(
        pos.x - (so.x + (so.xL ?? 0) + fx * t),
        pos.y - (so.y + (so.yL ?? 0) + fy * t),
        pos.z - (so.z + (so.zL ?? 0) + fz * t),
    );
};

/** Range given to a converted light, in radii: the curve's knee sits at about
 *  radius / 2, so it is inverse-square from the sphere's surface outward. */
const CONVERTED_RANGE_PER_RADIUS = 5;
/** The Sphere power slider's ceilings when this was written. A tiny light converts to a
 *  huge Power; rather than write a value that slider would clamp on first touch, the Range
 *  is widened to fit. The slider went with the Sphere type (v13, 2026-12-21: a Point's
 *  Power runs to 100, EV 10); these stay, so old scenes convert as they always have. */
const SPHERE_POWER_MAX_RAW = 10000;
const SPHERE_POWER_MAX_EV = 20;

const convertLegacySphereLight = (p: any, light: any): void => {
    const radius = typeof light.radius === 'number' ? light.radius : 0;
    const isEv = light.intensityUnit === 'ev';
    const stored = typeof light.intensity === 'number' ? light.intensity : 0;
    const storedPower = isEv ? Math.pow(2, stored) : stored;
    if (!(radius > 0.001) || !(storedPower > 0)) return;   // not a working sphere light: no look to keep

    const subject = lightToSubjectDistance(p, light);
    const power = storedPower * (subject === undefined ? 1 : ownAttenuation(light, subject));

    const powerMax = isEv ? Math.pow(2, SPHERE_POWER_MAX_EV) : SPHERE_POWER_MAX_RAW;
    const rangeThatFitsSlider = Math.sqrt(FALLOFF_RANGE_K * power / (2 * powerMax));
    const range = Math.max(CONVERTED_RANGE_PER_RADIUS * radius, rangeThatFitsSlider);
    const newPower = power * FALLOFF_RANGE_K / (2 * range * range);

    light.falloffType = 'Quadratic';
    light.range = range;
    light.intensity = isEv ? Math.log2(newPower) : newPower;
};

/** Every target a keyframe track, LFO or modulation rule drives in this preset. */
const drivenTargets = (p: any): Set<string> => {
    const out = new Set<string>(Object.keys(p?.sequence?.tracks ?? {}));
    for (const a of Array.isArray(p?.animations) ? p.animations : []) {
        if (typeof a?.target === 'string') out.add(a.target);
    }
    for (const r of Array.isArray(p?.features?.modulation?.rules) ? p.features.modulation.rules : []) {
        if (typeof r?.target === 'string') out.add(r.target);
    }
    return out;
};

registerMigration({
    version: 9,
    id: 'app-gmt.sphere-light-unified-falloff',
    apply: (p: any) => {
        const pathTraced = presetIsPathTraced(p);
        const driven = pathTraced ? drivenTargets(p) : null;
        // `p.lights` is the legacy top-level home (gmtPresetFields.ts reads it after migrations).
        for (const lights of [p?.features?.lighting?.lights, p?.lights]) {
            if (!Array.isArray(lights)) continue;
            lights.forEach((light: any, i: number) => {
                if (!light || typeof light !== 'object' || light.type !== 'Sphere') return;
                if (light.unifiedFalloff !== undefined) return;   // made or converted since
                const animated = !!driven && (driven.has(`lighting.light${i}_intensity`) || driven.has(`lighting.light${i}_falloff`));
                if (pathTraced && !animated) convertLegacySphereLight(p, light);
                light.unifiedFalloff = true;
            });
        }
        return p;
    },
});

// v10 (2026-10-13) — Cook-Torrance is the Direct specular model (ADR-0139);
// Blinn-Phong stays with what was authored under it. lighting.specularModel now
// defaults to 1. A preset that sets up its own look — lights, a lighting slice
// or a materials slice — but names no model was lit and exposed against
// Blinn-Phong's far stronger highlight, so it is pinned to 0 and renders as it
// was saved. Measured on the built-in default scenes: unpinned, the same lights
// come out 0-78% darker under Cook-Torrance, a quarter darker on a typical one.
//  - Most files need no help: saves, PNGs, gallery items and share links have
//    carried the full lighting slice, model included, for as long as the param
//    has existed. The rule is for what predates it (more than half of the
//    owner's own archive of text saves) and for sparse presets — Formula
//    Workshop files, Mandelbulb3D imports — that bake lights in and say
//    nothing more.
//  - NARROW on purpose, as v6 and v8: a preset with nothing of its own to
//    preserve (an AI-written formula carries coreMath and quality only) is left
//    alone and takes the default.
//  - Content-keyed, because the version tag is not persisted and a save/reload
//    replays this chain: once pinned the key exists, and a scene the user then
//    moves to Cook-Torrance names 1.
//  - The built-in default scenes name 1 (their lights were rescaled for it), so
//    the rule passes them by. A built-in that forgets to would be pinned here
//    and render too bright; `npm run test:migrations` section [10] checks all
//    of them.
// A formula switch from the picker never reaches the pin: setFormula
// (store/engineStore.ts, grep `Preserve compile-time engine params`) writes the
// current model into any preset that names none before this runs.
// @see docs/adr/0139-cook-torrance-is-the-direct-specular-model.md
const hasKeys = (v: any): boolean => !!v && typeof v === 'object' && Object.keys(v).length > 0;

registerMigration({
    version: 10,
    id: 'app-gmt.blinn-phong-for-scenes-authored-under-it',
    apply: (p: any) => {
        const f = p?.features;
        if (!f || typeof f !== 'object') return p;
        if (f.lighting?.specularModel !== undefined) return p;   // names its model, or already pinned
        // `p.lights` is the legacy top-level home (gmtPresetFields.ts reads it after migrations).
        const authored = hasKeys(f.lighting) || hasKeys(f.materials) || (Array.isArray(p.lights) && p.lights.length > 0);
        if (!authored) return p;
        if (!f.lighting || typeof f.lighting !== 'object') f.lighting = {};
        f.lighting.specularModel = 0;
        return p;
    },
});

// v11 (2026-12-18) — the environment's two levels (owner design). Env. Light
// (`envStrength`, E: how strongly the environment lit the scene) and Sky
// Visibility (`envBackgroundStrength`, B: how bright the backdrop was), two
// independent dials defaulting to 0, become Strength (`envIntensity`, how bright
// the environment is: it lights the scene and is what you see) and Visible
// (`envVisible`, how much of it the camera sees, a multiplier of Strength), both
// defaulting to 1. Backdrop = Strength x Visible, with Strength 0 read as 1 (the
// owner's rule, so a background that lights nothing stays possible). The mapping
// is exact: the lighting scale and the backdrop scale are the same before and after.
// k is the old lighting factor of the mode the scene was saved in: Direct lit with
// Env. Light x 0.33 until Stage H (LEGACY_DIRECT_ENV_SCALE) and now lights with
// Strength as path tracing does, so a Direct scene (renderMode read as v9 reads it,
// presetIsPathTraced; absent is Direct) has k = 0.33 and a path-traced one k = 1.
//  - E > 0:         Strength E k, Visible B / (E k) (7 significant digits, at most
//                   100 / k: the cap is on the old ratio B / E, so a Direct scene's
//                   backdrop is exact for the same files as a path-traced one's).
//  - E = 0, B > 0:  Strength 0, Visible B.
//  - E = 0, B = 0:  "off" is a black Solid (owner's call): envSource Solid with its
//                   colour black, Strength 1, Visible 1 — where that changes nothing
//                   else on screen. The Solid's colour IS the custom fog colour
//                   (ADR-0098), and at Strength 1 a Sky or a path-traced Sun disc
//                   would show; so a scene with a non-black fog colour, fog that
//                   follows a Gradient or Image ground, the Sky, a Sun light or
//                   animated levels keeps its ground at Strength 0, Visible 0.
//  - Keyframe tracks, LFOs and modulation rules on the old keys move to the new
//    ones: Strength's values x k, Visible's / (E k) while E itself is static (/ k
//    while it is animated).
// The rule lives in engine-gmt/features/envLevels.ts (convertLegacyEnvLevels),
// shared with debug/rewrite-env-levels.mts, which rewrote the built-in scenes into
// the new keys so they never come through here (debug/rescale-direct-env.mts then
// folded k into the ones authored in Direct).
//
// Telling old from new. The version tag is not persisted (see v9), and built-in
// presets carry none, so the signal is the keys. Every save path writes whole
// feature slices (getPreset; a share link carries every slice too, and its old
// aliases 'es' / 'eb' still decode: materials.retiredParams), so a pre-overhaul
// scene always names an old key and converts; a scene saved since names the new
// ones and is left alone (v5 above steps aside for it); a preset naming neither
// is sparse, hand-written data and takes the new defaults. But for the first two
// save formats (to January 2026): a `material` at the top and no `features`, so
// they name no key at all. Both levels then took their old default, 0: black.
//
// A converted scene the user opened (a file, a share link, the gallery) gets a
// one-line notice with a link to the legacy app (app-gmt/legacyNotice.ts).
// @see docs/adr/0146-environment-strength-and-visible.md
export const ENV_LEVELS_NOTICE = 'app-gmt.env-strength-visible';

registerMigration({
    version: 11,
    id: 'app-gmt.env-strength-visible',
    apply: (p: any) => {
        const direct = !presetIsPathTraced(p);
        if (p && !p.features && p.material) p.features = { materials: { envStrength: 0, envBackgroundStrength: 0 } };
        if (convertLegacyEnvLevels(p)) {
            flagMigrationNotice(p, ENV_LEVELS_NOTICE);
            // The same release stopped Direct's AO from darkening the lights: a scene lit under the old
            // one was up to twice as bright without it (the gallery's mandelorus-16), so it keeps it.
            if (direct && p?.features?.ao && typeof p.features.ao === 'object') p.features.ao.aoAllLight = true;
        }
        return p;
    },
});

// v12 (2026-12-21) — Volume Scatter splits (the owner's cleanup, ADR-0152). Physical Fog (feature
// `volumetric`, path tracing only) keeps the medium's six controls; its Surface Color Scatter is now
// Color Haze (feature `colorHaze`), with a compile switch of its own and a Strength that no longer
// depends on the fog's Density. Light Sources went with Direct's god rays.
//  - A save with Volume Scatter compiled and on and Surface Color Scatter above 0.001 turns Color Haze
//    on: Strength = Surface Color Scatter x max(Density, 0.001) / 0.001 (the old emission carried
//    max(Density, 0.001); one unit of Strength is the old 1 at Density 0.001, so the look holds), and
//    Falloff, Quality, Step Jitter and Tint (the Scatter Tint, which tinted it) as saved.
//  - If that save had no real fog (Density <= 0.001), Physical Fog switches off: it paid the compile
//    for the haze alone.
//  - Keyframes, LFOs and modulation rules on the old keys move to the new ones (Strength's times the
//    same factor).
//  - Idempotent by key, as v7 and v9 are: the old keys are deleted once moved, so a replay (the
//    version tag is not persisted) finds nothing; a save that already names Color Haze keeps it.
//    Old share links still decode the old keys (the feature's retiredParams).
// @see docs/adr/0152-physical-fog-color-haze-and-distance-fog.md
const LEGACY_HAZE_KEYS: Record<string, string> = {
    volEmissive: 'hazeStrength', volEmissiveFalloff: 'hazeFalloff', volQuality: 'hazeQuality', volStepJitter: 'hazeStepJitter',
};

registerMigration({
    version: 12,
    id: 'app-gmt.color-haze-from-volume-scatter',
    apply: (p: any) => {
        const f = p?.features;
        const v = f?.volumetric;
        if (!v || typeof v !== 'object') return p;
        const retired = [...Object.keys(LEGACY_HAZE_KEYS), 'volMaxLights'];
        if (!retired.some((k) => k in v)) return p;
        const num = (x: unknown, fallback: number) => (typeof x === 'number' && Number.isFinite(x) ? x : fallback);
        const emissive = num(v.volEmissive, 0);
        const density = num(v.volDensity, 0.01);   // the param's default, for a sparse slice
        const fold = Math.max(density, 0.001) / 0.001;
        const hazeNamed = !!f.colorHaze && typeof f.colorHaze === 'object' && 'hazeStrength' in f.colorHaze;
        if (!hazeNamed) {
            if (v.ptVolumetric && v.volEnabled && emissive > 0.001) {
                f.colorHaze = {
                    ...(f.colorHaze ?? {}), hazeCompile: true, hazeEnabled: true,
                    hazeStrength: Number((emissive * fold).toPrecision(7)),
                    hazeFalloff: num(v.volEmissiveFalloff, 0), hazeQuality: num(v.volQuality, 0), hazeStepJitter: num(v.volStepJitter, 1),
                    ...(v.volScatterTint !== undefined ? { hazeTint: v.volScatterTint } : {}),
                };
                if (!(density > 0.001)) { v.ptVolumetric = false; v.volEnabled = false; }
            }
            for (const [from, to] of Object.entries(LEGACY_HAZE_KEYS)) {
                retarget(p, `volumetric.${from}`, `colorHaze.${to}`, from === 'volEmissive' ? fold : 1);
            }
        }
        for (const k of retired) delete v[k];
        return p;
    },
});

// v13 (2026-12-21) — a Point has a Size (the owner's calls, ADR-0153). The Sphere light type and True
// Area Lights (lighting.ptAreaLights) went: an area light is a Point whose radius is above 0, in both
// render modes (path tracing: a sphere light with MIS; Direct: its shadow's penumbra from its angular
// size, as a Sun's). A light keeps its look, except where the owner chose otherwise:
//  - A Sphere loads as a Point that keeps its radius (after v9 has converted an old one's falloff).
//    Its hidden ball (`hideEmitter`) is the Point's (`hideSphere`): still an area light.
//  - A Point whose ball was hidden (`hideEmitter` on a Point: a Sphere switched to Point kept it) lit
//    as a point and showed nothing: it loads with Size 0, so it still does.
//  - A Point that showed a ball (radius above 0.001, nothing hiding it) now lights as that ball (the
//    owner's call): nothing to rewrite. A Sphere saved with True Area Lights off now lights as its
//    size in path tracing too.
//  - v9's mark (`unifiedFalloff`) goes from every light: v9 reads Spheres only, and none are left.
//  - Idempotent by key, as v7, v9 and v12 are: `type: 'Sphere'`, `hideEmitter`, `unifiedFalloff` and
//    `ptAreaLights` are deleted once converted, so a replay (the version tag is not persisted) finds
//    nothing; a Point's `hideSphere` (the ball hidden since this change) is never touched. Old share
//    links still decode `ptAreaLights` (the lighting feature's retiredParams).
// @see docs/adr/0153-a-point-light-has-a-size.md
/** A Point's radius at or below this is no Size (UniformManager reads `radius > 0.001`). */
const SIZE_MIN = 0.001;
registerMigration({
    version: 13,
    id: 'app-gmt.point-light-has-a-size',
    apply: (p: any) => {
        const lighting = p?.features?.lighting;
        if (lighting && typeof lighting === 'object') delete lighting.ptAreaLights;
        // `p.lights` is the legacy top-level home (gmtPresetFields.ts reads it after migrations).
        for (const lights of [lighting?.lights, p?.lights]) {
            if (!Array.isArray(lights)) continue;
            for (const light of lights) {
                if (!light || typeof light !== 'object') continue;
                const hid = light.hideEmitter === true;
                if (light.type === 'Sphere') {
                    light.type = 'Point';
                    if (hid) light.hideSphere = true;
                } else if (hid && (light.type ?? 'Point') === 'Point' && typeof light.radius === 'number' && light.radius > SIZE_MIN) {
                    light.radius = 0;
                }
                delete light.hideEmitter;
                delete light.unifiedFalloff;
            }
        }
        return p;
    },
});

// v14 (2026-12-21) — a light's Size is its shadow's softness (the owner's calls, ADR-0154). The global
// Hardness (`lighting.shadowSoftness`) went; Size 0 is crisp in both modes, and a Directional light has
// a Size too (an angle, as a Sun's). Each save keeps the look of the mode it was saved in
// (engine-gmt/features/lighting/lightSize.ts, `convertPresetHardness`, the one conversion):
//  - Saved in Direct, or path traced with Shadow Jitter on: each shadow-casting light of Size 0 gets the
//    Size its Hardness gave it, its ball hidden: a Point the radius 2·d / Hardness, d its distance to
//    the point the camera orbits (Direct's penumbra then matches there; below Hardness 4 it cannot,
//    the radius stops at half the distance), a Directional light the angle whose tan(half) is
//    2 / Hardness. A light with a Size keeps it; one that casts no shadow keeps Size 0.
//  - Path traced with Jitter off, or with shadows off: Size 0 stays (crisp, as its path-traced shadows
//    were; Direct turns crisp for it).
//  - A Directional light's `size` did nothing before (one that had been a Sun kept its Sun's): it is
//    rewritten either way.
//  - The pre-feature formats (a top-level `shadows` block, versions 1 to 4) loaded at the default
//    Hardness 16, their own `shadows.softness` never read: they convert at 16, by the same cases. A
//    save's mode is read as v9 reads it (a version-5 save's top-level renderMode included).
//  - Keyframes, LFOs and modulation rules on the Hardness are dropped (there were none in the owner's
//    saves), and a scene the user opened says so (HARDNESS_KEYS_NOTICE, app-gmt/legacyNotice.ts).
//  - Idempotent by key, as v12 and v13 are: `shadowSoftness` (or the old format's `shadows.softness`)
//    is deleted once converted, so a replay (the version tag is not persisted) finds nothing. A scene
//    saved since names neither, and its Size-0 lights stay crisp. Old share links still decode 'ss'
//    (the lighting feature's retiredParams).
// @see docs/adr/0154-a-lights-size-is-its-shadows-softness.md
export const HARDNESS_KEYS_NOTICE = 'app-gmt.hardness-keyframes';
const HARDNESS_TARGET = 'lighting.shadowSoftness';

/** Drops the keyframe track, LFOs and modulation rules on the Hardness; true if there were any. */
const dropHardnessDrivers = (p: any): boolean => {
    let dropped = false;
    const tracks = p?.sequence?.tracks;
    if (tracks && typeof tracks === 'object' && HARDNESS_TARGET in tracks) { delete tracks[HARDNESS_TARGET]; dropped = true; }
    if (Array.isArray(p?.animations)) {
        const kept = p.animations.filter((a: any) => a?.target !== HARDNESS_TARGET);
        if (kept.length !== p.animations.length) { p.animations = kept; dropped = true; }
    }
    const mod = p?.features?.modulation;
    if (Array.isArray(mod?.rules)) {
        const kept = mod.rules.filter((r: any) => r?.target !== HARDNESS_TARGET);
        if (kept.length !== mod.rules.length) { mod.rules = kept; dropped = true; }
    }
    return dropped;
};

registerMigration({
    version: 14,
    id: 'app-gmt.hardness-to-size',
    apply: (p: any) => {
        const lighting = p?.features?.lighting;
        const named = !!lighting && typeof lighting === 'object' && 'shadowSoftness' in lighting;
        const legacy = !named && !!p?.shadows && typeof p.shadows === 'object' && 'softness' in p.shadows;
        if (!named && !legacy) return p;
        const saved = named ? Number(lighting.shadowSoftness) : DEFAULT_HARDNESS;
        if (named) delete lighting.shadowSoftness; else delete p.shadows.softness;
        if (dropHardnessDrivers(p)) flagMigrationNotice(p, HARDNESS_KEYS_NOTICE);
        // A non-number (hand-written data) took the param's default.
        convertPresetHardness(p, Number.isFinite(saved) && saved > 0 ? saved : DEFAULT_HARDNESS);
        return p;
    },
});

// v15 (2026-12-22) — Layer 2's "Bump (Normal)" blend mode went: a Gradient Map does it, from the slope of
// its gradient (features/gradientMaps.ts). It pushed the normal by the layer's colour read as a world
// direction, and hid the layer. A scene that showed it (one in the owner's saves) gets Map 1 with Layer
// 2's mapping, range and gradient, at the same amount; the layer itself goes to amount 0, as it looked.
// Idempotent by key: a blend mode of 6 is gone once converted.
// @see docs/adr/0160-gradient-maps.md
registerMigration({
    version: 15,
    id: 'app-gmt.layer2-bump-to-map',
    apply: (p: any) => {
        const c = p?.features?.coloring;
        if (!c || typeof c !== 'object' || !(Number(c.blendMode) > 5.5)) return p;
        c.blendMode = 0;
        const amount = Number(c.blendOpacity) || 0;
        if (!(amount > 0.01) || p.features.maps) return p;
        const scale = Number(c.scale2 ?? 1) || 1, repeats = Number(c.repeats2 ?? 1), phase = Number(c.phase2 ?? 0);
        const min = (phase - Number(c.offset2 ?? 0)) / scale;
        p.features.maps = {
            target1: 4, mode1: Number(c.mode2 ?? 4), min1: min, max1: min + repeats / scale, repeats1: repeats, phase1: phase,
            gamma1: Number(c.bias2 ?? 1), height1: amount, ...(c.gradient2 ? { gradient1: c.gradient2 } : {}),
        };
        c.blendOpacity = 0;
        return p;
    },
});
