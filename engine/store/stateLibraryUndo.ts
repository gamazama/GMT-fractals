/**
 * engine/store/stateLibraryUndo.ts - a saved-state library (`installStateLibrary`) on the app's
 * PARAM undo stack, so Ctrl+Z brings a deleted entry back.
 *
 * `createStateLibrarySlice` owns no undo on purpose (its header): an app that wants it calls this once,
 * after `installStateLibrary`. Users: app-gmt's saved cameras (engine-gmt/store/cameraSlice.ts) and
 * fluid-toy's saved views (fluid-toy/viewLibrary.ts).
 *
 * Two parts, the shape the palette uses too (palette/store/paramUndoBracket.ts): a history provider
 * captures and restores the array and the active id, and the delete action is bracketed in a param
 * transaction, so one click is one undo entry. Without the bracket a delete on its own opens no
 * transaction, and there would be nothing to undo.
 *
 * It rides the PARAM stack, not the camera one: that is for navigation; this is an edit.
 *
 * @assumption Thumbnails ride along inside the snapshot. That is an accepted cost, not an oversight -
 *   they are icon-sized data URLs and MAX_STACK is 50, so the worst case is bounded and small (owner
 *   call, 2026-07-28). If thumbnails ever grow to full-size captures, revisit this before the stack does.
 */
import { registerHistoryProvider } from '../../store/slices/historySlice';
import { useEngineStore } from '../../store/engineStore';

export interface StateLibraryUndoOptions {
    /** The library's `arrayKey`: also the provider's key on the stack. */
    arrayKey: string;
    activeIdKey: string;
    /** The library's `actions.delete`. */
    deleteAction: string;
}

export function makeStateLibraryUndoable({ arrayKey, activeIdKey, deleteAction }: StateLibraryUndoOptions): void {
    // The library's fields are written on the store by name at install time, so they are read by name here.
    const get = () => useEngineStore.getState() as unknown as Record<string, unknown>;
    const set = useEngineStore.setState as unknown as (partial: Record<string, unknown>) => void;

    registerHistoryProvider(arrayKey, {
        capture: () => ({ [arrayKey]: get()[arrayKey] ?? [], [activeIdKey]: get()[activeIdKey] ?? null }),
        restore: (snap) => {
            if (!snap) return;
            const s = snap as Record<string, unknown>;
            set({ [arrayKey]: s[arrayKey] ?? [], [activeIdKey]: s[activeIdKey] ?? null });
        },
    });

    const remove = get()[deleteAction];
    if (typeof remove !== 'function') return;
    set({
        [deleteAction]: (id: string) => {
            const { beginParamTransaction, endParamTransaction } = useEngineStore.getState();
            beginParamTransaction();
            try { (remove as (id: string) => void)(id); }
            finally { endParamTransaction(); }
        },
    });
}
