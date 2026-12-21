/**
 * PanelManifest — app-level declaration of dock panels.
 *
 * A panel is a first-class thing: an id, a dock location, a composition of
 * features and/or custom components, and optional visibility rules. Features
 * don't declare panels — apps do. One feature can appear in multiple panels;
 * one panel can render many features stacked together; a panel can render a
 * bespoke component instead; a panel can slot custom widgets before/after/
 * between the feature rows.
 *
 * Usage (app boot):
 *
 *   import { applyPanelManifest } from '@engine/PanelManifest';
 *   import { MyPanels } from './panels';
 *   applyPanelManifest(MyPanels);
 *
 * PanelRouter and Dock both read from the registered manifest at render
 * time. Apps may call applyPanelManifest() multiple times (e.g. to swap
 * layouts for a mode switch) — the latest manifest wins.
 */

import type { DockZone, EngineStoreState } from '../types/store';
import type { CompilablePanelConfig, CompileDropdownPanelConfig, RuntimePanelConfig } from './FeatureSystem';
// Type-only import. Importing the runtime binding here would evaluate
// engineStore.ts during PanelManifest's module load, which freezes the
// feature registry. PanelManifest is reachable from registry-touch
// code (formulaRegistry → addPanel) that runs BEFORE the store exists,
// so we lazy-resolve at call time via globalThis instead. engineStore.ts
// publishes `(globalThis as any).__engineStore = useEngineStore` after
// create() returns. See FeatureRegistry's frozen-error message — this
// is exactly the workaround it suggests.
import type { useEngineStore as _UseEngineStore } from '../store/engineStore';

const getStore = (): typeof _UseEngineStore | null => {
    return (globalThis as { __engineStore?: typeof _UseEngineStore }).__engineStore ?? null;
};

// Peek that returns the store ONLY if it has already been instantiated.
// Calling `useEngineStore.getState()` would itself materialise the store
// and freeze the feature registry — fatal during the registerFormula →
// addPanel chain that runs before the store is supposed to exist. Both
// addPanel and applyPanelManifest fall back to the pre-boot path
// (writes land in `_byId` and the next post-mount applyPanelManifest
// sweeps them into the store) when this returns null.
type StoreLike = {
    getState: () => unknown;
    setState: (...args: unknown[]) => void;
};
const peekLiveStore = (): StoreLike | null => {
    return (globalThis as { __engineStorePeek?: () => StoreLike | null })
        .__engineStorePeek?.() ?? null;
};

/** Predicate for conditional panel visibility.
 *  - String form reads a top-level boolean field on the store, e.g.
 *    `'advancedMode'`. Dotted paths resolve into feature slices, e.g.
 *    `'audio.isEnabled'`.
 *  - Function form receives the full state and returns a boolean — use
 *    when the check isn't a simple field read. */
export type ShowIfPredicate = string | ((state: EngineStoreState) => boolean);

/** Widgets are components pre-registered in componentRegistry by id. They
 *  render as siblings of the feature panels — not attached to any specific
 *  param. For per-param attachment use the feature-level `customUI` field
 *  (see FeatureSystem.ts).
 *
 *  This shorthand is preserved for simple panels. Richer layouts (section
 *  headers, widgets-with-props, conditional sub-blocks) should use the
 *  `items` field on PanelDefinition instead. */
export interface PanelWidgets {
    /** Rendered at the top of the panel, above all features. */
    before?: string[];
    /** Rendered at the bottom of the panel, below all features. */
    after?: string[];
    /** Rendered between features. Key is the feature id AFTER which the
     *  listed widgets should appear. */
    between?: Record<string, string[]>;
}

/** A single render unit inside a panel's `items` array. The PanelRouter
 *  walks `items` in order and emits one node per entry.
 *
 *  This unified shape replaces the older (features[] + widgets.before/
 *  between/after) split for panels that need richer compositions —
 *  multiple section headers, widgets that take props, conditional
 *  sub-blocks. The shorthand path stays for trivial panels.
 *
 *  Layout patterns expressible with `items`:
 *
 *    Section labels — { type: 'section', label: 'Optics' }
 *    Widget with props — { type: 'widget', id: 'navigation-controls',
 *                          props: { fitScale: 0.7 } }
 *    Group-filtered feature — { type: 'feature', id: 'optics',
 *                               groupFilter: 'surface' }
 *    Whitelist a few params — { type: 'feature', id: 'lighting',
 *                               whitelistParams: ['shadows', 'shadowIntensity'] }
 *    Conditional sub-block — any item type can carry `showIf`. */
/** Help-system fields shared by every PanelItem variant. The wrapper
 *  PanelRouter emits around the item carries `data-help-id={helpId}`
 *  when set, so right-click contextual menus pick it up via the
 *  existing `collectHelpIds` DOM walk. */
interface PanelItemHelp {
    /** data-help-id attached to the item's wrapper. Used when the
     *  panel groups things the underlying feature doesn't know about
     *  (e.g. an Effects roll-up that aggregates multiple features). */
    helpId?: string;
}

export type PanelItem =
    | (PanelItemHelp & {
          type: 'feature';
          id: string;
          /** Render only the params in this DDFS group. Other groups on
           *  the same feature are silently skipped — useful when one
           *  feature shows up in multiple sections of the same panel. */
          groupFilter?: string;
          /** Render only these param keys (mutually exclusive with
           *  groupFilter). Lets a panel cherry-pick a few sliders out
           *  of a larger feature. */
          whitelistParams?: string[];
          /** Per-param label overrides (key → label). Lets one param surface
           *  under different names in different panel contexts (e.g.
           *  atmosphere.fogColor as the Ground's 'Color' vs 'Fog Color'). */
          labelOverrides?: Record<string, string>;
          /** State-driven label overrides, merged over `labelOverrides` on every render: a param
           *  named for the scene it is in (e.g. a control only one render mode uses says so in the
           *  other). Return undefined to keep the static labels. */
          labelOverridesFn?: (state: EngineStoreState) => Record<string, string> | undefined;
          /** Per-param widgets drawn after the row's label (key → widget id in
           *  componentRegistry, rendered with LabelSuffixProps: the row's feature and
           *  param, so one widget can serve several rows). For a number that belongs to
           *  one row and changes outside the store - the count in use beside a floor,
           *  the size drawn beside the size asked - so it reads on that row instead of
           *  on a row of its own; or a small control that acts on that row's param (the
           *  deep zoomer's iteration schedule). Sliders, dropdowns and switches carry it. */
          labelSuffixes?: Record<string, string>;
          /** Opt children of this parent param in as roots (AutoFeaturePanel
           *  liftChildrenOf) — lets a whitelist item surface a param that is
           *  normally nested under another control elsewhere. */
          liftChildrenOf?: string;
          /** Skip these param keys (combines with the other filters). */
          excludeParams?: string[];
          /** Optional Tailwind classes appended to the AutoFeaturePanel. */
          className?: string;
          /** Per-item visibility — re-evaluated on every render. */
          showIf?: ShowIfPredicate;
      })
    | (PanelItemHelp & {
          type: 'widget';
          id: string;
          props?: Record<string, unknown>;
          showIf?: ShowIfPredicate;
      })
    | (PanelItemHelp & {
          type: 'section';
          label: string;
          showIf?: ShowIfPredicate;
      })
    | (PanelItemHelp & {
          type: 'separator';
          /** 'fade' renders the soft in-feature divider (a raised rectangle
           *  fading into shadow at its bottom, SectionDivider `fade`) instead
           *  of the full card end-cap — for separating sibling blocks in the
           *  same feature run (e.g. Fog ↔ Volumetric Scatter). */
          variant?: 'fade';
          showIf?: ShowIfPredicate;
      })
    | (PanelItemHelp & {
          /** A roll-up group with a clickable label. Children render
           *  inside an animated container; OPEN by default (CollapsibleSection's
           *  own default, which an absent `defaultOpen` falls through to - GMT's
           *  Effects roll-up relies on it); `defaultOpen: false` closes it.
           *  (Corrected 2026-10-17: this said "closed by default".) Children can
           *  be any PanelItem, including nested collapsibles. */
          type: 'collapsible';
          label: string;
          items: PanelItem[];
          defaultOpen?: boolean;
          showIf?: ShowIfPredicate;
      })
    | (PanelItemHelp & {
          /** A vertical accordion with optional exclusive groups.
           *  Mirrors GMT's coloring-panel layer pattern (Layer 1 +
           *  Layer 2 mutually exclusive, Noise independent) without
           *  app-specific code. See engine/components/Accordion.tsx
           *  for behavior details. */
          type: 'accordion';
          sections: PanelAccordionSection[];
          showIf?: ShowIfPredicate;
      })
    | (PanelItemHelp & Partial<CompilablePanelConfig> & {
          /** Renders the feature via <CompilableFeatureSection>: a
           *  compile/runtime-split UI that shows the compile-toggle
           *  status dot, runtime sliders, and an "is compiling"
           *  spinner. The feature must declare a `panelConfig` block
           *  describing its compileParam / runtimeToggleParam / etc.
           *  Used for hybrid box, interlace, volumetric scatter — any
           *  feature with a compile-time switch alongside runtime
           *  params. Mirrors GMT's inline `<CompilableFeatureSection>`
           *  usage in ScenePanel / FormulaPanel without bespoke JSX.
           *
           *  Override fields (from CompilablePanelConfig) let one feature
           *  appear as multiple compilable sections in a panel — e.g.
           *  geometry exposes both Hybrid Box and Burning Mode by passing
           *  different compileParam values per entry. Any field set here
           *  overrides the feature's own panelConfig for this section. */
          type: 'compilable';
          id: string;
          /** Optional state-driven label override. When provided, evaluated
           *  each render and used in place of the static `label` field.
           *  Lets a section name itself based on the current scene state
           *  (e.g. "Julia" vs "Offset" depending on the active formula's
           *  juliaType). Falls back to `label` when the function returns
           *  undefined or empty. */
          labelFn?: (state: EngineStoreState) => string | undefined;
          showIf?: ShowIfPredicate;
      })
    | (PanelItemHelp & Partial<CompileDropdownPanelConfig> & {
          /** Renders the feature via <CompileDropdownSection>: a
           *  compile-only section with no boolean gate. The section is
           *  always present; the body shows compile-flagged inputs
           *  (typically dropdowns) and a Compile button that flushes
           *  pending changes. Use when a feature has compile-time
           *  variant selection but no meaningful "off" state — e.g.
           *  Distance Estimator (estimator algorithm + distance metric). */
          type: 'compile-dropdown';
          id: string;
          labelFn?: (state: EngineStoreState) => string | undefined;
          showIf?: ShowIfPredicate;
      })
    | (PanelItemHelp & Partial<RuntimePanelConfig> & {
          /** Renders the feature via <RuntimeSection>: a pure-runtime
           *  collapsible. Header toggles a runtime param (no shader
           *  rebuild); body shows runtime params filtered by group.
           *  Use when a feature is gated by a runtime uniform with no
           *  compile-time variants — e.g. Julia / Offset. */
          type: 'runtime-section';
          id: string;
          labelFn?: (state: EngineStoreState) => string | undefined;
          showIf?: ShowIfPredicate;
      });

/** One section inside a `type: 'accordion'` PanelItem. */
export interface PanelAccordionSection {
    id: string;
    label: string;
    /** Help topic id for the section as a whole. Emitted as
     *  `data-help-id` on the section wrapper. */
    helpId?: string;
    /** Items rendered when the section is open. */
    items: PanelItem[];
    /** Optional widget id rendered on the right side of the header
     *  (gradient strip preview, color swatch, etc). The widget is
     *  pulled from componentRegistry; receives (state, actions). */
    headerWidget?: string;
    /** Optional small text shown next to the (dimmed) label when the
     *  section is collapsed and `activePredicate` resolves to false.
     *  Mirrors GMT's "off" indicator on Layer 2 / Noise headers. */
    closedBadge?: string;
    /** When this resolves to false, the header label dims and the
     *  closedBadge (if any) is shown next to it. */
    activePredicate?: ShowIfPredicate;
    /** Independent default-open. Ignored when `group` is set.
     *  Accepts a predicate so the initial-open state can depend on
     *  store fields (e.g. open Noise only if its mix strength > 0). */
    defaultOpen?: boolean | ShowIfPredicate;
    /** Sections sharing this group toggle exclusively. */
    group?: string;
    /** Within a group, the section that stays open as a fallback
     *  when others close. */
    groupFallback?: boolean;
    /** Per-section visibility predicate. */
    showIf?: ShowIfPredicate;
}

export interface PanelDefinition {
    /** Unique id, also used as the PanelId in the store and the tab
     *  label shown in the dock (unless `label` overrides). */
    id: string;

    /** The name users see for this panel — the dock tab, the collapsed-dock icon and a
     *  floating window's title bar. Defaults to `id`. Lets a panel be renamed on screen
     *  without renaming the id, which persisted window state and `togglePanel` callers
     *  key on. Resolve it with `panelLabel(id)`, never by reading `id` for display. */
    label?: string;

    /** Dock placement. */
    dock: DockZone;

    /** Tab order within the dock. Lower renders first. */
    order: number;

    /** Marks this panel as the default-active tab in its dock. If more
     *  than one manifest entry for the same dock sets `active: true`,
     *  the lowest `order` wins. */
    active?: boolean;

    /** Visibility predicate. When this returns false, the panel is
     *  omitted from the dock's tab bar. Omit for always-visible. */
    showIf?: ShowIfPredicate;

    /** Help topic id for the panel as a whole. PanelRouter emits this
     *  on the panel's outer wrapper so right-clicking any blank area
     *  surfaces it via the existing collectHelpIds DOM walk. */
    helpId?: string;

    // --- Content composition — pick one of `items`, `features`, `component` ---
    // Resolution order in PanelRouter: `component` (escape hatch) wins,
    // else `items` (rich layout) if non-empty, else `features` + `widgets`
    // (shorthand) if `features` is non-empty, else "Select a module".

    /** Ordered list of render units. Use this for panels that need
     *  section headers, widgets-with-props, group-filtered features,
     *  or conditional sub-blocks. See PanelItem for the union. */
    items?: PanelItem[];

    /** SHORTHAND: feature ids whose AutoFeaturePanel should render
     *  stacked in this panel. Equivalent to
     *  `items: features.map(id => ({ type: 'feature', id }))`.
     *  Convenient for trivial panels that don't need section headers
     *  or widget props. */
    features?: string[];

    /** Name of a component registered in componentRegistry to render
     *  verbatim instead of auto-generated feature panels. Use ONLY for
     *  panels that genuinely can't be expressed via `items` (custom
     *  layouts that don't correspond to a feature stack — e.g. the
     *  Modular formula's FlowEditor). Prefer `items` when possible —
     *  it keeps the panel app-portable and other apps can reuse the
     *  individual widgets. */
    component?: string;

    /** Panel-level widgets to slot before/after/between features.
     *  Shorthand companion to `features:`. Ignored when `items` or
     *  `component` is set. */
    widgets?: PanelWidgets;

    /** Preserves the "core" flag on PanelState. Core panels can't be
     *  closed via the X button when floating. Defaults to true for
     *  manifest-declared panels. */
    isCore?: boolean;

    /** Whether this panel may be undocked into a FLOATING window. Defaults to true.
     *  Set false for panels whose layout assumes a docked, full-height home (e.g. the
     *  Gradient Explorer's canvas mode stages, which desync from the centre stage when
     *  floated) — the drag-to-float zone then rejects them (reordering still works). */
    floatable?: boolean;

    /** How a FLOATING window of this panel is dressed. 'window' (default) is the usual title
     *  bar with the dock grip, ✕ and a corner resize. 'bare' is no window chrome at all: the
     *  panel's own content carries it (`useFloatingPanelChrome` — its drag handle and close),
     *  the height follows the content, and the width resizes from the side edges. A bare panel
     *  is FLOAT-ONLY — `movePanel` keeps it floating, and it has no grip to drag into a dock
     *  (2026-09-26, GMT's Gradient Studio: the Explorer's hero card as the window, owner: "the
     *  hero's header should be the draggable chrome and it should not be dockable"). Declare
     *  it with `dock: 'float'`. */
    chrome?: 'window' | 'bare';
}

export type PanelManifest = PanelDefinition[];

// ─── Registered manifest (module-scoped) ──────────────────────────────

let _manifest: PanelManifest = [];
const _byId = new Map<string, PanelDefinition>();

/** Get the currently registered manifest. */
export const getPanelManifest = (): PanelManifest => _manifest;

/** Look up a panel by id. Returns undefined if the panel isn't in the
 *  registered manifest. */
export const getPanelDefinition = (id: string): PanelDefinition | undefined =>
    _byId.get(id);

/** The on-screen name of a panel: its manifest `label`, else its id (also the answer for
 *  a panel that isn't in the manifest). Every place that SHOWS a panel's name goes through
 *  this — grep `panelLabel(` for the dock tab, the collapsed icon and the hosts' floating
 *  window titles. */
export const panelLabel = (id: string): string => _byId.get(id)?.label ?? id;

// ─── Visibility evaluation ────────────────────────────────────────────

/** Resolve a ShowIfPredicate against the current state. Missing fields
 *  are treated as false. */
export const evalShowIf = (
    predicate: ShowIfPredicate | undefined,
    state: EngineStoreState,
): boolean => {
    if (predicate === undefined) return true;
    if (typeof predicate === 'function') return !!predicate(state);
    // Dotted path: walk the state. Single segment = top-level field.
    const segments = predicate.split('.');
    let cur: unknown = state as unknown;
    for (const seg of segments) {
        if (cur == null || typeof cur !== 'object') return false;
        cur = (cur as Record<string, unknown>)[seg];
    }
    return !!cur;
};

// ─── Applying the manifest ────────────────────────────────────────────

/** Seed `state.panels` + active tabs from a manifest. Replaces the older
 *  `applyDefaultPanelLayout` scrape-featureRegistry approach.
 *
 *  Merge semantics: manifest entries are added to the in-memory registry
 *  and to `state.panels`. Entries previously seeded by an earlier
 *  applyPanelManifest call or by `addPanel` are preserved. This lets
 *  modules (e.g. fractal-toy's formula loader) register dynamic panels
 *  at module load without racing against the app's setup step.
 *
 *  The active tab per dock is resolved across the combined set:
 *    1. lowest-order panel with `active: true` wins
 *    2. otherwise the current active stays (if still present)
 *    3. otherwise falls back to the lowest-order panel in the dock */
export const applyPanelManifest = (manifest: PanelManifest): void => {
    // Merge definitions into the module-level registry.
    for (const def of manifest) {
        if (!_byId.has(def.id)) _manifest.push(def);
        _byId.set(def.id, def);
    }

    const liveStore = peekLiveStore();
    if (!liveStore) {
        // Pre-boot call. Touching `useStore.getState()` here would
        // instantiate the store and freeze the feature registry while
        // registrations are still in flight — instead we leave the
        // merged `_byId` alone and let the next post-mount
        // applyPanelManifest sweep it into the live store.
        return;
    }
    const store = liveStore.getState() as { panels?: Record<string, unknown>; activeLeftTab?: string | null; activeRightTab?: string | null };
    const existingPanels = store.panels ?? {};
    const panels: Record<string, unknown> = { ...existingPanels };

    // Iterate the FULL accumulated registry, not just `manifest`. This
    // catches panels registered earlier via addPanel() before the
    // store existed (e.g. fractal-toy's formula panels added during
    // module-load registration of registerFormula).
    const allDefs = Array.from(_byId.values());
    for (const def of allDefs) {
        panels[def.id] = {
            id: def.id,
            location: def.dock,
            order: def.order,
            isCore: def.isCore ?? true,
            floatable: def.floatable ?? true,
            // Preserve existing isOpen if the panel was already mounted;
            // otherwise default to false, resolved later by the active-
            // picker pass.
            isOpen:
                (existingPanels[def.id] as { isOpen?: boolean } | undefined)?.isOpen ?? false,
        };
    }
    const pickActive = (dock: DockZone, currentActive: string | null): string | null => {
        const inDock = allDefs.filter((d) => d.dock === dock).sort((a, b) => a.order - b.order);
        if (inDock.length === 0) return null;
        const explicit = inDock.find((d) => d.active);
        if (explicit) return explicit.id;
        if (currentActive && _byId.has(currentActive)) return currentActive;
        return inDock[0].id;
    };

    const activeLeft = pickActive('left', store.activeLeftTab ?? null);
    const activeRight = pickActive('right', store.activeRightTab ?? null);

    // Sync isOpen on the chosen actives.
    for (const [dock, activeId] of [
        ['left', activeLeft],
        ['right', activeRight],
    ] as [DockZone, string | null][]) {
        if (activeId && panels[activeId]) {
            (panels[activeId] as { isOpen: boolean }).isOpen = true;
        }
    }

    liveStore.setState({
        panels: panels as never,
        activeLeftTab: (activeLeft ?? null) as never,
        activeRightTab: (activeRight ?? null) as never,
    });
};

/** Append a panel to the registered manifest at runtime. Used by code
 *  that lazily discovers panels — e.g. fractal-toy's formula registry
 *  auto-lifts each formula into a DDFS feature + a tab. The new panel's
 *  PanelState is inserted into the store. Does NOT change the active
 *  tab for its dock unless `def.active` is set and no other panel in
 *  that dock is currently active. */
export const addPanel = (def: PanelDefinition): void => {
    if (_byId.has(def.id)) {
        console.warn(`[PanelManifest] addPanel: "${def.id}" already registered — ignoring`);
        return;
    }
    _manifest = [..._manifest, def];
    _byId.set(def.id, def);

    const liveStore = peekLiveStore();
    if (!liveStore) {
        // Pre-boot registration (e.g. fractal-toy's formula registry
        // calls addPanel during registerFormula's module-load phase,
        // before the engine store has been instantiated). Calling
        // `useStore.getState()` here would materialise the store and
        // freeze the feature registry in the middle of the registration
        // sweep — the symptom is that camera/lighting features never
        // make it in and their shader uniforms are missing. The panel
        // is already in _byId; the next applyPanelManifest call (after
        // mount, when the store is genuinely live) sweeps _byId into
        // the store.
        return;
    }
    const store = liveStore.getState() as { panels?: Record<string, unknown>; activeLeftTab?: string | null; activeRightTab?: string | null };
    const currentActive = def.dock === 'left' ? store.activeLeftTab : store.activeRightTab;
    const shouldBecomeActive = def.active && !currentActive;

    liveStore.setState((s: any) => ({
        panels: {
            ...s.panels,
            [def.id]: {
                id: def.id,
                location: def.dock,
                order: def.order,
                isCore: def.isCore ?? true,
                floatable: def.floatable ?? true,
                isOpen: shouldBecomeActive,
            } as never,
        },
        ...(shouldBecomeActive
            ? def.dock === 'left'
                ? { activeLeftTab: def.id as never }
                : { activeRightTab: def.id as never }
            : {}),
    }));
};

/** What a `labelSuffixes` widget is rendered with: the row it sits on. */
export interface LabelSuffixProps {
    featureId: string;
    paramKey: string;
}
