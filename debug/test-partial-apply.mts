/**
 * Smoke for applyPartialPreset utility.
 *
 * Node-only. Boots the GMT feature registry and a synthetic store snapshot,
 * runs a few representative applyPartialPreset calls, and asserts behavior.
 *
 *   tsx debug/test-partial-apply.mts
 *
 * @see engine-gmt/utils/applyPartialPreset.ts
 * @see plans/partial-apply-utility.md
 *
 * FALSIFIED 2026-07-29 (guard sweep), against engine-gmt/utils/applyPartialPreset.ts.
 * Blocks [1]-[3] and [6] are live and isolate cleanly: dropping the
 * `userScoped || preserveOnApply` skip reds [3] alone; dropping the
 * `onUpdate === 'compile'` skip reds [6] alone; dropping the
 * `?? config.default` fallback reds three assertions across [1] and [2].
 * Block [4] was a tautology and was repaired — see the note on `_txCount` below.
 *
 * MEASURED LOOSENESS in block [5] ("unknown featureId silently skipped"). The
 * function carries TWO guards that each independently swallow an unknown id —
 * `if (!feat) continue;` and `if (typeof setter !== 'function') continue;` — and
 * they MASK each other. Removing either one alone leaves the whole harness green;
 * only removing BOTH reds it ("no exception thrown on unknown id"). So [5] pins
 * the behaviour but proves nothing about which guard delivers it, and cannot
 * catch one of them being dropped. Left as-is deliberately: the redundancy is
 * legitimate defence-in-depth, not a defect, and the useful fact is simply that
 * this block's margin is "both, not either".
 */

import '../engine-gmt/formulas/index';
import { registerFeatures } from '../engine-gmt/features/index';
import { featureRegistry } from '../engine/FeatureSystem';

registerFeatures();

// Synthetic store to exercise applyPartialPreset without booting React/Zustand.
// Mirrors the real store's surface: per-feature slice + auto-setter + transaction stubs.
// `_txCount` is load-bearing and `_txOpen` alone is not: applyPartialPreset closes
// its transaction in a `finally`, so `_txOpen` is false on return WHETHER OR NOT one
// was opened. Test [4] below read only that boolean and was therefore a tautology —
// measured 2026-07-29 by deleting the `if (featureIds.length === 0) return;` early
// exit from engine-gmt/utils/applyPartialPreset.ts, which left the whole harness
// green. Counting begins catches it; keep both.
const fakeStore: any = {
  _txOpen: false,
  _txCount: 0,
  beginParamTransaction: () => { fakeStore._txOpen = true; fakeStore._txCount++; },
  endParamTransaction: () => { fakeStore._txOpen = false; },
};

for (const feat of featureRegistry.getAll()) {
  const initial: Record<string, any> = {};
  for (const [key, config] of Object.entries(feat.params)) {
    initial[key] = (config as any).default;
  }
  fakeStore[feat.id] = initial;

  const setterName = `set${feat.id.charAt(0).toUpperCase()}${feat.id.slice(1)}`;
  fakeStore[setterName] = (updates: Record<string, any>) => {
    fakeStore[feat.id] = { ...fakeStore[feat.id], ...updates };
  };
}

// Shim useEngineStore.getState() to return our fake store. Stash the original
// so the production code under test reads from `fakeStore` for this run.
const engineStoreMod = await import('../store/engineStore');
const originalGetState = (engineStoreMod.useEngineStore as any).getState;
(engineStoreMod.useEngineStore as any).getState = () => fakeStore;

const { applyPartialPreset } = await import('../engine-gmt/utils/applyPartialPreset');

let failures = 0;
const assert = (cond: boolean, msg: string) => {
  if (!cond) { console.error(`  FAIL: ${msg}`); failures++; }
  else console.log(`  ok: ${msg}`);
};

// --- Test 1: reset semantics (empty source, single feature) ---
console.log('\n[1] reset semantics — empty source resets lighting only');
fakeStore.lighting = { ...fakeStore.lighting, shadows: false, shadowIntensity: 0.25 };
const materialsBefore = JSON.stringify(fakeStore.materials);
applyPartialPreset({ source: {}, featureIds: ['lighting'] });
const lightingDefaults = featureRegistry.get('lighting')!.params;
assert(
  fakeStore.lighting.shadows === (lightingDefaults.shadows as any).default,
  'lighting.shadows reset to default',
);
assert(
  fakeStore.lighting.shadowIntensity === (lightingDefaults.shadowIntensity as any).default,
  'lighting.shadowIntensity reset to default',
);
assert(
  JSON.stringify(fakeStore.materials) === materialsBefore,
  'materials slice untouched',
);

// --- Test 2: copy from source ---
console.log('\n[2] copy from source — materials slice copied from custom values');
fakeStore.materials = { ...fakeStore.materials, diffuse: 0, specular: 0 };
applyPartialPreset({
  source: { features: { materials: { diffuse: 1.7, specular: 2.3 } } },
  featureIds: ['materials'],
});
assert(fakeStore.materials.diffuse === 1.7, 'materials.diffuse = 1.7 from source');
assert(fakeStore.materials.specular === 2.3, 'materials.specular = 2.3 from source');
const matDefaults = featureRegistry.get('materials')!.params;
const expectedRoughness = (matDefaults.roughness as any).default;
assert(
  fakeStore.materials.roughness === expectedRoughness,
  'materials.roughness fell back to default (not in source)',
);

// --- Test 3: preserveOnApply honored (ADR-0078) ---
// Authored content / session state (preserveOnApply) or device prefs (userScoped)
// must survive a bulk apply/reset. noAccumReset (accumulation axis) does NOT
// guard here — a display-only param still resets/copies normally.
console.log('\n[3] preserveOnApply honored — authored content preserved');
const lightingFeat = featureRegistry.get('lighting')!;
const preserveKeys = Object.entries(lightingFeat.params)
  .filter(([, c]) => (c as any).preserveOnApply || (c as any).userScoped)
  .map(([k]) => k);
if (preserveKeys.length === 0) {
  console.log('  skip: no preserveOnApply/userScoped params on lighting feature');
} else {
  const sentinelKey = preserveKeys[0];
  fakeStore.lighting = { ...fakeStore.lighting, [sentinelKey]: 'SENTINEL' };
  applyPartialPreset({ source: {}, featureIds: ['lighting'] });
  assert(
    fakeStore.lighting[sentinelKey] === 'SENTINEL',
    `lighting.${sentinelKey} (preserveOnApply) preserved through reset`,
  );
  // And the inverse: a noAccumReset-but-not-preserved param DOES reset.
  const resettableKey = Object.entries(lightingFeat.params)
    .filter(([, c]) => (c as any).noAccumReset && !(c as any).preserveOnApply && !(c as any).userScoped)
    .map(([k]) => k)[0];
  if (resettableKey) {
    fakeStore.lighting = { ...fakeStore.lighting, [resettableKey]: 'SENTINEL2' };
    applyPartialPreset({ source: {}, featureIds: ['lighting'] });
    assert(
      fakeStore.lighting[resettableKey] !== 'SENTINEL2',
      `lighting.${resettableKey} (noAccumReset, not preserved) reset to default`,
    );
  }
}

// --- Test 4: empty featureIds is no-op ---
console.log('\n[4] empty featureIds — no-op (no transaction)');
fakeStore._txOpen = false;
const txBefore = fakeStore._txCount;
applyPartialPreset({ source: {}, featureIds: [] });
assert(fakeStore._txCount === txBefore,
  `no transaction OPENED for empty selection (begins: ${txBefore} → ${fakeStore._txCount})`);
assert(fakeStore._txOpen === false, 'and none left open');

// Anti-vacuity: the counter must actually move on a real apply, or the assertion
// above passes because nothing is being counted at all.
const txBeforeReal = fakeStore._txCount;
applyPartialPreset({ source: {}, featureIds: ['lighting'] });
assert(fakeStore._txCount === txBeforeReal + 1,
  `a non-empty selection DOES open exactly one transaction (begins: ${txBeforeReal} → ${fakeStore._txCount})`);

// --- Test 5: unknown featureId silently skipped ---
console.log('\n[5] unknown featureId — silently skipped without error');
const lightingSnapshot = JSON.stringify(fakeStore.lighting);
let threw = false;
try {
  applyPartialPreset({ source: {}, featureIds: ['lighting', 'doesNotExist', 'ao'] });
} catch (e) {
  threw = true;
}
assert(!threw, 'no exception thrown on unknown id');

// --- Test 6: includeCompileParams=false skips compile-flagged ---
console.log('\n[6] includeCompileParams=false — compile-flagged params skipped');
const featWithCompile = [...featureRegistry.getAll()]
  .find(f => Object.values(f.params).some(p => (p as any).onUpdate === 'compile'));
if (!featWithCompile) {
  console.log('  skip: no feature has compile-flagged params (unexpected)');
} else {
  const compileKey = Object.entries(featWithCompile.params)
    .find(([, c]) => (c as any).onUpdate === 'compile')![0];
  fakeStore[featWithCompile.id] = { ...fakeStore[featWithCompile.id], [compileKey]: 'COMPILE_SENTINEL' };
  applyPartialPreset({
    source: {},
    featureIds: [featWithCompile.id],
    includeCompileParams: false,
  });
  assert(
    fakeStore[featWithCompile.id][compileKey] === 'COMPILE_SENTINEL',
    `${featWithCompile.id}.${compileKey} (compile-flagged) preserved when includeCompileParams=false`,
  );
}

// Restore original getState (cleanup)
(engineStoreMod.useEngineStore as any).getState = originalGetState;

console.log(`\n${failures === 0 ? '✓ all assertions passed' : `✗ ${failures} assertion(s) failed`}`);
process.exit(failures === 0 ? 0 : 1);
