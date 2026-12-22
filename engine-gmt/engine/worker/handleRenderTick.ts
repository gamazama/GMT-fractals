/**
 * Per-frame render tick — the hot loop that drives the offscreen canvas.
 *
 * Sequence:
 *   1. Apply main-thread camera + (atomic) sceneOffset.
 *   2. Run the FractalEngine update + compute pipeline.
 *   3. Optional held-final-frame fast path (BucketRenderer post-render hold).
 *   4. Multi-pass bloom (when intensity > 0).
 *   5. Display blit + GL flush.
 *   6. Shadow-state shadow back to main thread.
 *   7. Depth-readback / focus-pick tick (after blit, doesn't affect frame timing).
 *
 * Pulled out of renderWorker.ts so the file's message dispatcher reads
 * as routing, not a 130-line tick body.
 */

import type * as THREE from 'three';
import type { FractalEngine } from '../FractalEngine';
import type { BloomPass } from '../BloomPass';
import type { WorkerDepthReadback } from './WorkerDepthReadback';
import type { WorkerExporter } from './WorkerExporter';
import type { MainToWorkerMessage, WorkerToMainMessage, WorkerShadowState } from './WorkerProtocol';
import { bucketRenderer } from '../BucketRenderer';
import { framePerf } from './framePerf';

/** Shared no-modulation dict. Safe to alias: `engine.modulations` is read-only
 *  downstream (UniformManager indexes it; nothing writes through it). */
const EMPTY_MODULATIONS: Record<string, number> = Object.freeze({});

// Per-frame timing lives in `framePerf.ts` — a runtime, opt-in probe (the worker
// half of `?perf` and of `npm run bench:audio`). It replaced a compile-time
// `DEBUG_FRAME_TIMING` block here; the reading guide that block carried moved
// with it.

// ── FIX: bound frames-in-flight (fence-gate) ─────────────────────────────────
// Root cause of the fly-stutter: the worker submits a full-frame raymarch on
// every tick via gl.flush() (non-blocking) and never checks whether the GPU
// finished the previous frame. Under load the GPU queue balloons (measured
// submit→done latency climbed past 500ms and kept growing) and drains in bursts
// → the image lags ~½s behind the camera and updates unevenly.
//
// The gate holds at most ONE frame in flight: a fence is armed after each blit
// and the next frame won't start until it signals — so latency collapses to ~one
// frame and the cadence evens out at the GPU's true sustainable rate. When the
// GPU is still busy the tick is skipped and the scheduler retries with the LATEST
// camera (coalesced), so we never render stale. The same fence doubles as
// framePerf's fence-latency reading. Inactive during bucket/export (own pacing). Flip
// BOUND_FRAMES_IN_FLIGHT to false to A/B against the old render-ahead behaviour.
const BOUND_FRAMES_IN_FLIGHT = true;
let _inflightFence: WebGLSync | null = null;
let _inflightT0 = 0;

// ── Gate retry pacing ────────────────────────────────────────────────────────
// While a tick is pending and the GPU is still busy, the scheduler in
// renderWorker.ts re-polls the fence on a timer. That timer used to be a flat
// 4 ms, which is the gate's whole granularity: a frame that finishes 0.1 ms
// after a poll waits the other 3.9 ms for nothing. For a GPU-bound scene that
// is pure lost throughput — measured 2026-10-04 at 1528x1024 on an RTX 2070:
// MengerSponge 19.0 ms of GPU per frame, delivered every 22.1 ms.
//
// So the retry is now timed from what the last frames actually took: sleep
// until just before the fence is due, then poll every millisecond. The first
// sleep aims at 80 % of the smoothed latency, never the whole of it — a sleep
// tuned to the full latency could never observe a frame getting FASTER (the
// reading would be censored at the sleep), and adaptive resolution makes
// frames faster all the time.
const GATE_POLL_MS = 1;
let _fenceEmaMs = 0;

/** How long the scheduler should wait before re-polling the in-flight fence. */
export function gateRetryDelayMs(): number {
    if (!_inflightFence || !_inflightT0 || _fenceEmaMs <= 0) return GATE_POLL_MS;
    const wait = _fenceEmaMs * 0.8 - (performance.now() - _inflightT0);
    return wait > GATE_POLL_MS ? Math.min(wait, 16) : GATE_POLL_MS;
}

// Wall-clock of the last rendered frame, for frame-rate-independent smoothing.
// The worker renders on its own (gated) cadence, decoupled from the main thread's
// per-tick delta — so the camera-smoothing / accumulation-reset step in
// engine.update() must advance by ACTUAL elapsed time between rendered frames,
// not msg.delta (one main-thread RAF). Otherwise, when frames are gated, the
// smoothed camera under-steps ~10× and crawls toward the target for many frames,
// keeping `userMoved` true → accumulation resets every frame → never settles, and
// tiling can't engage (full frames the whole time). See VirtualSpace.updateSmoothing.
let _lastRenderWallMs = 0;

// What the topbar's FPS and SPS are made of. A frame counts once the next one starts, so its time is
// known: `ms` is the time spent on the frames counted, and no more. Ticks that drew nothing (a
// pause, a finished picture) and the wait before a `resumed` tick are in neither, so
// frames / ms is how fast the fractal draws, also over a moment it only drew for part of.
const _drawn = { frames: 0, ms: 0, samples: 0, busy: false };
/** Whole-picture samples the last tick drew: 1, a band's share of one, or 0 for a tick that drew nothing. */
let _lastDraw = 0;
export const drawnSoFar = (): NonNullable<WorkerShadowState['drawn']> => _drawn;

/** Live refs the tick reads on every frame. Each may be null until BOOT
 *  finishes wiring the engine; the tick early-outs before touching them. */
export interface RenderTickRefs {
    engine:        FractalEngine | null;
    renderer:      THREE.WebGLRenderer | null;
    canvas:        OffscreenCanvas | null;
    camera:        THREE.PerspectiveCamera | null;
    displayScene:  THREE.Scene | null;
    displayCamera: THREE.OrthographicCamera | null;
    displayMesh:   THREE.Mesh | null;
    bloomPass:     BloomPass | null;
    depthReadback: WorkerDepthReadback;
    /** Active export claims the GPU — tick early-outs while it's running. */
    exporter:      WorkerExporter | null;
}

export interface RenderTickHooks {
    /** Tick counter, advanced once per call (including early-outs). */
    incTickCount: () => number;
    postMsg:      (msg: WorkerToMainMessage, transfer?: Transferable[]) => void;
    getShadowState: () => WorkerShadowState;
}

export const handleRenderTick = (
    refs: RenderTickRefs,
    msg: Extract<MainToWorkerMessage, { type: 'RENDER_TICK' }>,
    hooks: RenderTickHooks,
): boolean => {
    const { engine, renderer, camera, displayScene, displayCamera, displayMesh,
            canvas, exporter, bloomPass, depthReadback } = refs;

    if (!engine || !renderer || !camera || !displayScene || !displayCamera) {
        hooks.incTickCount();
        return true;
    }
    if (!engine.isBooted) {
        hooks.incTickCount();
        // Still send shadow state so main thread sees compilation status.
        hooks.postMsg({ type: 'FRAME_READY', bitmap: null, state: hooks.getShadowState() });
        return true;
    }
    // Skip normal rendering during export — WorkerExporter drives the GPU.
    if (exporter?.active) {
        _lastDraw = 0;
        hooks.incTickCount();
        return true;
    }

    const _perfOn = framePerf.on;
    const _ftEntry = _perfOn ? performance.now() : 0;
    if (_perfOn) framePerf.gpuPoll(renderer.getContext() as WebGL2RenderingContext);

    // ── Frames-in-flight gate (poll) ──
    // If the previous frame is still executing on the GPU, skip this tick rather
    // than piling another full frame onto the queue. Returning false tells the
    // scheduler to retry shortly with the latest (coalesced) camera. The same
    // fence signal feeds framePerf's fence-latency stat. See block at top of file.
    const _gateActive = BOUND_FRAMES_IN_FLIGHT
        && !bucketRenderer.getIsRunning() && !bucketRenderer.isHoldingFinalFrame();
    if (_inflightFence) {
        const _gl = renderer.getContext() as WebGL2RenderingContext;
        // Decide whether the previous frame's GPU work is done. This MUST be
        // un-wedgeable: any path that leaves the gate skipping forever freezes the
        // image. Three guards:
        //  • SYNC_FLUSH_COMMANDS_BIT — the fence is armed after the frame's
        //    gl.flush(), so without forcing a flush here it is never pushed to the
        //    GPU when nothing else renders (static max-SPS accumulation) and never
        //    signals.
        //  • WAIT_FAILED / a thrown call (fence from a lost context, driver error)
        //    is treated as "done" — better to render-ahead once than to freeze.
        //  • If we are NOT gating in this mode (bucket / held-final-frame), drop the
        //    fence regardless so a stale one can't carry into the next live frame.
        let _done = true;
        try {
            const _s = _gl.clientWaitSync(_inflightFence, _gl.SYNC_FLUSH_COMMANDS_BIT, 0);
            _done = _s === _gl.ALREADY_SIGNALED || _s === _gl.CONDITION_SATISFIED || _s === _gl.WAIT_FAILED;
            if (_inflightT0 && _s !== _gl.WAIT_FAILED && _done) {
                const _lat = performance.now() - _inflightT0;
                _fenceEmaMs = _fenceEmaMs > 0 ? _fenceEmaMs * 0.7 + _lat * 0.3 : _lat;
                if (_perfOn) framePerf.noteFence(_lat);
            }
        } catch {
            _done = true; // invalid/dead sync — never block on it
        }
        if (_done || !_gateActive) {
            try { _gl.deleteSync(_inflightFence); } catch { /* already invalid */ }
            _inflightFence = null;
        } else {
            if (_perfOn) framePerf.noteSkip();
            return false; // GPU still busy and we're gating — don't render-ahead
        }
    }

    // ── Apply main-thread camera ──
    camera.position.set(msg.camera.position[0], msg.camera.position[1], msg.camera.position[2]);
    camera.quaternion.set(msg.camera.quaternion[0], msg.camera.quaternion[1], msg.camera.quaternion[2], msg.camera.quaternion[3]);
    camera.fov = msg.camera.fov;
    camera.aspect = msg.camera.aspect;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();

    // Atomic offset sync: when the main thread absorbs orbit camera.position
    // into offset, both arrive together in this RENDER_TICK — no 1-frame mismatch.
    if (msg.syncOffset) {
        engine.virtualSpace.state = msg.offset;
    }
    // Otherwise: VirtualSpace offset is updated via OFFSET_SHIFT/OFFSET_SET messages only.
    // Do NOT override from RENDER_TICK — the store's sceneOffset lags behind real-time
    // offset_shift events from fly mode / orbit pivot, causing frame jumping.

    if (msg.renderState) {
        engine.setRenderState(msg.renderState);
    }

    // Modulation offsets that reach the shader through UniformManager.syncFrame
    // rather than through a uniform write (geometry rotation, camera, lights).
    // REPLACE wholesale, and replace even when the message carries nothing: the
    // dict is the frame's complete set, so a target that stopped being modulated
    // must vanish from it or its offset stays applied forever. Assigned before
    // the update/syncFrame below, which is the only reader.
    engine.modulations = msg.modulations ?? EMPTY_MODULATIONS;

    // FractalEngine.update releases any held final frame when the user has moved
    // camera / changed params; the held path below only runs when no interaction
    // has occurred.
    //
    // Use REAL elapsed time between rendered frames (not msg.delta, one main-thread
    // RAF) so camera smoothing settles in correct wall-clock time regardless of the
    // gated render cadence. Clamped like the main thread's clampedDelta to avoid a
    // tab-switch/pause feeding a huge step. See _lastRenderWallMs.
    const _nowMs = performance.now();
    const realDelta = _lastRenderWallMs > 0
        ? Math.min((_nowMs - _lastRenderWallMs) / 1000, 0.1)
        : msg.delta;
    if (_lastDraw > 0 && !msg.resumed) {
        _drawn.frames++; _drawn.ms += _nowMs - _lastRenderWallMs; _drawn.samples += _lastDraw;
    }
    _lastDraw = 0; _drawn.busy = false;
    _lastRenderWallMs = _nowMs;
    engine.update(camera, realDelta, {}, false);
    if (_perfOn) framePerf.notePhase('update', performance.now() - _nowMs);

    // ── Held final-frame path ──
    // After Refine View / Preview Region finishes, BucketRenderer retains its final
    // composite and re-blits it each tick. Skip compute + normal display while
    // holding — otherwise the normal display path would overwrite the final image.
    if (bucketRenderer.isHoldingFinalFrame()) {
        bucketRenderer.blitHeldFinalFrame();
        hooks.incTickCount();
        hooks.postMsg({ type: 'FRAME_READY', bitmap: null, state: hooks.getShadowState() });
        return true;
    }

    if (_perfOn) framePerf.gpuBegin(renderer.getContext() as WebGL2RenderingContext);
    const _accumBefore = _perfOn ? engine.pipeline.accumulationCount : 0;
    const _ftC0 = _perfOn ? performance.now() : 0;
    const _drawsBefore = engine.pipeline.frameCount;
    engine.compute(renderer);
    _lastDraw = (engine.pipeline.frameCount - _drawsBefore) * (engine.isTilingActive ? engine.traceRegionArea : 1);
    _drawn.busy = _lastDraw > 0;
    const _ftComputeMs = _perfOn ? performance.now() - _ftC0 : 0;
    if (_perfOn) framePerf.gpuMark(renderer.getContext() as WebGL2RenderingContext);
    const _ftD0 = _perfOn ? performance.now() : 0;
    if (_perfOn) {
        framePerf.notePhase('compute', _ftComputeMs);
        const res = engine.mainUniforms.uResolution?.value;
        framePerf.noteTrace(engine.traceRegionArea, engine.pipeline.isHolding, res ? res.x * res.y : 0,
            engine.isTilingActive, !!engine.state.isSceneAnimating, _accumBefore, engine.pipeline.accumulationCount);
    }

    // ── Blit first — submit display frame to the GPU before any readback work ──
    // Consistent frame timing: display render is always the first thing after
    // compute, with no variable-cost operations in between.
    const outputTex = engine.pipeline.getOutputTexture();
    const tickCount = hooks.incTickCount();
    if (outputTex && canvas) {
        // Assign display material on first frame after engine boot.
        if (displayMesh && displayMesh.material !== engine.materials.displayMaterial) {
            displayMesh.material = engine.materials.displayMaterial;
        }

        // Multi-pass bloom (skipped when intensity = 0).
        const bloomIntensity = engine.mainUniforms.uBloomIntensity?.value ?? 0;
        if (bloomIntensity > 0.001 && bloomPass) {
            const threshold = engine.mainUniforms.uBloomThreshold?.value ?? 0.5;
            const radius    = engine.mainUniforms.uBloomRadius?.value ?? 1.5;
            bloomPass.render(outputTex, renderer, threshold, radius);
            engine.materials.displayMaterial.uniforms.uBloomTexture.value = bloomPass.getOutput();
        } else {
            engine.materials.displayMaterial.uniforms.uBloomTexture.value = null;
        }

        engine.materials.displayMaterial.uniforms.map.value = outputTex;

        renderer.setRenderTarget(null);
        renderer.clear();

        // Bucket render: each tile's output may not match the canvas aspect (e.g.
        // 2×1 tile grid on a square output produces 1:2 tiles on a 1:1 canvas).
        // Stretching to fill the canvas would distort the live preview during
        // render. Letterbox the tile into a centered rect matching its own
        // aspect so the preview matches what gets saved.
        const gl = renderer.getContext();
        const boxTapsUniform = engine.materials.displayMaterial.uniforms.uPreviewBoxTaps;
        if (bucketRenderer.getIsRunning()) {
            const [tileW, tileH] = bucketRenderer.getCurrentTilePixelSize();
            const cW = canvas.width, cH = canvas.height;
            if (tileW > 0 && tileH > 0) {
                const tileAspect = tileW / tileH;
                const canvasAspect = cW / Math.max(1, cH);
                let vx = 0, vy = 0, vw = cW, vh = cH;
                if (Math.abs(tileAspect - canvasAspect) > 0.002) {
                    if (tileAspect > canvasAspect) {
                        vh = Math.floor(cW / tileAspect);
                        vy = Math.floor((cH - vh) / 2);
                    } else {
                        vw = Math.floor(cH * tileAspect);
                        vx = Math.floor((cW - vw) / 2);
                    }
                }
                // NxN box average in displayMaterial when the source tile is
                // larger than its on-canvas footprint. Bilinear-only would only
                // sample 4 of every (ratio^2) source texels and look pixelated.
                // The kernel spaces taps by 1/uResolution, so uResolution MUST be
                // the tile texture size — UniformManager skips its uResolution sync
                // while bucket rendering, so set it here or the taps smear across
                // (tileRes/viewportRes)× too many texels and the preview blurs.
                engine.materials.displayMaterial.uniforms.uResolution.value.set(tileW, tileH);
                if (boxTapsUniform) {
                    const ratio = Math.max(tileW / Math.max(1, vw), tileH / Math.max(1, vh));
                    boxTapsUniform.value = Math.min(8, Math.max(1, Math.ceil(ratio)));
                }
                renderer.setViewport(vx, vy, vw, vh);
                renderer.render(displayScene, displayCamera);
                renderer.setViewport(0, 0, cW, cH);
            } else {
                if (boxTapsUniform) boxTapsUniform.value = 1;
                renderer.render(displayScene, displayCamera);
            }
        } else {
            if (boxTapsUniform) boxTapsUniform.value = 1;
            renderer.render(displayScene, displayCamera);
        }

        // Flush GPU command queue — starts executing the display frame
        // immediately. Without this, the driver may batch commands and
        // execute them later, causing variable presentation timing.
        if (_perfOn) framePerf.gpuEnd(gl as WebGL2RenderingContext);
        gl.flush();
        // Arm the frames-in-flight fence (and framePerf's fence-latency reading).
        // Only when none is pending, so gate-off A/B still measures clean,
        // non-overlapping frames rather than overwriting an unsignalled fence.
        if ((BOUND_FRAMES_IN_FLIGHT || _perfOn) && !_inflightFence) {
            const gl2 = gl as WebGL2RenderingContext;
            _inflightFence = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
            _inflightT0 = performance.now();
        }
    }
    // No display pass this frame (no output texture yet) — still close the query.
    if (_perfOn) framePerf.gpuEnd(renderer.getContext() as WebGL2RenderingContext);
    const _ftR0 = _perfOn ? performance.now() : 0;
    if (_perfOn) framePerf.notePhase('display', _ftR0 - _ftD0);

    hooks.postMsg({ type: 'FRAME_READY', bitmap: null, state: hooks.getShadowState() });

    // Depth readback / focus pick — runs after blit so it doesn't affect display timing.
    depthReadback.tick(engine, renderer, tickCount, hooks.postMsg);
    if (_perfOn) framePerf.notePhase('readback', performance.now() - _ftR0);

    if (_perfOn) framePerf.noteFrame(_ftEntry, _ftComputeMs);
    return true;
};
