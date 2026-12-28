/**
 * <FormulaPicker> — unified formula-selection UI.
 *
 * Variants:
 *   - popover : portal + anchored to a trigger DOMRect (replaces PortalDropdown).
 *               On mobile (coarse pointer / narrow viewport) the popover drops
 *               its trigger anchor and renders as a viewport-fitted sheet
 *               (inset + safe-area, dvh-sized) so it never overflows offscreen.
 *   - inline  : in-flow card (interlace secondary picker)
 *   - modal   : centered overlay with backdrop (New Scene wizard)
 *
 * Behaviour:
 *   - Pauses engine render loop on mount; restores prior state on unmount.
 *   - Two-action commit: most cards emit { action: 'select', id }. Workshop
 *     emits { action: 'launch', id: 'workshop' } — caller opens that modal
 *     without changing formula.
 *   - Sidebar categories + right-pane grid; search collapses sidebar.
 *   - Search bar hidden by default — typing a printable key opens it,
 *     or click the 🔍 icon next to the view toggle.
 *   - Body keyboard-focusable; arrow keys nav the grid from open.
 *   - Disabled ids grayed with tooltip via disabledReason().
 *   - Grid/List view toggle persisted to localStorage; List shrinks the
 *     popover width.
 *   - Hover preview floater renders alongside the popover (not over the grid).
 *
 * @see plans/formula-picker-design.md (locked spec)
 */

import React, {
    forwardRef, useCallback, useEffect, useImperativeHandle, useLayoutEffect,
    useMemo, useRef, useState,
} from 'react';
import { createPortal } from 'react-dom';
import { registry } from '../../engine/FractalRegistry';
import type { FormulaType } from '../../types';
import { CheckIcon, CloseIcon, CubeIcon, DiceIcon, NetworkIcon, CodeIcon } from '../../../components/Icons';
import { Modal, Z } from '../../../components/ui';
import { LazyThumbnail } from './LazyThumbnail';
import { useRenderPause } from '../../../hooks/useRenderPause';
import { safeLocalGet, safeLocalSet } from '../../../store/safeLocalStorage';
import { setKeyboardCaptured } from '../../../engine/plugins/Shortcuts';
import {
    NATIVE_CATEGORIES, FORMULA_TO_CATEGORY, DEFAULT_SPECIAL_ENTRIES,
    type SpecialEntry,
} from './pickerCategories';
import type { SceneGroup, SceneItem } from './sceneGroups';
import type { CatalogGroup, CatalogItem } from './catalogGroups';

// ─────────────────────────────────────────────────────────────────────────────
// Public API
// ─────────────────────────────────────────────────────────────────────────────

export type FormulaPickerCommit =
    | { action: 'select'; id: string }
    | { action: 'launch'; id: 'workshop' }
    /** A catalog card was picked. For frag/DEC the caller loads the source into
     *  the Workshop editor (not a registered formula); for mb3d the caller loads
     *  the bundled weave scene live. `id` is the catalog id; `source` routes. */
    | { action: 'catalog'; id: string; source: 'frag' | 'dec' | 'mb3d' };

/** Footer content. A plain node, or a render fn receiving the active sidebar
 *  category id — so callers can show category-contextual actions (e.g. an
 *  "Import .m3p" button only while the Mandelbulb3D catalog group is active). */
export type FooterSlot = React.ReactNode | ((activeCatId: string | null) => React.ReactNode);

export interface FormulaPickerProps {
    variant: 'popover' | 'inline' | 'modal';

    /** Anchor rect for popover variant. Ignored otherwise. */
    anchorRect?: DOMRect;

    /** Currently-selected id (for highlight). */
    value?: string;

    onCommit: (commit: FormulaPickerCommit) => void;
    onClose?: () => void;

    /** Special entries shown in sidebar. Default ['modular', 'workshop'].
     *  Pass [] to hide both (e.g. interlace secondary). */
    specialEntries?: SpecialEntry[];

    /** Compat-aware disabled ids. Grayed in the grid with disabledReason tooltip. */
    disabledIds?: Set<string>;
    disabledReason?: (id: string) => string | undefined;

    /** Force the search bar visible on mount (otherwise hidden until typed
     *  or the 🔍 icon is clicked). */
    autoFocusSearch?: boolean;
    defaultView?: 'grid' | 'list';
    showHoverPreview?: boolean;

    /** Caller-driven extra groups (Scenes — curated gallery / my submissions).
     *  Each group appears in the sidebar's "Scenes" section. Clicking an
     *  item fires its `onSelect`; the picker closes itself afterwards.
     *  When omitted, the Scenes section is hidden entirely. */
    extraGroups?: SceneGroup[];

    /** Catalog (frag/DEC) groups. Each renders as a sidebar entry; clicking a
     *  card emits onCommit({action:'catalog', ...}). Main picker passes the two
     *  flat sections (Fragmentarium, DEC); the Workshop browser passes
     *  per-category/folder groups. When omitted, no catalog section appears. */
    catalogGroups?: CatalogGroup[];

    /** Show native formula categories + the Custom group. Default true. Pass
     *  false for a catalog-only picker (the Workshop browser). */
    showNativeFormulas?: boolean;

    /** Enable the in-picker fuzzy search (over native formulas). Default true.
     *  Pass false for the catalog-only Workshop browser, which has its own
     *  catalog search row (the picker's search only covers registered natives). */
    enableSearch?: boolean;

    /** External source links shown centered + underlined in the header (e.g. the
     *  Fragmentarium Examples repo, the Distance Estimator Compendium). */
    headerLinks?: Array<{ label: string; href: string }>;

    headerSlot?: React.ReactNode;
    footerSlot?: FooterSlot;
}

export interface FormulaPickerRef {
    focusSearch: () => void;
    selectRandom: () => void;
}

const VIEW_MODE_LS_KEY = 'gmt.formulaPicker.viewMode';

// ─────────────────────────────────────────────────────────────────────────────
// Internal model
// ─────────────────────────────────────────────────────────────────────────────

interface NativeCat { kind: 'native';  id: string; name: string; items: string[]; }
interface SpecialCat { kind: 'special'; id: string; /* 'modular' | 'workshop' */ }
interface CustomCat { kind: 'custom'; id: 'custom'; name: string; items: string[]; }
interface SceneGroupCat {
    kind: 'scene-group';
    id: string;
    name: string;
    group: SceneGroup;
}
interface CatalogCat {
    kind: 'catalog';
    id: string;
    name: string;
    sectionLabel?: string;
    items: CatalogItem[];
}
type Cat = NativeCat | SpecialCat | CustomCat | SceneGroupCat | CatalogCat;

// ─────────────────────────────────────────────────────────────────────────────
// Component
// ─────────────────────────────────────────────────────────────────────────────

export const FormulaPicker = forwardRef<FormulaPickerRef, FormulaPickerProps>(
    function FormulaPicker(props, ref) {
        const {
            variant,
            anchorRect,
            value,
            onCommit,
            onClose,
            specialEntries = DEFAULT_SPECIAL_ENTRIES,
            disabledIds,
            disabledReason,
            autoFocusSearch = false,
            defaultView = 'grid',
            showHoverPreview = true,
            extraGroups,
            catalogGroups,
            showNativeFormulas = true,
            enableSearch = true,
            headerLinks,
            headerSlot,
            footerSlot,
        } = props;

        useRenderPause(true);

        // ── View mode (Grid / List) ───────────────────────────────────────────
        const [viewMode, setViewMode] = useState<'grid' | 'list'>(() => {
            try {
                const stored = safeLocalGet(VIEW_MODE_LS_KEY);
                if (stored === 'grid' || stored === 'list') return stored;
            } catch { /* ignore */ }
            return defaultView;
        });
        const updateViewMode = useCallback((next: 'grid' | 'list') => {
            setViewMode(next);
            safeLocalSet(VIEW_MODE_LS_KEY, next);
        }, []);

        // ── Search visibility + query ────────────────────────────────────────
        const [searchVisible, setSearchVisible] = useState(autoFocusSearch && enableSearch);
        const [query, setQuery] = useState('');
        const searchRef = useRef<HTMLInputElement>(null);

        useEffect(() => {
            if (searchVisible) {
                // Defer so popover layout settles first.
                const id = window.setTimeout(() => searchRef.current?.focus(), 0);
                return () => window.clearTimeout(id);
            }
        }, [searchVisible]);

        const searching = query.trim().length > 0;

        // ── Build category model ─────────────────────────────────────────────
        const cats: Cat[] = useMemo(() => {
            const allDefs = registry.getAll();
            const knownIds = new Set(allDefs.map(d => d.id));
            const result: Cat[] = [];

            // Native (in design order). Suppressed in catalog-only mode.
            if (showNativeFormulas) {
                for (const cat of NATIVE_CATEGORIES) {
                    const items = cat.items.filter(id => knownIds.has(id));
                    if (items.length > 0) {
                        result.push({ kind: 'native', id: cat.id, name: cat.name, items });
                    }
                }
            }

            // Special launchers.
            for (const s of specialEntries) result.push({ kind: 'special', id: s });

            // Catalog (frag/DEC) — caller-driven via `catalogGroups`. Rendered
            // right under the special launchers (e.g. "Fragmentarium" + "DEC"
            // beneath Workshop in the main picker).
            if (catalogGroups) {
                for (const g of catalogGroups) {
                    result.push({ kind: 'catalog', id: g.id, name: g.name, sectionLabel: g.sectionLabel, items: g.items });
                }
            }

            // Scenes — caller-driven via `extraGroups`. Each group gets a
            // sidebar entry under the "Scenes" section. Section is hidden
            // when the caller didn't pass any.
            if (extraGroups) {
                for (const g of extraGroups) {
                    result.push({ kind: 'scene-group', id: g.id, name: g.name, group: g });
                }
            }

            // Custom: registered formulas with importSource OR formulas not
            // classified in NATIVE_CATEGORIES. Hidden when empty or in
            // catalog-only mode.
            if (showNativeFormulas) {
                const customs: string[] = [];
                for (const def of allDefs) {
                    if (def.id === 'Modular' || def.weaveBlock) continue;
                    if (def.importSource) customs.push(def.id);
                    else if (!FORMULA_TO_CATEGORY.has(def.id)) customs.push(def.id);
                }
                if (customs.length > 0) {
                    result.push({
                        kind: 'custom', id: 'custom',
                        name: `Custom (${customs.length} imported)`,
                        items: customs,
                    });
                }
            }
            return result;
        }, [specialEntries, extraGroups, catalogGroups, showNativeFormulas]);

        const firstBrowsable = useMemo(() => {
            const c = cats.find(c => c.kind === 'native' || c.kind === 'custom' || c.kind === 'catalog');
            return c ? c.id : null;
        }, [cats]);

        const initialCat = useMemo(() => {
            if (value && FORMULA_TO_CATEGORY.has(value)) return FORMULA_TO_CATEGORY.get(value)!;
            return firstBrowsable;
        }, [value, firstBrowsable]);

        const [activeCat, setActiveCat] = useState<string | null>(initialCat);

        // ── Flattened catalog items (deduped) for search ─────────────────────
        const catalogItems: CatalogItem[] = useMemo(() => {
            if (!catalogGroups) return [];
            const seen = new Set<string>();
            const out: CatalogItem[] = [];
            for (const g of catalogGroups) {
                for (const it of g.items) {
                    if (!seen.has(it.id)) { seen.add(it.id); out.push(it); }
                }
            }
            return out;
        }, [catalogGroups]);

        // ── Search results ───────────────────────────────────────────────────
        const searchResults: string[] = useMemo(() => {
            if (!searching || !showNativeFormulas) return [];
            const q = query.trim().toLowerCase();
            const allDefs = registry.getAll();
            const scored: Array<{ id: string; score: number }> = [];
            for (const def of allDefs) {
                if (def.id === 'Modular' || def.weaveBlock) continue;
                const name = def.name.toLowerCase();
                const idLow = def.id.toLowerCase();
                const cat = FORMULA_TO_CATEGORY.get(def.id) ?? '';
                const desc = (def.description ?? '').toLowerCase();
                let score = 0;
                if (name.startsWith(q)) score += 100;
                else if (name.includes(q)) score += 60;
                if (idLow.includes(q)) score += 40;
                if (desc.includes(q)) score += 25;
                if (cat.includes(q)) score += 10;
                if (score > 0) scored.push({ id: def.id, score });
            }
            scored.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
            return scored.map(s => s.id);
        }, [searching, query, showNativeFormulas]);

        // Catalog (frag/DEC) search hits — scored over the flattened catalog
        // items so the picker's search finds importable formulas too. Mouse-
        // driven (rendered as a thumbnail section beneath the native matches).
        const catalogSearchHits: CatalogItem[] = useMemo(() => {
            if (!searching || catalogItems.length === 0) return [];
            const q = query.trim().toLowerCase();
            const scored: Array<{ it: CatalogItem; score: number }> = [];
            for (const it of catalogItems) {
                const name = it.name.toLowerCase();
                const idLow = it.id.toLowerCase();
                const cat = (it.category ?? '').toLowerCase();
                const artist = (it.artist ?? '').toLowerCase();
                let score = 0;
                if (name.startsWith(q)) score += 100;
                else if (name.includes(q)) score += 60;
                if (idLow.includes(q)) score += 30;
                if (cat.includes(q)) score += 15;
                if (artist.includes(q)) score += 10;
                if (score > 0) scored.push({ it, score });
            }
            scored.sort((a, b) => b.score - a.score || a.it.name.localeCompare(b.it.name));
            return scored.slice(0, 80).map(s => s.it);
        }, [searching, query, catalogItems]);

        // ── Active pane items ────────────────────────────────────────────────
        const paneItems: string[] = useMemo(() => {
            if (searching) return searchResults;
            const c = cats.find(c => c.id === activeCat);
            if (!c) return [];
            if (c.kind === 'native' || c.kind === 'custom') return c.items;
            return [];
        }, [searching, searchResults, cats, activeCat]);

        const activeCatObj = useMemo(
            () => cats.find(c => c.id === activeCat),
            [cats, activeCat],
        );
        const isSpecialActive = !searching && activeCatObj?.kind === 'special';
        const isSceneGroupActive = !searching && activeCatObj?.kind === 'scene-group';
        const isCatalogActive = !searching && activeCatObj?.kind === 'catalog';

        // ── Focus / hover ────────────────────────────────────────────────────
        // Two focus areas track which pane the arrow keys drive: 'grid' is
        // the item list (default), 'sidebar' is the category list. ArrowLeft
        // from the grid's leftmost column (or from list mode) crosses into
        // 'sidebar'; ArrowRight/Enter on a non-special category crosses back.
        const [focusArea, setFocusArea] = useState<'sidebar' | 'grid'>('grid');
        const [focusedCatIndex, setFocusedCatIndex] = useState<number>(0);
        const [focusedIndex, setFocusedIndex] = useState<number>(-1);
        const [hoveredId, setHoveredId] = useState<string | null>(null);

        const bodyRef = useRef<HTMLDivElement>(null);
        const gridContainerRef = useRef<HTMLDivElement>(null);
        const cardRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
        const sidebarRowRefs = useRef<Map<string, HTMLButtonElement>>(new Map());

        // Keep focusedCatIndex in sync with whichever cat is currently active
        // (e.g. when the user clicks a sidebar row with the mouse).
        useEffect(() => {
            const i = cats.findIndex(c => c.id === activeCat);
            if (i >= 0) setFocusedCatIndex(i);
        }, [activeCat, cats]);

        // Keep a valid category selected. A catalog-only picker (Workshop
        // browse) can mount before the catalog loads — cats is empty and the
        // initial activeCat stays null; once the groups arrive, fall back to the
        // first browsable category instead of showing an empty pane.
        useEffect(() => {
            if (activeCat && cats.some(c => c.id === activeCat)) return;
            if (firstBrowsable) setActiveCat(firstBrowsable);
        }, [activeCat, cats, firstBrowsable]);

        // Searching hides the sidebar entirely — force focus back into grid
        // (the flat search results list) so arrows nav the matches.
        useEffect(() => {
            if (searching && focusArea === 'sidebar') setFocusArea('grid');
        }, [searching, focusArea]);

        // Scroll focused sidebar row into view.
        useEffect(() => {
            if (focusArea !== 'sidebar') return;
            const c = cats[focusedCatIndex];
            const el = c ? sidebarRowRefs.current.get(c.id) : null;
            el?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        }, [focusArea, focusedCatIndex, cats]);

        // Body takes focus on mount so arrow keys work immediately.
        useEffect(() => {
            const id = window.setTimeout(() => bodyRef.current?.focus(), 0);
            return () => window.clearTimeout(id);
        }, []);

        // Grid column count — sized once per resize via ResizeObserver
        // instead of querying computed style on every arrow keypress
        // (forced reflow + Tailwind class coupling).
        const gridColsRef = useRef(1);
        useLayoutEffect(() => {
            const el = gridContainerRef.current;
            if (!el) { gridColsRef.current = 1; return; }
            const measure = () => {
                const grid = el.querySelector('.grid') as HTMLElement | null;
                if (!grid) { gridColsRef.current = 1; return; }
                const tmpl = window.getComputedStyle(grid).gridTemplateColumns;
                gridColsRef.current = Math.max(1, tmpl.split(' ').filter(Boolean).length);
            };
            measure();
            const ro = new ResizeObserver(measure);
            ro.observe(el);
            return () => ro.disconnect();
        }, [viewMode, searching, activeCat]);

        // ── Focused-index reset — content-keyed only ─────────────────────────
        // Recompute when the visible items CONTENT changes (id list, not just
        // the disabledIds reference). This was the cause of the scroll-jump +
        // arrow-nav regression: depending on the useCallback'd `isDisabled`
        // reran the effect on every parent re-render, snapping focus back to
        // the value's index and re-firing scrollIntoView.
        const itemsSignature = useMemo(() => paneItems.join('|'), [paneItems]);
        useEffect(() => {
            if (paneItems.length === 0) { setFocusedIndex(-1); return; }
            const has = (id: string) => paneItems.includes(id) && !disabledIds?.has(id);
            if (value && has(value)) {
                setFocusedIndex(paneItems.indexOf(value));
            } else {
                const i = paneItems.findIndex(id => !disabledIds?.has(id));
                setFocusedIndex(i);
            }
            // disabledIds intentionally NOT a dep — see comment above.
            // eslint-disable-next-line react-hooks/exhaustive-deps
        }, [itemsSignature, value]);

        // Scroll focused card into view — only when focusedIndex changes,
        // NOT when paneItems re-references.
        useEffect(() => {
            if (focusedIndex < 0) return;
            const id = paneItems[focusedIndex];
            const el = id ? cardRefs.current.get(id) : null;
            el?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
            // eslint-disable-next-line react-hooks/exhaustive-deps
        }, [focusedIndex]);

        // ── Step focused index, skipping disabled ────────────────────────────
        const stepIndex = useCallback((start: number, dir: 1 | -1): number => {
            const n = paneItems.length;
            if (n === 0) return -1;
            let i = start;
            for (let k = 0; k < n; k++) {
                i = (i + dir + n) % n;
                if (!disabledIds?.has(paneItems[i])) return i;
            }
            return -1;
        }, [paneItems, disabledIds]);

        const commitId = useCallback((id: string) => {
            if (disabledIds?.has(id)) return;
            if (id === 'workshop') {
                onCommit({ action: 'launch', id: 'workshop' });
                return;
            }
            const realId = id === 'modular' ? 'Modular' : id;
            onCommit({ action: 'select', id: realId });
        }, [onCommit, disabledIds]);

        // Catalog (frag/DEC) pick — not a registered formula, so it commits as
        // its own action. The caller loads the source into the Workshop editor.
        const commitCatalog = useCallback((item: CatalogItem) => {
            onCommit({ action: 'catalog', id: item.id, source: item.source });
        }, [onCommit]);

        // ── Key handler ──────────────────────────────────────────────────────
        const openSearchWithChar = useCallback((ch: string) => {
            setSearchVisible(true);
            setQuery(prev => prev + ch);
        }, []);

        // Native (not React) keydown handler — attached directly to the body
        // element below. The popover/modal variants portal to document.body,
        // OUTSIDE React's #root delegation container, so a React onKeyDown prop
        // never fires for them (breaks nav + type-to-search). A native listener
        // on the body fires for every variant.
        // NOTE: app shortcuts are suppressed by setKeyboardCaptured (the
        // controller runs capture-phase per ADR-0060, so content stopPropagation
        // cannot block it) — see the focus-capture effect below, not here.
        const onKeyDown = useCallback((e: KeyboardEvent) => {
            const target = e.target as HTMLElement;
            const inSearchInput = target.tagName === 'INPUT';

            // ── Escape (uniform across panes) ─────────────────────────────
            if (e.key === 'Escape') {
                e.preventDefault();
                if (searchVisible && query.length > 0) {
                    setQuery('');
                    return;
                }
                if (searchVisible) {
                    setSearchVisible(false);
                    bodyRef.current?.focus();
                    return;
                }
                onClose?.();
                return;
            }

            // ── Sidebar focus ─────────────────────────────────────────────
            if (focusArea === 'sidebar' && !searching) {
                const n = cats.length;

                if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    if (n === 0) return;
                    const next = Math.min(focusedCatIndex + 1, n - 1);
                    setFocusedCatIndex(next);
                    setActiveCat(cats[next].id);
                    return;
                }
                if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    if (n === 0) return;
                    const next = Math.max(focusedCatIndex - 1, 0);
                    setFocusedCatIndex(next);
                    setActiveCat(cats[next].id);
                    return;
                }
                if (e.key === 'ArrowRight' || e.key === 'Enter') {
                    e.preventDefault();
                    const c = cats[focusedCatIndex];
                    if (c?.kind === 'special') {
                        // Right/Enter on a launcher commits it.
                        commitId(c.id);
                        return;
                    }
                    setFocusArea('grid');
                    return;
                }
                if (e.key === 'ArrowLeft') {
                    e.preventDefault();
                    return; // already at the leftmost surface
                }

                // Printable key — auto-open search even when in sidebar.
                if (
                    enableSearch
                    && !inSearchInput
                    && e.key.length === 1
                    && !e.ctrlKey && !e.metaKey && !e.altKey
                ) {
                    e.preventDefault();
                    setFocusArea('grid');     // search results live in the grid pane
                    openSearchWithChar(e.key);
                }
                return;
            }

            // ── Grid focus ────────────────────────────────────────────────
            if (e.key === 'Enter') {
                if (isSpecialActive && activeCatObj?.kind === 'special') {
                    e.preventDefault();
                    commitId(activeCatObj.id);
                    return;
                }
                if (focusedIndex >= 0 && focusedIndex < paneItems.length) {
                    e.preventDefault();
                    commitId(paneItems[focusedIndex]);
                }
                return;
            }

            const isList = viewMode === 'list';
            const cols = isList ? 1 : gridColsRef.current;

            if (e.key === 'ArrowDown') {
                e.preventDefault();
                if (paneItems.length === 0) return;
                if (focusedIndex < 0) setFocusedIndex(stepIndex(-1, 1));
                else setFocusedIndex(stepIndex(focusedIndex + cols - 1, 1));
                return;
            }
            if (e.key === 'ArrowUp') {
                e.preventDefault();
                if (paneItems.length === 0) return;
                if (focusedIndex < 0) setFocusedIndex(stepIndex(0, -1));
                else setFocusedIndex(stepIndex(focusedIndex - cols + 1, -1));
                return;
            }
            if (e.key === 'ArrowRight') {
                e.preventDefault();
                if (paneItems.length === 0) return;
                setFocusedIndex(stepIndex(focusedIndex, 1));
                return;
            }
            if (e.key === 'ArrowLeft') {
                e.preventDefault();
                // ArrowLeft escapes to the sidebar when there's nowhere
                // further left in the grid (leftmost column or list mode).
                // Disabled while searching — the sidebar is hidden then.
                const atLeftmost =
                    paneItems.length === 0
                    || isList
                    || (focusedIndex >= 0 && focusedIndex % cols === 0)
                    || focusedIndex < 0;
                if (atLeftmost && !searching) {
                    const i = cats.findIndex(c => c.id === activeCat);
                    setFocusedCatIndex(i >= 0 ? i : 0);
                    setFocusArea('sidebar');
                    return;
                }
                if (paneItems.length === 0) return;
                setFocusedIndex(stepIndex(focusedIndex, -1));
                return;
            }

            // Printable key — auto-open search and feed the char in.
            if (
                enableSearch
                && !inSearchInput
                && e.key.length === 1
                && !e.ctrlKey && !e.metaKey && !e.altKey
            ) {
                e.preventDefault();
                openSearchWithChar(e.key);
            }
        }, [
            searchVisible, query, onClose, focusArea, cats, focusedCatIndex,
            isSpecialActive, activeCatObj, focusedIndex, paneItems, viewMode,
            searching, activeCat, stepIndex, commitId, openSearchWithChar,
            enableSearch,
        ]);

        // Attach the key handler natively to the body (see onKeyDown note).
        useEffect(() => {
            const el = bodyRef.current;
            if (!el) return;
            el.addEventListener('keydown', onKeyDown);
            return () => el.removeEventListener('keydown', onKeyDown);
        }, [onKeyDown]);

        // While the picker has focus, tell the global shortcuts controller to
        // let single keys (letters/numbers) through to the picker rather than
        // firing app shortcuts. The controller runs in the capture phase, so
        // content stopPropagation can't intercept it (ADR-0060) — this opt-in
        // flag is the supported path. Focus-scoped so the inline variant
        // (embedded in panels) only captures while actually focused.
        useEffect(() => {
            const el = bodyRef.current;
            if (!el) return;
            let captured = false;
            const capture = () => { if (!captured) { captured = true; setKeyboardCaptured(true); } };
            const release = () => { if (captured) { captured = false; setKeyboardCaptured(false); } };
            const onFocusOut = (e: FocusEvent) => {
                const next = e.relatedTarget as Node | null;
                if (!next || !el.contains(next)) release();
            };
            el.addEventListener('focusin', capture);
            el.addEventListener('focusout', onFocusOut);
            if (el.contains(document.activeElement)) capture();
            return () => {
                el.removeEventListener('focusin', capture);
                el.removeEventListener('focusout', onFocusOut);
                release();
            };
        }, []);

        // ── Random pick ──────────────────────────────────────────────────────
        // Pool is every registered formula except the Modular graph-editor
        // entry, the weave blocks and anything the caller disabled. Drawn from the registry
        // (not the current pane) so the dice can surface formulas from
        // categories the user isn't currently viewing.
        const pickRandom = useCallback(() => {
            const pool: string[] = [];
            for (const def of registry.getAll()) {
                if (def.id === 'Modular' || def.weaveBlock) continue;
                if (disabledIds?.has(def.id)) continue;
                pool.push(def.id);
            }
            if (pool.length === 0) return;
            const pick = pool[Math.floor(Math.random() * pool.length)];
            // Switch to the cat containing the pick so the card is visible
            // after commit. Matters for the wizard variant where the picker
            // stays open — the existing focusedIndex / scrollIntoView
            // effects then chain off the updated `value` prop to scroll the
            // card into view. No-op when the cat is already active.
            const containing = cats.find(
                c => (c.kind === 'native' || c.kind === 'custom') && c.items.includes(pick),
            );
            if (containing && containing.id !== activeCat) {
                setActiveCat(containing.id);
                setQuery('');
            }
            commitId(pick);
        }, [disabledIds, commitId, cats, activeCat]);

        // ── Imperative ref ───────────────────────────────────────────────────
        useImperativeHandle(ref, () => ({
            focusSearch: () => { setSearchVisible(true); searchRef.current?.focus(); },
            selectRandom: pickRandom,
        }), [pickRandom]);

        // ── Body ─────────────────────────────────────────────────────────────
        const body = (
            <PickerBody
                bodyRef={bodyRef}
                cats={cats}
                activeCat={activeCat}
                focusArea={focusArea}
                focusedCatIndex={focusedCatIndex}
                sidebarRowRefs={sidebarRowRefs}
                onActivateCat={(id) => {
                    setActiveCat(id);
                    setQuery('');
                    // Mouse click on a sidebar row — return focus to the
                    // grid pane so subsequent arrows nav items.
                    setFocusArea('grid');
                }}
                onCommitSpecial={commitId}
                onCommitSceneItem={(item) => {
                    // Fire-and-forget — caller's onSelect handles fetch +
                    // loadScene. Picker closes immediately so the user sees
                    // the new scene appear as soon as it lands. onSelect is
                    // async, so catch the rejection on the promise (a bare
                    // try/catch around `void` would miss it and leave an
                    // unhandled rejection).
                    Promise.resolve(item.onSelect()).catch((err) => {
                        console.warn('[FormulaPicker] scene onSelect failed:', err);
                    });
                    onClose?.();
                }}
                onCommitCatalogItem={commitCatalog}
                catalogSearchHits={catalogSearchHits}
                paneItems={paneItems}
                isSpecialActive={!!isSpecialActive}
                isSceneGroupActive={!!isSceneGroupActive}
                isCatalogActive={!!isCatalogActive}
                activeCatObj={activeCatObj ?? null}
                viewMode={viewMode}
                onViewMode={updateViewMode}
                onPickRandom={pickRandom}
                enableSearch={enableSearch}
                searchVisible={searchVisible}
                onToggleSearch={() => {
                    setSearchVisible(v => {
                        const next = !v;
                        if (!next) setQuery('');
                        return next;
                    });
                }}
                searching={searching}
                query={query}
                onQuery={setQuery}
                onClearQuery={() => setQuery('')}
                searchRef={searchRef}
                value={value}
                disabledIds={disabledIds}
                disabledReason={disabledReason}
                focusedIndex={focusedIndex}
                onHoverIndex={setFocusedIndex}
                hoveredId={hoveredId}
                onHover={(id) => setHoveredId(id)}
                onCommitItem={commitId}
                gridContainerRef={gridContainerRef}
                cardRefs={cardRefs}
                headerLinks={headerLinks}
                headerSlot={headerSlot}
                footerSlot={footerSlot}
                onClose={variant === 'popover' && isSheet() ? onClose : undefined}
                // hover preview rendering is handled by the variant shell
                // for popover; inline/modal keep it inline (or off).
                showInlineHoverPreview={showHoverPreview && variant === 'modal'}
            />
        );

        if (variant === 'popover') {
            return (
                <PopoverShell
                    anchorRect={anchorRect}
                    onClose={onClose}
                    viewMode={viewMode}
                    hoveredId={hoveredId}
                    showHoverPreview={showHoverPreview}
                >
                    {body}
                </PopoverShell>
            );
        }
        if (variant === 'modal') {
            return <ModalShell onClose={onClose}>{body}</ModalShell>;
        }
        return <InlineShell>{body}</InlineShell>;
    },
);

// ─────────────────────────────────────────────────────────────────────────────
// Shells
// ─────────────────────────────────────────────────────────────────────────────

/** On a phone the popover is a sheet that fills the screen, so it has a Close button of its own: there is
 *  next to nothing outside it to tap. */
const isSheet = (): boolean =>
    (window.matchMedia?.('(pointer: coarse)').matches ?? false) || window.innerWidth < 768;

function PopoverShell({
    anchorRect, onClose, viewMode, hoveredId, showHoverPreview, children,
}: {
    anchorRect?: DOMRect;
    onClose?: () => void;
    viewMode: 'grid' | 'list';
    hoveredId: string | null;
    showHoverPreview: boolean;
    children: React.ReactNode;
}) {
    const [boxStyle, setBoxStyle] = useState<React.CSSProperties>({ opacity: 0, pointerEvents: 'none' });
    const [previewStyle, setPreviewStyle] = useState<React.CSSProperties | null>(null);

    useLayoutEffect(() => {
        if (!anchorRect) return;
        const winH = window.innerHeight;
        const winW = window.innerWidth;
        const padding = 12;

        // Mobile: an anchored popover with a forced min-height overflows a
        // small viewport — it renders partially offscreen (unreachable) and
        // its size is uncontrolled. Present a viewport-fitted sheet instead:
        // inset by `padding` + safe-area insets, sized with dvh/vw so it tracks
        // address-bar / keyboard viewport changes and never overflows. Not
        // anchored to the trigger.
        if (isSheet()) {
            setBoxStyle({
                position: 'fixed',
                left:   `calc(${padding}px + env(safe-area-inset-left))`,
                top:    `calc(${padding}px + env(safe-area-inset-top))`,
                width:  `calc(100vw - ${padding * 2}px - env(safe-area-inset-left) - env(safe-area-inset-right))`,
                height: `calc(100dvh - ${padding * 2}px - env(safe-area-inset-top) - env(safe-area-inset-bottom))`,
                zIndex: 9999,
                opacity: 1,
                pointerEvents: 'auto',
            });
            setPreviewStyle(null);   // no hover preview on touch
            return;
        }

        const isList = viewMode === 'list';
        const width = Math.min(isList ? 380 : 640, winW - padding * 2);

        let left = anchorRect.left;
        if (left + width > winW - padding) left = winW - width - padding;
        left = Math.max(padding, left);

        const spaceBelow = winH - anchorRect.bottom;
        const spaceAbove = anchorRect.top;
        const shouldFlip = spaceBelow < 380 && spaceAbove > spaceBelow;
        const availableH = shouldFlip ? spaceAbove - padding : spaceBelow - padding;
        const height = Math.min(560, Math.max(280, availableH));

        const base: React.CSSProperties = {
            position: 'fixed',
            left: `${left}px`,
            width: `${width}px`,
            height: `${height}px`,
            maxWidth: `calc(100vw - ${padding * 2}px)`,
            zIndex: 9999,
            opacity: 1,
            pointerEvents: 'auto',
        };
        const vert: React.CSSProperties = shouldFlip
            ? { bottom: `${winH - anchorRect.top + 4}px`, top: 'auto' }
            : { top: `${anchorRect.bottom + 4}px`, bottom: 'auto' };
        setBoxStyle({ ...base, ...vert });

        // Preview floater positioning — render alongside the popover so it
        // doesn't obscure the grid. Right side preferred; left if right is
        // tight. Hidden if neither side has room (small viewports).
        const previewW = 272;          // 256 image + borders + padding
        const previewH = 272;
        const gap = 10;
        const spaceRight = winW - (left + width) - padding;
        const spaceLeft = left - padding;

        const previewBase: React.CSSProperties = {
            position: 'fixed',
            width: `${previewW}px`,
            height: `${previewH}px`,
            zIndex: 10000,
            pointerEvents: 'none',
        };

        // Vertical pin: top of preview aligned with top of popover, but
        // clamp so the preview stays inside the viewport.
        const popoverTop = shouldFlip ? (anchorRect.top - height - 4) : (anchorRect.bottom + 4);
        const previewTop = Math.max(padding, Math.min(popoverTop, winH - previewH - padding));

        if (spaceRight >= previewW + gap) {
            setPreviewStyle({
                ...previewBase,
                left: `${left + width + gap}px`,
                top: `${previewTop}px`,
            });
        } else if (spaceLeft >= previewW + gap) {
            setPreviewStyle({
                ...previewBase,
                left: `${left - previewW - gap}px`,
                top: `${previewTop}px`,
            });
        } else {
            setPreviewStyle(null);   // hide on narrow viewports
        }
    }, [anchorRect, viewMode]);

    useEffect(() => {
        const handleDown = (e: MouseEvent) => {
            const target = e.target as HTMLElement;
            if (target.closest('.formula-picker-shell')) return;
            onClose?.();
        };
        const handleResize = () => {
            // On mobile the picker is a viewport-fitted sheet (not anchored),
            // and the on-screen keyboard / address-bar collapse both fire
            // resize — closing then would dismiss the picker the instant the
            // search field focuses. The sheet re-fits via CSS (dvh), so only
            // close on desktop, where a resize moves the anchored trigger.
            if (!isSheet()) onClose?.();
        };
        window.addEventListener('mousedown', handleDown, true);
        window.addEventListener('resize', handleResize);
        return () => {
            window.removeEventListener('mousedown', handleDown, true);
            window.removeEventListener('resize', handleResize);
        };
    }, [onClose]);

    return createPortal(
        <>
            <div style={boxStyle}>
                <div className="formula-picker-shell h-full w-full bg-surface border border-line/10 rounded-lg shadow-[0_10px_40px_rgba(0,0,0,0.8)] overflow-hidden flex flex-col animate-fade-in-down">
                    {children}
                </div>
            </div>
            {showHoverPreview && hoveredId && hoveredId !== 'Modular' && previewStyle && (
                <div style={previewStyle}>
                    <HoverPreviewCard id={hoveredId} />
                </div>
            )}
        </>,
        document.body,
    );
}

function ModalShell({ onClose, children }: { onClose?: () => void; children: React.ReactNode }) {
    // Modal owns the portal, scope-aware Escape, backdrop click-to-close, and
    // stacking (Z.modal — the documented tier for FormulaPicker, replacing the
    // old ad-hoc z-[9998]).
    return (
        <Modal onClose={() => onClose?.()} z={Z.modal} dismissOnBackdrop backdropClassName="bg-black/60 backdrop-blur-sm">
            <div
                className="formula-picker-shell bg-surface border border-line/10 rounded-lg shadow-[0_20px_60px_rgba(0,0,0,0.9)] overflow-hidden flex flex-col"
                style={{ width: 'min(760px, 100%)', height: 'min(640px, 100%)' }}
            >
                {children}
            </div>
        </Modal>
    );
}

/** True when `el` is a vertical scroll container with content to scroll. */
function isScrollableY(el: HTMLElement): boolean {
    const oy = getComputedStyle(el).overflowY;
    return (oy === 'auto' || oy === 'scroll') && el.scrollHeight > el.clientHeight + 1;
}

/** Inline shell — the fixed-height picker embedded inside other scrollable
 *  surfaces (currently only the New Scene wizard's scrolling modal body).
 *
 *  The grid + sidebar scroll internally at 400px. Chrome "latches" a wheel
 *  gesture to whichever scroller it started on, so once you scroll the formula
 *  list it keeps eating wheel deltas even at the list's end instead of handing
 *  off to the modal. This native (non-passive) wheel listener forwards the
 *  residual delta to the nearest scrollable ancestor once the inner scroller
 *  is at its boundary, so scrolling "passes through" to the modal as expected.
 *  Native listener (not React onWheel) because React 18 registers wheel
 *  passively at the root, which would no-op preventDefault. */
function InlineShell({ children }: { children: React.ReactNode }) {
    const rootRef = useRef<HTMLDivElement>(null);
    useEffect(() => {
        const root = rootRef.current;
        if (!root) return;
        const onWheel = (e: WheelEvent) => {
            const dy = e.deltaY;
            if (!dy) return;
            // Walk from the event target up to the inner scroller (if any).
            let inner: HTMLElement | null = e.target as HTMLElement;
            while (inner && inner !== root && !isScrollableY(inner)) inner = inner.parentElement;
            if (inner && inner !== root && isScrollableY(inner)) {
                const atTop = inner.scrollTop <= 0;
                const atBottom = inner.scrollTop + inner.clientHeight >= inner.scrollHeight - 1;
                if ((dy > 0 && !atBottom) || (dy < 0 && !atTop)) return; // inner can still scroll
            }
            // At a boundary (or no inner scroller) → forward to the surrounding
            // scrollable surface instead of letting the gesture latch here.
            let outer = root.parentElement;
            while (outer && !isScrollableY(outer)) outer = outer.parentElement;
            if (outer) {
                outer.scrollTop += dy;
                e.preventDefault();
            }
        };
        root.addEventListener('wheel', onWheel, { passive: false });
        return () => root.removeEventListener('wheel', onWheel);
    }, []);
    return (
        <div ref={rootRef} className="formula-picker-shell bg-surface border border-line/10 rounded-lg overflow-hidden flex flex-col h-[400px] w-full">
            {children}
        </div>
    );
}

// ─────────────────────────────────────────────────────────────────────────────
// Body — header / search / sidebar / grid / footer
// ─────────────────────────────────────────────────────────────────────────────

interface PickerBodyProps {
    /** Shows a Close button (isSheet). */
    onClose?: () => void;
    bodyRef: React.RefObject<HTMLDivElement>;
    cats: Cat[];
    activeCat: string | null;
    activeCatObj: Cat | null;
    focusArea: 'sidebar' | 'grid';
    focusedCatIndex: number;
    sidebarRowRefs: React.MutableRefObject<Map<string, HTMLButtonElement>>;
    onActivateCat: (id: string) => void;
    onCommitSpecial: (id: string) => void;
    onCommitSceneItem: (item: SceneItem) => void;
    onCommitCatalogItem: (item: CatalogItem) => void;
    catalogSearchHits: CatalogItem[];
    paneItems: string[];
    isSpecialActive: boolean;
    isSceneGroupActive: boolean;
    isCatalogActive: boolean;
    viewMode: 'grid' | 'list';
    onViewMode: (v: 'grid' | 'list') => void;
    onPickRandom: () => void;
    enableSearch: boolean;
    searchVisible: boolean;
    onToggleSearch: () => void;
    searching: boolean;
    query: string;
    onQuery: (q: string) => void;
    onClearQuery: () => void;
    searchRef: React.RefObject<HTMLInputElement>;
    value?: string;
    disabledIds?: Set<string>;
    disabledReason?: (id: string) => string | undefined;
    focusedIndex: number;
    onHoverIndex: (i: number) => void;
    hoveredId: string | null;
    onHover: (id: string | null) => void;
    onCommitItem: (id: string) => void;
    gridContainerRef: React.RefObject<HTMLDivElement>;
    cardRefs: React.MutableRefObject<Map<string, HTMLButtonElement>>;
    headerLinks?: Array<{ label: string; href: string }>;
    headerSlot?: React.ReactNode;
    footerSlot?: FooterSlot;
    showInlineHoverPreview: boolean;
}

function PickerBody(p: PickerBodyProps) {
    return (
        <div
            ref={p.bodyRef}
            tabIndex={-1}
            className="flex flex-col h-full min-h-0 outline-none"
        >
            {/* Header */}
            <div className="flex items-center justify-between px-3 py-2 border-b border-line/10 bg-surface-raised">
                <div className="flex items-center gap-2 min-w-0">
                    {p.headerSlot ?? (
                        <span className="text-[11px] font-bold text-fg-tertiary tracking-tight">Pick a formula</span>
                    )}
                </div>
                {p.headerLinks && p.headerLinks.length > 0 && (
                    <div className="flex-1 flex items-center justify-center gap-4 px-2 min-w-0">
                        {p.headerLinks.map(link => (
                            <a
                                key={link.href}
                                href={link.href}
                                target="_blank"
                                rel="noopener noreferrer"
                                title={link.href}
                                className="text-[10px] font-semibold text-accent-400/90 hover:text-accent-300 underline decoration-accent-500/40 hover:decoration-accent-300 underline-offset-2 truncate transition-colors"
                            >
                                {link.label} <span className="text-accent-500/70">↗</span>
                            </a>
                        ))}
                    </div>
                )}
                <div className="flex items-center gap-1">
                    <button
                        onClick={p.onPickRandom}
                        aria-label="Pick a random formula"
                        title="Pick a random formula"
                        className="px-1.5 py-1 rounded border text-fg-dim hover:text-accent-300 hover:border-accent-500/40 bg-surface-tabbar border-line/10 transition-colors flex items-center justify-center"
                    >
                        <DiceIcon />
                    </button>
                    {p.enableSearch && (
                        <button
                            onClick={p.onToggleSearch}
                            aria-label="Toggle search"
                            title="Search (or just start typing)"
                            className={`px-2 py-1 rounded border text-[10px] font-bold transition-colors ${
                                p.searchVisible
                                    ? 'bg-accent-900/40 text-accent-300 border-accent-500/40'
                                    : 'bg-surface-tabbar text-fg-dim hover:text-fg border-line/10'
                            }`}
                        >
                            🔍
                        </button>
                    )}
                    <ViewToggle mode={p.viewMode} onChange={p.onViewMode} />
                    {p.onClose && (
                        <button onClick={p.onClose} title="Close" aria-label="Close"
                            className="ml-2 w-8 h-7 rounded border bg-surface-tabbar border-line/10 text-fg-tertiary flex items-center justify-center">
                            <CloseIcon size={12} strokeWidth={2.5} />
                        </button>
                    )}
                </div>
            </div>

            {/* Search (only when visible) */}
            {p.searchVisible && (
                <div className="px-3 py-2 border-b border-line/5 bg-surface">
                    <div className="relative flex items-center">
                        <span className="absolute left-2 text-fg-dim pointer-events-none text-[11px]">🔍</span>
                        <input
                            ref={p.searchRef}
                            type="text"
                            value={p.query}
                            onChange={(e) => p.onQuery(e.target.value)}
                            placeholder="type to search"
                            className="w-full bg-surface-sunken border border-line/10 focus:border-accent-500/50 outline-none text-[11px] text-fg-secondary rounded pl-7 pr-7 py-1.5 placeholder:text-fg-faint"
                        />
                        {p.query && (
                            <button
                                onClick={p.onClearQuery}
                                className="absolute right-1.5 text-fg-dim hover:text-fg p-1"
                                aria-label="Clear search"
                            >
                                <CloseIcon />
                            </button>
                        )}
                    </div>
                </div>
            )}

            {/* Body: sidebar + grid */}
            <div className="relative flex flex-1 min-h-0">
                {!p.searching && (
                    <Sidebar
                        cats={p.cats}
                        activeCat={p.activeCat}
                        focusArea={p.focusArea}
                        focusedCatIndex={p.focusedCatIndex}
                        rowRefs={p.sidebarRowRefs}
                        onActivate={p.onActivateCat}
                    />
                )}

                <div className="flex-1 min-w-0 overflow-y-auto custom-scroll bg-surface" ref={p.gridContainerRef}>
                    {p.isSpecialActive && p.activeCatObj?.kind === 'special' ? (
                        <SpecialPane id={p.activeCatObj.id} onCommit={p.onCommitSpecial} />
                    ) : p.isSceneGroupActive && p.activeCatObj?.kind === 'scene-group' ? (
                        <ScenePane
                            group={p.activeCatObj.group}
                            viewMode={p.viewMode}
                            onCommit={p.onCommitSceneItem}
                        />
                    ) : p.isCatalogActive && p.activeCatObj?.kind === 'catalog' ? (
                        <CatalogPane
                            group={p.activeCatObj}
                            viewMode={p.viewMode}
                            onCommit={p.onCommitCatalogItem}
                        />
                    ) : p.searching ? (
                        (p.paneItems.length === 0 && p.catalogSearchHits.length === 0) ? (
                            <div className="p-3">
                                <div className="py-8 text-center text-fg-faint text-[11px] italic">No matches</div>
                            </div>
                        ) : (
                            <>
                                {p.paneItems.length > 0 && (
                                    <ItemPane
                                        items={p.paneItems}
                                        viewMode={p.viewMode}
                                        value={p.value}
                                        isDisabled={(id) => !!p.disabledIds?.has(id)}
                                        disabledReason={p.disabledReason}
                                        focusedIndex={p.focusedIndex}
                                        hoveredId={p.hoveredId}
                                        onHover={(id, i) => { p.onHover(id); if (i >= 0) p.onHoverIndex(i); }}
                                        onCommit={p.onCommitItem}
                                        cardRefs={p.cardRefs}
                                        searching={p.searching}
                                        categoryLabel={`Formulas (${p.paneItems.length})`}
                                    />
                                )}
                                {p.catalogSearchHits.length > 0 && (
                                    <CatalogPane
                                        group={{ kind: 'catalog', id: '__search__', name: `Catalog (${p.catalogSearchHits.length})`, items: p.catalogSearchHits }}
                                        viewMode={p.viewMode}
                                        onCommit={p.onCommitCatalogItem}
                                    />
                                )}
                            </>
                        )
                    ) : (
                        <ItemPane
                            items={p.paneItems}
                            viewMode={p.viewMode}
                            value={p.value}
                            isDisabled={(id) => !!p.disabledIds?.has(id)}
                            disabledReason={p.disabledReason}
                            focusedIndex={p.focusedIndex}
                            hoveredId={p.hoveredId}
                            onHover={(id, i) => { p.onHover(id); if (i >= 0) p.onHoverIndex(i); }}
                            onCommit={p.onCommitItem}
                            cardRefs={p.cardRefs}
                            searching={p.searching}
                            categoryLabel={
                                p.activeCatObj?.kind === 'native' || p.activeCatObj?.kind === 'custom'
                                    ? p.activeCatObj.name
                                    : undefined
                            }
                        />
                    )}
                </div>

                {/* Inline hover preview — modal variant only. Popover variant
                 *  renders the preview outside the box via PopoverShell. */}
                {p.showInlineHoverPreview && p.hoveredId && p.hoveredId !== 'Modular' && (
                    <div className="absolute right-3 bottom-3 w-[224px] h-[224px] pointer-events-none">
                        <HoverPreviewCard id={p.hoveredId} />
                    </div>
                )}
            </div>

            {(() => {
                const footer = typeof p.footerSlot === 'function' ? p.footerSlot(p.activeCat) : p.footerSlot;
                return footer ? (
                    <div className="border-t border-line/10 px-3 py-2 bg-surface-raised">{footer}</div>
                ) : null;
            })()}
        </div>
    );
}

// ─────────────────────────────────────────────────────────────────────────────
// Sidebar
// ─────────────────────────────────────────────────────────────────────────────

function Sidebar({
    cats, activeCat, focusArea, focusedCatIndex, rowRefs, onActivate,
}: {
    cats: Cat[];
    activeCat: string | null;
    focusArea: 'sidebar' | 'grid';
    focusedCatIndex: number;
    rowRefs: React.MutableRefObject<Map<string, HTMLButtonElement>>;
    onActivate: (id: string) => void;
}) {
    return (
        <div className="w-40 shrink-0 border-r border-line/10 bg-surface overflow-y-auto custom-scroll py-1">
            {cats.map((c, i) => {
                const prev = cats[i - 1];
                const showSpecialSeparator = c.kind === 'special' && (!prev || prev.kind !== 'special');
                const showScenesSeparator =
                    c.kind === 'scene-group' && prev?.kind !== 'scene-group';
                const showCustomSeparator = c.kind === 'custom';
                // Catalog section header — shown at the first labelled catalog
                // group and whenever the label changes (e.g. Fragmentarium → DEC).
                const prevCatalogLabel = prev?.kind === 'catalog' ? prev.sectionLabel : undefined;
                const catalogSectionLabel =
                    c.kind === 'catalog' && c.sectionLabel && c.sectionLabel !== prevCatalogLabel
                        ? c.sectionLabel : undefined;
                const keyboardFocused = focusArea === 'sidebar' && focusedCatIndex === i;
                return (
                    <React.Fragment key={c.id}>
                        {showSpecialSeparator && (
                            <div className="px-3 pt-3 pb-1 text-[9px] uppercase tracking-wider text-fg-faint">Special</div>
                        )}
                        {catalogSectionLabel && (
                            <div className="px-3 pt-3 pb-1 text-[9px] uppercase tracking-wider text-fg-faint">{catalogSectionLabel}</div>
                        )}
                        {showScenesSeparator && !showSpecialSeparator && (
                            <div className="px-3 pt-3 pb-1 text-[9px] uppercase tracking-wider text-fg-faint">Scenes</div>
                        )}
                        {showCustomSeparator && (
                            <div className="px-3 pt-3 pb-1 text-[9px] uppercase tracking-wider text-fg-faint">Custom</div>
                        )}
                        <SidebarRow
                            cat={c}
                            active={activeCat === c.id}
                            keyboardFocused={keyboardFocused}
                            register={(el) => { if (el) rowRefs.current.set(c.id, el); else rowRefs.current.delete(c.id); }}
                            onClick={() => onActivate(c.id)}
                        />
                    </React.Fragment>
                );
            })}
        </div>
    );
}

function SidebarRow({
    cat, active, keyboardFocused, register, onClick,
}: {
    cat: Cat;
    active: boolean;
    keyboardFocused: boolean;
    register: (el: HTMLButtonElement | null) => void;
    onClick: () => void;
}) {
    let label: React.ReactNode;
    let icon: React.ReactNode = null;
    let extraClass = '';

    if (cat.kind === 'native') {
        label = cat.name;
    } else if (cat.kind === 'custom') {
        label = cat.name;
        extraClass = 'text-purple-300';
    } else if (cat.kind === 'catalog') {
        label = <span className="flex items-center gap-2 min-w-0">
            <span className="truncate">{cat.name}</span>
            <span className="text-[9px] text-fg-faint shrink-0">{cat.items.length}</span>
        </span>;
        extraClass = 'text-amber-300';
    } else if (cat.kind === 'scene-group') {
        label = <span className="flex items-center gap-2">
            <span className="truncate">{cat.name}</span>
            {cat.group.isLoading && (
                <span className="text-[9px] text-fg-dim italic">…</span>
            )}
            {!cat.group.isLoading && cat.group.items.length > 0 && (
                <span className="text-[9px] text-fg-faint">{cat.group.items.length}</span>
            )}
        </span>;
        extraClass = 'text-accent-300';
    } else if (cat.id === 'modular') {
        label = 'Modular';
        icon = <span className="text-accent-400"><NetworkIcon /></span>;
        extraClass = 'text-transparent bg-clip-text bg-gradient-to-r from-accent-300 to-purple-300 font-bold';
    } else { // workshop
        label = <>Workshop <span className="text-fg-dim">↗</span></>;
        icon = <span className="text-purple-400"><CodeIcon /></span>;
        extraClass = 'text-purple-300';
    }

    return (
        <button
            ref={register}
            onClick={onClick}
            className={`relative w-full text-left px-3 py-1.5 text-[11px] font-medium flex items-center gap-2 transition-colors ${
                active ? 'bg-accent-900/40 text-fg' : `text-fg-muted hover:bg-line/5 hover:text-fg ${extraClass}`
            } ${keyboardFocused ? 'ring-1 ring-accent-500/60 ring-inset' : ''}`}
        >
            {keyboardFocused && (
                <span className="absolute left-0 top-0 bottom-0 w-0.5 bg-accent-400" />
            )}
            {icon}
            <span className="truncate">{label}</span>
        </button>
    );
}

// ─────────────────────────────────────────────────────────────────────────────
// Special pane — Modular / Workshop confirmation
// ─────────────────────────────────────────────────────────────────────────────

function SpecialPane({ id, onCommit }: { id: string; onCommit: (id: string) => void }) {
    const isWorkshop = id === 'workshop';
    const isModular = id === 'modular';

    return (
        <div className="p-6 flex flex-col items-center justify-center h-full text-center gap-3">
            <div className="w-16 h-16 rounded-lg bg-surface-section border border-line/10 flex items-center justify-center text-accent-400">
                {isModular ? <NetworkIcon /> : <CodeIcon />}
            </div>
            <div className="text-[13px] font-bold text-fg">
                {isModular ? 'Modular (graph editor)' : 'Open Formula Workshop'}
            </div>
            <p className="text-[10px] text-fg-dim max-w-xs leading-relaxed">
                {isModular
                    ? 'Switch the active formula to Modular and edit the graph.'
                    : 'Import a Fragmentarium / DEC formula or edit an existing one. Opens in a separate modal.'}
            </p>
            <button
                onClick={() => onCommit(id)}
                className="mt-2 px-3 py-1.5 bg-accent-900/40 hover:bg-accent-900/70 text-accent-300 hover:text-fg text-[11px] font-bold rounded border border-accent-500/30 transition-colors"
            >
                {isModular ? 'Switch to Modular' : 'Open Workshop'}
            </button>
        </div>
    );
}

function ScenePane({
    group, viewMode, onCommit,
}: { group: SceneGroup; viewMode: 'grid' | 'list'; onCommit: (item: SceneItem) => void }) {
    // Initial fetch in flight + no items yet → full-pane loading state.
    if (group.isLoading && group.items.length === 0) {
        return (
            <div className="p-6 flex flex-col items-center justify-center h-full text-center gap-2">
                <div className="text-[11px] text-fg-dim italic">Loading {group.name}…</div>
            </div>
        );
    }
    if (group.items.length === 0) {
        return (
            <div className="p-6 flex flex-col items-center justify-center h-full text-center gap-2">
                <div className="text-[13px] font-bold text-fg-muted">{group.name}</div>
                <p className="text-[10px] text-fg-dim max-w-xs leading-relaxed">
                    {group.emptyMessage ?? 'No items.'}
                </p>
            </div>
        );
    }
    const isList = viewMode === 'list';
    return (
        <div className="p-3">
            <div className="px-1 pb-2 text-[10px] uppercase tracking-wider text-fg-dim font-bold">
                {group.name}
            </div>
            {isList ? (
                <div className="flex flex-col gap-0.5">
                    {group.items.map(item => (
                        <SceneRow key={item.id} item={item} onCommit={onCommit} />
                    ))}
                </div>
            ) : (
                <div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(96px, 1fr))' }}>
                    {group.items.map(item => (
                        <SceneCard key={item.id} item={item} onCommit={onCommit} />
                    ))}
                </div>
            )}
            {group.hasMore && group.loadMore && (
                <div className="mt-3 flex justify-center">
                    <button
                        onClick={() => { void group.loadMore?.(); }}
                        disabled={group.isLoadingMore}
                        className={`px-4 py-1.5 text-[11px] font-bold rounded border transition-colors ${
                            group.isLoadingMore
                                ? 'bg-surface-tabbar text-fg-faint border-line/5 cursor-wait'
                                : 'bg-accent-900/20 hover:bg-accent-900/40 text-accent-300 hover:text-fg border-accent-500/30'
                        }`}
                    >
                        {group.isLoadingMore ? 'Loading…' : 'Load more'}
                    </button>
                </div>
            )}
        </div>
    );
}

function SceneCard({ item, onCommit }: { item: SceneItem; onCommit: (item: SceneItem) => void }) {
    return (
        <button
            onClick={() => onCommit(item)}
            disabled={item.disabled}
            title={item.disabled ? item.disabledReason : (item.description ?? item.name)}
            className={`relative flex flex-col items-stretch text-left rounded border overflow-hidden transition-all group ${
                item.disabled
                    ? 'opacity-40 cursor-not-allowed border-line/5'
                    : 'border-line/10 hover:border-accent-500/40 bg-surface-section hover:bg-line/[0.04]'
            }`}
        >
            <div className="aspect-square w-full bg-surface-viewport relative">
                <div className="absolute inset-0 flex items-center justify-center text-fg-ghost">
                    <CubeIcon />
                </div>
                {item.thumbnailUrl && (
                    <img
                        src={item.thumbnailUrl}
                        alt={item.name}
                        className="absolute inset-0 w-full h-full object-cover"
                        loading="lazy"
                        onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
                    />
                )}
                {item.badge && (
                    <div className={`absolute top-1 left-1 px-1 py-0.5 text-[8px] font-bold rounded ${item.badge.className ?? 'bg-surface/80 text-fg-tertiary'}`}>
                        {item.badge.text}
                    </div>
                )}
            </div>
            <div className="px-1.5 py-1 text-[10px] font-bold text-fg-secondary truncate group-hover:text-fg">
                {item.name}
            </div>
        </button>
    );
}

function SceneRow({ item, onCommit }: { item: SceneItem; onCommit: (item: SceneItem) => void }) {
    return (
        <button
            onClick={() => onCommit(item)}
            disabled={item.disabled}
            title={item.disabled ? item.disabledReason : (item.description ?? item.name)}
            className={`w-full text-left px-2 py-1.5 rounded flex items-center gap-2 transition-colors ${
                item.disabled
                    ? 'opacity-40 cursor-not-allowed'
                    : 'text-fg-tertiary hover:bg-line/5 hover:text-fg'
            }`}
        >
            {item.badge && (
                <span className={`shrink-0 px-1 py-0.5 text-[8px] font-bold rounded ${item.badge.className ?? 'bg-surface/80 text-fg-muted'}`}>
                    {item.badge.text}
                </span>
            )}
            <div className="flex-1 min-w-0">
                <div className="text-[11px] font-bold truncate">{item.name}</div>
                {item.description && (
                    <div className="text-[9px] text-fg-dim truncate">{item.description}</div>
                )}
            </div>
        </button>
    );
}

// ─────────────────────────────────────────────────────────────────────────────
// Catalog pane — frag/DEC thumbnails (grid or list). Mouse/scroll-driven like
// the Scene pane; the native keyboard-grid (paneItems) stays native-only.
// ─────────────────────────────────────────────────────────────────────────────

function CatalogPane({
    group, viewMode, onCommit,
}: { group: CatalogCat; viewMode: 'grid' | 'list'; onCommit: (item: CatalogItem) => void }) {
    const isList = viewMode === 'list';
    return (
        <div className="p-3">
            <div className="px-1 pb-2 text-[10px] uppercase tracking-wider text-fg-dim font-bold">
                {group.name}
            </div>
            {group.items.length === 0 ? (
                <div className="py-8 text-center text-fg-faint text-[11px] italic">No formulas</div>
            ) : isList ? (
                <div className="flex flex-col gap-0.5">
                    {group.items.map(item => <CatalogRow key={item.id} item={item} onCommit={onCommit} />)}
                </div>
            ) : (
                <div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(96px, 1fr))' }}>
                    {group.items.map(item => <CatalogCard key={item.id} item={item} onCommit={onCommit} />)}
                </div>
            )}
        </div>
    );
}

const CatalogCard = React.memo(function CatalogCard({
    item, onCommit,
}: { item: CatalogItem; onCommit: (item: CatalogItem) => void }) {
    return (
        <button
            onClick={() => onCommit(item)}
            title={`${item.name} — ${item.artist}`}
            className="relative flex flex-col items-stretch text-left rounded border overflow-hidden transition-all group border-line/10 hover:border-amber-500/40 bg-surface-section hover:bg-line/[0.04]"
        >
            <div className="aspect-square w-full bg-surface-viewport relative">
                <div className="absolute inset-0 flex items-center justify-center text-fg-ghost"><CubeIcon /></div>
                <div className="absolute inset-0">
                    <LazyThumbnail id={item.id} label={item.name} src={item.thumbSrc} />
                </div>
                <div className="absolute top-1 left-1 px-1 py-0.5 text-[8px] font-bold rounded bg-surface/80 text-amber-300/90 uppercase">
                    {item.source}
                </div>
            </div>
            <div className="px-1.5 py-1 text-[10px] font-bold text-fg-secondary truncate group-hover:text-fg">
                {item.name}
            </div>
        </button>
    );
});

function CatalogRow({
    item, onCommit,
}: { item: CatalogItem; onCommit: (item: CatalogItem) => void }) {
    return (
        <button
            onClick={() => onCommit(item)}
            title={`${item.name} — ${item.artist}`}
            className="w-full text-left px-2 py-1.5 rounded flex items-center gap-2 transition-colors text-fg-tertiary hover:bg-line/5 hover:text-fg"
        >
            <span className="shrink-0 px-1 py-0.5 text-[8px] font-bold rounded bg-surface/80 text-amber-400/80 uppercase">{item.source}</span>
            <div className="flex-1 min-w-0">
                <div className="text-[11px] font-bold truncate">{item.name}</div>
                <div className="text-[9px] text-fg-dim truncate">{item.artist}</div>
            </div>
        </button>
    );
}

// ─────────────────────────────────────────────────────────────────────────────
// Item pane — grid or list
// ─────────────────────────────────────────────────────────────────────────────

interface ItemPaneProps {
    items: string[];
    viewMode: 'grid' | 'list';
    value?: string;
    isDisabled: (id: string) => boolean;
    disabledReason?: (id: string) => string | undefined;
    focusedIndex: number;
    hoveredId: string | null;
    onHover: (id: string | null, index: number) => void;
    onCommit: (id: string) => void;
    cardRefs: React.MutableRefObject<Map<string, HTMLButtonElement>>;
    searching: boolean;
    categoryLabel?: string;
}

function ItemPane(p: ItemPaneProps) {
    // Search honors the Grid/List toggle (same as browse) so native + catalog
    // results render consistently — thumbnails in Grid, text rows in List.
    const isList = p.viewMode === 'list';
    return (
        <div className="p-3">
            {p.categoryLabel && (
                <div className="px-1 pb-2 text-[10px] uppercase tracking-wider text-fg-dim font-bold">
                    {p.categoryLabel}
                </div>
            )}
            {p.items.length === 0 ? (
                <div className="py-8 text-center text-fg-faint text-[11px] italic">No matches</div>
            ) : isList ? (
                <ListItems {...p} />
            ) : (
                <GridItems {...p} />
            )}
        </div>
    );
}

function GridItems(p: ItemPaneProps) {
    return (
        <div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(96px, 1fr))' }}>
            {p.items.map((id, i) => (
                <FormulaCard
                    key={id}
                    id={id}
                    index={i}
                    selected={p.value === id}
                    disabled={p.isDisabled(id)}
                    disabledReason={p.disabledReason?.(id)}
                    focused={p.focusedIndex === i}
                    onHover={p.onHover}
                    onCommit={p.onCommit}
                    register={(el) => { if (el) p.cardRefs.current.set(id, el); else p.cardRefs.current.delete(id); }}
                />
            ))}
        </div>
    );
}

function ListItems(p: ItemPaneProps) {
    return (
        <div className="flex flex-col gap-0.5">
            {p.items.map((id, i) => (
                <FormulaRow
                    key={id}
                    id={id}
                    index={i}
                    selected={p.value === id}
                    disabled={p.isDisabled(id)}
                    disabledReason={p.disabledReason?.(id)}
                    focused={p.focusedIndex === i}
                    onHover={p.onHover}
                    onCommit={p.onCommit}
                    register={(el) => { if (el) p.cardRefs.current.set(id, el); else p.cardRefs.current.delete(id); }}
                />
            ))}
        </div>
    );
}

interface CardProps {
    id: string;
    index: number;
    selected: boolean;
    disabled: boolean;
    disabledReason?: string;
    focused: boolean;
    onHover: (id: string | null, index: number) => void;
    onCommit: (id: string) => void;
    register: (el: HTMLButtonElement | null) => void;
}

function FormulaCard({
    id, index, selected, disabled, disabledReason, focused, onHover, onCommit, register,
}: CardProps) {
    const def = registry.get(id as FormulaType);
    const label = def ? def.name : id;
    const isModular = id === 'Modular';

    return (
        <button
            ref={register}
            onClick={() => onCommit(id)}
            onMouseEnter={() => onHover(id, -1)}
            onMouseMove={() => onHover(id, index)} // a still mouse must not take the keyboard's place
            onMouseLeave={() => onHover(null, -1)}
            disabled={disabled}
            title={disabled ? disabledReason : label}
            className={`relative flex flex-col items-stretch text-left rounded border overflow-hidden transition-all group ${
                disabled
                    ? 'opacity-40 cursor-not-allowed border-line/5'
                    : selected
                        ? 'border-accent-500/70 bg-accent-900/20'
                        : focused
                            ? 'border-accent-500/40 bg-line/[0.04]'
                            : 'border-line/10 hover:border-line/30 bg-surface-section hover:bg-line/[0.04]'
            }`}
        >
            <div className="aspect-square w-full bg-surface-viewport relative">
                <div className="absolute inset-0 flex items-center justify-center text-fg-ghost">
                    {isModular ? <NetworkIcon /> : <CubeIcon />}
                </div>
                {!isModular && (
                    <div className="absolute inset-0">
                        <LazyThumbnail id={id} label={label} />
                    </div>
                )}
                {selected && (
                    <div className="absolute inset-0 bg-accent-500/20 flex items-center justify-center">
                        <div className="w-4 h-4 bg-fg rounded-full flex items-center justify-center text-accent-900 shadow-lg">
                            <CheckIcon />
                        </div>
                    </div>
                )}
            </div>
            <div className="px-1.5 py-1 text-[10px] font-bold text-fg-secondary truncate group-hover:text-fg">
                {label}
            </div>
        </button>
    );
}

function FormulaRow({
    id, index, selected, disabled, disabledReason, focused, onHover, onCommit, register,
}: CardProps) {
    const def = registry.get(id as FormulaType);
    const label = def ? def.name : id;

    return (
        <button
            ref={register}
            onClick={() => onCommit(id)}
            onMouseEnter={() => onHover(id, -1)}
            onMouseMove={() => onHover(id, index)} // a still mouse must not take the keyboard's place
            onMouseLeave={() => onHover(null, -1)}
            disabled={disabled}
            title={disabled ? disabledReason : (def?.shortDescription ?? label)}
            className={`w-full text-left px-2 py-1.5 rounded flex items-center gap-2 transition-colors ${
                disabled
                    ? 'opacity-40 cursor-not-allowed'
                    : selected
                        ? 'bg-accent-900/30 text-accent-300'
                        : focused
                            ? 'bg-line/[0.05] text-fg'
                            : 'text-fg-tertiary hover:bg-line/5 hover:text-fg'
            }`}
        >
            {selected && <CheckIcon />}
            <div className="flex-1 min-w-0">
                <div className="text-[11px] font-bold truncate">{label}</div>
                {def?.shortDescription && (
                    <div className="text-[9px] text-fg-dim truncate">{def.shortDescription}</div>
                )}
            </div>
        </button>
    );
}

// ─────────────────────────────────────────────────────────────────────────────
// Hover preview card — used by both popover-shell preview and inline (modal)
// ─────────────────────────────────────────────────────────────────────────────

function HoverPreviewCard({ id }: { id: string }) {
    const def = registry.get(id as FormulaType);
    return (
        <div className="w-full h-full bg-surface-viewport border border-accent-500/50 rounded-lg shadow-[0_0_40px_rgba(0,0,0,1),0_0_20px_rgb(var(--accent-glow)/0.25)] overflow-hidden">
            <img
                src={`thumbnails/fractal_${id}.jpg`}
                className="w-full h-full object-cover"
                alt="Preview"
                onError={(e) => { (e.currentTarget.parentElement as HTMLElement).style.display = 'none'; }}
            />
            <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black to-transparent p-3">
                <div className="text-[10px] font-bold text-accent-400 drop-shadow-md">
                    {def?.name ?? id}
                </div>
            </div>
        </div>
    );
}

// ─────────────────────────────────────────────────────────────────────────────
// View toggle (Grid / List)
// ─────────────────────────────────────────────────────────────────────────────

function ViewToggle({
    mode, onChange,
}: { mode: 'grid' | 'list'; onChange: (m: 'grid' | 'list') => void }) {
    return (
        <div className="inline-flex bg-surface-tabbar rounded border border-line/10 overflow-hidden">
            <button
                onClick={() => onChange('grid')}
                aria-label="Grid view"
                title="Grid view"
                className={`px-2 py-1 text-[10px] font-bold transition-colors ${
                    mode === 'grid' ? 'bg-accent-900/40 text-accent-300' : 'text-fg-dim hover:text-fg'
                }`}
            >
                ▦
            </button>
            <button
                onClick={() => onChange('list')}
                aria-label="List view"
                title="List view"
                className={`px-2 py-1 text-[10px] font-bold transition-colors ${
                    mode === 'list' ? 'bg-accent-900/40 text-accent-300' : 'text-fg-dim hover:text-fg'
                }`}
            >
                ≡
            </button>
        </div>
    );
}

