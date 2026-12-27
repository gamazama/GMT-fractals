/**
 * favientDnd — the drag-and-drop payload contract for dragging a favourite gradient
 * out of the Favients panel onto an apply target (e.g. a generator source slot).
 * Shared by the drag source (faces/PresetsFace) and any drop target.
 */

import type { GradientConfig } from '../../types';
import type { CatalogOrigin } from './catalogOrigin';
import { beginNativeDrag, hasDragAvatar, setDragPayload } from '../store/dragVisual';
import { isStopGradient, normalizeGradientConfig } from '../../utils/gradientRamp';

export const FAVIENT_DND_MIME = 'application/x-gmt-favient';
/** Marker MIME present ONLY on drags that started from an existing Favients swatch.
 *  Readable during `dragover` (where getData is blocked), so a swatch can show the
 *  reorder indicator for internal drags but not external ones (picker → add). */
export const FAVIENT_INTERNAL_MIME = 'application/x-gmt-favient-internal';

export interface FavientDragPayload {
  config: GradientConfig;
  name: string;
  /**
   * A MULTI drag: every favourite in flight, this one FIRST, as shelf ids (2026-09-09).
   * Ids rather than whole configs because on a set every dragged tile is already a
   * favourite, and fifty inlined stop lists is a large string to hang off a DataTransfer.
   *
   * ADDITIVE by design: the top-level `config`/`name`/`favId` still describe gradient one,
   * so every existing drop target — the shelf panel, the send-target routing layer, the
   * hero — keeps filing exactly one and none of them has to learn about this. A target
   * that wants the batch reads `favIds` and iterates. Do NOT make the payload itself an
   * array: `readFavientDrag`'s validator would reject it and all four consumers would
   * break at once.
   */
  favIds?: string[];
  /** Provenance, carried so a drop-to-favourite keeps the gradient's origin label. */
  source?: string;
  /** Catalogue provenance (2026-09-13): stamped by a wall pick or drag, kept by a favourite,
   *  honoured by an export only while the config is unchanged. UNTRUSTED on the way in (a drag
   *  payload is a string anyone can put on a DataTransfer) — read it through `coerceOrigin`. */
  origin?: CatalogOrigin;
  /** Set when the drag originates from an existing Favients swatch — enables
   *  drop-on-another-swatch reordering (and tells the shelf not to re-add it). */
  favId?: string;
}

/** Write a favourite onto a drag event's dataTransfer (custom MIME + text fallback). */
export const setFavientDrag = (dt: DataTransfer, payload: FavientDragPayload): void => {
  const json = JSON.stringify(payload);
  try {
    dt.setData(FAVIENT_DND_MIME, json);
    if (payload.favId) dt.setData(FAVIENT_INTERNAL_MIME, '1');
  } catch {
    /* some browsers restrict custom MIME on certain elements */
  }
  dt.setData('text/plain', payload.name);
  // 'copyMove', not 'copy'. A drop target whose `dropEffect` is not permitted by
  // `effectAllowed` is REFUSED by the browser before `drop` fires — silently, with no
  // error and no cursor change. Filing a gradient into a group genuinely IS a move (the
  // favourite leaves the group it was in), so `SetRail`'s chips and the wall's bands both
  // set `dropEffect = 'move'`; against 'copy' alone that made every one of those drops a
  // no-op. Found 2026-09-09 by the owner, testing: "no visual shows any tile moving
  // between groups". Every other target in the suite says 'copy', which 'copyMove' still
  // allows, so widening it here fixes the move targets without touching them.
  dt.effectAllowed = 'copyMove';
  // Tell the avatar what is in flight: a DataTransfer's DATA cannot be read during dragover,
  // only its types, so the thing being dragged has to be stashed at dragstart.
  setDragPayload({ config: payload.config, name: payload.name, favId: payload.favId, count: payload.favIds?.length });
};

// A 1×1 transparent GIF, created EAGERLY at module load (DOM-guarded so pure-core tests don't
// touch it). Eager (not lazy-on-first-drag) is the fix for "I just get a plain HTML drag":
// setDragImage needs a DECODED image, and a freshly-`new Image()` set in the same dragstart
// hasn't decoded yet, so the browser silently falls back to the native frozen-bitmap image.
// Creating it at import gives it ample time to decode before the user can drag.
const EMPTY_DRAG_IMG: HTMLImageElement | null = (() => {
  if (typeof document === 'undefined') return null;
  const img = new Image();
  img.src = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
  return img;
})();

/**
 * Begin a custom-avatar gradient drag. Two things, which always go together at a drag source:
 *  1. REGISTER the drag as in flight (`beginNativeDrag`) — the synchronous signal the avatar +
 *     the set rail rely on, set the instant a drag starts. This is the one chokepoint
 *     every custom-avatar source funnels through, so future sources get it for free just by
 *     calling this; the signal self-clears when the drag ends (drop / dragend / mousemove).
 *  2. SUPPRESS the browser's default frozen-bitmap drag image so the cursor-following avatar
 *     can stand in, where one is mounted (the Explorer).
 *
 * Call right after `setFavientDrag` in a gradient drag source's `onDragStart`.
 */
export const beginCustomAvatarDrag = (dt: DataTransfer): void => {
  beginNativeDrag();
  if (!EMPTY_DRAG_IMG || !hasDragAvatar()) return;
  try {
    dt.setDragImage(EMPTY_DRAG_IMG, 0, 0);
  } catch {
    /* setDragImage unsupported on some elements — fall back to the native image */
  }
};

/**
 * Read a favourite from a drop event's dataTransfer, or null if none present.
 *
 * Accepts either gradient form (ADR-0122): the gate is "a `stops` ARRAY", and a RAMP gradient's
 * `stops: []` passes it. Do not tighten it to "has stops" — that refuses every ramp gradient —
 * nor to "is a readable gradient": a drag of a shelf favourite whose ramp this build cannot
 * read must still reach the trash and the group chips, which act on its `favId`. A STOP
 * gradient comes back without a stale `ramp` riding it (`normalizeGradientConfig`), so no drop
 * target persists one. Takes only `getData`, so a node harness can hand it a stub.
 *
 * @invariant a ramp gradient survives the drag payload byte-exact, and a stop gradient comes
 *   back with no `ramp` key — proven by: `npm run test:palette-favients` ("[8] a ramp drag
 *   payload reads back byte-exact", "[8] a stop drag payload loses a stale ramp").
 *   Falsified 2026-09-14, see the harness header.
 */
export const readFavientDrag = (dt: Pick<DataTransfer, 'getData'>): FavientDragPayload | null => {
  const raw = dt.getData(FAVIENT_DND_MIME);
  if (!raw) return null;
  try {
    const p = JSON.parse(raw);
    if (!p || typeof p.name !== 'string' || !p.config || !Array.isArray(p.config.stops)) return null;
    if (!isStopGradient(p.config)) return p as FavientDragPayload;
    const config = normalizeGradientConfig(p.config as GradientConfig);
    return (config === p.config ? p : { ...p, config }) as FavientDragPayload;
  } catch {
    /* malformed */
  }
  return null;
};
