/**
 * HistorySlice — per-scope undo/redo stacks.
 *
 * Each scope owns its own pair of stacks (param, camera). This replaces
 * an earlier "unified stack with scope tags" design that conflated
 * lanes whenever the public undo() was called without a scope: a
 * camera gesture sitting on top of the shared stack would get popped
 * by a parameter-undo keystroke (or a topbar Undo click) intended to
 * roll back a slider tweak.
 *
 * Public API surface:
 *
 *   beginParamTransaction()       — snapshot every feature slice + scene
 *                                    fields. Pair with endParamTransaction().
 *   endParamTransaction()         — diff against the snapshot, push if changed.
 *   pushCameraTransaction(state)  — the pose a camera move begins from; one call, one undo step.
 *                                    The caller decides what one move is (`continues`).
 *
 *   undo(scope)                   — pop newest in that scope's undo stack.
 *   redo(scope)                   — symmetric.
 *   canUndo(scope) / canRedo(scope) / peekUndo(scope) / peekRedo(scope)
 *
 *   clearHistory()                — reset all four stacks.
 *
 * Backward-compat shims (kept for existing call sites):
 *   handleInteractionStart(mode?) — routes to beginParamTransaction.
 *                                    The CameraState overload is gone;
 *                                    callers that record camera moves must
 *                                    use pushCameraTransaction directly.
 *   handleInteractionEnd()         — routes to endParamTransaction.
 *   undoParam / redoParam          — undo('param') / redo('param').
 *   undoCamera / redoCamera        — undo('camera') / redo('camera').
 *
 * Animation history is intentionally separate (lives in animationStore;
 * the F2b unification never landed). Engine-core's Undo plugin routes
 * Mod+Z under the 'timeline-hover' shortcut scope to that store.
 */

import { StateCreator } from 'zustand';
import { EngineStoreState, EngineActions, CameraState } from '../../types';
import { FractalEvents } from '../../engine/FractalEvents';
import { getProxy } from '../../engine/worker/WorkerProxy';
import { featureRegistry } from '../../engine/FeatureSystem';

export type UndoScope = 'param' | 'camera';

/**
 * External history providers — non-engine-store state that should ride the PARAM undo
 * stack (e.g. the palette generator's curve Track[] + slot selection, which live in a
 * separate zustand store the snapshot loop can't see). Generic + opt-in: each provider
 * captures/restores its own plain-JSON snapshot, stored in the transaction diff under
 * `__ext__<key>`. Empty by default, so apps that register none are unaffected.
 */
export interface HistoryProvider {
    capture: () => unknown;
    restore: (snapshot: unknown) => void;
    /**
     * OPTIONAL: the part of a capture that decides whether a bracket CHANGED anything. Absent,
     * it is the whole capture. For state that must come back WITH an entry but must never make
     * one on its own: a bracket that differs only outside this view pushes nothing (exactly as
     * if that state were not captured), while an entry that IS pushed stores the whole capture,
     * so undo and redo restore it. Must be a pure function of a capture (it is handed both the
     * stored clone and a live capture).
     *
     * First user: the palette generator's `tracksEdited` flag (grep `generatorChangeOf` in
     * palette/store/generatorStore.ts), which rides back with the curves it describes, while a
     * gesture that writes the curves back unchanged (a cancelled Curves wave) stays no entry.
     * Guarded through that user: `npx tsx debug/test-palette-working.mts` [15] ("a gesture that
     * writes the curves back unchanged leaves NO undo entry") goes red when the diff below
     * compares raw captures instead (falsified 2026-09-24).
     */
    changeOf?: (snapshot: unknown) => unknown;
    /**
     * OPTIONAL: this provider is CONTEXT, not content — the state an entry was made IN (which
     * panel was open, what was selected), not what the gesture changed. Two rules follow, and
     * they are the whole of it:
     *   • it never MAKES an entry: a bracket that changes only context state pushes nothing, so
     *     moving the furniture on its own stays off the stack (navigation is not an edit);
     *   • it rides EVERY entry that is pushed, changed or not: undo restores it as it was when
     *     the gesture BEGAN, and redo as it was when the entry was undone. Undo returns you to
     *     where you were; redo to where you were when you pressed undo.
     * Context keys are applied AFTER the content keys of the same entry (they are appended to
     * the diff), so a context restore can read the restored content.
     *
     * First user: the Gradient Explorer v2 shell's interface (grep `useShellUiHistory` in
     * gradient-explorer/v2/uiHistory.ts, ADR-0120). Guard: `npm run smoke:ge-uiundo` — its two
     * providers registered without `context` red [3] and [6]–[13] (falsified 2026-09-24, F1 in its
     * header). No node harness reaches this branch: `debug/test-palette-working.mts` registers no
     * context provider.
     */
    context?: boolean;
    /**
     * OPTIONAL: never part of a param bracket. Captured only when a camera transaction names this
     * provider (`with`): what some camera moves change besides the pose. First user: GMT's lens
     * (grep `CAMERA_OPTICS` in engine-gmt/store/cameraSlice.ts).
     */
    onDemand?: boolean;
}
const EXT_PREFIX = '__ext__';
const _historyProviders = new Map<string, HistoryProvider>();
export const registerHistoryProvider = (key: string, provider: HistoryProvider): void => {
    _historyProviders.set(key, provider);
};
export const unregisterHistoryProvider = (key: string): void => {
    _historyProviders.delete(key);
};

export interface CameraMoveOptions {
    /** Part of the move before it (the next wheel notch): no step of its own, unless that move is
     *  no longer the newest thing to undo. */
    continues?: boolean;
    /** `onDemand` history providers to store with the pose: each one's key and its snapshot from
     *  before the move (by the time a gesture is seen to begin, it has begun). */
    with?: Record<string, unknown>;
}

export interface Transaction {
    scope: UndoScope;
    label?: string;
    /** Diff snapshot: only keys that changed. Undo applies this; redo
     *  captures the current state of the same keys. */
    diff: Partial<EngineStoreState>;
    /** Origin timestamp (ms) for debug / debounce. */
    timestamp: number;
}

export interface HistorySliceState {
    paramUndoStack: Transaction[];
    paramRedoStack: Transaction[];
    cameraUndoStack: Transaction[];
    cameraRedoStack: Transaction[];
    /** Pre-interaction snapshot captured by beginParamTransaction. */
    interactionSnapshot: Partial<EngineStoreState> | null;
}

export interface HistorySliceActions {
    undo: (scope: UndoScope) => boolean;
    redo: (scope: UndoScope) => boolean;
    canUndo: (scope: UndoScope) => boolean;
    canRedo: (scope: UndoScope) => boolean;
    peekUndo: (scope: UndoScope) => Transaction | null;
    peekRedo: (scope: UndoScope) => Transaction | null;
    clearHistory: () => void;

    // Canonical entry points.
    beginParamTransaction: () => void;
    endParamTransaction: () => void;
    pushCameraTransaction: (state: CameraState, options?: CameraMoveOptions) => void;
    beginCameraTransaction: () => void;

    // Backward-compat shims.
    handleInteractionStart: (mode?: 'camera' | 'param' | CameraState) => void;
    handleInteractionEnd: () => void;
    undoParam: () => void;
    redoParam: () => void;
    undoCamera: () => void;
    redoCamera: () => void;
    resetParamHistory: () => void;
}

export type HistorySlice = HistorySliceState & HistorySliceActions;

/** Snapshots every registered feature's slice state + any top-level
 *  preset-round-trippable fields. Generic: iterates the feature
 *  registry so new features are captured automatically. */
const getParamSnapshot = (s: EngineStoreState): Partial<EngineStoreState> => {
    const snap: Partial<EngineStoreState> = {
        renderRegion: s.renderRegion ? { ...s.renderRegion } : null,
    };
    for (const feat of featureRegistry.getAll()) {
        const featureState = (s as any)[feat.id];
        if (featureState) {
            (snap as any)[feat.id] = JSON.parse(JSON.stringify(featureState));
        }
    }
    // Modular node-graph (a patched slice, not a feature, so it's skipped by the
    // loop above). Capture only `graph` — restore routes through setGraph, which
    // recomputes `pipeline` + bumps `pipelineRevision` + emits CONFIG. Guarded so
    // apps without the modular slice installed (fluid/fractal toys) stay no-ops.
    if ((s as any).graph) {
        (snap as any).graph = JSON.parse(JSON.stringify((s as any).graph));
    }
    // LFO modulators live in a top-level `animations` array, not a feature
    // slice, so the loop above skips it. Capture it so edits to LFO sliders
    // (period / min / max / phase / smoothing) are undoable. Restore routes
    // through setAnimations. Always present on the engine store (defaults to
    // []), absent on apps that never registered it — the existence check
    // keeps those a no-op.
    if ((s as any).animations !== undefined) {
        (snap as any).animations = JSON.parse(JSON.stringify((s as any).animations));
    }
    // External providers (e.g. the palette generator's curves/slots in their own store).
    for (const [key, p] of _historyProviders) {
        if (p.onDemand) continue;
        (snap as any)[EXT_PREFIX + key] = JSON.parse(JSON.stringify(p.capture()));
    }
    return snap;
};

/** Current value of a snapshot key: external-provider keys (`__ext__*`) read from
 *  their provider's capture(); everything else from the engine store. The single
 *  source of the ext-key rule, shared by the redo/undo capture below AND the
 *  end-of-transaction diff — so they can't disagree on where an ext key's value
 *  comes from (a mismatch silently pushes spurious undo entries). */
const readSnapshotKey = (k: string, current: EngineStoreState): unknown =>
    k.startsWith(EXT_PREFIX)
        ? _historyProviders.get(k.slice(EXT_PREFIX.length))?.capture()
        : (current as any)[k];

/** What the end-of-transaction diff compares for a key: an ext key whose provider declares
 *  `changeOf` is compared through it; everything else as it is. */
const changeView = (k: string, v: unknown): unknown => {
    if (!k.startsWith(EXT_PREFIX) || v === undefined) return v;
    const p = _historyProviders.get(k.slice(EXT_PREFIX.length));
    return p?.changeOf ? p.changeOf(v) : v;
};

/** Is this snapshot key a CONTEXT provider's (see `HistoryProvider.context`)? */
const isContextKey = (k: string): boolean =>
    k.startsWith(EXT_PREFIX) && !!_historyProviders.get(k.slice(EXT_PREFIX.length))?.context;

const captureStateForKeys = (keys: string[], current: EngineStoreState): Partial<EngineStoreState> => {
    const snap: Partial<EngineStoreState> = {};
    for (const k of keys) {
        const v = readSnapshotKey(k, current);
        // Clone ext-provider values so the stacked snapshot is stable against later
        // store mutation (engine-store fields are already replaced by reference on set).
        (snap as any)[k] = k.startsWith(EXT_PREFIX) && v !== undefined ? JSON.parse(JSON.stringify(v)) : v;
    }
    return snap;
};

const applyStateRestore = (data: Partial<EngineStoreState>, set: any, get: any) => {
    const actions = get();
    // Split engine-store keys from external-provider keys (the latter aren't store fields).
    const engineData: Record<string, any> = {};
    const extKeys: string[] = [];
    for (const k of Object.keys(data)) {
        if (k.startsWith(EXT_PREFIX)) extKeys.push(k);
        else engineData[k] = (data as any)[k];
    }
    set(engineData);
    for (const k of Object.keys(engineData)) {
        const val = engineData[k];
        if (k === 'formula') { FractalEvents.emit('config', { formula: val }); continue; }
        const setterName = 'set' + k.charAt(0).toUpperCase() + k.slice(1);
        if (typeof actions[setterName] === 'function') actions[setterName](val);
    }
    for (const k of extKeys) {
        _historyProviders.get(k.slice(EXT_PREFIX.length))?.restore((data as any)[k]);
    }
    getProxy().resetAccumulation();
};

const MAX_STACK = 50;
/** The newest camera step made by a move that may be continued (see `CameraMoveOptions`). */
let lastCameraMove: Transaction | null = null;

type CameraSnapshot = Partial<EngineStoreState> & Record<string, any>;
/** Do two camera snapshots show the same picture? The offset is compared by its sum: one position
 *  has many high + low splits. The distance is a probe reading, not part of the pose. */
const sameCamera = (a: CameraSnapshot, b: CameraSnapshot): boolean => {
    for (const k of ['x', 'y', 'z']) {
        const p = ({ sceneOffset: o }: CameraSnapshot) => { const v = (o ?? {}) as Record<string, number>; return (v[k] ?? 0) + (v[k + 'L'] ?? 0); };
        if (Math.abs(p(a) - p(b)) > 1e-12 * (1 + Math.abs(p(b)))) return false;
    }
    const rot = (s: CameraSnapshot, k: string) => ((s.cameraRot ?? {}) as Record<string, number>)[k] ?? 0;
    // q and -q are one rotation, and OrbitControls hands back either.
    const turned = (sign: number) => ['x', 'y', 'z', 'w']
        .some((k) => Math.abs(rot(a, k) - sign * rot(b, k)) > 1e-9);
    if (turned(1) && turned(-1)) return false;
    return Object.keys(a).every((k) => !k.startsWith(EXT_PREFIX) || JSON.stringify(a[k]) === JSON.stringify(b[k]));
};

const stackKeys = (scope: UndoScope) => scope === 'camera'
    ? { undo: 'cameraUndoStack' as const, redo: 'cameraRedoStack' as const }
    : { undo: 'paramUndoStack' as const, redo: 'paramRedoStack' as const };

const trim = (arr: Transaction[]): Transaction[] =>
    arr.length > MAX_STACK ? arr.slice(-MAX_STACK) : arr;

export const createHistorySlice: StateCreator<
    EngineStoreState & EngineActions & HistorySlice,
    [["zustand/subscribeWithSelector", never]],
    [],
    HistorySlice
> = (set, get) => ({
    paramUndoStack: [],
    paramRedoStack: [],
    cameraUndoStack: [],
    cameraRedoStack: [],
    interactionSnapshot: null,

    // ── Canonical entry points ──────────────────────────────────────────

    beginParamTransaction: () => {
        set({ isUserInteracting: true });
        set({ interactionSnapshot: getParamSnapshot(get()) });
    },

    endParamTransaction: () => {
        set({ isUserInteracting: false });

        const { interactionSnapshot, aaMode, aaLevel, msaaSamples, dpr } = get() as any;

        // Restore DPR to interactive baseline.
        const targetDpr = (aaMode === 'Auto' || aaMode === 'Always') ? aaLevel : 1.0;
        if (Math.abs(dpr - targetDpr) > 0.0001) {
            set({ dpr: targetDpr });
            FractalEvents.emit('config', { msaaSamples: (aaMode === 'Auto' || aaMode === 'Always') ? msaaSamples : 1 });
            FractalEvents.emit('reset_accum', undefined);
        }

        if (!interactionSnapshot) return;

        const current = get();
        const diff: Partial<EngineStoreState> = {};
        let hasChanges = false;
        for (const k of Object.keys(interactionSnapshot)) {
            // Context never decides whether a bracket changed anything (see
            // `HistoryProvider.context`); it is added below, once an entry is being pushed.
            if (isContextKey(k)) continue;
            const prev = (interactionSnapshot as any)[k];
            // readSnapshotKey handles `__ext__*` provider keys, which are NOT engine-store
            // fields — reading `current[k]` for them would be undefined and make the key
            // compare unequal on EVERY bracket (a spurious undo entry for no-op gestures).
            const curr = readSnapshotKey(k, current);
            // `changeView`: a provider's `changeOf` can leave part of its capture out of this
            // test (it still rides in `prev`, so undo restores it).
            if (JSON.stringify(changeView(k, prev)) !== JSON.stringify(changeView(k, curr))) {
                (diff as any)[k] = prev;
                hasChanges = true;
            }
        }

        if (!hasChanges) {
            set({ interactionSnapshot: null });
            return;
        }
        // Context rides every entry, as it was when the bracket opened — appended last, so an
        // undo restores it after the content it describes.
        for (const k of Object.keys(interactionSnapshot)) {
            if (isContextKey(k)) (diff as any)[k] = (interactionSnapshot as any)[k];
        }

        const tx: Transaction = { scope: 'param', diff, timestamp: Date.now() };
        set((state: any) => ({
            paramUndoStack: trim([...state.paramUndoStack, tx]),
            paramRedoStack: [],
            interactionSnapshot: null,
        }));
    },

    pushCameraTransaction: (camState, options = {}) => {
        // A camera gesture is starting — flag the interactive state so the
        // engine can drop quality. Cleared by endParamTransaction (or its
        // handleInteractionEnd shim) on gesture end.
        set({ isUserInteracting: true });

        const stack = get().cameraUndoStack;
        const top = stack.length ? stack[stack.length - 1] : null;
        if (options.continues && top && top === lastCameraMove) return;

        const tx: Transaction = {
            scope: 'camera',
            label: 'Camera gesture',
            diff: {
                cameraRot: camState.rotation,
                ...(camState.sceneOffset !== undefined ? { sceneOffset: camState.sceneOffset } : {}),
                ...(camState.targetDistance !== undefined ? { targetDistance: camState.targetDistance } : {}),
                ...Object.fromEntries(Object.entries(options.with ?? {}).map(([k, v]) => [EXT_PREFIX + k, v])),
            } as Partial<EngineStoreState>,
            timestamp: Date.now(),
        };
        // Nothing has moved since the last step when that one leads to this very pose (a click into a
        // position field, a reset that is two calls): the two become one.
        let kept = stack;
        if (top) {
            const extKeys = Object.keys(top.diff).filter((k) => k.startsWith(EXT_PREFIX));
            const now = { ...captureStateForKeys(extKeys, get()), ...tx.diff };
            if (sameCamera(top.diff, now)) { kept = stack.slice(0, -1); tx.diff = now; }
        }
        set({ cameraUndoStack: trim([...kept, tx]), cameraRedoStack: [] });
        lastCameraMove = tx;
    },

    beginCameraTransaction: () => {
        // Record the CURRENT camera pose into the camera-scope undo stack.
        // Call at the START of a camera edit (the advanced-panel position /
        // rotation vector inputs) — before the first onChange — so undo
        // restores the pre-edit pose. Mirrors how orbit / fly gestures call
        // pushCameraTransaction at gesture start. pushCameraTransaction drops
        // undefined sceneOffset / targetDistance, so passing the raw store
        // values is safe even on apps that don't track them.
        const s = get() as any;
        get().pushCameraTransaction({
            position: { x: 0, y: 0, z: 0 },
            rotation: s.cameraRot,
            sceneOffset: s.sceneOffset,
            targetDistance: s.targetDistance,
        } as CameraState);
    },

    // ── Scoped undo / redo ─────────────────────────────────────────────

    undo: (scope) => {
        const keys = stackKeys(scope);
        let undoStack = (get() as any)[keys.undo] as Transaction[];
        // A camera step that leads to where the camera already is would look like a dead key.
        while (scope === 'camera' && undoStack.length > 0) {
            const top = undoStack[undoStack.length - 1].diff;
            if (!sameCamera(top, captureStateForKeys(Object.keys(top), get()))) break;
            undoStack = undoStack.slice(0, -1);
            set({ cameraUndoStack: undoStack });
        }
        if (undoStack.length === 0) return false;

        const tx = undoStack[undoStack.length - 1];
        const txKeys = Object.keys(tx.diff);
        const redoDiff = captureStateForKeys(txKeys, get());
        const redoTx: Transaction = { scope: tx.scope, label: tx.label, diff: redoDiff, timestamp: Date.now() };

        applyStateRestore(tx.diff, set, get);

        set((state: any) => ({
            [keys.undo]: state[keys.undo].slice(0, -1),
            [keys.redo]: [...state[keys.redo], redoTx],
        }));
        return true;
    },

    redo: (scope) => {
        const keys = stackKeys(scope);
        const redoStack = (get() as any)[keys.redo] as Transaction[];
        if (redoStack.length === 0) return false;

        const tx = redoStack[redoStack.length - 1];
        const txKeys = Object.keys(tx.diff);
        const undoDiff = captureStateForKeys(txKeys, get());
        const undoTx: Transaction = { scope: tx.scope, label: tx.label, diff: undoDiff, timestamp: Date.now() };

        applyStateRestore(tx.diff, set, get);

        set((state: any) => ({
            [keys.undo]: [...state[keys.undo], undoTx],
            [keys.redo]: state[keys.redo].slice(0, -1),
        }));
        return true;
    },

    canUndo: (scope) => ((get() as any)[stackKeys(scope).undo] as Transaction[]).length > 0,
    canRedo: (scope) => ((get() as any)[stackKeys(scope).redo] as Transaction[]).length > 0,
    peekUndo: (scope) => {
        const st = (get() as any)[stackKeys(scope).undo] as Transaction[];
        return st.length === 0 ? null : st[st.length - 1];
    },
    peekRedo: (scope) => {
        const st = (get() as any)[stackKeys(scope).redo] as Transaction[];
        return st.length === 0 ? null : st[st.length - 1];
    },
    clearHistory: () => set({
        paramUndoStack: [],
        paramRedoStack: [],
        cameraUndoStack: [],
        cameraRedoStack: [],
        interactionSnapshot: null,
    }),

    // ── Backward-compat shims ──────────────────────────────────────────

    handleInteractionStart: (mode) => {
        // The legacy CameraState overload is gone; route the typed
        // case to pushCameraTransaction so anything still passing a
        // camera state object keeps working until callers migrate.
        if (mode && typeof mode === 'object' && (mode as any).position) {
            get().pushCameraTransaction(mode as CameraState);
            return;
        }
        // The advanced-panel camera vector inputs pass the string 'camera'.
        // These edit sceneOffset / cameraRot, which the PARAM snapshot does
        // not capture, and whose restore needs the teleport that
        // undoCamera/redoCamera fire. Route them to the CAMERA scope instead
        // of the param stack, matching orbit / fly gestures. Without this,
        // the edit produced an empty param diff → no undo entry at all.
        if (mode === 'camera') {
            get().beginCameraTransaction();
            return;
        }
        get().beginParamTransaction();
    },
    handleInteractionEnd: () => { get().endParamTransaction(); },
    undoParam: () => { get().undo('param'); },
    redoParam: () => { get().redo('param'); },
    undoCamera: () => { get().undo('camera'); },
    redoCamera: () => { get().redo('camera'); },
    resetParamHistory: () => { get().clearHistory(); },
});
