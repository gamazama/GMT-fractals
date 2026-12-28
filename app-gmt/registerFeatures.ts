/**
 * app-gmt/registerFeatures — side-effect registration.
 *
 * Imported FIRST in `main.tsx`. Runs feature + formula registration at
 * module-load time so the shared `featureRegistry` is fully populated
 * before the first STORE ACCESS anywhere in the app.
 *
 * @assumption The freeze trigger is store *access*, not module load.
 *   `store/engineStore.ts` keeps `_store` lazy behind `ensureStore()`;
 *   `createFeatureSlice` (which calls `featureRegistry.freeze()`) is
 *   reachable only from `storeFactory` → `_makeStore()` → `ensureStore()`,
 *   i.e. from the first hook call / `getState()` / `setState()` /
 *   `subscribe()`. Importing `engineStore` is therefore harmless — this
 *   file imports it below (for `revealGradientSection`), and ES import
 *   hoisting puts that import ABOVE the `registerGmtFeatures()` call in
 *   the body. If loading engineStore froze the registry, app-gmt would
 *   throw `FeatureRegistryFrozenError` on every boot.
 * @see docs/adr/0006-registerfeatures-as-side-effect-import.md
 *
 * Mirrors `fluid-toy/registerFeatures.ts` — same pattern, different
 * feature set.
 */

// 26 GMT DDFS features.
import { registerFeatures as registerGmtFeatures } from '../engine-gmt/features/index';
registerGmtFeatures();

// GMT Compile profiles (the "Viewport Quality" switch subsystems + presets) into
// the engine-core Compile system. MUST run before createEngineStore so the
// scalability slice seeds its initial state from the registered default.
// @see docs/adr/0079-shader-compiler-profile-seam.md
import { registerGmtShaderCompilerProfiles } from '../engine-gmt/types/viewport';
registerGmtShaderCompilerProfiles();

// Palette tools (picker/generator/image) — features + custom-UI components. The
// Picker's "apply" seam (palette/core/gradientSeam) sets the coloring gradient.
import { registerPaletteUI } from '../palette/registerPaletteUI';
registerPaletteUI();

// The gradient panel: Presets and the Explorer's Curves / Adjust / Paint under every gradient param,
// or in a window. The window's panel entry and close watcher are in main.tsx.
import { installGradientStudio } from '../palette/installGradientStudio';
installGradientStudio();

// Sky loader + library (bundled public/skies/*.hdr samples + IndexedDB user
// skies) — the materials feature's customUI entry mounts this as the Sky
// Image source's loader row in the Environment popup (the light bar's square).
import { componentRegistry } from '../components/registry/ComponentRegistry';
import SkyLibrary from '../engine-gmt/components/SkyLibrary';
componentRegistry.register('sky-library', SkyLibrary);

// Turning the Sky on in the Environment popup brings it into view (Strength and Visible
// at 0 go to 1) and adds a Sun light when there is none, in the same undo step (a user-edit
// handler: AutoFeaturePanel runs it, nothing else does).
import { installSkyTurnOn } from '../engine-gmt/features/sunsky/skyTurnOn';
installSkyTurnOn();
import { installGroundTurnOn } from '../engine-gmt/features/groundTurnOn';
installGroundTurnOn();

// Favients (the cross-app gradient-favourites shelf) apply targets for app-gmt: a
// favourite click/drop lands on a fractal COLORING layer via the gradient seam. These are
// HOST-group send targets in the shared registry (the gradient window's menu lists them, and each
// gradient's Presets send to its own); the apply payload carries the favourite's GradientConfig. Every
// apply reports to `noteGradientApplied` — what the Explorer button sends (./explorerTrip).
import { setGradientExplorerAction } from '../palette/core/gradientExplorerAction';
import { noteGradientApplied, openExplorerFromGmt } from './explorerTrip';
import { registerSendTarget } from '../store/sendTargetRegistry';
import type { FavientDragPayload } from '../palette/core/favientDnd';
import { applyGradientConfig, applyEnvGradient } from '../palette/core/gradientSeam';
import { useEngineStore } from '../store/engineStore';
import { requestSectionOpen } from '../components/sectionReveal';
import { mapTarget, mapTargetLabel } from '../engine-gmt/components/panels/gradient/mapActions';
import { MAP_TARGET } from '../engine-gmt/features/coloring/layerUniforms';
import type { MapsState } from '../engine-gmt/features/gradientMaps';

// Reveal a destination's editor: activate its panel tab, then (next frame, once the
// tab's content has mounted) open its section.
const revealGradientSection = (panel: string, section: string): void => {
  const setActiveTab = (useEngineStore.getState() as { setActiveTab?: (id: string) => void }).setActiveTab;
  setActiveTab?.(panel);
  requestAnimationFrame(() => requestSectionOpen(section));
};

registerSendTarget<FavientDragPayload>({
  id: 'coloring-1', label: 'Coloring · Layer 1', group: 'host',
  apply: (p) => { noteGradientApplied('coloring-1', p); applyGradientConfig(p.config, 1); },
  editsParam: { featureId: 'coloring', paramKey: 'gradient' },
  reveal: () => revealGradientSection('Gradient', 'layer1'),
});
registerSendTarget<FavientDragPayload>({
  id: 'coloring-2', label: 'Coloring · Layer 2', group: 'host',
  detail: () => ((useEngineStore.getState() as { coloring?: { blendOpacity?: number } }).coloring?.blendOpacity ? '' : 'Off'),
  apply: (p) => {
    noteGradientApplied('coloring-2', p);
    applyGradientConfig(p.config, 2);
    const { coloring, setColoring } = useEngineStore.getState() as { coloring?: { blendOpacity?: number }; setColoring?: (patch: Record<string, unknown>) => void };
    if (!coloring?.blendOpacity) setColoring?.({ blendOpacity: 0.5 });
  },
  editsParam: { featureId: 'coloring', paramKey: 'gradient2' },
  reveal: () => revealGradientSection('Gradient', 'layer2'),
});
// Gradient Maps: their brightness is what most of them use, so the picked colours must be the read ones.
// One that is off is turned on as a Color Map: off, it shows neither the gradient nor its editor. At
// half, as Layer 2 is (owner, 2026-12-27): at full strength it hides what is under it.
for (const k of [1, 2, 3, 4]) registerSendTarget<FavientDragPayload>({
  id: `map-${k}`, label: `Map ${k}`, group: 'host',
  detail: () => mapTargetLabel(k),
  apply: (p) => {
    noteGradientApplied(`map-${k}`, p);
    const { maps, setMaps } = useEngineStore.getState() as { maps?: MapsState; setMaps?: (patch: Record<string, unknown>) => void };
    setMaps?.({ [`gradient${k}`]: { ...p.config, colorSpace: 'linear' }, ...(mapTarget(maps, k) ? {} : { [`target${k}`]: MAP_TARGET.color, [`amount${k}`]: 0.5 }) });
  },
  editsParam: { featureId: 'maps', paramKey: `gradient${k}` },
  reveal: () => revealGradientSection('Gradient', `map${k}`),
  revealOnDrop: true,   // a Map's range is fitted while it is open: until then the surface is grey-white
});
registerSendTarget<FavientDragPayload>({
  id: 'env-gradient', label: 'Environment', group: 'host',
  apply: (p) => { noteGradientApplied('env-gradient', p); applyEnvGradient(p.config); },
  editsParam: { featureId: 'materials', paramKey: 'envGradientStops' },
  startsClosed: true,   // the popup's other rows are under it
  reveal: (window) => { if (!window) requestSectionOpen('environment'); },   // its popup in the light bar (CenterHUD)
});

// Explorer in a gradient's Presets → open the standalone GMT Gradient Explorer app (new tab),
// carrying the gradient and stashing the scene for the way back (./explorerTrip).
setGradientExplorerAction(openExplorerFromGmt);

// One-time import of the legacy saved-gradient library into Favients (no data loss).
import { migrateSavedGradientsToFavients } from './favientsMigration';
migrateSavedGradientsToFavients();

// 42 fractal formulas — self-register into FractalRegistry on module
// load via their `index.ts` barrel.
import '../engine-gmt/formulas/index';

// Type-only: declaration-merges GMT DDFS slices into the root store
// type so verbatim-ported GMT code (Navigation.tsx, etc.) compiles.
import '../engine-gmt/storeTypes';
