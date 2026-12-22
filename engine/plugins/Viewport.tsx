/**
 * @engine/viewport — minimal viewport plugin (phase 2b).
 *
 * Provides the app-facing surface for:
 *   - viewport size + DPR + fixed/full mode (owned by viewportSlice)
 *   - adaptive quality (reportFps + qualityFraction feedback loop)
 *   - interaction state (piggy-backs on existing isUserInteracting flag)
 *
 * An app's render engine calls `viewport.frameTick()` (or
 * `viewport.reportFps(fps)` if it already knows fps) each frame; the
 * plugin tracks fps/fpsSmoothed, ramps qualityFraction based on
 * targetFps vs fpsSmoothed, and exposes the result through the store.
 * Apps subscribe to qualityFraction and map it to whatever "quality"
 * means in their engine — GMT lowers DPR, toy-fluid lowers sim grid,
 * fractal-toy lowers the internal render scale.
 *
 * See docs/history/engine/10_Viewport.md for full design + integration
 * patterns, and engine/AdaptiveResolution.ts for the decision algorithm.
 */

import { useEngineStore } from '../../store/engineStore';
import { useFrameReadouts } from '../../store/frameReadouts';

// Canonical config type lives in types/viewport.ts so types/store.ts
// can reference it without importing this React module. Re-exported
// here so existing `import { ViewportAdaptiveConfig } from '@engine/viewport'`
// callers don't break.
export type { ViewportAdaptiveConfig } from '../../types/viewport';
import type { ViewportAdaptiveConfig } from '../../types/viewport';

// Track whether installViewport has wired its one-time subscriptions.
// Idempotent so multiple install calls (from different bundles) are safe.
let _installed = false;
let _interactionUnsub: (() => void) | null = null;

// ── Render-scale source registration ──────────────────────────────────
//
// The in-canvas render-scale pill (top-centre of the viewport in Fixed
// mode) reads/writes `viewportSlice.renderScale` by default — fluid-toy
// consumes that field directly. GMT's actual internal-pixel multiplier
// lives at `quality.aaLevel` instead, so the app injects a custom source
// pointing at that field. Without an injected source, the default kicks
// in and the pill is a no-op for apps that don't read renderScale.

export interface RenderScaleSource {
    /** React hook returning [value, setValue]. Must follow the Rules of
     *  Hooks (called unconditionally from a function component). */
    use: () => [number, (v: number) => void];
    /** Allowed values for the segmented picker. */
    steps: readonly number[];
    /** Optional label formatter; default `${v}x`. */
    formatLabel?: (v: number) => string;
}

let _renderScaleSource: RenderScaleSource | null = null;

/** Register the source the in-canvas render-scale pill reads/writes.
 *  Apps call this once at boot when the default `renderScale` field
 *  isn't the right knob (e.g. GMT points at `quality.aaLevel`). */
export const setRenderScaleSource = (source: RenderScaleSource | null): void => {
    _renderScaleSource = source;
};

/** Internal accessor used by ViewportModeControls' RenderScaleControl. */
export const getRenderScaleSource = (): RenderScaleSource | null => _renderScaleSource;

/** Install the viewport plugin. Apps call this once at boot. Passing
 *  adaptive-config overrides lets apps retune for their workload.
 *
 *  Also wires a subscription to isUserInteracting so quality drops to
 *  interactionDownsample *immediately* on drag start — not at the next
 *  reportFps sample window (which is throttled to ~500ms). Keeps UI
 *  responsive during scrub gestures.
 *
 *  @assumption That head start is the subscription's ONLY observable effect,
 *  and no guard covers it. The subscription acts in manual mode alone
 *  (`targetFps > 0` returns early), and there the very next reportFps
 *  recomputes the same value from `tickAdaptiveResolution`'s manual branch
 *  — so the write survives at most one frame before being re-derived.
 *  Measured 2026-07-29 by falsifying `smoke:viewport`: deleting the
 *  `setState({ qualityFraction })` below leaves that smoke GREEN, while
 *  neutering the module's manual branch turns it RED. Do not treat
 *  `smoke:viewport` (or anything else) as protection for these lines. */
/**
 * @assumption Idempotent on subscription wiring (via `_installed` flag)
 *   but `setAdaptiveConfig` runs every call — a second
 *   `installViewport({ targetFps: 60 })` WILL apply the config without
 *   double-subscribing.
 */
export const installViewport = (options?: Partial<ViewportAdaptiveConfig>) => {
    if (options) useEngineStore.getState().setAdaptiveConfig(options);
    if (_installed) return;
    _installed = true;

    _interactionUnsub = useEngineStore.subscribe(
        (s) => s.isUserInteracting,
        (isInteracting) => {
            if (!isInteracting) return; // recovery is handled by reportFps
            const s = useEngineStore.getState();
            const cfg = s.adaptiveConfig;
            if (!cfg.enabled || s.adaptiveSuppressed) return;
            // Manual mode (targetFps=0): drop to interactionDownsample immediately.
            // Smart mode (targetFps>0): reportFps seeds scale from still-fps on
            // the next tick — no imperative drop needed here.
            if (cfg.targetFps > 0) return;
            if (s.qualityFraction > cfg.interactionDownsample) {
                useEngineStore.setState({
                    qualityFraction: cfg.interactionDownsample,
                });
            }
        },
    );
};

/** Tear-down for tests / hot-reload. Rarely needed in app code. */
export const uninstallViewport = () => {
    if (_interactionUnsub) _interactionUnsub();
    _interactionUnsub = null;
    _installed = false;
};

/** Imperative API — works outside React. The viewport plugin's
 *  actions all delegate to the store's viewportSlice. */
export const viewport = {
    /** Call once per frame; computes fps internally from a rolling
     *  timestamp buffer, then runs the adaptive loop. The simplest
     *  correct path for any app. */
    frameTick(): void {
        useEngineStore.getState().reportFps(0);
    },

    /** If your render engine already has an fps number, use this
     *  instead of frameTick. */
    reportFps(fps: number): void {
        useEngineStore.getState().reportFps(fps);
    },

    /** Report how fast the renderer draws, and the samples a second it adds if
     *  it knows them. Display-only — does not drive adaptive resolution. */
    reportRenderFps(fps: number, sampleRate?: number): void {
        useEngineStore.getState().reportRenderFps(fps, sampleRate);
    },

    /** Hold the adaptive loop at its current quality for the next
     *  durationMs (defaults to `adaptiveConfig.activityGraceMs * 4` —
     *  see viewportSlice's `holdAdaptive`). Call after events the user
     *  expects full quality for: loading a preset, starting an
     *  accumulation, finishing a compile.
     *
     *  Holding blocks DOWNSCALE only; the loop may still upscale during
     *  the window (engine/AdaptiveResolution.ts `holdUntilMs`). Note the
     *  hold is checked in the sample-window branch ONLY — the idle→active
     *  re-engagement SEED (`state.activeLast === 0`) assigns a downscale
     *  without consulting it, so a hold started while adaptive is
     *  disengaged does not survive the next engagement. */
    holdAdaptive(durationMs?: number): void {
        useEngineStore.getState().holdAdaptive(durationMs);
    },

    /** Hard-suppress adaptive. When true, qualityFraction goes to 1
     *  and stays there. Use during export so frames ship at full
     *  resolution regardless of FPS. */
    suppressAdaptive(v: boolean): void {
        useEngineStore.getState().setAdaptiveSuppressed(v);
    },

    /** Update any subset of the adaptive config at runtime. */
    setConfig(cfg: Partial<ViewportAdaptiveConfig>): void {
        useEngineStore.getState().setAdaptiveConfig(cfg);
    },
};

// ── React hooks — apps subscribe with specific selectors to minimize
//    re-renders. Zustand already handles shallow equality on primitives. ──

/** Subscribe to the quality fraction. Re-renders only when it changes. */
export const useQualityFraction = (): number =>
    useEngineStore((s) => s.qualityFraction);

/** Subscribe to the physical-pixel size + DPR. Re-renders on resize or DPR change. */
export const useViewportSize = () => {
    const canvasPixelSize = useEngineStore((s) => s.canvasPixelSize);
    const dpr = useEngineStore((s) => s.dpr);
    return { canvasPixelSize, dpr };
};

/** Subscribe to the current FPS values. `fps`/`fpsSmoothed` are the main-thread
 *  RAF rate ("UI fps"); `renderFps` is how fast the renderer draws. */
export const useViewportFps = () => {
    const fps = useFrameReadouts((s) => s.fps);
    const fpsSmoothed = useFrameReadouts((s) => s.fpsSmoothed);
    const renderFps = useFrameReadouts((s) => s.renderFps);
    return { fps, fpsSmoothed, renderFps };
};

/** Subscribe to interaction state. True when user is dragging a
 *  slider/knob/gizmo/etc. via the engine's StoreCallbacksContext. */
export const useViewportInteraction = (): boolean =>
    useEngineStore((s) => s.isUserInteracting);

/** Subscribe to the viewport mode + fixed resolution. */
export const useViewportMode = () => {
    const mode = useEngineStore((s) => s.resolutionMode);
    const fixedResolution = useEngineStore((s) => s.fixedResolution);
    return { mode, fixedResolution };
};

// ── Layout components ──────────────────────────────────────────────
//
// Apps typically wrap their render surface(s) in <ViewportFrame>, which
// owns the ResizeObserver, handles Fixed/Full layout, and mounts
// <ViewportModeControls>. GMT, toy-fluid, fractal-toy, and any future
// app share the same frame; what differs is what each app slots as
// children (worker display, WebGL canvas, brush cursor, etc.).

export { ViewportFrame } from './viewport/ViewportFrame';
export type { ViewportFrameProps } from './viewport/ViewportFrame';
export { FeatureOverlays } from './viewport/FeatureOverlays';
export type { FeatureOverlaysProps } from './viewport/FeatureOverlays';
export { ViewportModeControls } from './viewport/ViewportModeControls';
export type { ViewportModeControlsProps } from './viewport/ViewportModeControls';
export { FixedResolutionControls } from './viewport/FixedResolutionControls';
export { AdaptiveResolutionBadge } from './viewport/AdaptiveResolutionBadge';
export type { AdaptiveResolutionBadgeProps } from './viewport/AdaptiveResolutionBadge';
