/**
 * userEditRegistry — handlers for a USER's edit of a DDFS param in a panel.
 *
 * An app registers "when the user sets feature X's param P, also do this" here instead of
 * reaching from X's setter into another feature's state (CLAUDE.md: features are isolated).
 * `AutoFeaturePanel` runs the handlers right after it writes the value, and so inside the
 * edit's interaction bracket (`handleInteractionStart` / `End`, which the panel's controls
 * open): what a handler changes lands in the SAME undo entry as the edit.
 *
 * Only a panel edit runs them. A scene load, undo / redo, preset apply, share link, animation or
 * modulation writes the store without a panel and never does; nor does a programmatic
 * `set<Feature>()`. Every key of a batched write (a composed vector's scalars) is offered.
 *
 * @assumption Host-agnostic: imports nothing app-specific; apps register into it
 *   (app-gmt: engine-gmt/features/sunsky/skyTurnOn.ts).
 * @assumption Only `AutoFeaturePanel` runs it (its direct-setter and confirmed paths), and a widget that is a
 *   param's own switch (engine-gmt's EnvironmentKind, for the Sky). The other
 *   panel writers (FeatureSection, CompilableFeatureSection, CompileDropdownSection,
 *   RuntimeSection) do not, so a handler fires only where its param is shown by AutoFeaturePanel.
 * @see docs/adr/0145-every-sun-lights-the-sky.md
 */
import { createListRegistry } from './createListRegistry';

export interface UserEditHandler {
    /** Stable id (idempotent registration key). */
    id: string;
    featureId: string;
    param: string;
    /** Runs after the panel wrote `value`; `previous` is what the param held before. */
    onEdit: (value: unknown, previous: unknown) => void;
}

const registry = createListRegistry<UserEditHandler>();

/** Register a handler (idempotent by id). Returns an unregister thunk. */
export const registerUserEditHandler = registry.register;

/** Run the handlers for a panel's write of `updates` into `featureId` (AutoFeaturePanel). */
export function runUserEditHandlers(featureId: string, updates: Record<string, unknown>, previous: Record<string, unknown>): void {
    for (const h of registry.getAll()) {
        if (h.featureId === featureId && Object.prototype.hasOwnProperty.call(updates, h.param)) {
            h.onEdit(updates[h.param], previous[h.param]);
        }
    }
}
