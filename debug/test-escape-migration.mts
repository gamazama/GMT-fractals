/**
 * Migration fixture test — Escape Radius is a coloring-only threshold; the
 * raymarch DE has its own bailout (quality.deBailout / uDeBailout).
 *
 * Node-only. Registers the app-gmt migration (v1) and asserts:
 *   0. Registry: coloring owns `escape` (default 4, uEscapeThresh); quality
 *      owns `deBailout` (default 100, uDeBailout) and NOT `escape`.
 *   1. A REAL legacy library GMF (BioCube.gmf, coloring.escape = 1.2) loads
 *      unchanged — escape stays on coloring, no deBailout seeded (not MandelTerrain).
 *   2. A stray quality.escape (earlier dev build) routes back to coloring.escape.
 *   3. Legacy MandelTerrain (coloring.escape = 20) seeds quality.deBailout = 20
 *      so its self-contained geometry bail is preserved.
 *   4. Mid-build MandelTerrain (quality.escape = 20) → coloring.escape = 20 AND
 *      quality.deBailout = 20.
 *   5. A scene that never set escape stays clean (coloring default 4 applies).
 *   6. Re-running is a no-op; an existing deBailout is never overwritten.
 *
 *   tsx debug/test-escape-migration.mts
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

import '../engine-gmt/formulas/index';
import { registerFeatures } from '../engine-gmt/features/index';
import { featureRegistry } from '../engine/FeatureSystem';
import { applyMigrations, listMigrations } from '../engine/migrations';
import '../app-gmt/migrations'; // registers v1 escape migration as a side effect
import { loadGMFScene } from '../engine-gmt/utils/FormulaFormat';
import { registry } from '../engine-gmt/engine/FractalRegistry';
import { SCALABILITY_PRESETS, SUBSYSTEM_LIGHTING } from '../engine-gmt/types/viewport';
import { envBackdropScale, LEGACY_DIRECT_ENV_SCALE } from '../engine-gmt/features/envLevels';

registerFeatures();

const __dirname = dirname(fileURLToPath(import.meta.url));

let failures = 0;
const assert = (cond: boolean, msg: string) => {
  if (!cond) { console.error(`  FAIL: ${msg}`); failures++; }
  else console.log(`  ok: ${msg}`);
};

// --- Test 0: registry ownership ---
console.log('\n[0] registry ownership');
const colEscape = featureRegistry.get('coloring')!.params.escape as any;
const qDeBailout = featureRegistry.get('quality')!.params.deBailout as any;
assert(colEscape?.default === 4.0 && colEscape?.uniform === 'uEscapeThresh', 'coloring.escape: default 4, uEscapeThresh');
assert((featureRegistry.get('quality')!.params as any).escape === undefined, 'quality no longer declares escape');
assert(qDeBailout?.default === 100.0 && qDeBailout?.uniform === 'uDeBailout', 'quality.deBailout: default 100, uDeBailout');

// --- Test 1: REAL legacy library GMF (not MandelTerrain) ---
console.log('\n[1] real fixture — BioCube.gmf (coloring.escape = 1.2)');
const gmfPath = resolve(__dirname, '../public/gmf/fragmentarium/BioCube.gmf');
const { preset } = loadGMFScene(readFileSync(gmfPath, 'utf8'));
const m1 = applyMigrations(JSON.parse(JSON.stringify(preset)));
assert((m1.features as any)?.coloring?.escape === 1.2, 'coloring.escape stays 1.2');
assert((m1.features as any)?.quality?.escape === undefined, 'no quality.escape introduced');
assert((m1.features as any)?.quality?.deBailout === undefined, 'no deBailout seeded (not MandelTerrain)');

// --- Test 2: stray quality.escape routes back to coloring ---
console.log('\n[2] stray quality.escape -> coloring.escape');
const p2 = applyMigrations({ formula: 'Mandelbulb', features: { quality: { escape: 7 } } });
assert((p2.features as any).coloring?.escape === 7, 'coloring.escape = 7');
assert(!('escape' in (p2.features as any).quality), 'quality.escape removed');
assert((p2.features as any).quality?.deBailout === undefined, 'no deBailout seeded (not MandelTerrain)');

// --- Test 3: legacy MandelTerrain seeds deBailout from coloring.escape ---
console.log('\n[3] legacy MandelTerrain (coloring.escape = 20) seeds deBailout');
const p3 = applyMigrations({ formula: 'MandelTerrain', features: { coloring: { escape: 20 } } });
assert((p3.features as any).coloring?.escape === 20, 'coloring.escape stays 20 (smoothing)');
assert((p3.features as any).quality?.deBailout === 20, 'quality.deBailout seeded to 20 (bail preserved)');

// --- Test 4: mid-build MandelTerrain (quality.escape = 20) ---
console.log('\n[4] mid-build MandelTerrain (quality.escape = 20)');
const p4 = applyMigrations({ formula: 'MandelTerrain', features: { quality: { escape: 20 } } });
assert((p4.features as any).coloring?.escape === 20, 'coloring.escape = 20');
assert(!('escape' in (p4.features as any).quality), 'quality.escape removed');
assert((p4.features as any).quality?.deBailout === 20, 'quality.deBailout seeded to 20');

// --- Test 5: no escape anywhere ---
console.log('\n[5] no escape anywhere — defaults apply');
const p5 = applyMigrations({ formula: 'Mandelbulb', features: { coloring: { mode: 1 } } });
assert((p5.features as any).coloring?.escape === undefined, 'coloring.escape undefined (default 4 applies)');
assert((p5.features as any).quality?.deBailout === undefined, 'no deBailout seeded');

// --- Test 6: idempotent + deBailout never overwritten ---
console.log('\n[6] idempotent + deBailout preserved');
const p6 = applyMigrations({ formula: 'MandelTerrain', features: { coloring: { escape: 20 }, quality: { deBailout: 5 } } });
assert((p6.features as any).quality?.deBailout === 5, 'pre-existing deBailout (5) not overwritten');
delete (p6 as any)._migrationVersion; // simulate save/reload (version not persisted)
const p6b = applyMigrations(p6);
assert((p6b.features as any).coloring?.escape === 20 && (p6b.features as any).quality?.deBailout === 5, 'second pass is a no-op');
// v6 on a scene saved since the inversion: its own Fog Tint survives the reload (it was reset to 1).
const p6c = applyMigrations({ formula: 'Mandelbulb', features: { atmosphere: { fogIntensity: 0.5, fogTint: 0 } } });
assert((p6c.features as any).atmosphere?.fogTint === 0, 'v6 keeps a saved Fog Tint of 0 with fog on');
const p6d = applyMigrations({ formula: 'Mandelbulb', features: { atmosphere: { fogIntensity: 0.5, fogEnvTint: 0.25 } } });
assert((p6d.features as any).atmosphere?.fogTint === 0.75, 'v6 still inverts a pre-inversion Sky Tint');

// --- Test 7: v7 modulation bands, nyquist-fraction → real Hz -----------------
// @see docs/adr/0106-modulation-bands-in-hz.md
console.log('\n[7] v7 — modulation rule bands convert to Hz');
{
  const legacy = {
    formula: 'Mandelbulb',
    features: {
      modulation: {
        rules: [
          { id: 'kick', target: 'coreMath.paramA', source: 'audio', freqStart: 0, freqEnd: 0.005 },
          { id: 'full', target: 'coreMath.paramB', source: 'audio', freqStart: 0, freqEnd: 1 },
          { id: 'lfo', target: 'coreMath.paramC', source: 'lfo' },
          // NON-ZERO freqStart. Every fixture above starts at 0, and 0 × 48000 is 0,
          // so the lowHz half of the conversion was unproven: replacing
          // `r.lowHz = r.freqStart * LEGACY_NYQUIST_HZ` with `r.lowHz = r.freqStart`
          // left this whole harness green (measured 2026-07-29). A degenerate
          // fixture, in the batch-1 sense. This band is 0.05–0.25 → 2400–12000 Hz.
          { id: 'mids', target: 'coreMath.paramD', source: 'audio', freqStart: 0.05, freqEnd: 0.25 },
          // MIXED VINTAGE — a rule carrying BOTH an already-converted Hz band and a
          // legacy fraction. This is the only shape the `already carries Hz` guard
          // actually protects: on a plain replay the first pass has already deleted
          // freqStart/freqEnd, so deleting that guard changed nothing and the harness
          // stayed green. Here it must keep 300/900 and drop the legacy fields.
          { id: 'mixed', target: 'coreMath.paramE', source: 'audio', lowHz: 300, highHz: 900, freqStart: 0.5, freqEnd: 0.9 },
        ],
      },
    },
  };
  const p7 = applyMigrations(legacy);
  const rules = (p7.features as any).modulation.rules;

  assert(rules[0].lowHz === 0 && rules[0].highHz === 120,
    'a 0–0.005 fraction becomes 0–120 Hz (assumed 48kHz authoring rate)');
  assert(rules[1].highHz === 24000, 'a full-range rule becomes 0–24000 Hz');
  assert(rules[0].freqStart === undefined && rules[0].freqEnd === undefined,
    'the old fields are removed, not left alongside');
  assert(rules[2].lowHz === undefined,
    'a non-audio rule with no band is left untouched');
  assert(rules[3].lowHz === 1200 && rules[3].highHz === 6000,
    'a NON-ZERO freqStart is scaled too (0.05–0.25 → 1200–6000 Hz), not just freqEnd');
  assert(rules[4].lowHz === 300 && rules[4].highHz === 900,
    'a rule already carrying Hz keeps them when a legacy fraction sits alongside');
  // Known and deliberate residue: the `continue` that protects the existing Hz
  // band also skips the `delete r.freqStart / r.freqEnd` below it, so a
  // mixed-vintage rule keeps its stale fractions. Harmless today — `grep -rn
  // freqStart` across engine, engine-gmt, components, store and app-gmt finds
  // NO reader outside the migration itself. Pinned as the CURRENT behaviour so
  // that if the guard is ever restructured, the change is deliberate.
  assert(rules[4].freqStart === 0.5 && rules[4].freqEnd === 0.9,
    'and its stale legacy fields survive (documented residue, no reader anywhere)');

  // Idempotence matters here: the version tag is not persisted in GMF, so a
  // save/reload replays the whole chain. Double-converting would drop a
  // 120 Hz kick band to 0.005 Hz.
  delete (p7 as any)._migrationVersion;
  const p7b = applyMigrations(p7);
  const again = (p7b.features as any).modulation.rules;
  assert(again[0].lowHz === 0 && again[0].highHz === 120,
    'a second pass leaves already-migrated Hz alone');

  // A scene with no modulation slice must not throw.
  const p7c = applyMigrations({ formula: 'Mandelbulb', features: {} });
  assert(!!p7c, 'a scene without modulation survives the migration');
}

// --- Test 8: no shadow-tolerance pin (v8 dropped 2026-12-17) ------------------
// Migration v8 pinned old path-traced scenes to Shadow Tolerance 1/pixelThreshold; the owner
// dropped it, so every scene loads at the matched default. @see docs/adr/0093 (update 2026-12-17)
console.log('\n[8] old path-traced scenes load at the matched Shadow Tolerance (no v8 pin)');
{
  const tol = featureRegistry.get('lighting')!.params.ptShadowTolerance as any;
  assert(tol?.default === 1.0 && tol?.uniform === 'uPTShadowTolerance',
    'lighting.ptShadowTolerance: default 1 (matched), uPTShadowTolerance');

  // REAL fixture: the one bundled path-traced scene (renderMode 1, pixelThreshold 0.2), saved
  // before the 2026-10-13 fix — v8 used to pin it to 5.
  const ptPath = resolve(__dirname, '../public/scenes/metallic area light mandelbulb.gmf');
  const { preset: ptPreset } = loadGMFScene(readFileSync(ptPath, 'utf8'));
  const p8 = applyMigrations(JSON.parse(JSON.stringify(ptPreset)));
  assert((p8.features as any).lighting.ptShadowTolerance === undefined,
    'a pre-fix path-traced scene is not pinned (loads at the default 1)');

  const saved = applyMigrations({ formula: 'Mandelbulb', features: { lighting: { renderMode: 1, ptShadowTolerance: 5 }, quality: { pixelThreshold: 0.2 } } });
  assert((saved.features as any).lighting.ptShadowTolerance === 5,
    'an explicit saved value is left alone');
}

// --- Test 9: v9 old path-traced Sphere lights convert into the one falloff model
// @see docs/adr/0138-sphere-lights-follow-the-lights-falloff.md
console.log('\n[9] v9 — old path-traced Sphere lights are rewritten into Falloff / Range / Power');
{
  // v9 alone: v13 turns every Sphere into a Point after it (block 13 runs the whole chain).
  const v9 = listMigrations().find((m) => m.version === 9)!;
  const applyV9 = (p: any) => v9.apply(p) ?? p;
  // The two laws the conversion translates between, written out independently of
  // the migration: what the old path tracer applied to a Sphere light (its own
  // falloff times a built-in power / (2·d²)), and the Quadratic curve as
  // UniformManager packs it.
  const ownAtt = (l: any, d: number) => {
    const range = l.range ?? 0, linear = l.falloffType === 'Linear';
    const k = range > 0.001 ? 99 / (linear ? range : range * range) : Math.max(0, l.falloff ?? 0);
    return 1 / (1 + k * (linear ? d : d * d));
  };
  const linearPower = (l: any) => l.intensityUnit === 'ev' ? Math.pow(2, l.intensity) : l.intensity;
  const oldLook = (l: any, d: number) => linearPower(l) * ownAtt(l, d) / (2 * d * d);
  const newLook = (l: any, d: number) => linearPower(l) * ownAtt(l, d);
  const pt = (lights: any[], extra: any = {}) => ({ formula: 'Mandelbulb', features: { lighting: { renderMode: 1, lights } }, ...extra });
  const sphere = (extra: any = {}) => ({ type: 'Sphere', position: { x: 0, y: 0, z: 0 }, intensity: 1, falloff: 0, falloffType: 'Quadratic', radius: 0.02, ...extra });
  const light0 = (p: any) => (p.features as any).lighting.lights[0];

  // The constants the migration copies from elsewhere still say what it assumes.
  assert(readFileSync(resolve(__dirname, '../engine-gmt/engine/managers/UniformManager.ts'), 'utf8').includes('99.0 / (range * range)'),
    'UniformManager still packs Quadratic falloff as 99 / range² (the migration mirrors it)');

  // A light with no falloff of its own: the old look is a pure inverse-square,
  // and the converted light reproduces it from two radii outward.
  const plain = sphere();
  const plainOut = light0(applyV9(pt([JSON.parse(JSON.stringify(plain))])));
  assert(plainOut.unifiedFalloff === true && plainOut.falloffType === 'Quadratic' && Math.abs(plainOut.range - 0.1) < 1e-9,
    'a path-traced Sphere light is marked and given Quadratic falloff with Range = 5 radii');
  const drift = (d: number) => newLook(plainOut, d) / oldLook(plain, d);
  assert(Math.abs(drift(0.08) - 1) < 0.02 && Math.abs(drift(0.3) - 1) < 0.002 && Math.abs(drift(3) - 1) < 0.0001,
    `its look matches the old law: ${drift(0.08).toFixed(4)} at 4 radii, ${drift(0.3).toFixed(4)} at 15, ${drift(3).toFixed(5)} at 150`);
  assert(drift(0.04) > 0.9 && drift(0.04) < 1, `and stays within 10% at two radii (${drift(0.04).toFixed(3)})`);

  // REAL fixture: the bundled path-traced scene. Its Sphere light has a falloff
  // of its own (0.22), which is folded in at the subject distance.
  const ptPath = resolve(__dirname, '../public/scenes/metallic area light mandelbulb.gmf');
  const { preset: ptPreset } = loadGMFScene(readFileSync(ptPath, 'utf8'));
  const rawLights = (ptPreset.features as any).lighting.lights as any[];
  assert(rawLights[0].type === 'Sphere' && rawLights[0].falloff > 0 && rawLights.every(l => l.unifiedFalloff === undefined),
    'fixture: a Sphere light with its own falloff, and no light carries the mark yet');
  const before = JSON.parse(JSON.stringify(rawLights[0]));
  const p9 = applyV9(JSON.parse(JSON.stringify(ptPreset)));
  const after = light0(p9);
  // The surface under the screen centre, derived here from the preset the long way round.
  const q = (ptPreset as any).cameraRot, so = (ptPreset as any).sceneOffset, t = (ptPreset as any).targetDistance;
  const fwd = [-2 * (q.x * q.z + q.w * q.y), -2 * (q.y * q.z - q.w * q.x), -(1 - 2 * (q.x * q.x + q.y * q.y))];
  const subj = [so.x + (so.xL ?? 0) + fwd[0] * t, so.y + (so.yL ?? 0) + fwd[1] * t, so.z + (so.zL ?? 0) + fwd[2] * t];
  const dSubj = Math.hypot(before.position.x - subj[0], before.position.y - subj[1], before.position.z - subj[2]);
  assert(Math.abs(Math.hypot(...fwd) - 1) < 1e-9 && dSubj > before.radius,
    `fixture: the subject sits ${dSubj.toFixed(3)} from the light, outside its radius ${before.radius.toFixed(3)}`);
  const atSubject = newLook(after, dSubj) / oldLook(before, dSubj);
  assert(Math.abs(atSubject - 1) < 0.03, `a light with its own falloff matches the old look at the subject (${atSubject.toFixed(4)})`);
  assert(((p9.features as any).lighting.lights as any[]).slice(1).every((l: any, i: number) => JSON.stringify(l) === JSON.stringify(rawLights[i + 1])),
    'the scene\'s other lights are untouched');

  // Replay: the version tag is not persisted. A second pass must not rescale again.
  delete (p9 as any)._migrationVersion;
  const frozen = JSON.stringify(after);
  assert(JSON.stringify(light0(applyV9(p9))) === frozen, 'a second pass leaves a converted light exactly as it is');

  // A scene saved in Direct never showed the extra term: marked, not rewritten.
  const directIn = sphere({ range: 3 });
  const directOut = light0(applyV9({ formula: 'Mandelbulb', features: { lighting: { renderMode: 0, lights: [JSON.parse(JSON.stringify(directIn))] } } }));
  assert(directOut.unifiedFalloff === true && directOut.intensity === directIn.intensity && directOut.range === 3,
    'a Sphere light in a Direct scene is marked but keeps its Power and Range');

  // Made since the change: the light menu sets the mark, and the light is left alone.
  const freshOut = light0(applyV9(pt([sphere({ unifiedFalloff: true })])));
  assert(freshOut.intensity === 1 && freshOut.range === undefined, 'a Sphere light that already carries the mark is not rewritten');

  // Exposure-value power: the same gain, added in stops. (Radius 0.2 keeps both
  // well under their slider ceilings, which differ: 10000 raw, 2^20 in EV.)
  const evOut = light0(applyV9(pt([sphere({ radius: 0.2, intensityUnit: 'ev', intensity: 3 })])));
  const rawOut = light0(applyV9(pt([sphere({ radius: 0.2, intensity: 8 })])));
  assert(Math.abs(Math.pow(2, evOut.intensity) - rawOut.intensity) < 1e-6 * rawOut.intensity && evOut.range === rawOut.range,
    'an EV light converts to the same linear power as its raw twin');

  // A tiny light would convert past the slider: the Range widens instead, and the far field still matches.
  const tiny = sphere({ radius: 0.002 });
  const tinyOut = light0(applyV9(pt([JSON.parse(JSON.stringify(tiny))])));
  assert(tinyOut.intensity <= 10000 * (1 + 1e-9) && tinyOut.range > 5 * 0.002,
    `a tiny light's Power stops at the slider ceiling (${tinyOut.intensity.toFixed(1)}) with a wider Range (${tinyOut.range.toFixed(4)})`);
  assert(Math.abs(newLook(tinyOut, 1) / oldLook(tiny, 1) - 1) < 0.01, 'and still matches the old law in the far field');

  // Animated power: its tracks are in the old units, so the light is marked and left.
  const keyed = applyV9(pt([sphere(), sphere()], { sequence: { tracks: { 'lighting.light0_intensity': { id: 'lighting.light0_intensity', keyframes: [] } } } }));
  const kl = (keyed.features as any).lighting.lights;
  assert(kl[0].intensity === 1 && kl[0].range === undefined && kl[0].unifiedFalloff === true, 'a light with a keyframed Power is marked, not rewritten');
  assert(kl[1].range !== undefined, 'its un-animated neighbour is still converted');
  const lfo = light0(applyV9(pt([sphere()], { animations: [{ target: 'lighting.light0_falloff' }] })));
  assert(lfo.range === undefined && lfo.unifiedFalloff === true, 'the same for an LFO on its falloff');

  // Legacy top-level home for lights, with the legacy top-level render mode.
  const legacyTop = applyV9({ formula: 'Mandelbulb', features: {}, renderMode: 'PathTracing', lights: [sphere()] });
  assert((legacyTop as any).lights[0].unifiedFalloff === true && (legacyTop as any).lights[0].range !== undefined,
    'a Sphere light in the legacy top-level `lights` array converts too');

  // Not a working sphere light, and junk in the array.
  const dead = light0(applyV9(pt([sphere({ radius: 0 })])));
  assert(dead.unifiedFalloff === true && dead.range === undefined, 'a Sphere light with no radius is marked and otherwise left');
  const junk = applyV9(pt([null, 7, sphere()] as any[]));
  assert((junk.features as any).lighting.lights[2].unifiedFalloff === true, 'non-object entries in the array do not stop the pass');
  const point = light0(applyV9(pt([{ type: 'Point', intensity: 1 }])));
  assert(point.unifiedFalloff === undefined && point.range === undefined, 'a Point light gains nothing');
}

// --- Test 10: v10 Blinn-Phong stays with what was authored under it ---------------
// @see docs/adr/0139-cook-torrance-is-the-direct-specular-model.md
console.log('\n[10] v10 — a preset that sets up its look but names no specular model keeps Blinn-Phong');
{
  const sm = featureRegistry.get('lighting')!.params.specularModel as any;
  assert(sm?.default === 1.0, 'lighting.specularModel defaults to 1 (Cook-Torrance)');
  assert(Array.isArray(sm.options) && sm.options.some((o: any) => o.value === 0.0) && sm.options.some((o: any) => o.value === 1.0),
    'the legacy model and Cook-Torrance stay selectable (0, 1)');
  assert(sm.options.some((o: any) => o.value === 2.0), 'the Fresnel-weighted Blinn-Phong is a model (2)');
  const model = (p: any) => p?.features?.lighting?.specularModel;

  // The shapes that predate the choice. A full save from before the param existed:
  const oldSave = applyMigrations({ formula: 'Mandelbulb', version: 5, features: { lighting: { shadows: true, shadowSoftness: 16, ptBounces: 3 }, materials: { specular: 1.64, roughness: 0.4 } } });
  assert(model(oldSave) === 0, 'a save with a lighting slice and no specularModel is pinned to Blinn-Phong');

  // A legacy preset keeps its lights at the top level and may carry no lighting slice at all.
  const legacyLights = applyMigrations({ formula: 'Mandelbulb', features: { coreMath: { iterations: 9 } }, lights: [{ type: 'Point', intensity: 2 }] });
  assert(model(legacyLights) === 0, 'top-level lights and no specularModel: pinned (the lighting slice is created)');

  const materialsOnly = applyMigrations({ formula: 'Mandelbulb', features: { materials: { specular: 2, roughness: 0.2 } } });
  assert(model(materialsOnly) === 0, 'a materials slice and no specularModel: pinned');

  // REAL fixture: a Formula Workshop file bakes its lights in and names no model.
  assert(model(m1) === 0, 'BioCube.gmf (baked lights, no specularModel) is pinned to Blinn-Phong');

  // What must NOT be pinned.
  const named1 = applyMigrations({ formula: 'Mandelbulb', features: { lighting: { specularModel: 1, shadows: true }, materials: { specular: 2 } } });
  const named0 = applyMigrations({ formula: 'Mandelbulb', features: { lighting: { specularModel: 0, shadows: true } } });
  assert(model(named1) === 1 && model(named0) === 0, 'a preset that names its model keeps it (1 stays 1, 0 stays 0)');

  const nothingAuthored = applyMigrations({ formula: 'Mandelbulb', features: { coreMath: { iterations: 9 }, quality: { fudgeFactor: 0.5 } } });
  assert((nothingAuthored.features as any).lighting === undefined,
    'a preset with no lights, lighting or materials gains no lighting slice (it takes the default model)');

  const emptySlices = applyMigrations({ formula: 'Mandelbulb', features: { lighting: {}, materials: {} }, lights: [] });
  assert(model(emptySlices) === undefined, 'empty slices and an empty lights array count as nothing authored');

  // The version tag is not persisted, so a save/reload replays the chain: the pin must hold,
  // and a model the user chose afterwards must not be pinned back.
  delete (oldSave as any)._migrationVersion;
  assert(model(applyMigrations(oldSave)) === 0, 'a second pass keeps the pin');
  (oldSave.features as any).lighting.specularModel = 1;
  delete (oldSave as any)._migrationVersion;
  assert(model(applyMigrations(oldSave)) === 1, 'a pinned scene the user then moved to Cook-Torrance stays there');

  // Every built-in default scene is lit for Cook-Torrance. One that sets up lights or
  // materials must say so, or the rule above pins it to Blinn-Phong and it renders too
  // bright; one with nothing else to say may name nothing and take the default. The two
  // named holdouts are scenes the light rescale could not carry across — their look IS the
  // Blinn-Phong highlight — and they keep that model until they are retuned by eye.
  const HOLDOUTS = ['BoxBulb', 'Tetrabrot'];
  const defs = (registry.getAll() as any[]).filter(d => d?.defaultPreset);
  const after = (d: any) => model(applyMigrations(JSON.parse(JSON.stringify(d.defaultPreset))));
  assert(defs.length >= 50, `the registry is populated (${defs.length} default scenes)`);
  const pinned = defs.filter(d => after(d) === 0).map(d => d.id).sort();
  assert(JSON.stringify(pinned) === JSON.stringify(HOLDOUTS),
    `no built-in default scene ends on Blinn-Phong except the holdouts (on it: ${pinned.join(', ') || 'none'})`);
  const naming = defs.filter(d => after(d) === 1).length;
  assert(naming >= 45, `the lit built-ins name Cook-Torrance (${naming} of ${defs.length})`);

  // No quality preset selects the legacy Blinn-Phong: Fastest runs the Fresnel-weighted one,
  // which sits near Cook-Torrance, so a preset never changes a scene's exposure by much.
  const tierModel = (presetId: string) => {
    const preset = SCALABILITY_PRESETS.find(p => p.id === presetId)!;
    return SUBSYSTEM_LIGHTING.tiers[preset.subsystems.lighting_quality]?.overrides?.lighting?.specularModel;
  };
  assert(tierModel('fastest') === 2.0, 'the Fastest preset selects the Fresnel-weighted Blinn-Phong');
  assert(SCALABILITY_PRESETS.every(p => tierModel(p.id) !== 0.0), 'no preset selects the legacy Blinn-Phong');
  const others = SCALABILITY_PRESETS.filter(p => p.id !== 'fastest' && p.id !== 'preview').map(p => p.id);
  // Balanced and Full since the Ultra preset went (ADR-0143); the count only guards against an empty list.
  assert(others.length >= 2 && others.every(id => tierModel(id) === 1.0), `every other lit preset selects Cook-Torrance (${others.join(', ')})`);
}

// --- Test 11: v11 Env. Light / Sky Visibility -> Strength / Visible ---------------
// The mapping and the black-Solid rule: engine-gmt/features/envLevels.ts.
console.log('\n[11] v11 — the environment levels convert exactly, by key, in the mode the scene was saved in');
{
  // No renderMode is Direct (the param's default); { renderMode: 1 } is path traced.
  const PT = { renderMode: 1 };
  const K = LEGACY_DIRECT_ENV_SCALE;
  const m11 = (materials: any, extra: any = {}, lighting: any = {}) =>
    applyMigrations({ formula: 'Mandelbulb', features: { lighting: { specularModel: 1, ...lighting }, materials, ...extra } }).features;
  const scales = (m: any) => [m.envIntensity, envBackdropScale(m.envIntensity, m.envVisible)];
  const near = (a: number, b: number) => Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b));

  // Path traced lit with Env. Light itself; Direct with Env. Light x 0.33 (until Stage H).
  const litPT = m11({ envStrength: 0.77, envBackgroundStrength: 0.5, envSource: 1 }, {}, PT);
  const [l1, b1] = scales(litPT.materials);
  assert(K === 0.33, 'Direct\'s old factor is 0.33');
  assert(l1 === 0.77 && near(b1, 0.5) && !('envStrength' in litPT.materials) && !('envBackgroundStrength' in litPT.materials),
    'path traced, E > 0: Strength E, Visible B / E (same lighting and backdrop), old keys gone');
  const lit = m11({ envStrength: 0.77, envBackgroundStrength: 0.5, envSource: 1 });
  const [l2, b2] = scales(lit.materials);
  assert(near(l2, 0.77 * K) && near(b2, 0.5) && near(lit.materials.envVisible, 0.5 / (0.77 * K)),
    `Direct, E > 0: Strength E x 0.33 (its old lighting), Visible B / (E x 0.33), the same backdrop (${l2}, ${lit.materials.envVisible})`);
  const legacyPT = applyMigrations({ formula: 'Mandelbulb', renderMode: 'PathTracing', features: { materials: { envStrength: 0.77, envBackgroundStrength: 0.5 } } }).features.materials;
  assert(legacyPT.envIntensity === 0.77, 'the legacy top-level renderMode \'PathTracing\' reads as path traced (as v9 reads it)');

  // The cap is on the old ratio B / E (Visible 100 path traced, 100 / 0.33 in Direct).
  const steepD = m11({ envStrength: 0.01, envBackgroundStrength: 0.9 }).materials;
  const steepPT = m11({ envStrength: 0.01, envBackgroundStrength: 0.9 }, {}, PT).materials;
  assert(near(scales(steepD)[1], 0.9) && steepD.envVisible > 100 && near(scales(steepPT)[1], 0.9),
    `B = 90 E keeps its backdrop in both modes (Visible ${steepD.envVisible} in Direct, ${steepPT.envVisible} path traced)`);
  const capped = m11({ envStrength: 0.001, envBackgroundStrength: 1 }).materials;
  assert(near(capped.envVisible, 100 / K), 'past it, Visible stops at 100 / 0.33 in Direct');

  // E = 0: nothing was lit, so the mode does not matter.
  for (const [mode, lighting] of [['Direct', {}], ['path traced', PT]] as const) {
    const bgOnly = m11({ envStrength: 0, envBackgroundStrength: 0.4, envSource: 1 }, {}, lighting).materials;
    assert(bgOnly.envIntensity === 0 && bgOnly.envVisible === 0.4 && scales(bgOnly)[1] === 0.4 && bgOnly.envSource === 1,
      `${mode}, E = 0, B > 0: Strength 0, Visible B, backdrop B (Strength 0 reads as 1: a background that lights nothing)`);
    const off = m11({ envStrength: 0, envSource: 1 }, {}, lighting).materials;
    assert(off.envSource === 2 && off.envIntensity === 1 && off.envVisible === 1, `${mode}, E = 0, B = 0 (B absent): a black Solid at Strength 1, Visible 1`);
  }
  const foggy = m11({ envStrength: 0, envBackgroundStrength: 0, envSource: 1 }, { atmosphere: { fogIntensity: 0.5, fogEnvTint: 1 } }).materials;   // v6: fog follows the sky
  assert(foggy.envSource === 1 && foggy.envIntensity === 0 && foggy.envVisible === 0,
    'E = 0, B = 0 with fog that follows the Gradient: the ground stays, Strength 0, Visible 0');
  // The first two save formats: `material` at the top, no `features`, so no level is named.
  const first = applyMigrations({ version: 1, formula: 'AmazingBox', material: { envStrength: 0 }, atmos: {}, lights: [] }).features?.materials;
  assert(first?.envSource === 2 && first.envIntensity === 1 && first.envVisible === 1, 'a save of the first formats opens on black, not on the new default environment');

  // What drives the old levels carries the factor: Strength's values x 0.33 in Direct, Visible's
  // / (E x 0.33) while E is static, / 0.33 while it is animated.
  const tracked = applyMigrations({
    formula: 'Mandelbulb',
    features: { lighting: { specularModel: 1 }, materials: { envStrength: 0.5, envBackgroundStrength: 0.25 },
      modulation: { rules: [{ id: 'r1', target: 'materials.envBackgroundStrength', gain: 0.2, offset: 0.1 }] } },
    sequence: { tracks: { 'materials.envBackgroundStrength': { id: 'materials.envBackgroundStrength', keyframes: [
      { frame: 0, value: 0.25, leftTangent: { x: -1, y: 0.1 }, rightTangent: { x: 1, y: 0.2 } }, { frame: 10, value: 1 }] } } },
    animations: [{ target: 'materials.envBackgroundStrength', baseValue: 0.5, amplitude: 0.1, min: 0, max: 1 }],
  } as any) as any;
  const sv = 1 / (0.5 * K);
  const vt = tracked.sequence.tracks['materials.envVisible'];
  assert(!!vt && vt.id === 'materials.envVisible' && !tracked.sequence.tracks['materials.envBackgroundStrength']
    && near(vt.keyframes[0].value, 0.25 * sv) && near(vt.keyframes[1].value, sv) && near(vt.keyframes[0].rightTangent.y, 0.2 * sv),
    'Direct, B keyed under a static E: Visible\'s keys (and their handles) are B\'s / (E x 0.33)');
  const lfo = tracked.animations[0], rule = tracked.features.modulation.rules[0];
  assert(lfo.target === 'materials.envVisible' && near(lfo.baseValue, 0.5 * sv) && near(lfo.amplitude, 0.1 * sv) && near(lfo.max, sv)
    && rule.target === 'materials.envVisible' && near(rule.gain, 0.2 * sv) && near(rule.offset, 0.1 * sv),
    'its LFO (base, amplitude, range) and modulation rule (gain, offset) scale the same');
  const lightLfo = applyMigrations({ formula: 'Mandelbulb', features: { lighting: { specularModel: 1 }, materials: { envStrength: 0.5, envBackgroundStrength: 0.25 },
    modulation: { rules: [{ id: 'r2', target: 'materials.envStrength', gain: 0.3, offset: 0.2 }] } },
    animations: [{ target: 'materials.envStrength', baseValue: 0.5, amplitude: 0.2, min: 0, max: 1 }] } as any) as any;
  const ll = lightLfo.animations[0], lr = lightLfo.features.modulation.rules[0];
  assert(ll.target === 'materials.envIntensity' && near(ll.baseValue, 0.5 * K) && near(ll.amplitude, 0.2 * K) && near(ll.max, K)
    && lr.target === 'materials.envIntensity' && near(lr.gain, 0.3 * K) && near(lr.offset, 0.2 * K),
    'Direct, E animated: Strength\'s LFO and rule x 0.33');
  const ptTracked = applyMigrations({ formula: 'Mandelbulb', features: { lighting: { specularModel: 1, renderMode: 1 }, materials: { envStrength: 0.5 } },
    animations: [{ target: 'materials.envStrength', baseValue: 0.5, amplitude: 0.2, min: 0, max: 1 }] } as any) as any;
  assert(ptTracked.animations[0].baseValue === 0.5 && ptTracked.animations[0].amplitude === 0.2, 'path traced, E animated: Strength\'s LFO as it was');

  // Told apart by key: the version tag is not persisted.
  const fresh = m11({ envIntensity: 1, envVisible: 1, envSource: 1 }, { atmosphere: { fogColor: '#336699' } }).materials;
  assert(fresh.envSource === 1 && fresh.envIntensity === 1 && !('envBackgroundStrength' in fresh),
    'a scene in the new keys is left alone (v5 does not read its absent old keys as 0)');
  assert(!('envIntensity' in m11({ specular: 1 }).materials), 'a preset naming neither key takes the new defaults');
  for (const [mode, done] of [['Direct', lit], ['path traced', litPT]] as const) {
    const again = applyMigrations({ ...JSON.parse(JSON.stringify({ formula: 'Mandelbulb', features: done })) });
    assert(JSON.stringify(again.features.materials) === JSON.stringify(done.materials), `${mode}: a second pass changes nothing`);
  }

  // Old share links carry the old keys under their old aliases.
  const md = (featureRegistry.getDictionary() as any).features.children.materials.children;
  assert(md.envStrength === 'es' && md.envBackgroundStrength === 'eb' && md.envIntensity !== 'es' && md.envVisible !== 'eb',
    'old share links decode es / eb to the old keys; the new keys have their own aliases');

  // Built-in data is in the new keys and never needs the conversion.
  const withOld = (registry.getAll() as any[]).filter((d) => d?.defaultPreset?.features?.materials
    && ('envStrength' in d.defaultPreset.features.materials || 'envBackgroundStrength' in d.defaultPreset.features.materials)).map((d) => d.id);
  assert(withOld.length === 0, `no built-in default scene names an old key (${withOld.join(', ') || 'none'})`);
}

console.log('\n[12] v12 — Surface Color Scatter becomes Color Haze, its Strength off the fog Density');
{
  const m12 = (volumetric: any, extra: any = {}) => applyMigrations({ formula: 'Mandelbulb', features: { lighting: { specularModel: 1 }, volumetric, ...extra } } as any) as any;
  // The owner's mandelmap (1): Density 0.001 (no real fog), Surface Color Scatter 0.7586, Step Jitter 0.08.
  const mm = m12({ ptVolumetric: true, volEnabled: true, volDensity: 0.001, volEmissive: 0.7585775750291835, volEmissiveFalloff: 0, volQuality: 0, volStepJitter: 0.08, volMaxLights: 1, volScatterTint: '#ffffff' });
  const ch = mm.features.colorHaze, v = mm.features.volumetric;
  assert(ch.hazeCompile === true && ch.hazeEnabled === true && Math.abs(ch.hazeStrength - 0.7585776) < 1e-6
    && ch.hazeStepJitter === 0.08 && ch.hazeQuality === 0 && ch.hazeFalloff === 0 && ch.hazeTint === '#ffffff',
    `no real fog: Color Haze on with the same Strength, Falloff, Quality, Step Jitter and Tint (${JSON.stringify(ch)})`);
  assert(v.ptVolumetric === false && v.volEnabled === false, 'no real fog (Density 0.001): Physical Fog switches off');
  assert(!['volEmissive', 'volEmissiveFalloff', 'volQuality', 'volStepJitter', 'volMaxLights'].some((k) => k in v), 'the old keys are gone');
  // The owner's RhombicDodecahedron v4: real fog (Density 0.0461), Surface Color Scatter 0.00515.
  const rd = m12({ ptVolumetric: true, volEnabled: true, volDensity: 0.04611016836084705, volEmissive: 0.005152286445817572, volStepJitter: 0.29 });
  assert(Math.abs(rd.features.colorHaze.hazeStrength - 0.005152286445817572 * 46.11016836084705) < 1e-5 && rd.features.volumetric.ptVolumetric === true,
    `real fog: Strength takes max(Density, 0.001) / 0.001 (${rd.features.colorHaze.hazeStrength}), and Physical Fog stays on`);
  const noHaze = m12({ ptVolumetric: true, volEnabled: true, volDensity: 0.05, volEmissive: 0, volMaxLights: 2 });
  assert(!noHaze.features.colorHaze && noHaze.features.volumetric.ptVolumetric === true && !('volMaxLights' in noHaze.features.volumetric),
    'fog without haze: no Color Haze, Physical Fog as it was, Light Sources dropped');
  const off = m12({ ptVolumetric: false, volEnabled: false, volDensity: 0.001, volEmissive: 3 });
  assert(!off.features.colorHaze && off.features.volumetric.ptVolumetric === false, 'Volume Scatter not compiled: no Color Haze');
  const again = applyMigrations(JSON.parse(JSON.stringify(mm)));
  assert(JSON.stringify(again.features) === JSON.stringify(mm.features), 'a second pass changes nothing (idempotent by key)');
  const newer = m12({ ptVolumetric: true, volEnabled: true, volDensity: 0.001, volEmissive: 3 }, { colorHaze: { hazeCompile: true, hazeEnabled: true, hazeStrength: 0.4 } });
  assert(newer.features.colorHaze.hazeStrength === 0.4 && !('volEmissive' in newer.features.volumetric), 'a save that names Color Haze keeps it; a stray old key is dropped');
  const tracked = applyMigrations({ formula: 'Mandelbulb', features: { lighting: { specularModel: 1 },
      volumetric: { ptVolumetric: true, volEnabled: true, volDensity: 0.01, volEmissive: 2 } },
    sequence: { tracks: { 'volumetric.volEmissive': { id: 'volumetric.volEmissive', keyframes: [{ frame: 0, value: 2 }, { frame: 10, value: 4 }] } } } } as any) as any;
  const t = tracked.sequence.tracks['colorHaze.hazeStrength'];
  assert(!!t && t.id === 'colorHaze.hazeStrength' && t.keyframes[0].value === 20 && t.keyframes[1].value === 40 && !tracked.sequence.tracks['volumetric.volEmissive'],
    'keyframes on the old key move to Strength, times max(Density, 0.001) / 0.001');
  const vd = (featureRegistry.getDictionary() as any).features.children.volumetric.children;
  assert(vd.volEmissive === 'ves' && vd.volStepJitter === 'vsj' && vd.volMaxLights === 'vml', 'old share links still decode the old keys (retiredParams)');
}

// --- Test 13: v13 a Point has a Size (the Sphere type and True Area Lights go) ------
// @see docs/adr/0153-a-point-light-has-a-size.md
console.log('\n[13] v13 — a Sphere loads as a Point with its radius; a hidden-ball Point keeps its look');
{
  const base = { position: { x: 1, y: 2, z: 3 }, rotation: { x: 0, y: 0, z: 0 }, color: '#ffffff', intensity: 2, falloff: 0, falloffType: 'Quadratic', fixed: false, visible: true, castShadow: true };
  const scene = (lights: any[], lighting: any = {}) => ({ formula: 'Mandelbulb', features: { lighting: { renderMode: 1, specularModel: 1, ...lighting, lights } } });
  const m13 = (lights: any[], lighting: any = {}) => applyMigrations(JSON.parse(JSON.stringify(scene(lights, lighting)))) as any;
  const out = m13([
    { ...base, type: 'Sphere', radius: 0.3, unifiedFalloff: true },                       // a Sphere, ball shown
    { ...base, type: 'Sphere', radius: 0.2, hideEmitter: true, unifiedFalloff: true },    // a Sphere, ball hidden
    { ...base, type: 'Point', radius: 0.1 },                                              // a Point showing a ball
    { ...base, type: 'Point', radius: 0.1, hideEmitter: true, unifiedFalloff: true },    // a Point whose ball was hidden
    { ...base, type: 'Point', radius: 0 },                                                // a plain Point
    { ...base, type: 'Directional', radius: 0 },
  ], { ptAreaLights: true });
  const L = out.features.lighting.lights;
  assert(L[0].type === 'Point' && L[0].radius === 0.3 && !L[0].hideSphere && !('unifiedFalloff' in L[0]) && L[0].intensity === 2,
    'a Sphere becomes a Point that keeps its radius and Power; v9\'s mark goes');
  assert(L[1].type === 'Point' && L[1].radius === 0.2 && L[1].hideSphere === true && !('hideEmitter' in L[1]),
    'a Sphere\'s hidden ball is the Point\'s (still an area light)');
  assert(L[2].type === 'Point' && L[2].radius === 0.1 && !L[2].hideSphere, 'a Point that showed a ball keeps it (it now lights as it)');
  assert(L[3].type === 'Point' && L[3].radius === 0 && !('hideEmitter' in L[3]) && !('unifiedFalloff' in L[3]),
    'a Point whose ball was hidden lit as a point: it loads with Size 0');
  assert(L[4].radius === 0 && L[5].type === 'Directional', 'plain Points and other types are left');
  assert(!('ptAreaLights' in out.features.lighting), 'True Area Lights is deleted');
  // Replay: the version tag is not persisted; and a Point whose ball is hidden SINCE (hideSphere) is never touched.
  const again = applyMigrations(JSON.parse(JSON.stringify({ ...out, _migrationVersion: undefined }))) as any;
  assert(JSON.stringify(again.features.lighting) === JSON.stringify(out.features.lighting), 'a second pass changes nothing (idempotent by key)');
  const fresh = m13([{ ...base, type: 'Point', radius: 0.4, hideSphere: true }]);
  assert(fresh.features.lighting.lights[0].radius === 0.4 && fresh.features.lighting.lights[0].hideSphere === true,
    'a sized Point with its ball hidden since keeps its Size');
  // An OLD path-traced Sphere (no v9 mark) through the whole chain: v9 converts its falloff, then v13 makes it a Point.
  const old = m13([{ ...base, type: 'Sphere', radius: 0.02, intensity: 1 }]).features.lighting.lights[0];
  assert(old.type === 'Point' && old.radius === 0.02 && old.falloffType === 'Quadratic' && Math.abs(old.range - 0.1) < 1e-9 && !('unifiedFalloff' in old),
    'an old Sphere: v9 converts its falloff first, then it loads as a Point with its radius');
  const oldAgain = applyMigrations(JSON.parse(JSON.stringify(scene([old])))) as any;
  assert(JSON.stringify(oldAgain.features.lighting.lights[0]) === JSON.stringify(old), 'and a reload leaves it as it is (v9 reads Spheres only)');
  // The legacy top-level lights array.
  const top = applyMigrations({ formula: 'Mandelbulb', features: {}, lights: [{ ...base, type: 'Sphere', radius: 0.5 }] }) as any;
  assert(top.lights[0].type === 'Point' && top.lights[0].radius === 0.5, 'a Sphere in the legacy top-level `lights` array converts too');
  // The repo's own scene with a Sphere light, saved with True Area Lights on.
  const { preset: repo } = loadGMFScene(readFileSync(resolve(__dirname, '../public/scenes/metallic area light mandelbulb.gmf'), 'utf8'));
  const repoOut = applyMigrations(JSON.parse(JSON.stringify(repo))) as any;
  assert(repoOut.features.lighting.lights.every((l: any) => l.type !== 'Sphere') && repoOut.features.lighting.lights[0].radius > 0.001
    && !('ptAreaLights' in repoOut.features.lighting), 'fixture: the bundled area-light scene loads with a sized Point and no True Area Lights');
  const ld = (featureRegistry.getDictionary() as any).features.children.lighting.children;
  assert(ld.ptAreaLights === 'pal2', 'old share links still decode True Area Lights (retiredParams)');
}

// v14 — a light's Size is its shadow's softness; the global Hardness goes (ADR-0154). The conversion is
// engine-gmt/features/lighting/lightSize.ts convertPresetHardness.
console.log('\n[14] v14 — the Hardness becomes each light\'s Size, keeping the look of the mode a scene was saved in');
{
  const near = (a: number, b: number) => Math.abs(a - b) < 1e-9;
  const base = { rotation: { x: 0, y: 0, z: 0 }, color: '#ffffff', intensity: 1, falloff: 0, falloffType: 'Quadratic', fixed: false, visible: true, castShadow: true };
  // The boot camera: sceneOffset (high + low) plus cameraPos puts it at z 3, orbiting z 0.843.
  const cam = { cameraPos: { x: 0, y: 0, z: 2.157 }, cameraRot: { x: 0, y: 0, z: 0, w: 1 }, sceneOffset: { x: 0, y: 0, z: 1, xL: 0, yL: 0, zL: -0.157 }, targetDistance: 2.157 };
  const scene = (lighting: any, lights: any[], extra: any = {}) => ({ formula: 'Mandelbulb', ...cam, ...extra, features: { lighting: { specularModel: 1, ...lighting, lights } } });
  const run = (sc: any) => applyMigrations(JSON.parse(JSON.stringify(sc))) as any;
  const lights = [
    { ...base, type: 'Point', position: { x: 0, y: 2, z: 0.843 }, radius: 0 },       // 2 from the orbit point
    { ...base, type: 'Point', position: { x: 0, y: 2, z: 0.843 }, radius: 0.3 },     // already sized
    { ...base, type: 'Point', position: { x: 0, y: 2, z: 0.843 }, castShadow: false }, // casts no shadow
    { ...base, type: 'Directional', position: { x: 0, y: 0, z: 0 } },
    { ...base, type: 'Point', position: { x: 0, y: 0, z: 1 }, fixed: true },           // camera space: 3.157 from (0, 0, -2.157)
    { ...base, position: { x: 0, y: 2, z: 0.843 } },                                   // no type: a Point
  ];
  const direct = run(scene({ shadows: true, shadowSoftness: 16 }, lights));
  const L = direct.features.lighting.lights;
  assert(!('shadowSoftness' in direct.features.lighting), 'the Hardness key is deleted');
  assert(near(L[0].radius, 2 * 2 / 16) && L[0].hideSphere === true, 'Direct: a Point gets the radius 2·d / Hardness at its distance to the orbit point, ball hidden');
  assert(L[1].radius === 0.3 && !L[1].hideSphere, 'a Point that has a Size keeps it');
  assert(!(L[2].radius > 0), 'a light that casts no shadow keeps Size 0');
  assert(near(L[3].size, 2 * Math.atan(2 / 16) * 180 / Math.PI), 'a Directional light gets the angle whose tan(half) is 2 / Hardness');
  assert(near(L[4].radius, 2 * 3.157 / 16), 'a camera-attached Point: its distance in camera space');
  assert(near(L[5].radius, 0.25), 'a light with no type is a Point');
  const again = applyMigrations(JSON.parse(JSON.stringify({ ...direct, _migrationVersion: undefined }))) as any;
  assert(JSON.stringify(again.features.lighting) === JSON.stringify(direct.features.lighting), 'a second pass changes nothing (idempotent by key)');
  // A rotated camera: turned 90° about +Y it looks along -X.
  const turned = run(scene({ shadowSoftness: 16 }, [{ ...base, type: 'Point', position: { x: -3, y: 4, z: 0 } }],
    { cameraPos: { x: 0, y: 0, z: 0 }, sceneOffset: { x: 0, y: 0, z: 0 }, cameraRot: { x: 0, y: Math.SQRT1_2, z: 0, w: Math.SQRT1_2 }, targetDistance: 3 }));
  assert(near(turned.features.lighting.lights[0].radius, 0.5), 'the orbit point follows the camera\'s rotation');
  // Path traced: Jitter off keeps Size 0 (and clears a Directional light's leftover Sun size); Jitter on converts.
  const ptOff = run(scene({ renderMode: 1, shadowSoftness: 8 }, [lights[0], { ...lights[3], size: 0.5358, shape: 'Sun' }]));
  assert(!(ptOff.features.lighting.lights[0].radius > 0) && ptOff.features.lighting.lights[1].size === 0,
    'path traced with Jitter off: Size 0 stays, and a Directional light\'s leftover size (inert until now) goes to 0');
  const ptOn = run(scene({ renderMode: 1, areaLights: true, shadowSoftness: 8 }, [lights[0]]));
  assert(near(ptOn.features.lighting.lights[0].radius, 0.5), 'path traced with Jitter on: converted');
  const off = run(scene({ shadows: false, shadowSoftness: 8 }, [lights[0]]));
  assert(!(off.features.lighting.lights[0].radius > 0) && !('shadowSoftness' in off.features.lighting), 'shadows off: Size 0 stays, the key still goes');
  // Hardness below 4 cannot be matched (Direct's cap, tan 0.5); a very high one rounds to crisp.
  const low = run(scene({ shadowSoftness: 2 }, [lights[0], lights[3]]));
  assert(near(low.features.lighting.lights[0].radius, 1.0) && near(low.features.lighting.lights[1].size, 90),
    'Hardness 2: a Point stops at half its distance; a Directional light takes 90°');
  const crisp = run(scene({ shadowSoftness: 51517 }, [lights[0], lights[3]]));
  assert(!(crisp.features.lighting.lights[0].radius > 0) && crisp.features.lighting.lights[1].size === 0, 'a Hardness past what a Size can show converts to 0 (crisp)');
  // Keyframes on the Hardness are dropped, and the scene says so.
  const keyed = run({ ...scene({ shadowSoftness: 16 }, [lights[0]]), sequence: { tracks: { 'lighting.shadowSoftness': { keyframes: [{ frame: 0, value: 4 }] }, 'lighting.shadowIntensity': { keyframes: [] } } } });
  assert(!('lighting.shadowSoftness' in keyed.sequence.tracks) && 'lighting.shadowIntensity' in keyed.sequence.tracks
    && keyed._migrationNotices?.includes('app-gmt.hardness-keyframes'), 'a Hardness track is dropped, other tracks stay, and a notice is flagged');
  // The pre-feature formats: a top-level `shadows` block HEAD never read; they loaded in Direct at the default 16.
  const legacy = run({ version: 1, formula: 'AmazingBox', ...cam, shadows: { enabled: true, softness: 71.3 }, lights: [{ ...lights[0] }] });
  assert(near(legacy.lights[0].radius, 0.25) && !('softness' in legacy.shadows), 'an old-format scene converts at Hardness 16, its own `shadows.softness` deleted');
  const newSave = run(scene({ shadows: true }, [lights[0]]));
  assert(!(newSave.features.lighting.lights[0].radius > 0), 'a scene saved since (no key) keeps its Size-0 lights crisp');
  // The schema, share links and the repo's presets.
  assert(!('shadowSoftness' in featureRegistry.get('lighting')!.params), 'the Hardness param is gone');
  const ld = (featureRegistry.getDictionary() as any).features.children.lighting.children;
  assert(ld.shadowSoftness === 'ss', 'old share links still decode the Hardness (retiredParams)');
  const withKey = registry.getAll().filter((d: any) => d.defaultPreset?.features?.lighting && 'shadowSoftness' in d.defaultPreset.features.lighting);
  assert(withKey.length === 0, `no formula preset names the Hardness (${withKey.map((d: any) => d.id).join(', ')})`);
  const boot = registry.get('Mandelbulb')!.defaultPreset as any;
  assert(boot.lights[0].radius > 0.1 && boot.lights[0].hideSphere === true && boot.lights[1].radius > 0.1 && !(boot.lights[2].radius > 0),
    'the boot scene\'s two shadow-casting lights have the Size Hardness 16 gave them, balls hidden');
}

console.log(`\n${failures === 0 ? '✓ all assertions passed' : `✗ ${failures} assertion(s) failed`}`);
process.exit(failures === 0 ? 0 : 1);
