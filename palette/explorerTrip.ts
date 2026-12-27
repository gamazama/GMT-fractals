/**
 * explorerTrip — the My Gradients window's Explorer button, for an app with no scene of its own to
 * keep safe: open the Gradient Explorer in a new tab on the gradient in use, and answer for the trip
 * so the Explorer's "Back to ..." closes its tab and lands here. Fluid Toy and Deep Zoom make it. GMT's
 * trip (`app-gmt/explorerTrip.ts`, ADR-0126) also stashes the scene, for a tab that is gone by then.
 *
 * Nothing comes back with it: a gradient made in the Explorer is in My Gradients already (the shared
 * Recent group). When this tab is gone, the Explorer's opens the app's page as new.
 *
 * @assumption The button is pressed inside a click: everything here is synchronous up to
 *   `window.open`, which a popup blocker allows only there.
 */
import type { GradientConfig } from '../types';
import { EXPLORER_HOSTS, answerExplorerTrips, isFlatGradient, newTripId, type ExplorerHostId } from './core/explorerHandoff';
import { openGradientExplorer } from './installFavients';

/** `read`: the gradient to open on, or null for none. One flat colour is none, as in GMT. */
export const explorerTrip = (from: ExplorerHostId, read: () => GradientConfig | null): (() => void) => {
  const trips = new Set<string>();
  return () => {
    if (!trips.size) answerExplorerTrips((t) => trips.has(t));
    const trip = newTripId();
    trips.add(trip);
    const config = read();
    openGradientExplorer({ incoming: config && !isFlatGradient(config) ? { config, name: `${EXPLORER_HOSTS[from].name} gradient` } : null, trip, from });
  };
};
