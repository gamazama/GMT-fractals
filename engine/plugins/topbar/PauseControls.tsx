/**
 * @engine/topbar/PauseControls — pause button + hover popover with
 * accumulation sample cap.
 *
 * Ported from GMT's `components/topbar/RenderTools.tsx` pause fragment —
 * but generic: reads `isPaused`, `sampleCap`, `setIsPaused`, `setSampleCap`
 * from `renderControlSlice` (engine-core) and interaction state from
 * `selectIsGlobalInteraction` + `useAnimationStore`. Zero GMT imports.
 *
 * Mount via `installPauseControls()` — registers a right-slot topbar
 * item. Apps that don't want it simply don't call the installer.
 *
 * Visual behaviour matches GMT:
 *   - Play icon when effectively paused (paused AND not interacting).
 *   - Pause icon otherwise.
 *   - Amber highlight when effectively paused — signals "rendering is
 *     off, you're saving battery".
 *   - Hover shows a popover with the accumulation sample cap slider.
 *     `0 = Never Stop` — infinite accumulation.
 */

import React, { useRef, useState } from 'react';
import { useEngineStore, selectIsGlobalInteraction } from '../../../store/engineStore';
import { useAnimationStore } from '../../../store/animationStore';
import { useFrameReadouts } from '../../../store/frameReadouts';
import { PlayIcon, PauseIcon } from '../../../components/Icons';
import { Popover } from '../../../components/Popover';
import Slider from '../../../components/Slider';
import { topbar } from '../TopBar';

export const PauseControls: React.FC = () => {
    const isPaused       = useEngineStore((s) => s.isPaused);
    const sampleCap      = useEngineStore((s) => s.sampleCap);
    const accumCount     = useFrameReadouts((s) => s.accumulationCount);
    const setIsPaused    = useEngineStore((s) => s.setIsPaused);
    const setSampleCap   = useEngineStore((s) => s.setSampleCap);
    // Sample budget of whichever render owns the accumulator. Non-null only while
    // an export / bucket render is running; see the field's JSDoc in types/store.ts.
    const renderCap      = useEngineStore((s) => s.activeRenderSampleCap);

    const isGlobalInteraction = useEngineStore(selectIsGlobalInteraction);
    const isCameraInteracting = useAnimationStore((s) => s.isCameraInteracting);
    const isScrubbing         = useAnimationStore((s) => s.isScrubbing);
    const isEffectivePaused   = isPaused && !isCameraInteracting && !isGlobalInteraction && !isScrubbing;

    // Show the budget of the render that is actually producing the samples being
    // counted. `accumulationCount` is a single shared channel — during an export
    // it carries the EXPORT's samples — so pairing it with the viewport's
    // `sampleCap` read as e.g. "2000 / 512 samples" and pegged the bar. Reported
    // from production 2026-08-31.
    const isRenderCap  = renderCap !== null && renderCap > 0;
    const effectiveCap = isRenderCap ? renderCap! : sampleCap;
    const progress = effectiveCap > 0 ? Math.min(1, accumCount / effectiveCap) : 0;
    const isDone   = effectiveCap > 0 && accumCount >= effectiveCap;

    const [showMenu, setShowMenu] = useState(false);
    const hoverTimeout = useRef<number | null>(null);
    const handleMouseEnter = () => { if (hoverTimeout.current) clearTimeout(hoverTimeout.current); setShowMenu(true); };
    const handleMouseLeave = () => { hoverTimeout.current = window.setTimeout(() => setShowMenu(false), 150); };

    // The button has three visual tones — paused (amber), done
    // (green), and active/accumulating (cyan). One lookup keeps the
    // border, fill, edge accent, and icon colour in sync; the
    // edge-accent + width transition give a smooth fill-up rather
    // than per-frame snapping.
    const tone = isEffectivePaused ? 'paused' : isDone ? 'done' : 'active';
    const TONES = {
        paused: { border: 'border-warn/40',                          fill: 'bg-warn/30', edge: 'bg-warn/60', text: 'text-warn' },
        done:   { border: 'border-ok/40',                          fill: 'bg-ok/35', edge: 'bg-ok/60', text: 'text-ok' },
        active: { border: 'border-line/10 hover:border-line/25',        fill: 'bg-accent-500/30',  edge: 'bg-accent-400/60',  text: 'text-accent-300'  },
    } as const;
    const { border: borderClass, fill: fillColor, edge: fillEdge, text: activeColor } = TONES[tone];
    const inactiveColor = 'text-fg-faint';

    return (
        <div className="relative" onMouseEnter={handleMouseEnter} onMouseLeave={handleMouseLeave}>
            <button
                onClick={() => setIsPaused(!isPaused)}
                title={isPaused ? 'Resume Rendering' : isDone ? `Done — ${accumCount} samples` : 'Pause Rendering'}
                className={`relative overflow-hidden flex items-center gap-1.5 px-2 py-1 rounded border transition-colors ${borderClass}`}
            >
                {/* Progress fill — grows left→right as frames accumulate */}
                {progress > 0 && (
                    <>
                        <span
                            className={`absolute inset-y-0 left-0 ${fillColor} transition-[width] duration-150`}
                            style={{ width: `${progress * 100}%` }}
                        />
                        {/* Right-edge accent — 1px highlight at the fill front */}
                        {progress < 1 && (
                            <span
                                className={`absolute inset-y-0 ${fillEdge} transition-[left] duration-150`}
                                style={{ left: `calc(${progress * 100}% - 1px)`, width: '1px' }}
                            />
                        )}
                    </>
                )}
                <span className={`relative flex items-center justify-center transition-colors ${isEffectivePaused ? activeColor : inactiveColor}`}>
                    <PlayIcon />
                </span>
                <span className={`relative flex items-center justify-center transition-colors ${isEffectivePaused ? inactiveColor : activeColor}`}>
                    <PauseIcon />
                </span>
            </button>

            {showMenu && (
                <Popover width="w-44" onMouseEnter={handleMouseEnter} onMouseLeave={handleMouseLeave}>
                    <Slider
                        label="Auto-Stop (Samples)"
                        value={sampleCap}
                        min={0} max={4096} step={32}
                        onChange={setSampleCap}
                        overrideInputText={sampleCap === 0 ? 'Infinite' : sampleCap.toFixed(0)}
                    />
                    {effectiveCap > 0 && (
                        <div className="text-[8px] text-fg-dim text-center mt-1.5">
                            {accumCount} / {effectiveCap} samples
                            {isDone && <span className="text-ok ml-1">✓ done</span>}
                        </div>
                    )}
                    {isRenderCap && (
                        <div className="text-[8px] text-fg-faint text-center mt-1">
                            render budget — the slider above applies to the viewport
                        </div>
                    )}
                    {!isRenderCap && sampleCap === 0 && (
                        <div className="text-[8px] text-fg-faint text-center mt-1">0 = never stop</div>
                    )}
                </Popover>
            )}
        </div>
    );
};

// ── Install ─────────────────────────────────────────────────────────────

let _installed = false;

/**
 * Register the pause button as a topbar right-slot item. Idempotent.
 * Default order puts it just left of the FPS counter (order=-10) —
 * override with the `order` option if a different layout is needed.
 */
export const installPauseControls = (options: { order?: number } = {}): void => {
    if (_installed) return;
    _installed = true;
    topbar.register({
        id: 'pause-controls',
        slot: 'right',
        order: options.order ?? -20,
        component: PauseControls,
    });
};
