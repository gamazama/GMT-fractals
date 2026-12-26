/**
 * installFavients — the host-facing helpers that bring up the Favients shelf, so each
 * app stops copy-pasting the same manifest entry + restore/watch boilerplate.
 *
 * The shelf's SHARED registration (panel component, history/document providers, the
 * gradient-editor entrance + bridge, starter presets) already lives in
 * `registerPaletteUI`. What each app repeated by hand was:
 *   1. the `{ id:'Favients', component:'panel-favients' }` manifest entry, and
 *   2. the `restoreFavientsPanel` + `watchFavientsPanel` (+ picker-filters) bring-up.
 * Those are now `favientsPanelEntry()` (mirrors `feedbackPanelEntry()`) and
 * `mountFavientsPanel()`. What stays per-app is the genuinely host-specific bit: which
 * send TARGETS a favourite applies to, and the browse/studio header actions.
 *
 * Lives in `palette/` (imports only palette + engine, never an app) so all three hosts
 * (app-gmt, fluid-toy, the Gradient Explorer) share it.
 *
 * CROSS-APP CONTRACT — `mountFavientsPanel()` is the single entry point its hosts use, and
 * the `storageKey` argument is what keeps them from inheriting each other's dock state
 * through same-origin `localStorage`. Grep `mountFavientsPanel(`:
 *   • app-gmt  — `mountFavientsPanel({ open: false })` ⇒ the default `gmt.favients.panel`, closed at first run.
 *   • fluid-toy — `{ storageKey: 'fluid-toy.favients.panel', paletteFilters: false }`.
 *   • deep-zoom — `deep-zoom/setup.ts`, its own key, no picker filters, closed at first run.
 * The v2 Gradient Explorer does NOT call it (it mounts no Favients panel; it restores the
 * picker filters itself in `gradient-explorer/v2/main.tsx`). The first Explorer shell was the
 * third caller, with `gmt.gradientExplorer.favients.panel`, until the swap of 2026-09-16.
 * Adding another host without its own `storageKey` silently gives it app-gmt's saved
 * window state. The favourite COLLECTION is deliberately NOT split — `favientsStore` keys
 * it `gmt.favients`, shared across every app on the origin.
 *
 * @invariant `mountFavientsPanel()` runs at app-gmt boot, at module scope in
 *   `app-gmt/main.tsx` — so anything that throws inside it (or inside
 *   `restoreFavientsPanel` / `watchFavientsPanel` / `restorePaletteFilters`) takes the
 *   whole app down rather than degrading. — proven by: `npm run smoke:boot`, which boots
 *   `index.html` → `/app-gmt/main.tsx` and exits 1 on any pageerror. Falsified 2026-07-29:
 *   a `throw` planted at the top of `mountFavientsPanel` gave
 *   "pageerror: FALSIFY: mountFavientsPanel", exit 1; reverted, exit 0 with "(none)".
 *
 * @assumption "Call AFTER `applyPanelManifest`" (below) is a real ordering requirement —
 *   `restoreFavientsPanel` drives `movePanel` / `togglePanel` on a panel id that must
 *   already be registered — but NOTHING enforces it and violating it fails SILENTLY.
 *   Measured 2026-07-29: moving `mountFavientsPanel()` above `applyPanelManifest([...])`
 *   in `app-gmt/main.tsx` left `npm run smoke:boot` green, exit 0, zero console errors.
 *   The store actions are optional-chained, so a too-early call is a no-op that costs the
 *   user their remembered position with no diagnostic anywhere.
 */

import type { PanelDefinition } from '../engine/PanelManifest';
import {
  restoreFavientsPanel,
  watchFavientsPanel,
  type FavientsLocation,
} from './store/favientsPanelPersist';
import { restorePaletteFilters, watchPaletteFilters } from './store/paletteFiltersPersist';
import { writeExplorerIncoming, EXPLORER_TRIP_PARAM, type ExplorerIncoming, type ExplorerHostId } from './core/explorerHandoff';

/** The Favients shelf's panel-manifest entry. Spread into a host's `applyPanelManifest`
 *  list (the same shape `feedbackPanelEntry()` returns). */
export const favientsPanelEntry = (opts: {
  dock: 'left' | 'right' | 'float';
  order?: number;
}): PanelDefinition => ({
  // The id stays `Favients` — persisted window state and every `togglePanel('Favients')`
  // key on it. Users see the v2 name (plans/ge-v2-design.md §1).
  id: 'Favients',
  label: 'My Gradients',
  dock: opts.dock,
  order: opts.order ?? 90,
  component: 'panel-favients',
  isCore: false,
});

export interface FavientsMountConfig {
  /** localStorage key for THIS host's panel window-state. Keeps each app's docking /
   *  position independent (the favourite COLLECTION stays shared via its own key). */
  storageKey?: string;
  /** First-run location when nothing is saved. Defaults to 'float'. */
  location?: FavientsLocation;
  /** First-run tab order when docked. */
  order?: number;
  /** First-run open state. Defaults to true. */
  open?: boolean;
  /** Float-window fallback rect (used when floating, or after an undock). Sensible
   *  middle-left defaults fill any field left out. */
  float?: { x?: number; y?: number; w?: number; h?: number };
  /** Also restore+watch the picker's swatch-size / padding prefs. Hosts with a picker UI
   *  (app-gmt, the Explorer) want this; fluid-toy (no picker) passes `false`. Default true. */
  paletteFilters?: boolean;
}

/** Restore + watch the Favients panel (and, by default, the picker filters) for a host.
 *  Call AFTER `applyPanelManifest` registered the entry (`favientsPanelEntry`). */
export const mountFavientsPanel = (cfg: FavientsMountConfig = {}): void => {
  const fh = typeof window !== 'undefined' ? window.innerHeight : 800;
  const opts = cfg.storageKey ? { storageKey: cfg.storageKey } : undefined;
  restoreFavientsPanel(
    {
      x: cfg.float?.x ?? 20,
      y: cfg.float?.y ?? Math.max(20, Math.round(fh / 2 - 160)),
      w: cfg.float?.w ?? 296,
      h: cfg.float?.h ?? 320,
      open: cfg.open ?? true,
      location: cfg.location,
      order: cfg.order,
    },
    opts,
  );
  watchFavientsPanel(opts);
  if (cfg.paletteFilters !== false) {
    restorePaletteFilters();
    watchPaletteFilters();
  }
};

/** app-gmt's Favients "studio" header action: open the standalone GMT Gradient Explorer in a
 *  new tab. (fluid-toy has its own inline opener in `fluid-toy/registerFeatures.ts` and opens
 *  the page bare; the Explorer itself leaves the action unset.)
 *
 *  `?from=gmt` is how the Explorer knows to offer "Back to GMT" (grep `cameFromFor` in
 *  `gradient-explorer/v2/shareUrl.ts`; 2026-09-13). The literal is written here rather than
 *  imported, because `palette/` must never import an app. Only this opener appends it: the
 *  Explorer's link goes to `app-gmt.html`, which is the wrong place to send a fluid-toy user.
 *  `gradient-explorer.html` is the v2 shell since the entry-point swap (2026-09-16).
 *
 *  `handoff` (2026-09-23, app-gmt/explorerTrip.ts): the gradient the Explorer should open on,
 *  written to the one-shot key just before the tab opens, and the trip id its "Back to GMT"
 *  pings to find this tab again (palette/core/explorerHandoff.ts). Both optional — with
 *  neither, this is the bare opener it always was.
 *
 *  `from` (2026-10-09): the host app making the trip, a key of `EXPLORER_HOSTS`; GMT when left
 *  out, so app-gmt's call is unchanged. Deep Zoom passes its own (`deep-zoom/explorerTrip.ts`) and
 *  the Explorer's link reads "Back to Deep Zoom". The page and the default host stay string
 *  literals on the two lines below: `debug/test-gx-share.mts` [5] reads them as text. */
export const openGradientExplorer = (handoff: { incoming?: ExplorerIncoming | null; trip?: string; from?: ExplorerHostId } = {}): void => {
  if (handoff.incoming) writeExplorerIncoming(handoff.incoming);
  const trip = handoff.trip ? `&${EXPLORER_TRIP_PARAM}=${encodeURIComponent(handoff.trip)}` : '';
  const from: ExplorerHostId = handoff.from ?? 'gmt';
  window.open('gradient-explorer.html?from=' + from + trip, '_blank', 'noopener');
};
