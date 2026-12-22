/**
 * FpsCounter — compact perf readout for the topbar.
 *
 * Click to cycle metrics:
 *   - FPS — frames a second the renderer draws (`renderFps`). This is the
 *     default and the number that matters while flying. "--" while it draws
 *     nothing: a finished picture, a pause. A still view refines in bands, so there FPS is how often the picture
 *     changes and SPS how fast it improves.
 *   - SPS — whole-picture samples a second (`sampleRate`). An app that reports
 *     only a sample count (fluid-toy) gets the rate that count grows at.
 *   - UI — main-thread RAF rate (`fpsSmoothed`). Page-refresh cadence, decoupled
 *     from render rate by the frames-in-flight gate (main thread can run 60 while
 *     the worker renders far slower). Debug-only — only in the cycle when
 *     advanced mode is enabled.
 *
 * No coupling to any specific render engine — it reads whatever apps report via
 * reportRenderFps() / reportAccumulation() / reportFps() (store/frameReadouts.ts).
 */

import React from 'react';
import { useEngineStore } from '../../../store/engineStore';
import { useFrameReadouts } from '../../../store/frameReadouts';
import { useViewportFps } from '../Viewport';

type Metric = 'render' | 'sps' | 'ui';

export const FpsCounter: React.FC = () => {
    const { fpsSmoothed, renderFps } = useViewportFps();
    const isPaused = useEngineStore((s) => (s as any).isPaused);
    const advancedMode = useEngineStore((s) => (s as any).advancedMode as boolean);
    const [metric, setMetric] = React.useState<Metric>('render');
    const sampleRate = useFrameReadouts((s) => s.sampleRate);
    const [countRate, setCountRate] = React.useState(0);

    // Available metrics — 'ui' is debug-only, gated behind advanced mode.
    const metrics: Metric[] = advancedMode ? ['render', 'sps', 'ui'] : ['render', 'sps'];

    // If advanced mode turns off while showing the UI metric, fall back.
    React.useEffect(() => {
        if (!advancedMode && metric === 'ui') setMetric('render');
    }, [advancedMode, metric]);

    const cycle = () => setMetric((m) => {
        const i = metrics.indexOf(m);
        return metrics[(i + 1) % metrics.length];
    });

    // For an app that reports a sample count and no rate: how fast the count grew over a second.
    // A lower count than last time is a new picture, and all of it was added since.
    const derive = metric === 'sps' && sampleRate < 0;
    React.useEffect(() => {
        if (!derive) return;
        const read = () => useFrameReadouts.getState().accumulationCount;
        let count = read(), at = performance.now();
        const timer = window.setInterval(() => {
            const n = read(), now = performance.now();
            setCountRate((n >= count ? n - count : n) * 1000 / (now - at));
            count = n; at = now;
        }, 1000);
        return () => window.clearInterval(timer);
    }, [derive]);

    // renderFps < 0 ⇒ this app doesn't report a worker render-rate (e.g.
    // gradient-explorer) — fall back to UI fps so the default readout still works.
    const primaryFps = renderFps >= 0 ? renderFps : fpsSmoothed;
    const value = metric === 'render' ? primaryFps : metric === 'ui' ? fpsSmoothed : derive ? countRate : sampleRate;
    const unit = metric === 'render' ? 'FPS' : metric === 'ui' ? 'UI' : 'SPS';
    // One decimal under 10, where it is the difference between slow and very slow.
    const text = value > 0
        ? `${value < 9.95 ? value.toFixed(1) : Math.round(value)} ${unit}`
        : `-- ${unit}`;
    const title = isPaused
        ? 'Rendering Paused'
        : metric === 'render'
            ? 'Frames drawn per second (click to cycle)'
            : metric === 'sps'
                ? 'Samples added per second (click to cycle)'
                : 'UI frame rate — main-thread refresh, debug (click to cycle)';

    const color = isPaused
        ? 'text-fg-faint'
        : metric === 'sps'
            ? 'text-warn/80'
            : metric === 'ui'
                ? 'text-secondary/70'
                : 'text-accent-500/80';

    return (
        <span
            onClick={cycle}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') cycle(); }}
            className={`text-[10px] font-mono w-14 text-right cursor-pointer select-none transition-colors duration-300 hover:text-accent-300 ${color}`}
            title={title}
        >
            {text}
        </span>
    );
};
