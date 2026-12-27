/**
 * Side-effect registration for Fluid Toy.
 *
 * Imported at the top of fluid-toy/main.tsx. All featureRegistry.register()
 * and componentRegistry.register() calls happen here before the engine
 * store is constructed (and the registries are frozen).
 *
 * Features will land across phase-3 commits:
 *   3c  JuliaFeature
 *   3d  DyeFeature (uses AdvancedGradientEditor via DDFS gradient type)
 *   3e  FluidSimFeature + SceneCameraFeature
 */

import { featureRegistry } from '../engine/FeatureSystem';
import { componentRegistry } from '../components/registry/ComponentRegistry';
import { JuliaFeature } from './features/julia';
import { DeepZoomFeature } from './features/deepZoom';
import { CouplingFeature } from './features/coupling';
import { PaletteFeature } from './features/palette';
import { CollisionFeature } from './features/collision';
import { FluidSimFeature } from './features/fluidSim';
import { PresetsFeature } from './features/presets';
import { PresetGrid } from './components/PresetGrid';
import { PostFxFeature } from './features/postFx';
import { CompositeFeature } from './features/composite';
import { BrushFeature } from './features/brush';
import { JuliaCPicker } from './components/JuliaCPicker';
// Note: DeepZoomStatus imports useEngineStore — registering it via
// componentRegistry would freeze the registry pre-feature-registration
// (see README "boot-order trap"). It's mounted directly in
// FluidToyApp instead, where the store is already constructed.

// Components used by feature customUI slots must be registered before
// the registries freeze (i.e. before the store is constructed). Match
// the id to the customUI entry in the feature definition.
//
// Components referenced from the panel manifest by `component:` (e.g.
// `panel-views`) DO NOT need to be registered here — they don't touch
// the feature/component registries' frozen state. Register those in
// main.tsx after the store is constructed so their module-scope
// `useEngineStore` imports don't freeze the registry pre-registration.
componentRegistry.register('julia-c-picker', JuliaCPicker);
componentRegistry.register('preset-grid', PresetGrid);

// Fractal tab — kind, c, zoom, center, iter, power, plus the
// palette-bound params (hidden from this tab, surfaced in Palette).
featureRegistry.register(JuliaFeature);

// Deep Zoom tab — perturbation + LA scaffolding. Toggles only in
// phase 1; engine wires later. See plans/fluid-toy-deep-zoom.md.
featureRegistry.register(DeepZoomFeature);

// Coupling tab — force mode + intensity knobs. Absorbs the force* params
// from the pre-refactor FluidSim tab.
featureRegistry.register(CouplingFeature);

// Palette tab — gradient, colour mapping, trap geometry, colour iter,
// interior colour, dye blend. Absorbs the palette-bound iteration
// params that were previously hidden on JuliaFeature. Still carries
// (hidden) brushMode / dyeMix — those move to their own features on
// later tabs.
featureRegistry.register(PaletteFeature);

// Collision tab — enabled toggle + gradient + preview + independent
// repeat/phase. Absorbs the wall params previously hidden on Palette.
featureRegistry.register(CollisionFeature);

// Fluid tab — vorticity / dissipation / pressure / resolution / dt.
// Tab 3 of this restructure pass will absorb dye-inject + dye-decay.
featureRegistry.register(FluidSimFeature);

// (SceneCameraFeature retired — zoom + center moved onto JuliaFeature.)
// (OrbitFeature retired — auto-orbit is now two 90°-phase LFOs on
//  julia.juliaC_x/_y, authored via the Modulation panel; see coupling.ts.)

// PostFX — tone mapping, exposure, vibrance, bloom, aberration,
// refraction, caustics, fluid style presets. Pure display-stage knobs.
featureRegistry.register(PostFxFeature);

// Composite — juliaMix + velocityViz balance controls.
featureRegistry.register(CompositeFeature);

// Brush — geometric + intensity knobs for left-drag splatting
// (size / strength / flow / spacing / jitter). Brush MODE
// (paint/erase/stamp/smudge) stays on the Palette feature (hidden)
// until the FluidEngine brush overhaul (Tab 4 of restructure pass).
featureRegistry.register(BrushFeature);

// Presets — chip grid backed by the reference preset pack. Applying
// dispatches every affected slice setter via presets/apply.ts and
// resets the fluid fields via engineHandles.
featureRegistry.register(PresetsFeature);

// ── Favients (the cross-app gradient-favourites shelf) ───────────────────
// registerPaletteUI registers the `panel-favients` component + its history /
// document providers + the gradient-editor favourites entrance + seeds the
// starter presets. Same seam app-gmt uses. The shelf is host-agnostic; the
// host (here) declares where a picked favourite applies.
import { registerPaletteUI } from '../palette/registerPaletteUI';
registerPaletteUI();
import { installGradientStudio } from '../palette/installGradientStudio';
installGradientStudio();

// Where a gradient from My Gradients lands in fluid-toy: its three gradients, as
// HOST-group send targets. The Interior and the Walls are off by default (a flat
// colour, no walls); a gradient picked for one turns it on, or it would not be
// seen. We reach the store via the global handle (set
// after the engine store is constructed) rather than a static import, so this
// module doesn't pull useEngineStore into the registration chain and freeze the
// feature registry mid-register (see README "boot-order trap").
import { setFavientStudioAction } from '../palette/core/favientTargets';
import { getSendTargets, registerSendTarget } from '../store/sendTargetRegistry';
import type { FavientDragPayload } from '../palette/core/favientDnd';
interface FluidStore {
    palette?: { interiorMode: number }; setPalette?: (u: Record<string, unknown>) => void;
    collision?: { enabled: boolean }; setCollision?: (u: Record<string, unknown>) => void;
}
const store = (): FluidStore | undefined => (globalThis as { __engineStore?: { getState: () => FluidStore } }).__engineStore?.getState();
registerSendTarget<FavientDragPayload>({
    id: 'palette-gradient', label: 'Outside (fractal + dye)', group: 'host',
    apply: (p) => store()?.setPalette?.({ gradient: { ...p.config } }),
    editsParam: { featureId: 'palette', paramKey: 'gradient' },
});
registerSendTarget<FavientDragPayload>({
    id: 'interior-gradient', label: 'Interior', group: 'host',
    detail: () => (store()?.palette?.interiorMode ? '' : 'Off'),
    apply: (p) => store()?.setPalette?.({ interiorGradient: { ...p.config }, ...(store()?.palette?.interiorMode ? {} : { interiorMode: 1 }) }),   // Min |z|
    editsParam: { featureId: 'palette', paramKey: 'interiorGradient' },
});
registerSendTarget<FavientDragPayload>({
    id: 'collision-gradient', label: 'Walls', group: 'host',
    detail: () => (store()?.collision?.enabled ? '' : 'Off'),
    apply: (p) => store()?.setCollision?.({ gradient: { ...p.config }, enabled: true }),
    editsParam: { featureId: 'collision', paramKey: 'gradient' },
});

// The shelf's Explorer button: the Gradient Explorer in a new tab, on the gradient the
// Destination names, with a "Back to Fluid Toy" link.
import { explorerTrip } from '../palette/explorerTrip';
import { readTargetConfig } from '../palette/store/gradientStudio';
import { useFavientsStore } from '../palette/store/favientsStore';
setFavientStudioAction(explorerTrip('fluid-toy', () => {
    const at = getSendTargets().find((t) => t.id === useFavientsStore.getState().selectedTargetId);
    return readTargetConfig(at?.editsParam ?? { featureId: 'palette', paramKey: 'gradient' });
}));
