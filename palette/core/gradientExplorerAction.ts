/**
 * gradientExplorerAction — how an app opens the Gradient Explorer from the gradient panel's Presets
 * (`palette/components/faces/PresetsFace.tsx`). The app sets it at registration, because the trip is
 * its own: GMT keeps its scene safe (`app-gmt/explorerTrip.ts`), Fluid Toy and Deep Zoom do not need
 * to (`palette/explorerTrip.ts`). The Explorer sets none.
 *
 * Side-effect-free at import; no store.
 */
import { createSingleSlot } from '../../store/createSingleSlot';

const slot = createSingleSlot<() => void>();

export const setGradientExplorerAction = slot.set;
export const getGradientExplorerAction = slot.get;
export const subscribeGradientExplorerAction = slot.subscribe;
