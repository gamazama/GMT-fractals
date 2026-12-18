/**
 * @module engine/AnimationEngine
 *
 * @assumption `tick()` / `scrub()` are silent no-ops until
 *   `connect(animStore, fractalStore)` has been called — apps that skip
 *   `bindStoreToEngine()` see no playback rather than a crash.
 */

import { Track, Keyframe } from '../types';
import { featureRegistry } from './FeatureSystem';
import { AnimationMath } from './math/AnimationMath';
import { binderRegistry } from './animation/binderRegistry';
import { isLogTrack } from './animation/logTrackRegistry';
import { evaluatePairedTrack } from './animation/cameraPairRegistry';

type ValueSetter = (val: number) => void;

/** Minimal store accessor shape — matches Zustand's getState/setState API. */
interface StoreAccessor {
    getState(): any;
    setState(partial: any): void;
}

/** Per-frame context passed to scrub hooks. Apps wiring camera-style
 *  composite binders (e.g. GMT's split-precision sceneOffset) read
 *  this to know whether to skip camera tracks (record-camera mode). */
export interface ScrubContext {
    frame: number;
    isPlaying: boolean;
    isRecording: boolean;
    recordCamera: boolean;
    /** True when binders that drive the camera should be skipped this
     *  frame (record-camera mode — the user is moving the camera and
     *  the timeline shouldn't fight back). */
    ignoreCamera: boolean;
}

export type ScrubHook = (ctx: ScrubContext) => void;

export class AnimationEngine {
    private binders: Map<string, ValueSetter> = new Map();
    private overriddenTracks: Set<string> = new Set();
    private heldOnRecord: Set<string> = new Set();

    private preScrubHooks: ScrubHook[] = [];
    private postScrubHooks: ScrubHook[] = [];

    /** Accumulated wall-clock time since the last frame advance, used by
     *  deterministic playback to throttle the timeline to project fps. */
    private detAccum = 0;

    // Injected store accessors — set via connect() from bridge layer
    private animStore: StoreAccessor | null = null;
    private fractalStore: StoreAccessor | null = null;

    /** Connect store accessors. Called from bindStoreToEngine() after stores are initialized. */
    public connect(animStore: StoreAccessor, fractalStore: StoreAccessor) {
        this.animStore = animStore;
        this.fractalStore = fractalStore;
    }
    
    public setOverriddenTracks(ids: Set<string>) {
        this.overriddenTracks = ids;
    }

    /** The `camera.*` tracks record-camera mode does NOT let go of. Set by
     *  `registerCameraKeyTracks` from its entries' `releaseOnRecord: false`
     *  (the flag lives there; this is where `scrub` can read it without
     *  importing a module that imports the stores). */
    public setCameraTracksHeldOnRecord(ids: Set<string>) {
        this.heldOnRecord = ids;
    }

    /** Register a function that runs before/after every scrub frame.
     *  Used by host apps that batch composite-track updates outside
     *  the binder pipeline — e.g. GMT's split-precision camera reads
     *  the live camera in `pre` and emits CAMERA_TELEPORT in `post`.
     *  Returns an unregister function so install*() teardowns don't
     *  leak. */
    public registerScrubHook(phase: 'pre' | 'post', fn: ScrubHook): () => void {
        const arr = phase === 'pre' ? this.preScrubHooks : this.postScrubHooks;
        arr.push(fn);
        return () => {
            const idx = arr.indexOf(fn);
            if (idx >= 0) arr.splice(idx, 1);
        };
    }

    /**
     * @assumption `binderRegistry.lookup` wins over `this.binders` per-id
     *   cache; checked first so a binder registered AFTER a DDFS-derived
     *   lookup still takes effect.
     */
    private getBinder(id: string): ValueSetter {
        // Explicit registration wins — checked BEFORE the per-id cache
        // so that registering a custom binder AFTER a previous lookup
        // (which would have cached a DDFS-derived writer in this.binders)
        // still takes effect immediately. The registry is O(1) lookup
        // itself; no second-level caching needed, and caching the
        // registered writer would leak stale entries across
        // register/unregister cycles.
        const registered = binderRegistry.lookup(id);
        if (registered) return registered.write;

        if (this.binders.has(id)) {
            return this.binders.get(id)!;
        }

        let binder: ValueSetter = () => {};

        // Camera-shaped composite tracks (`camera.active_index`,
        // `camera.unified.*`, `camera.rotation.*`) live on the host
        // app — see engine-gmt/animation/cameraBinders.ts. They
        // register via binderRegistry, which is consulted above
        // BEFORE this fallback chain. Tracks that fall through here
        // unmatched get a no-op binder.

        // Light Properties (Legacy format mapping)
        if (id.startsWith('lights.')) {
             const parts = id.split('.');
             const index = parseInt(parts[1]);
             const prop = parts[2];
             
             let newProp = "";
             if (prop === 'position') newProp = `pos${parts[3].toUpperCase()}`; // position.x -> posX
             else if (prop === 'color') newProp = "color"; 
             else newProp = prop; // intensity -> intensity
             
             const ddfsKey = `lighting.light${index}_${newProp}`;
             return this.getBinder(ddfsKey);
        }
        // 3. DDFS Lighting Array Mapping (lighting.light0_posX)
        //    `pos<Axis>` / `rot<Axis>` write one axis of the light's position / rotation.
        //    Any other prop writes the light's own field of that name, through the same
        //    `updateLight` the light's slider calls, when that field holds a number or is
        //    unset (a light's optional numeric fields are absent until first edited). A
        //    field holding anything else (a colour, a type, a flag) is not a track's to
        //    write: the binder leaves it alone. Until 2026-12-18 only two named scalars
        //    were bound, and keys on every other numeric light slider were dropped.
        //    Where these tracks write is declared for the export version by the app
        //    (GMT_LIGHT_TRACK in engine-gmt's exportRunner.ts).
        else if (id.startsWith('lighting.light')) {
            const match = id.match(/lighting\.light(\d+)_(\w+)/);
            if (match) {
                const index = parseInt(match[1]);
                const prop = match[2];
                const actions = this.fractalStore!.getState();

                if (/^pos[XYZ]$/.test(prop)) {
                    const axis = prop.replace('pos', '').toLowerCase(); // X, Y, Z -> x, y, z
                    binder = (v) => {
                        const state = this.fractalStore!.getState();
                        const l = state.lighting?.lights[index];
                        if (l) {
                            const newPos = { ...l.position, [axis]: v };
                            actions.updateLight({ index, params: { position: newPos } });
                        }
                    };
                } else if (/^rot[XYZ]$/.test(prop)) {
                    const axis = prop.replace('rot', '').toLowerCase(); // X, Y, Z -> x, y, z
                    binder = (v) => {
                        const state = this.fractalStore!.getState();
                        const l = state.lighting?.lights[index];
                        if (l) {
                            const newRot = { ...l.rotation, [axis]: v };
                            actions.updateLight({ index, params: { rotation: newRot } });
                        }
                    };
                } else {
                    binder = (v) => {
                        const l = this.fractalStore!.getState().lighting?.lights[index];
                        if (!l) return;
                        const current = l[prop];
                        if (current !== undefined && typeof current !== 'number') return;
                        actions.updateLight({ index, params: { [prop]: v } });
                    };
                }
            }
        }
        // 4. Universal DDFS Resolver (Feature.Param)
        else if (id.includes('.')) {
            const parts = id.split('.');
            const parent = parts[0];
            const child = parts[1];

            const feature = featureRegistry.get(parent);

            if (feature) {
                const actions = this.fractalStore!.getState();
                const setterName = `set${parent.charAt(0).toUpperCase() + parent.slice(1)}`;
                const setter = (actions as any)[setterName];

                if (setter && typeof setter === 'function') {
                    // Writer helper: clone the current vec-shaped param,
                    // overwrite the named axis, commit the whole vec. Works
                    // for THREE.Vector{2,3,4} (has .clone()) and plain
                    // {x,y[,z,w]} objects (spread). Used by both the
                    // UNDERSCORE and DOT forms below.
                    const writeVecAxis = (base: string, axis: 'x' | 'y' | 'z' | 'w') => (v: number) => {
                        const state = this.fractalStore!.getState() as any;
                        const current = state[parent]?.[base];
                        if (current && typeof current === 'object') {
                            const next = typeof current.clone === 'function'
                                ? current.clone()
                                : { ...current };
                            next[axis] = v;
                            setter({ [base]: next });
                        }
                    };

                    // UNDERSCORE form — GMT convention used by AutoFeaturePanel's
                    // vec2/vec3/vec4 rendering: `featureId.paramName_<axis>`.
                    // Matches if the base name exists as a vec-like object
                    // in the slice (so `power_x` on a scalar `power` falls
                    // through to the scalar branch below).
                    const underscoreMatch = child.match(/^(.+)_([xyzw])$/);
                    if (underscoreMatch) {
                        const state = this.fractalStore!.getState() as any;
                        const base = underscoreMatch[1];
                        const axis = underscoreMatch[2] as 'x' | 'y' | 'z' | 'w';
                        const current = state[parent]?.[base];
                        if (current && typeof current === 'object' && axis in current) {
                            binder = writeVecAxis(base, axis);
                            this.binders.set(id, binder);
                            return binder;
                        }
                    }

                    // DOT form — kept as backward-compat for callers that
                    // encode the axis as a third path segment
                    // (phase-5-era `feature.param.axis`). Never produced
                    // by AutoFeaturePanel, but keyframes may exist in
                    // saved scenes from early phase-5 builds.
                    const thirdPart = parts[2];
                    if (thirdPart === 'x' || thirdPart === 'y' || thirdPart === 'z' || thirdPart === 'w') {
                        binder = writeVecAxis(child, thirdPart as 'x' | 'y' | 'z' | 'w');
                    } else {
                        // Standard scalar param.
                        binder = (v) => setter({ [child]: v });
                    }
                } else {
                    console.warn(`AnimationEngine: Setter ${setterName} not found for feature ${parent}`);
                }
            }
        }
        // 5. Direct Store Properties (Root level fallback)
        else {
            const actions = this.fractalStore!.getState();
            const setterName = 'set' + id.charAt(0).toUpperCase() + id.slice(1);
            if (typeof (actions as any)[setterName] === 'function') {
                binder = (v) => (actions as any)[setterName](v);
            }
        }

        this.binders.set(id, binder);
        return binder;
    }

    public tick(dt: number) {
        if (!this.animStore) return;
        const store = this.animStore.getState();
        if (!store.isPlaying) {
            this.detAccum = 0;
            return;
        }

        const fps = store.fps;
        const currentFrame = store.currentFrame;
        const duration = store.durationFrames;
        const loopMode = store.loopMode;

        // Deterministic playback: throttle wall-clock advancement to project
        // fps so the live preview plays at the same speed as the exported
        // video — at fps=30 the timeline advances 30 frames per real second
        // regardless of RAF rate (60Hz, 144Hz, etc). Each tick we accumulate
        // wall dt and emit integer frames once enough time has passed; if
        // RAF stalls, we catch up by emitting multiple frames in one tick.
        const deterministic = (store as { deterministicPlayback?: boolean }).deterministicPlayback;
        let deltaFrames: number;
        if (deterministic) {
            // Discard backlog from large gaps (tab hidden, debugger pause,
            // long render frame) — without this the timeline lurches forward
            // when focus returns.
            if (dt > 0.25) this.detAccum = 0;
            this.detAccum += dt;
            const frameDur = 1 / Math.max(1, fps);
            const steps = Math.floor(this.detAccum / frameDur);
            if (steps <= 0) return; // not enough wall time for a frame yet
            this.detAccum -= steps * frameDur;
            deltaFrames = steps;
        } else {
            deltaFrames = dt * fps;
        }
        let nextFrame = currentFrame + deltaFrames;
        
        if (nextFrame >= duration) {
            if (loopMode === 'Once' || store.isRecordingModulation) {
                nextFrame = duration;
                this.scrub(duration); // Commit final frame camera state before stopping
                this.animStore!.setState({ isPlaying: false, currentFrame: duration });
                if (store.isRecordingModulation) {
                    store.stopModulationRecording();
                }
                return;
            } else {
                nextFrame = 0; 
            }
        }
        
        this.animStore!.setState({ currentFrame: nextFrame });
        this.scrub(nextFrame);
    }

    /**
     * @assumption Non-float tracks (`track.type !== 'float'`) are silently
     *   dropped — bool/enum/string/image tracks get no step/interpolation
     *   behaviour from the engine.
     * @assumption `ignoreCamera = isPlaying && isRecording && recordCamera`
     *   skips the `camera.*` tracks in record-camera mode; `camera.position`
     *   and `camera.offset` are also hardcoded-skipped unconditionally
     *   (legacy carve-out).
     * @invariant In record-camera mode a `camera.*` track registered with
     *   `releaseOnRecord: false` (`registerCameraKeyTracks`) is still driven,
     *   and every other `camera.*` track, registered or not, is let go —
     *   proven by: npm run test:key-payload ("is still driven while the
     *   camera is recorded", "is let go").
     */
    public scrub(frame: number) {
        if (!this.animStore) return;
        const state = this.animStore.getState();
        const { isPlaying, isRecording, recordCamera, isRecordingModulation, recordingSnapshot } = state;
        // During modulation recording, evaluate the SNAPSHOT taken at recording start
        // rather than the live sequence. The live sequence is being mutated each tick
        // (batchAddKeyframes) and the modulation overlay only fires when offset != 0;
        // reading the live sequence makes the rendered value jitter at the playhead
        // whenever the user briefly returns to zero offset.
        const sequence = isRecordingModulation && recordingSnapshot ? recordingSnapshot : state.sequence;
        const tracks = Object.values(sequence.tracks) as Track[];

        const ignoreCamera = isPlaying && isRecording && recordCamera;
        const ctx: ScrubContext = { frame, isPlaying, isRecording, recordCamera, ignoreCamera };

        // Pre-scrub hooks — apps with composite-track batching read the
        // live state into their own buffers here so the binders that
        // fire below see a fresh starting point.
        for (const h of this.preScrubHooks) h(ctx);

        for (let i = 0; i < tracks.length; i++) {
            const track = tracks[i];

            if (this.overriddenTracks.has(track.id)) continue;

            if (track.keyframes.length === 0) continue;
            if (track.type !== 'float') continue;

            if (track.id.includes('camera.position') || track.id.includes('camera.offset')) continue;

            if (ignoreCamera && track.id.startsWith('camera.') && !this.heldOnRecord.has(track.id)) continue;

            // Camera-pair tracks (pan + DD-pair lo-words tied to a zoom
            // track) interpolate via the linear-in-zoom formula so a
            // deep-zoom flythrough keeps visual pan velocity coherent
            // with the log-zoom curve. Falls through to standard
            // per-track interpolation when the track isn't paired or
            // the formula doesn't apply (no keys, etc.).
            const paired = evaluatePairedTrack(track.id, frame, sequence);
            const val = paired !== undefined ? paired : this.interpolate(track, frame);
            const binder = this.getBinder(track.id);
            binder(val);
        }

        // Post-scrub hooks — apps flush their batched composite-track
        // state here (GMT camera teleport / accumulation reset).
        for (const h of this.postScrubHooks) h(ctx);
    }

    /**
     * Public, side-effect-free evaluation of a single track at a frame —
     * for consumers that need the raw animated value without scrubbing the
     * whole engine (e.g. the AFX exporter sampling slider params). Routes
     * through the same interpolation as live playback, so postBehavior
     * (Loop / PingPong / …), log and rotation handling all match.
     */
    public evaluateTrack(track: Track, frame: number): number {
        return this.interpolate(track, frame);
    }

    /**
     * @assumption Log tracks evaluate in log-value space, Bezier included.
     *   A `Linear`/`Step` key lerps in `log(v)`; a `Bezier` key solves the
     *   curve in `(frame, log(v))` and `exp()`s back, so tangent y-values on
     *   a log track are LOG-UNITS, not absolute value-units. Auto-tangents
     *   are authored in the same space — `AnimationMath.calculateTangents`
     *   takes the matching `isLog` flag (callers pass `isLogTrack(id)`).
     *   Both branches fall back to linear-in-value when either endpoint is
     *   non-positive. See `engine/math/AnimationMath.ts` `interpolate()`.
     */
    private interpolate(track: Track, frame: number): number {
        const keys = track.keyframes;
        if (keys.length === 0) return 0;
        
        const firstKey = keys[0];
        const lastKey = keys[keys.length - 1];
        const isRotation = track.id.startsWith('camera.rotation') || track.id.includes('rot') || track.id.includes('phase') || track.id.includes('twist');
        const isLog = isLogTrack(track.id);

        if (frame > lastKey.frame) {
            const behavior = track.postBehavior || 'Hold';
            
            if (behavior === 'Hold') return lastKey.value;
            
            if (behavior === 'Continue') {
                let slope = 0;
                if (keys.length > 1) {
                    const prev = keys[keys.length - 2];
                    if (lastKey.interpolation === 'Linear') {
                         slope = (lastKey.value - prev.value) / (lastKey.frame - prev.frame);
                    } else if (lastKey.interpolation === 'Bezier') {
                         if (lastKey.leftTangent && Math.abs(lastKey.leftTangent.x) > 0.001) {
                             slope = lastKey.leftTangent.y / lastKey.leftTangent.x;
                         } else {
                             slope = (lastKey.value - prev.value) / (lastKey.frame - prev.frame);
                         }
                    }
                }
                return lastKey.value + slope * (frame - lastKey.frame);
            }

            const duration = lastKey.frame - firstKey.frame;
            if (duration <= 0.001) return lastKey.value;
            
            const timeSinceStart = frame - firstKey.frame;
            const cycleCount = Math.floor(timeSinceStart / duration);
            const localTime = firstKey.frame + (timeSinceStart % duration);
            
            const baseVal = this.evaluateCurveInternal(keys, localTime, isRotation, isLog);
            
            if (behavior === 'Loop') return baseVal;
            
            if (behavior === 'PingPong') {
                const isReversed = cycleCount % 2 === 1;
                if (isReversed) {
                    const reversedTime = lastKey.frame - (timeSinceStart % duration);
                    return this.evaluateCurveInternal(keys, reversedTime, isRotation, isLog);
                }
                return baseVal;
            }
            
            if (behavior === 'OffsetLoop') {
                const cycleDiff = lastKey.value - firstKey.value;
                return baseVal + (cycleDiff * cycleCount);
            }
        }
        
        if (frame < firstKey.frame) return firstKey.value;

        return this.evaluateCurveInternal(keys, frame, isRotation, isLog);
    }

    /**
     * The value at `frame` from the two keys around it: the FIRST pair (i, i + 1) with
     * keys[i].frame <= frame <= keys[i + 1].frame, the last key's value when none holds it. On a
     * key's own frame that is the pair that ENDS there.
     *
     * Keys in frame order are found by a binary search (a deep-zoom route's clock has thousands:
     * measured 2026-10-16, 2,033 keys, a path built and every frame placed, 1.6 s by the scan,
     * 77 ms by the search). Keys out of order - a hand-made scene loaded as it is - are scanned
     * from the start, as they always were. Which of the two an array gets is worked out once per
     * array (`keysInOrder`).
     *
     * @invariant The same pair as the scan from the start, so the same value to the bit, on every
     *   track - proven by: npm run check:deep-zoom-route ("engine: the key lookup is a binary
     *   search: the same values to the bit as the scan ..."). Falsified 2026-10-16: the search
     *   made to take the pair that STARTS on a key's frame (`>` for `>=`) -> that line red, 360
     *   of 28,534 values differ.
     * @assumption A key array the engine has evaluated is never reordered, nor a key's frame
     *   changed, in place: the store builds a new array for every edit (grep `replaceKeyframes` in
     *   store/animation/sequenceSlice.ts). An array changed in place after its first evaluation
     *   keeps the order it was found in.
     */
    private evaluateCurveInternal(keys: Keyframe[], frame: number, isRotation: boolean, isLog: boolean = false): number {
        const last = keys.length - 1;
        if (!keysInOrder(keys)) {
            for (let i = 0; i < last; i++) {
                const k1 = keys[i];
                const k2 = keys[i+1];

                if (frame >= k1.frame && frame <= k2.frame) {
                    return AnimationMath.interpolate(frame, k1, k2, isRotation, isLog);
                }
            }
            return keys[last].value;
        }
        // In order, the scan's pair is (j - 1, j) for the first j >= 1 with keys[j].frame >= frame.
        if (last < 1 || !(keys[0].frame <= frame && frame <= keys[last].frame)) return keys[last].value;
        let lo = 0, hi = last;
        while (hi - lo > 1) {
            const mid = (lo + hi) >> 1;
            if (keys[mid].frame >= frame) hi = mid; else lo = mid;
        }
        return AnimationMath.interpolate(frame, keys[hi - 1], keys[hi], isRotation, isLog);
    }

}

/** Per key array: are its frames in order (each no earlier than the one before)? Worked out once. */
const inOrder = new WeakMap<readonly Keyframe[], boolean>();
function keysInOrder(keys: readonly Keyframe[]): boolean {
    let known = inOrder.get(keys);
    if (known === undefined) {
        known = true;
        for (let i = 1; i < keys.length && known; i++) known = keys[i - 1].frame <= keys[i].frame;
        inOrder.set(keys, known);
    }
    return known;
}

export const animationEngine = new AnimationEngine();
