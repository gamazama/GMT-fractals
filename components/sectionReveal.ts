/**
 * sectionReveal — a tiny host-agnostic bus for asking a mounted <SectionList/> to
 * OPEN one of its sections by id.
 *
 * The list owns its open/closed state internally (it is uncontrolled), but some
 * flows need to reveal a specific section from the outside — e.g. applying a Favients
 * gradient to "Coloring · Layer 2" should open the Gradient panel's Layer 2 section so
 * the user sees where it landed. Rather than lift the whole list to controlled
 * state, a list subscribes here and opens a section when its id is requested.
 * Unknown ids are ignored by every
 * list that doesn't own that section.
 *
 * Mount-race: a request often fires right when the destination's PANEL is being
 * activated, so the list that owns the section may not be subscribed yet (it
 * mounts a tick later). We therefore both (a) notify live subscribers AND (b) LATCH the
 * request briefly so a list mounting just after can consume it. The latch has a
 * short TTL so a request no list claims doesn't open a section much later.
 *
 * @assumption Fire-and-forget; the owning list reacts (live or on mount), others
 *   no-op. The latch is consumed once and expires fast (PENDING_TTL_MS).
 */

const PENDING_TTL_MS = 2000;

const _listeners = new Set<(sectionId: string) => void>();
let _pending: { id: string; t: number } | null = null;

/** Ask any mounted list that owns `sectionId` to open that section (and latch the
 *  request briefly for a list that mounts immediately after). */
export const requestSectionOpen = (sectionId: string): void => {
    _pending = { id: sectionId, t: Date.now() };
    _listeners.forEach((l) => l(sectionId));
};

/** On mount, a list consumes a still-fresh latched request it owns (covers the
 *  case where the request fired before this list subscribed). Returns the section
 *  id to open, or null. Consuming clears the latch so it fires once. */
export const consumePendingSectionOpen = (owns: (sectionId: string) => boolean): string | null => {
    if (_pending && Date.now() - _pending.t < PENDING_TTL_MS && owns(_pending.id)) {
        const id = _pending.id;
        _pending = null;
        return id;
    }
    return null;
};

/** Subscribe to open-requests (lists call this on mount). Returns unsubscribe. */
export const subscribeSectionOpen = (l: (sectionId: string) => void): (() => void) => {
    _listeners.add(l);
    return () => {
        _listeners.delete(l);
    };
};
