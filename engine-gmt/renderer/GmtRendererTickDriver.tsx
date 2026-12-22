/**
 * <GmtRendererTickDriver /> — direct port of GMT's `WorkerTickScene.tsx`.
 *
 * R3F component that drives the render worker via useFrame. Mounts INSIDE
 * the app's <Canvas> (from @react-three/fiber) and sends RENDER_TICK every
 * frame with camera + scene-offset + renderState.
 *
 * Phase ordering each frame:
 *   Priority 0: App's navigation / camera physics
 *   Priority 1: This driver — runs TickRegistry phases, then dispatches
 *
 * TickRegistry phases (runs in order each frame):
 *   SNAPSHOT → ANIMATE → OVERLAY → UI → [DISPATCH RENDER_TICK inline]
 *
 * NOTE: Phase C shell — the tick registrations below are commented out
 * because they live in `engine-gmt/features/*` which is still a Phase E
 * port. The component compiles + the per-frame dispatch works, but
 * animation and gizmo ticks won't fire until features land. GMT's FPS
 * counter / performance monitor ticks also defer to Phase E.
 */

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { getProxy } from '../engine/worker/WorkerProxy';
import { useEngineStore } from '../../store/engineStore';
import { useAnimationStore } from '../../store/animationStore';
import { FractalEvents, FRACTAL_EVENTS } from '../engine/FractalEvents';
import type { SerializedCamera, SerializedOffset } from '../engine/worker/WorkerProtocol';
import {
    setViewportCamera,
    setViewportCanvas,
    snapshotDisplayCamera,
    getViewportCamera,
} from '../engine/worker/ViewportRefs';
import { registerTick, runTicks, TICK_PHASE } from '../engine/TickRegistry';
import { viewport } from '../../engine/plugins/Viewport';
import { reportAccumulationToStore } from '../../store/slices/installAccumulationBindings';
import { buildRenderInteractionState, hasLiveModulationSource } from './renderInteractionState';
import { modulationEngine } from '../../engine/features/modulation/ModulationEngine';
import { targetInvalidatesAccumulation } from '../../engine/features/modulation/targetRouting';
import { applyLiveMod } from '../../engine/typedSlices';
import { getLiveModulationsNow } from '../../engine/animation/AnimationSystem';
import { INTERACTION_SOURCES } from '../interaction/interactionSources';

// ── Tick Registration — SNAPSHOT phase ──────────────────────────────────
// Capture the display camera for overlay components (light gizmos, drawing
// tools) that need the same camera state the worker is about to receive.

registerTick('snapshotDisplayCamera', TICK_PHASE.SNAPSHOT, () => {
    const cam = getViewportCamera();
    if (cam) snapshotDisplayCamera(cam);
});

// ── Feature-provided ticks — registered by features themselves at
//    module load (Phase E). Examples from GMT:
//      - 'animationTick'         ANIMATE   (features/animation/AnimationSystem)
//      - 'lightGizmoTick'        OVERLAY   (features/lighting/LightGizmo)
//      - 'drawingOverlayTick'    OVERLAY   (features/drawing/DrawingOverlay)
//      - 'lowFpsTick'             UI       (components/viewport/LowFpsWarning)
//      - 'trackRowTick'          UI        (features/animation/TrackRow)

// ── Component ────────────────────────────────────────────────────────

// Boot watchdog. The worker posts COMPILING:<message> just before its first
// compile blocks and BOOTED only after that compile finishes (renderWorker's
// IS_COMPILING bridge), so while booting `proxy.isCompiling` is the only sign
// of life — and a synchronous compile (Firefox is always single-stage) posts
// nothing in between, so there is no heartbeat to key a no-progress window on.
//
//   - Nothing has started compiling by BOOT_WATCHDOG_MS → assume the worker or
//     its WebGL context never came up, and surface the boot-failure panel.
//   - A compile IS in flight → wait until BOOT_COMPILE_CEILING_MS after it
//     began. A cold compile on an old CPU (Windows' shader compiler is
//     CPU-bound) can pass 30 s and still succeed; the 30 s ceiling used to
//     fail those machines outright (2026-09-23 report: GTX 480, Windows 7,
//     Firefox 115).
//
// Either way the failure is emitted `recoverable` — if the boot completes
// afterwards, LoadingScreen drops the panel and fades into the app.
const BOOT_WATCHDOG_MS = 30000;
const BOOT_COMPILE_CEILING_MS = 120000;

interface GmtRendererTickDriverProps {
    onLoaded?: () => void;
}

export const GmtRendererTickDriver: React.FC<GmtRendererTickDriverProps> = ({ onLoaded }) => {
    const { camera, size, gl } = useThree();
    const [isReady, setIsReady] = useState(false);
    const proxy = getProxy();
    const dpr = useEngineStore((s: any) => s.dpr);

    // Track latest viewport size in a ref so post-compile resize uses
    // current values, not stale closure captures from mount.
    const sizeRef = useRef({ width: size.width, height: size.height, dpr });
    sizeRef.current = { width: size.width, height: size.height, dpr };

    // Convergence-stop state (see the gate in useFrame): the last camera we
    // dispatched (for change detection). `lastInvalidateRef` is bumped by the wake
    // subscription below on any output-changing event so a settled loop re-arms.
    const convergeRef = useRef<{ lastCam: SerializedCamera | null; asking: boolean }>({ lastCam: null, asking: false });
    const lastInvalidateRef = useRef(0);

    // Register R3F camera + canvas for DOM overlays (light gizmos, etc.)
    useEffect(() => {
        setViewportCamera(camera);
        setViewportCanvas(gl.domElement);
    }, [camera, gl]);

    // Wait for worker boot + compile via event subscription.
    //
    // Previously a 300 × 100 ms poll: on boot failure it bailed silently
    // after 30 s, leaving the splash frozen forever (no `onLoaded` →
    // `isReady` stays false → fade-out gate never opens). The unbounded
    // `while (proxy.isCompiling)` second loop had no timeout at all.
    //
    // The replacement subscribes to WORKER_BOOTED + IS_COMPILING:false
    // and runs the readiness check on each tick. Boot failure is now
    // surfaced through WORKER_BOOT_FAILED (handled by LoadingScreen),
    // not by silently waiting out a timer.
    useEffect(() => {
        let finished = false;
        let watchdog: ReturnType<typeof setTimeout> | null = null;
        const clearWatchdog = () => { if (watchdog) { clearTimeout(watchdog); watchdog = null; } };
        // Watchdog bookkeeping — when the worker first reported a compile, and
        // its latest status text, so a timeout can say which stage stalled.
        const mountedAt = performance.now();
        let compileStartedAt: number | null = proxy.isCompiling ? mountedAt : null;
        let compileMessage = '';

        const finalize = () => {
            if (finished) return;
            if (!proxy.isBooted) return;
            // hasCompiledShader is a one-way latch — true once the first
            // COMPILING:false arrives. Using it instead of `!isCompiling`
            // avoids the race where the worker is between init and the
            // first COMPILING:true (isCompiling momentarily false, but no
            // compile has actually happened yet).
            if (!proxy.hasCompiledShader) return;
            if (proxy.isCompiling) return;

            finished = true;
            clearWatchdog();

            // Re-push viewport size — layout may have shifted during compile.
            const s = sizeRef.current;
            proxy.resizeWorker(s.width, s.height, s.dpr);

            // Consume stashed teleport from applyPresetState — the exact
            // payload computed during loadScene, not a re-read from the
            // store (which may have drifted if orbit/physics ticks ran
            // between mount and boot-ready).
            const stashed = proxy.pendingTeleport;
            if (stashed) {
                proxy.pendingTeleport = null;
                FractalEvents.emit(FRACTAL_EVENTS.CAMERA_TELEPORT, stashed);
            }

            // Replay textures emitted during pre-boot scene hydration (share
            // URLs, OAuth scene stash). Without this an env HDR / color texture
            // loaded before boot never reaches the worker (the TEXTURE event was
            // dropped, and image params aren't carried in the BOOT config).
            if (proxy.pendingTextures.size) {
                proxy.pendingTextures.forEach((dataUrl, textureType) => {
                    proxy.updateTexture(textureType, dataUrl);
                });
                proxy.pendingTextures.clear();
            }

            setIsReady(true);
            if (onLoaded) onLoaded();
        };

        const unsubs = [
            FractalEvents.on(FRACTAL_EVENTS.WORKER_BOOTED, finalize),
            FractalEvents.on(FRACTAL_EVENTS.IS_COMPILING, (status) => {
                if (status === false) { compileStartedAt = null; finalize(); return; }
                if (compileStartedAt === null) compileStartedAt = performance.now();
                if (typeof status === 'string') compileMessage = status;
            }),
        ];

        // Synchronous catch-up: events may have already fired before this
        // effect runs (e.g. fast boot, StrictMode remount).
        finalize();

        const secs = (ms: number) => `${Math.round(ms / 1000)}s`;
        const check = () => {
            watchdog = null;
            if (finished) return;
            const now = performance.now();
            if (proxy.isCompiling && compileStartedAt !== null) {
                const deadline = compileStartedAt + BOOT_COMPILE_CEILING_MS;
                if (now < deadline) { watchdog = setTimeout(check, deadline - now); return; }
            }
            const headline = proxy.isCompiling
                ? `Renderer timed out — the shader was still compiling after ${secs(now - (compileStartedAt ?? mountedAt))}.\n` +
                  `This device may be too slow for the default scene, or the compile has hung. ` +
                  `If it finishes, the app will still open.`
                : proxy.hasCompiledShader
                    ? `Renderer timed out — the shader compiled but the render worker never reported ready (${secs(now - mountedAt)}).`
                    : `Renderer timed out — no shader compile started within ${secs(now - mountedAt)}.\n` +
                      `The render worker or its WebGL context may have failed to start.`;
            const stage =
                `stage: booted=${proxy.isBooted ? 'yes' : 'no'}, ` +
                `compiling=${proxy.isCompiling ? `yes (for ${secs(now - (compileStartedAt ?? mountedAt))})` : 'no'}, ` +
                `compiled=${proxy.hasCompiledShader ? 'yes' : 'no'}` +
                (compileMessage ? `, status="${compileMessage}"` : '');
            FractalEvents.emit(FRACTAL_EVENTS.WORKER_BOOT_FAILED, {
                reason: `${headline}\n${stage}`,
                recoverable: true,
            });
        };

        // Arm the watchdog only if boot didn't already complete synchronously.
        if (!finished) watchdog = setTimeout(check, BOOT_WATCHDOG_MS);

        return () => { clearWatchdog(); unsubs.forEach((u) => u()); };
    }, []);

    // Handle resize (reacts to viewport size AND DPR changes).
    useEffect(() => {
        proxy.resizeWorker(size.width, size.height, dpr);
        // Wake the convergence-stop: a resize reallocates (blank) render targets, but
        // a converged + idle-stopped loop holds a STALE accumulationCount (still at the
        // cap, since no FRAME_READY has reported the resize's reset) so `converged` reads
        // true and it would never render the new targets → a grey/blank frame. Bumping
        // the invalidation timestamp forces a dispatch; the worker then reports the reset
        // count → `!converged` → it re-converges and re-idles on its own.
        lastInvalidateRef.current = performance.now();
    }, [size.width, size.height, dpr]);

    // Bridge FractalEvents → worker. Before boot, CONFIG/UNIFORM/RESET are
    // suppressed — they'd queue on the worker and trigger a redundant
    // second compile after BOOT delivers the full config.
    useEffect(() => {
        const unsubs = [
            FractalEvents.on(FRACTAL_EVENTS.CONFIG, (config) => {
                // Same ShaderConfig cast as GmtRendererCanvas — generic
                // store type → GMT proxy's narrower type.
                if (proxy.isBooted) proxy.sendConfig(config as any);
            }),
            FractalEvents.on(FRACTAL_EVENTS.CONFIG_DONE, () => {
                // Main-thread flushes accumulated CONFIG diffs with this
                // signal — worker fires its own fireCompile() in response,
                // skipping the 200ms scheduleCompile debounce.
                if (proxy.isBooted) proxy.post({ type: 'CONFIG_DONE' });
            }),
            FractalEvents.on(FRACTAL_EVENTS.UNIFORM, ({ key, value, noAccumReset }) => {
                if (proxy.isBooted) proxy.setUniform(key, value, noAccumReset);
            }),
            FractalEvents.on(FRACTAL_EVENTS.RESET_ACCUM, () => {
                if (proxy.isBooted) proxy.resetAccumulation();
            }),
            FractalEvents.on(FRACTAL_EVENTS.OFFSET_SET, (v: any) => {
                const offset = { x: v.x, y: v.y, z: v.z, xL: v.xL ?? 0, yL: v.yL ?? 0, zL: v.zL ?? 0 };
                proxy.setShadowOffset(offset);
                if (proxy.isBooted) proxy.post({ type: 'OFFSET_SET', offset });
            }),
            FractalEvents.on(FRACTAL_EVENTS.OFFSET_SHIFT, ({ x, y, z }) => {
                proxy.applyOffsetShift(x, y, z);
                if (proxy.isBooted) proxy.post({ type: 'OFFSET_SHIFT', x, y, z });
            }),
            FractalEvents.on(FRACTAL_EVENTS.CAMERA_SNAP, () => {
                proxy.shouldSnapCamera = true;
            }),
            FractalEvents.on(FRACTAL_EVENTS.TEXTURE, ({ textureType, dataUrl }) => {
                // Live (post-boot) path. Pre-boot texture emits are caught by an
                // early listener installed in app-gmt/main.tsx (before loadScene
                // runs) and stashed on proxy.pendingTextures — this component
                // mounts too late to catch the boot-time emit. finalize() drains
                // the stash once the worker is ready.
                if (proxy.isBooted) proxy.updateTexture(textureType, dataUrl);
            }),
            // REGISTER_FORMULA is bridged from app-gmt/main.tsx at module-eval (so a
            // pre-boot scene hydration's custom shader isn't missed) — not here,
            // which mounts too late for the boot-time emit.
        ];

        return () => { unsubs.forEach((u) => u()); };
    }, []);

    // Convergence-stop wake: anything that can change the rendered output bumps the
    // invalidation timestamp so a settled loop resumes — display-only re-grades
    // (bloom/saturation/droste) included, since they don't reset accumulation and so
    // wouldn't otherwise re-arm the loop. (Camera moves + interaction are picked up
    // directly by the gate; these are the discrete worker-bound changes.)
    useEffect(() => {
        // Each wake bumps the invalidation timestamp (re-arms the 500ms window) AND
        // drops the proxy's converged-mirror to 0. The mirror-drop is the robust half:
        // a reset that races past the 500ms window (e.g. a compile longer than 500ms)
        // would otherwise leave `accumulationCount` pinned at the old cap → the gate
        // reads `converged` → stops ticking → the worker never renders a fresh frame →
        // stuck on the first frame until a camera move. Zeroing the mirror keeps the
        // gate ticking until a genuine fresh FRAME_READY re-confirms convergence.
        // IS_COMPILING is included so compile-completion re-arms the loop for the new
        // shader (the dominant "stuck after formula load" case).
        const wake = () => {
            lastInvalidateRef.current = performance.now();
            proxy.invalidateConvergedMirror();
        };
        const unsubs = [
            FRACTAL_EVENTS.UNIFORM, FRACTAL_EVENTS.CONFIG, FRACTAL_EVENTS.CONFIG_DONE,
            FRACTAL_EVENTS.RESET_ACCUM, FRACTAL_EVENTS.OFFSET_SET, FRACTAL_EVENTS.OFFSET_SHIFT,
            FRACTAL_EVENTS.CAMERA_SNAP, FRACTAL_EVENTS.CAMERA_TELEPORT, FRACTAL_EVENTS.TEXTURE,
            FRACTAL_EVENTS.REGISTER_FORMULA, FRACTAL_EVENTS.IS_COMPILING,
        ].map((e) => FractalEvents.on(e, wake));
        return () => unsubs.forEach((u) => u());
    }, []);

    // Performance throttle: when FPS < 20, yield 1 frame/sec to let React
    // render UI (keeps the app responsive during heavy compile/bucket-render).
    const throttleRef = React.useRef({ lastYield: 0, fps: 60, frames: 0, lastSample: 0,
        renderFps: 0, sampleRate: 0, drawnAt: 0, drawn: { frames: 0, ms: 0, samples: 0 } });

    useFrame((_state, delta) => {
        if (!isReady) return;

        // ADR-0061 — drive the InteractionSession watchdog on the frame cadence.
        // Constant-time check; force-clears a stranded begin (a producer that
        // missed its end) past MAX_SESSION_MS so a missed end can't leave the
        // session active forever (the never-converges regression class). A live
        // drag refreshes via throttled pointermove pokes; last line of defence.
        useEngineStore.getState().tickInteractionWatchdog();

        // Clamp delta — prevents tab-switch / debugger-pause from feeding a
        // huge delta into VirtualSpace smoothing (would trigger a spurious
        // accumulation reset).
        const clampedDelta = Math.min(delta, 0.1);

        // Track FPS + yield frames when struggling.
        const now = performance.now();
        const t = throttleRef.current;
        t.frames++;
        if (now - t.lastSample >= 500) {
            const dt = now - t.lastSample;
            // UI fps — how often the main-thread RAF loop runs (≈60 when unblocked).
            // Feeds the adaptive loop and the advanced-mode "UI" readout.
            t.fps = t.frames * 1000 / dt;
            t.frames = 0;
            t.lastSample = now;
            viewport.reportFps(t.fps);

            // Render fps and samples/s — what the worker drew since the last look, over
            // the time it took (handleRenderTick, grep `_drawn`). Decoupled from UI fps:
            // the page runs at 60 while the worker may draw far slower.
            const drawn = proxy.drawn, wasFps = t.renderFps, wasSamples = t.sampleRate;
            const frames = drawn ? drawn.frames - t.drawn.frames : 0;
            const ms = drawn ? drawn.ms - t.drawn.ms : 0;
            if (drawn && frames > 0 && ms > 0) {
                t.renderFps = frames * 1000 / ms;
                t.sampleRate = (drawn.samples - t.drawn.samples) * 1000 / ms;
                t.drawnAt = now;
            } else if (drawn?.busy && frames === 0 && convergeRef.current.asking) {
                // One frame takes longer than this window: the last rate stands until
                // the frame is overdue by it, then falls with the wait.
                const k = Math.min(1, 1000 / (now - t.drawnAt) / t.renderFps || 0);
                t.renderFps *= k; t.sampleRate *= k;
            } else {
                t.renderFps = t.sampleRate = 0; // nothing drawn, or a new worker counting from 0
            }
            if (drawn) t.drawn = drawn;
            // Shown as the mean of two windows, or it flickers by a frame or two at a steady rate.
            const both = (rate: number, was: number) => (rate > 0 && was > 0 ? (rate + was) / 2 : rate);
            viewport.reportRenderFps(both(t.renderFps, wasFps), both(t.sampleRate, wasSamples));

            reportAccumulationToStore(useEngineStore, proxy);
        }
        if (t.fps < 20 && now - t.lastYield >= 1000) {
            t.lastYield = now;
            runTicks(clampedDelta);
            return;
        }

        // Run all registered ticks: SNAPSHOT → ANIMATE → OVERLAY → UI.
        runTicks(clampedDelta);

        // Optics, with any live modulation folded in. `optics` params are read
        // straight off this block by the worker (UniformManager's orthoScale,
        // FractalEngine's target FOV) rather than through a uniform write, so
        // without this merge a link on camFov / orthoScale moved its slider and
        // its purple indicator while the image never changed. `applyLiveMod`
        // returns the SAME reference when nothing is modulated, so the common
        // path allocates nothing. Read once here and reused for renderState
        // below, so the main-thread camera and the worker cannot disagree about
        // this frame's FOV.
        // `getLiveModulationsNow()`, not the store copy: app-gmt throttles the
        // store publish to 20 Hz for the UI (main.tsx), and the render must
        // see THIS frame's values or a modulated FOV would step at 20 Hz.
        const optics = applyLiveMod(
            (useEngineStore.getState() as any).optics ?? {},
            'optics',
            getLiveModulationsNow(),
        );

        // Sync R3F camera FOV with optics — raycaster/gizmo projections
        // must match the rendered image's FOV.
        const cam = camera as THREE.PerspectiveCamera;
        const storeFov = optics.camFov ?? 60;
        if (cam.fov !== storeFov) {
            cam.fov = storeFov;
            cam.updateProjectionMatrix();
        }

        // DISPATCH — serialize camera + state and send to render worker.
        const serializedCamera: SerializedCamera = {
            position: [cam.position.x, cam.position.y, cam.position.z],
            quaternion: [cam.quaternion.x, cam.quaternion.y, cam.quaternion.z, cam.quaternion.w],
            fov: cam.fov || 60,
            aspect: cam.aspect || (size.width / size.height),
        };

        const storeState = useEngineStore.getState() as any;
        const offset = storeState.sceneOffset || { x: 0, y: 0, z: 0, xL: 0, yL: 0, zL: 0 };
        const serializedOffset: SerializedOffset = {
            x: offset.x, y: offset.y, z: offset.z,
            xL: offset.xL ?? 0, yL: offset.yL ?? 0, zL: offset.zL ?? 0,
        };

        const animState = useAnimationStore.getState();

        // ADR-0061 worker bridge — derive the InteractionSession booleans and
        // send them in renderState. These are the SOLE interaction signals the
        // worker consumers read (the legacy cameraInUse / isGizmoInteracting /
        // mouseOverCanvas derivations are gone). The pure
        // buildRenderInteractionState() pins the key names to EngineRenderState
        // so a producer/consumer typo can't silently read false
        // (debug/test-interaction-wiring.mts guards the round-trip).
        const interactionBlock = buildRenderInteractionState({
            sessionInteracting: storeState.isInteracting(),
            // Filtered subset for the accumulation HOLD consumer: camera / gizmo /
            // scrub gestures only — the set where freezing the frame is correct.
            // Sliders/picker/drawing are excluded (they must re-render fresh),
            // which is the camera+playback+scrub+gizmo hold set the old
            // `cameraInUse || isGizmoInteracting` proxy produced, without the
            // buffered-useFrame lag. Playback/scrub also engage the hold via
            // isSceneAnimating (derived below) — so removing the legacy
            // cameraInUse (which ORed isPlaying/isScrubbing) loses nothing.
            sessionHoldActive: storeState.isInteracting({ only: [INTERACTION_SOURCES.camera, INTERACTION_SOURCES.gizmo, INTERACTION_SOURCES.scrub] }),
            isPlaying: animState.isPlaying,
            // Autonomous-animation axis (NOT a gesture) that adaptive + hold
            // compose with `interacting`. TWO independent sources, mirroring
            // ModulationEngine's own two gates:
            //
            //   LFO   — master switch on AND at least one ENABLED animation.
            //           MUST mirror updateOscillators' per-anim gate
            //           (`if (!anim.enabled) continue`): a `.length > 0` test
            //           counts DISABLED entries too, so a scene saved with
            //           inert/leftover animation entries (all enabled:false)
            //           produces zero actual modulation yet pins
            //           isSceneAnimating true forever → adaptive stuck at low
            //           res, accumulation never converges (the "stuck after
            //           loading some gallery items" bug).
            //   AUDIO — master switch on AND at least one ENABLED audio-sourced
            //           rule. Mirrors ModulationEngine.update's
            //           `if (rule.source === 'audio' && !audioEnabled) continue`.
            //           Without this term an audio-reactive scene reported
            //           isSceneAnimating:false while resetting accumulation every
            //           frame — so progressive banding stayed engaged and
            //           restarted at pass 0 each tick (only the centre band ever
            //           repainted) AND adaptive never downscaled. Exactly the
            //           failure the tiling gate's own comment describes for
            //           playback/LFO; audio was simply never added here.
            //           LFO-SOURCED rules need no term: they can only produce an
            //           offset when the LFO clause above is already true.
            //
            // Filtered to targets that change the TRACED image. A scene whose
            // only live targets are display-pass params (bloom, grading) is not
            // animating in the sense this flag means: nothing needs re-tracing,
            // so adaptive must not downscale it and accumulation must be left
            // to converge under the moving post-process. The loop still ticks —
            // every modulated UNIFORM emit re-arms the convergence-stop wake
            // above. @see targetInvalidatesAccumulation.
            hasActiveModulation: hasLiveModulationSource(storeState, (t) => targetInvalidatesAccumulation(t, storeState)),
        });

        const renderState = {
            // Uniforms the modulation tick owns this frame, so the worker's
            // config→uniform sync doesn't overwrite them from the raw base
            // between ticks (the modulated-slider flicker). The array identity
            // only changes when the SET changes, so this is a cached reference
            // in the steady state, not a per-frame allocation.
            modulatedUniforms: modulationEngine.getOwnedUniforms(),
            cameraMode: storeState.cameraMode,
            optics,
            lighting: storeState.lighting ?? null,
            quality:  storeState.quality  ?? null,
            geometry: storeState.geometry ?? null,
            adaptiveSuppressed: !!storeState.adaptiveSuppressed,
            // M5b band loop wants the ACTUAL render rate, not the main-thread RAF
            // rate. Post-gate the main loop runs at 60 while the worker may render
            // far slower, so feeding t.fps would make the band loop think there's
            // headroom and shed bands when it should be adding them. renderFps is
            // the rate the worker draws at. (The worker's adaptive
            // RESOLUTION self-measures via its own call frequency — only this
            // relayed-value consumer needed repointing.)
            fps: t.renderFps,
            ...interactionBlock, // interacting + isSceneAnimating + sessionHoldActive (ADR-0061)
        };

        // ── Convergence-stop gate ────────────────────────────────────────────
        // Skip the dispatch once the path-traced image is fully converged and nothing is
        // requesting a new frame. Otherwise the worker re-blits the full-screen
        // post-process (+ flush + a cross-thread round trip) every frame for zero visual
        // change — battery/thermal drain on a settled image.
        //
        // "Converged" = accumulation reached the sample cap (the worker has stopped
        // tracing). Keying on the ABSOLUTE cap — not a "stable for N ms" window — is the
        // load-bearing detail: during tiling `accumulationCount` is the per-PASS index,
        // constant for N band-ticks within a pass, so a time/Δ window would expire
        // mid-convergence and freeze a noisy frame. cap=0 (infinite samples) never
        // converges → never idles here. Every wake reason below is main-thread, so the
        // loop can never deadlock on a frame it stopped requesting; a reset drops the
        // count below the cap → `!converged` → it resumes on its own.
        const cv = convergeRef.current;
        const cap = (storeState.sampleCap as number) ?? 0;
        const converged = cap > 0 && proxy.accumulationCount >= cap;
        const lc = cv.lastCam;
        const camMoved = !lc
            || Math.abs(serializedCamera.position[0] - lc.position[0]) > 1e-6
            || Math.abs(serializedCamera.position[1] - lc.position[1]) > 1e-6
            || Math.abs(serializedCamera.position[2] - lc.position[2]) > 1e-6
            || Math.abs(serializedCamera.quaternion[0] - lc.quaternion[0]) > 1e-7
            || Math.abs(serializedCamera.quaternion[1] - lc.quaternion[1]) > 1e-7
            || Math.abs(serializedCamera.quaternion[2] - lc.quaternion[2]) > 1e-7
            || Math.abs(serializedCamera.quaternion[3] - lc.quaternion[3]) > 1e-7
            || serializedCamera.fov !== lc.fov;
        const busy = !!storeState.isBucketRendering || !!storeState.isExporting || !!storeState.adaptiveSuppressed;
        // Keep the loop alive for 500ms after any camera activity. `converged` reads
        // proxy.accumulationCount — a FRAME_READY mirror the worker stops updating
        // while the frames-in-flight gate skips frames. On a quick move-and-stop the
        // mirror can still read "converged" (stale at the old cap) after the camera
        // settles, so without this grace the loop would stop dispatching BEFORE the
        // worker renders the post-move accumulation reset → frozen on the first
        // accumulation frame. Once a fresh FRAME_READY drops the count, `!converged`
        // keeps it alive on its own. (cap=0 never converges, so this is a no-op there.)
        if (camMoved || interactionBlock.interacting) lastInvalidateRef.current = now;
        const wantsRender = !converged || camMoved || busy
            || interactionBlock.interacting || interactionBlock.isSceneAnimating
            || (now - lastInvalidateRef.current) < 500;
        if (wantsRender) {
            // A page that did not run for a second was hidden: that wait is no frame time either.
            proxy.sendRenderTick(serializedCamera, serializedOffset, clampedDelta, renderState, !cv.asking || delta > 1);
            cv.lastCam = serializedCamera;
        }
        cv.asking = wantsRender;
    }, 1);

    return null;
};
