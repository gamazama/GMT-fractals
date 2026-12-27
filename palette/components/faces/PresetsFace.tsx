/**
 * PresetsFace — the gradient panel's Presets tab: every gradient there is to choose, under the one it
 * colours. Recent, the user's own (My Gradients) in their groups, the built-in ones; Search; the
 * collection's files in ••• ; the Gradient Explorer. It was the My Gradients window until 2026-12-27.
 *
 * A click sends the gradient to the panel's own param, so nothing is aimed (`sendGradient`: one undo
 * step). Drag and drop:
 *   • drag a swatch → a LIVE placeholder shows where it will land; drop reorders it, in any group.
 *   • a "New group" strip and a Remove zone appear while dragging.
 *   • onto any gradient on screen, or GMT's layer rows → it goes there (palette/core/gradientDrop.ts).
 * Not while Search has something in it: a drop index counts the whole collection.
 */
import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { DEFAULT_GROUP, PRESETS_GROUP, RECENT_LABEL, favientSig, isRecentGroup, newGroupId, useFavientsStore, type Favient } from '../../store/favientsStore';
import { buildBlocks, type Block } from '../favientBlocks';
import { getGradientExplorerAction, subscribeGradientExplorerAction } from '../../core/gradientExplorerAction';
import type { SendTarget } from '../../../store/sendTargetRegistry';
import { setFavientDrag, beginCustomAvatarDrag, readFavientDrag, FAVIENT_DND_MIME, type FavientDragPayload } from '../../core/favientDnd';
import { COARSE_POINTER } from '../../../components/gradient/BlendSpacePicker';
import { sendGradient } from '../../store/sendGradient';
import { gradientDisplayRamp } from '../../core/gmtGradient';
import { GradientHoverPreview, type GradientHover } from '../GradientHoverPreview';
import { useFlash } from '../useFlash';
import type { RGB } from '../../core/oklab';
import { useEngineStore } from '../../../store/engineStore';
import { useDragEndSafetyNet } from '../../../hooks/useDragEndSafetyNet';
import { safeLocalGet, safeLocalSet } from '../../../store/safeLocalStorage';
import { FavientsCollectionMenu } from '../FavientsCollectionMenu';
import { favientDropName } from '../../store/favientFiling';
import type { GradientConfig } from '../../../types';
// Favourite mutations ride the engine's PARAM undo stack via a history PROVIDER
// (captureFavientsHistory, registered in registerPaletteUI). Bracketing happens HERE
// at the panel gesture boundary — not in favientsStore, which stays engine-store-
// agnostic. The shared paramUndoBracket helper is the same one the generator uses.
// Discrete gestures use favEdit(); the rename inputs coalesce a keystroke burst
// via focus/blur.
import { paramEditStart as favEditStart, paramEditEnd as favEditEnd, paramEdit as favEdit } from '../../store/paramUndoBracket';

type View = 'grid' | 'list';
const LS_VIEW = 'gmt.gradient.presetsView';

/** Finger-sized on touch, and in the window. */
const swatchSize = (big: boolean): [number, number] => (big || COARSE_POINTER ? [44, 26] : [32, 18]);
const GAP = 3;

/** A 256×1 canvas of an RGB ramp — the source the swatch + hover zoom both blit from. */
const ramp256Canvas = (ramp: RGB[]): HTMLCanvasElement => {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 1;
  const ctx = c.getContext('2d');
  if (ctx) {
    const img = ctx.createImageData(256, 1);
    for (let i = 0; i < 256; i++) {
      img.data[i * 4] = Math.round(ramp[i].r);
      img.data[i * 4 + 1] = Math.round(ramp[i].g);
      img.data[i * 4 + 2] = Math.round(ramp[i].b);
      img.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }
  return c;
};

/** Insertion index within a group container from the pointer (reading order). */
const insertIndexFromPointer = (container: HTMLElement, x: number, y: number): number => {
  const slots = container.querySelectorAll('[data-slot]');
  for (let i = 0; i < slots.length; i++) {
    const r = slots[i].getBoundingClientRect();
    if (y < r.top) return i; // pointer is above this row
    if (y <= r.bottom && x < r.left + r.width / 2) return i; // same row, left half
  }
  return slots.length;
};

/** List-row strip width (px) for the `list` view; as tall as a swatch. */
const LIST_STRIP_W = 56;

const Swatch: React.FC<{
  fav: Favient;
  onActivate: (fav: Favient) => void;
  onHover: (h: GradientHover | null) => void;
  onDragBegin: (id: string) => void;
  /** A compact swatch (grid) or a row with its name (list). */
  view: View;
  size: [number, number];
  /** Whether this swatch can be dragged (not while a search is on). */
  canDrag: boolean;
  /** Rename this favourite (list view only). Live edit, bracketed for undo by the input. */
  onRename: (id: string, name: string) => void;
  /** A drag was tried while it cannot be: say why. */
  onDragBlocked: () => void;
  /** It is the gradient on show. */
  selected: boolean;
  /** Right-click this favourite (Rename · Remove). */
  onMenu: (fav: Favient, e: React.MouseEvent) => void;
  /** Delete / Backspace on the focused favourite. */
  onRemove: (fav: Favient) => void;
  /** Open this row's rename input (the menu's Rename; the grid's switches to list view
   *  first). Latched by an effect rather than by initial state, so it also fires when the
   *  row is ALREADY mounted — which is the ordinary case in list view. */
  autoRename: boolean;
  /** Fired once the rename editor has been opened, so the host can drop the request. */
  onRenameOpened: () => void;
}> = ({ fav, onActivate, onHover, onDragBegin, view, size, canDrag, onRename, onDragBlocked, selected, onMenu, onRemove, autoRename, onRenameOpened }) => {
  const radius = 'rounded';
  const ref = useRef<HTMLCanvasElement>(null);
  const list = view === 'list';
  const [editing, setEditing] = useState(false);
  useEffect(() => {
    if (!autoRename || !list) return;
    setEditing(true);
    onRenameOpened();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoRename, list]);
  // Canvas footprint: the compact grid swatch, or a short fixed strip in list rows.
  const cw = list ? LIST_STRIP_W : size[0];
  const ch = size[1];
  // Render in DISPLAY sRGB (the stored colorSpace is a bake-for-shader concern; honouring
  // it here — often 'linear' — would look dull). The picker wall renders the same way.
  // Either form (ADR-0122): a RAMP favourite has `stops: []`, which rendered as greyscale.
  const ramp = useMemo(() => gradientDisplayRamp(fav.config), [fav.config]);
  // Build the 256×1 source once per ramp — reused by both the inline draw and the
  // hover zoom (rebuilding it per hover was wasted work).
  const rampCanvas = useMemo(() => ramp256Canvas(ramp), [ramp]);

  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;
    cv.width = Math.round(cw * dpr);
    cv.height = Math.round(ch * dpr);
    ctx.imageSmoothingEnabled = true;
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.drawImage(rampCanvas, 0, 0, 256, 1, 0, 0, cv.width, cv.height);
  }, [rampCanvas, cw, ch]);

  const showHover = () => {
    const cv = ref.current;
    if (!cv) return;
    const r = cv.getBoundingClientRect();
    const ew = cw * 3,
      eh = ch * 2;
    onHover({
      ex: r.left + r.width / 2 - ew / 2,
      ey: r.top + r.height / 2 - eh / 2,
      ew,
      eh,
      paint: (ctx, w, h) => {
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(rampCanvas, 0, 0, 256, 1, 0, 0, w, h);
      },
      name: fav.name,
      sub: fav.source ? `· ${fav.source}` : undefined,
    });
  };

  // Removal used to be drag-to-trash ONLY — no ✕, no menu, no Delete key — and nothing in
  // this panel was reachable from the keyboard at all (the 2026-09-08 migration audit's
  // M3 / A30 / A31). Both gestures land on the swatch's OUTER element so they work the
  // same in grid and list; in grid the focus lives on the inner button and the key event
  // bubbles up to here, in list it is the canvas that takes the tab stop.
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (editing) return;
    // never while typing in the rename input
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      e.stopPropagation();
      onRemove(fav);
    }
  };
  const menuProps = {
    onKeyDown,
    onContextMenu: (e: React.MouseEvent) => onMenu(fav, e),
  };

  // The row stays `draggable` even while a filter disables reordering, so a drag
  // ATTEMPT is detectable (dragstart fires) — we cancel it and surface the cue,
  // rather than persistently nagging. Editing suppresses drag so the input works.
  const dragProps = {
    draggable: !editing,
    onDragStart: (e: React.DragEvent) => {
      if (!canDrag) {
        e.preventDefault(); // reorder disabled while filtered — show the cue instead
        onDragBlocked();
        return;
      }
      onHover(null);
      const payload = { config: fav.config, name: fav.name, source: fav.source, favId: fav.id };
      setFavientDrag(e.dataTransfer, payload);
      beginCustomAvatarDrag(e.dataTransfer); // register the drag + suppress the native image
      onDragBegin(fav.id);
    },
    // Hover-enlarge is GRID-only: in list mode the popover would obscure the name and
    // fight double-click-to-rename, so list rows stay a stable size with no enlarge. Nor on touch:
    // nothing takes it away after a tap.
    ...(list || COARSE_POINTER ? {} : { onMouseEnter: showHover, onMouseLeave: () => onHover(null) }),
    title: `${fav.name}${fav.source ? ` · ${fav.source}` : ''}\nClick to use it · drag it onto a gradient, or into a group`,
  };

  if (list) {
    return (
      <div
        data-slot
        {...dragProps}
        {...menuProps}
        className={`group flex items-center gap-2 px-1 py-1 rounded transition focus-within:ring-1 focus-within:ring-accent-400/60 ${selected ? 'bg-accent-500/10 ring-1 ring-accent-400/40' : 'hover:bg-line/[0.06]'} ${canDrag ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'}`}
      >
        {/* Strip selects/applies; name double-click renames (separate targets so renaming
            doesn't fire it). */}
        <canvas
          ref={ref}
          tabIndex={0}
          role="button"
          aria-label={fav.name}
          onClick={() => onActivate(fav)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onActivate(fav); }
          }}
          style={{ width: cw, height: ch }}
          // V8 gradient-bar spec (plans/ge-v2-unified-shell-plan.md §1), inlined rather
          // than importing `gradient-explorer/v2/ui/bar.ts` — palette/** must never
          // import an app (.claude/rules/palette.md).
          className={`block shrink-0 ${radius} ring-1 ring-line/20 hover:outline hover:outline-2 hover:outline-fg overflow-hidden cursor-pointer`}
        />
        <div className="min-w-0 flex-1">
          {editing ? (
            <input
              autoFocus
              value={fav.name}
              // Live edit bracketed via focus/blur → ONE undo entry (mirrors group rename).
              onFocus={favEditStart}
              onBlur={() => { favEditEnd(); setEditing(false); }}
              onChange={(e) => onRename(fav.id, e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === 'Escape') e.currentTarget.blur(); }}
              onClick={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
              placeholder="Name"
              className="w-full bg-transparent text-[11px] text-fg-secondary outline-none border-b border-line/25"
            />
          ) : (
            <div
              className="text-[11px] text-fg-secondary truncate cursor-text"
              onClick={(e) => { e.stopPropagation(); setEditing(true); }}
              title="Click to rename"
            >
              {fav.name}
            </div>
          )}
          {fav.source && <div className="text-[9px] text-fg-dim truncate">{fav.source}</div>}
        </div>
      </div>
    );
  }

  return (
    <div
      data-slot
      className="shrink-0"
      {...dragProps}
      {...menuProps}
    >
      <button
        onClick={() => onActivate(fav)}
        // V8 gradient-bar spec, inlined for the same app-boundary reason as above.
        aria-label={fav.name}
        className={`block ${radius} cursor-grab active:cursor-grabbing overflow-hidden ${
          selected
            ? 'outline outline-2 outline-accent-400'
            : 'ring-1 ring-line/20 hover:outline hover:outline-2 hover:outline-fg'
        }`}
      >
        <canvas ref={ref} style={{ width: cw, height: ch }} className="block" />
      </button>
    </div>
  );
};

const Placeholder: React.FC<{ list: boolean; size: [number, number] }> = ({ list, size }) =>
  list ? (
    <div className="h-0.5 my-0.5 rounded-full bg-accent-300/70" />
  ) : (
    <div className="shrink-0 rounded-[2px] border border-dashed border-accent-300/70 bg-accent-300/10" style={{ width: size[0], height: size[1] }} />
  );

/** A group's heading. Yours can be renamed in place; the app's own (`fixed`) cannot. */
const GroupHeading: React.FC<{ label: string; onRename: (v: string) => void; autoFocus: boolean; fixed: boolean }> = ({ label, onRename, autoFocus, fixed }) => {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (autoFocus && !fixed) ref.current?.focus();
  }, [autoFocus, fixed]);
  if (fixed)
    return (
      <div className="flex items-center gap-2 mt-2 mb-1 px-0.5 first:mt-0">
        <span className="text-[11px] text-fg-dim">{label}</span>
        <div className="flex-1 h-px bg-line/10" />
      </div>
    );
  return (
    <div className="flex items-center gap-2 mt-2 mb-1 px-0.5 first:mt-0">
      <input
        ref={ref}
        value={label}
        // Coalesce a rename into ONE undo entry: open the bracket on focus, close it
        // on blur, so the keystroke burst between collapses to a single transaction.
        onFocus={favEditStart}
        onBlur={favEditEnd}
        onChange={(e) => onRename(e.target.value)}
        placeholder="Group name"
        className="bg-transparent text-[11px] text-fg-dim focus:text-fg placeholder:text-fg-faint outline-none border-b border-transparent focus:border-line/25 w-28"
      />
      <div className="flex-1 h-px bg-line/10" />
    </div>
  );
};

type DropTarget = { kind: 'group'; group: string; index: number } | { kind: 'newgroup' } | { kind: 'trash' } | null;

/** Recent, then the user's own (the ones in no group first), then the built-in ones. The blocks keep
 *  their place in the array (`start`), which is what a drop counts in. */
const rank = (b: Block): number => (isRecentGroup(b.group) ? 0 : b.group === DEFAULT_GROUP ? 1 : b.group === PRESETS_GROUP ? 3 : 2);

const matches = (f: Favient, group: string, query: string): boolean =>
  [f.name, f.source ?? '', group].some((t) => t.toLowerCase().includes(query));

/** `config` is the gradient on show; `target` takes what is chosen. `tall`: the window has room. */
export const PresetsFace: React.FC<{ target: SendTarget<FavientDragPayload>; config: GradientConfig; tall?: boolean }> = ({ target, config, tall = false }) => {
  const { favients, groupLabels, remove, rename, moveFavient, insertFavient, renameGroup, reloadFromStorage } = useFavientsStore();
  const openExplorer = useSyncExternalStore(subscribeGradientExplorerAction, getGradientExplorerAction);

  const [hover, setHover] = useState<GradientHover | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<DropTarget>(null);
  const [focusGroup, setFocusGroup] = useState<string | null>(null);
  const [renameId, setRenameId] = useState<string | null>(null);
  const [view, setView] = useState<View>(() => (safeLocalGet(LS_VIEW) === 'list' ? 'list' : 'grid'));
  const [search, setSearch] = useState('');
  const { toast, flash } = useFlash(1300);
  const query = search.trim().toLowerCase();

  const changeView = (next: View) => { setView(next); safeLocalSet(LS_VIEW, next); };

  // The dragged swatch is hidden while it flies, so it does not show twice (it and the placeholder).
  // The drop indices count THIS list, and moveFavient inserts into the array without the item, so
  // they line up.
  const visible = useMemo(
    () => favients.filter((f) => f.id !== dragging && (!query || matches(f, groupLabels[f.group ?? DEFAULT_GROUP] ?? '', query))),
    [favients, groupLabels, dragging, query],
  );
  const blocks = useMemo(() => buildBlocks(visible).sort((a, b) => rank(a) - rank(b)), [visible]);
  const sigs = useMemo(() => new Map(favients.map((f) => [f.id, favientSig(f.config)])), [favients]);
  const sig = favientSig(config);
  const size = swatchSize(tall);

  // `favId` says WHICH favourite landed: app-gmt remembers it so the Explorer opens on this
  // favourite, shown selected (app-gmt/explorerTrip.ts).
  const use = (f: Favient) => sendGradient(target, { config: f.config, name: f.name, source: f.source, favId: f.id });

  // --- drag lifecycle ---
  const beginTimer = useRef<number | undefined>(undefined);
  const endDrag = () => {
    window.clearTimeout(beginTimer.current);
    setDragging(null);
    setDropTarget(null);
  };
  // Hide the dragged swatch on the NEXT tick — removing it synchronously inside
  // dragstart can cancel the drag in some browsers.
  const beginDrag = (id: string) => { beginTimer.current = window.setTimeout(() => setDragging(id), 0); };
  useEffect(() => {
    window.addEventListener('dragend', endDrag);
    window.addEventListener('drop', endDrag);
    return () => {
      window.removeEventListener('dragend', endDrag);
      window.removeEventListener('drop', endDrag);
    };
  }, []);
  // A favourite drag hides its source by UNMOUNTING it, so dragend/drop may never reach the
  // window — recover via the shared mousemove net (else the swatch stays hidden + avatar stuck).
  useDragEndSafetyNet(!!dragging, endDrag);

  // Pick up the shared collection when returning to this tab. The cross-tab `storage` listener
  // (favientsStore) already syncs live, so this is the belt-and-braces check: it catches anything
  // that landed while this document was in the background, and does nothing when nothing changed.
  useEffect(() => {
    const onVisible = () => { if (document.visibilityState === 'visible') reloadFromStorage(); };
    window.addEventListener('focus', onVisible);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('focus', onVisible);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [reloadFromStorage]);

  /** Put a dragged gradient into `group` at `index` of the visible list: move the one that is there
   *  already, or add it. */
  const putAt = (p: FavientDragPayload, index: number, group: string) => {
    const id = p.favId ?? favients.find((f) => sigs.get(f.id) === favientSig(p.config))?.id;
    if (!id) { insertFavient(p.config, favientDropName(p), p.source, index, group, p.origin); return; }
    const from = visible.findIndex((f) => f.id === id);
    moveFavient(id, from >= 0 && from < index ? index - 1 : index, group);
  };
  const drop = (p: FavientDragPayload | null, t: DropTarget) => {
    if (!p || !t) return;
    // One undo entry; a drop that changes nothing makes none.
    favEdit(() => {
      if (t.kind === 'trash') { if (p.favId) remove(p.favId); return; }
      if (t.kind === 'newgroup') {
        const group = newGroupId();
        putAt(p, visible.length, group);
        setFocusGroup(group);
        return;
      }
      putAt(p, (blocks.find((b) => b.group === t.group)?.start ?? visible.length) + t.index, t.group);
    });
    endDrag();
  };
  const zone = (t: DropTarget | ((e: React.DragEvent<HTMLElement>) => DropTarget)) => {
    const at = (e: React.DragEvent<HTMLElement>) => (typeof t === 'function' ? t(e) : t);
    return {
      onDragOver: (e: React.DragEvent<HTMLElement>) => {
        if (query || !e.dataTransfer.types.includes(FAVIENT_DND_MIME)) return;
        e.preventDefault();
        setDropTarget(at(e));
      },
      onDrop: (e: React.DragEvent<HTMLElement>) => {
        if (query) return;
        e.preventDefault();
        e.stopPropagation();
        drop(readFavientDrag(e.dataTransfer), at(e));
      },
    };
  };
  const zoneLook = (kind: 'newgroup' | 'trash') => `flex-1 py-1 rounded border border-dashed text-center text-[10px] ${
    dropTarget?.kind !== kind ? 'border-line/20 text-fg-dim' : kind === 'trash' ? 'border-danger bg-danger/20 text-fg' : 'border-accent-300/70 bg-accent-300/10 text-fg'}`;

  const removeFav = (fav: Favient) => {
    favEdit(() => remove(fav.id));
    flash(`Removed “${fav.name}” — undo with Ctrl+Z`);
  };
  const onMenu = (fav: Favient, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    useEngineStore.getState().openContextMenu(e.clientX, e.clientY, [
      // the name is on the list's rows: the grid has no room for one
      { label: 'Rename', action: () => { changeView('list'); setRenameId(fav.id); } },
      { label: 'Remove', danger: true, action: () => removeFav(fav) },
    ]);
  };

  const heading = (b: Block): { label: string; fixed: boolean } => {
    const own = groupLabels[b.group] ?? '';
    if (isRecentGroup(b.group)) return { label: b.label && b.label !== 'Today' ? `${RECENT_LABEL} · ${b.label}` : RECENT_LABEL, fixed: true };
    if (b.group === DEFAULT_GROUP) return { label: 'My Gradients', fixed: true };
    // seeded as "Presets", which is this tab's own name
    return b.group === PRESETS_GROUP && own === 'Presets' ? { label: 'Built-in', fixed: true } : { label: own, fixed: false };
  };

  return (
    <div className="relative p-2" data-gradient-presets="">
      <div className="flex items-center gap-1.5 mb-1.5">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); setSearch(''); } }}
          placeholder="Search"
          aria-label="Search gradients"
          className="flex-1 min-w-0 h-6 px-2 rounded bg-line/5 border border-line/10 focus:border-line/25 text-[11px] text-fg placeholder:text-fg-dim outline-none"
        />
        {openExplorer && (
          <button
            type="button"
            onClick={openExplorer}
            // Words, not a glyph (owner, 2026-09-26): an icon here did not read as "go to the
            // other app", and this is GMT's way to new gradients. The ↗ says it opens elsewhere.
            title="Thousands more, in the Gradient Explorer. It opens in a new tab, on this gradient"
            aria-label="Open in Gradient Explorer"
            className="shrink-0 h-6 px-1.5 rounded text-[11px] text-fg-muted hover:text-fg hover:bg-line/10 transition-colors whitespace-nowrap"
          >
            Explorer ↗
          </button>
        )}
        <FavientsCollectionMenu onFlash={flash} view={{ list: view === 'list', onToggle: () => changeView(view === 'list' ? 'grid' : 'list') }} />
      </div>

      <div className="overflow-y-auto -mx-0.5 px-0.5 pb-0.5" style={{ maxHeight: tall ? 'min(46vh, 420px)' : 216 }}>
        {blocks.length === 0 && (
          <div className="text-[11px] text-fg-dim py-2">
            {query ? `No gradient has “${search.trim()}” in its name.` : 'Nothing here. The ♥ keeps the gradient you are on; ••• imports a file.'}
          </div>
        )}
        {blocks.map((block) => {
          const at = dropTarget?.kind === 'group' && dropTarget.group === block.group ? dropTarget.index : -1;
          return (
            <React.Fragment key={block.key}>
              <GroupHeading {...heading(block)} onRename={(v) => renameGroup(block.group, v)} autoFocus={focusGroup === block.group} />
              <div
                className={view === 'list' ? 'flex flex-col' : 'flex flex-wrap content-start'}
                style={view === 'list' ? undefined : { gap: GAP }}
                {...zone((e) => ({ kind: 'group', group: block.group, index: insertIndexFromPointer(e.currentTarget, e.clientX, e.clientY) }))}
              >
                {block.favs.map((f, i) => (
                  <React.Fragment key={f.id}>
                    {at === i && <Placeholder list={view === 'list'} size={size} />}
                    <Swatch
                      fav={f} view={view} size={size} selected={sigs.get(f.id) === sig} canDrag={!query}
                      onActivate={use} onHover={setHover} onDragBegin={beginDrag} onDragBlocked={() => flash('Clear the search to move gradients')}
                      onRename={rename} onMenu={onMenu} onRemove={removeFav}
                      autoRename={renameId === f.id} onRenameOpened={() => setRenameId(null)}
                    />
                  </React.Fragment>
                ))}
                {at === block.favs.length && <Placeholder list={view === 'list'} size={size} />}
              </div>
            </React.Fragment>
          );
        })}
      </div>

      {/* Over the header row, so the list does not move under the drag. */}
      {dragging && (
        <div className="absolute inset-x-2 top-2 h-6 flex gap-1.5 bg-surface-raised">
          <div className={zoneLook('newgroup')} {...zone({ kind: 'newgroup' })}>New group</div>
          <div className={zoneLook('trash')} {...zone({ kind: 'trash' })}>Remove</div>
        </div>
      )}
      {toast && (
        <div className="absolute bottom-2 left-1/2 -translate-x-1/2 bg-surface/90 text-fg-secondary text-[11px] px-3 py-1 rounded-full border border-line/10 shadow-xl z-10 whitespace-nowrap">
          {toast}
        </div>
      )}
      <GradientHoverPreview hover={hover} />
    </div>
  );
};

export default PresetsFace;
