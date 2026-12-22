/**
 * LowFpsWarning — says when the picture cannot keep up while it moves, and offers what helps.
 *
 * WHAT IS MEASURED: the frames the render worker drew (`proxy.drawn`) while the scene was
 * moving: a gesture, playback, an LFO or audio, with the accumulation held at its first sample.
 * Not the page's own refresh (`fpsSmoothed`), which stays near 60 however slow the fractal is. A
 * still picture is never judged: it refines in bands, or in full frames with Adaptive Resolution
 * off, and a slow one is only slow to clean up.
 *
 * No question is asked of Adaptive Resolution: it takes well under WINDOWS half seconds to reach its
 * lowest resolution, so a rate that is still low after them is one it could not save.
 *
 * WHAT IS OFFERED, in the order it helps: Adaptive Resolution if it is off; the next lighter
 * Viewport Quality preset (Direct only: the path tracer has no quality tiers, ADR-0143); a third
 * less resolution each way, which more than halves the work in both modes. Shader and buffer
 * precision are not here: they are for cards that cannot do better, and save no time.
 */
import React from 'react';
import { create } from 'zustand';
import { useEngineStore, getCanvasPhysicalPixelSize } from '../../../store/engineStore';
import { useAnimationStore } from '../../../store/animationStore';
import { getShaderCompilerPresets } from '../../../types/viewport';
import { targetInvalidatesAccumulation } from '../../../engine/features/modulation/targetRouting';
import { AlertIcon, CloseIcon } from '../../../components/Icons';
import { collectHelpIds } from '../../../utils/helpUtils';
import { getProxy } from '../../engine/worker/WorkerProxy';
import { hasLiveModulationSource } from '../../renderer/renderInteractionState';

/** One reading, ms, and how many of them (2.5 s of movement, gaps allowed) make a verdict. */
const READING_MS = 500;
const WINDOWS = 5;
/** Below this the warning shows; above RECOVERED times it, it goes. The path tracer is slower by
 *  nature and is let off more. */
const LOW_FPS = { direct: 15, pathTracing: 10 };
const RECOVERED = 1.5;

/** The store fields of GMT's features, which its static type does not carry. */
interface GmtState {
    lighting?: { renderMode?: number };
    quality?: { adaptiveTarget?: number };
    setQuality?: (q: { dynamicScaling: boolean; adaptiveTarget: number }) => void;
}
const gmtState = () => useEngineStore.getState() as ReturnType<typeof useEngineStore.getState> & GmtState;

/** The rate that raised the warning, or null. `dismissed` lasts until the page is reloaded. */
const useLowFps = create<{ fps: number | null; dismissed: boolean }>(() => ({ fps: null, dismissed: false }));

const reading = { at: 0, frames: 0, ms: 0, moving: false };
let rates: number[] = [];

/** Measure again from nothing: something that changes the speed did. */
const startOver = () => { rates = []; useLowFps.setState({ fps: null }); };

const isMoving = (): boolean => {
    const s = gmtState();
    if (document.hidden || s.isPaused || s.isExporting || s.isBucketRendering) return false;
    const proxy = getProxy();
    if (proxy.isCompiling || proxy.accumulationCount > 1) return false;
    return s.isInteracting() || useAnimationStore.getState().isPlaying
        || hasLiveModulationSource(s, (t) => targetInvalidatesAccumulation(t, s as unknown as Record<string, unknown>));
};

/** Registered with the TickRegistry (features/ui.tsx); runs once a page frame. */
export const lowFpsTick = (): void => {
    const now = performance.now();
    const elapsed = now - reading.at;
    if (elapsed < READING_MS) return;
    const { frames, ms } = getProxy().drawn ?? reading, moving = isMoving();
    // Moving at both ends, something drawn between them, and no gap in the ticks (a hidden tab).
    const valid = moving && reading.moving && elapsed < 4 * READING_MS && frames > reading.frames && ms > reading.ms;
    if (valid) rates = [...rates, (frames - reading.frames) * 1000 / (ms - reading.ms)].slice(-WINDOWS);
    reading.at = now; reading.frames = frames; reading.ms = ms; reading.moving = moving;
    if (!valid || rates.length < WINDOWS) return;

    const fps = rates.reduce((a, b) => a + b, 0) / WINDOWS;
    const low = gmtState().lighting?.renderMode === 1 ? LOW_FPS.pathTracing : LOW_FPS.direct;
    const shown = useLowFps.getState().fps !== null;
    if (fps < low || (shown && fps < low * RECOVERED)) useLowFps.setState({ fps });
    else if (shown) useLowFps.setState({ fps: null });
};

/** The preset one step lighter than the one in use, if there is one that still lights the scene. */
const lighterPreset = (active: string | null) => {
    const lit = getShaderCompilerPresets().filter((p) => p.id !== 'preview');
    const i = lit.findIndex((p) => p.id === active);
    return i > 0 ? lit[i - 1] : null;
};

export const LowFpsWarning: React.FC = () => {
    const { fps, dismissed } = useLowFps();
    const scalability = useEngineStore((s) => s.scalability);
    const renderMode = useEngineStore((s) => (s as GmtState).lighting?.renderMode);
    const adaptiveTarget = useEngineStore((s) => (s as GmtState).quality?.adaptiveTarget ?? 0);
    const formula = useEngineStore((s) => (s as { formula?: string }).formula);
    // Another scene, mode or quality is another speed.
    React.useEffect(startOver, [scalability, renderMode, adaptiveTarget, formula]);

    if (fps === null || dismissed) return null;

    const fixes: { label: string; title: string; apply: () => void }[] = [];
    if (adaptiveTarget <= 0) fixes.push({
        label: 'Turn on Adaptive Resolution',
        title: 'Draws fewer pixels while the picture moves, and all of them once it stops',
        apply: () => gmtState().setQuality?.({ dynamicScaling: true, adaptiveTarget: 30 }),
    });
    const lighter = renderMode === 1 ? null : lighterPreset(scalability.activePreset);
    if (lighter) fixes.push({
        label: `Switch to ${lighter.label} quality`,
        title: `${lighter.description} Viewport Quality in the top bar switches back.`,
        apply: () => useEngineStore.getState().applyScalabilityPreset(lighter.id),
    });
    const [w, h] = getCanvasPhysicalPixelSize(useEngineStore.getState());
    if (w > 480) fixes.push({
        label: 'Lower the resolution by a third',
        title: 'Sets a fixed picture size. Untick Fixed at the top left of the picture to go back.',
        apply: () => {
            const s = useEngineStore.getState();
            const size = (px: number, min: number) => Math.max(min, Math.round((px / (s.dpr || 1)) * 0.66 / 8) * 8);
            s.setResolutionMode('Fixed');
            s.setFixedResolution(size(w, 320), size(h, 240));
        },
    });

    return (
        <div
            className="absolute top-2 right-4 z-[50] w-52 pointer-events-auto animate-fade-in-left origin-top-right rounded-lg border border-danger/50 bg-surface-raised/90 backdrop-blur-md shadow-xl p-2"
            data-help-id="ui.performance"
            onContextMenu={(e) => {
                const ids = collectHelpIds(e.currentTarget);
                if (!ids.length) return;
                e.preventDefault();
                e.stopPropagation();
                useEngineStore.getState().openContextMenu(e.clientX, e.clientY, [], ids);
            }}
        >
            <div className="flex items-center gap-1.5 text-danger text-[11px] font-bold">
                <AlertIcon />
                <span className="flex-1">Slow while moving: {fps < 10 ? fps.toFixed(1) : Math.round(fps)} FPS</span>
                <button
                    onClick={() => useLowFps.setState({ dismissed: true })}
                    className="p-1 text-fg-muted hover:text-fg transition-colors"
                    title="Hide until GMT is reloaded"
                    aria-label="Hide until GMT is reloaded"
                >
                    <CloseIcon />
                </button>
            </div>
            <div className="mt-1.5 flex flex-col gap-1">
                {fixes.map((f, i) => (
                    <button
                        key={f.label}
                        title={f.title}
                        onClick={() => { f.apply(); startOver(); }}
                        className={`px-2 py-1.5 rounded text-left text-[10px] transition-colors ${i === 0
                            ? 'bg-accent-600 hover:bg-accent-500 text-accent-fg font-bold'
                            : 'bg-surface-section hover:bg-line/10 text-fg-tertiary border border-line/5'}`}
                    >
                        {f.label}
                    </button>
                ))}
            </div>
        </div>
    );
};
