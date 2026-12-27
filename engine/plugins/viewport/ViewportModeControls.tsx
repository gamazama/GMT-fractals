/**
 * ViewportModeControls — the top-left chrome for viewport size mode.
 *
 * When mode is 'Fixed': renders FixedResolutionControls with its
 * drag-to-resize label, aspect-ratio preset menu, and "Fill" button
 * (which switches back to Full mode).
 *
 * When mode is 'Full': renders a compact pill button that switches
 * INTO Fixed mode at a sensible default resolution (uses the current
 * viewport size if available, else the stored fixedResolution).
 *
 * Consumed by ViewportFrame by default. Apps can render it directly
 * in a custom layout, or disable via ViewportFrame's showModeControls
 * prop. GMT hides it during broadcast mode; toy-fluid might hide it
 * when the user toggles a clean-feed mode.
 *
 * `inline` (2026-10-17, the deep zoomer's): the controls in the flow of
 * their parent - a HUD slot, under the app's own instrument there -
 * instead of placed at `top` / `left`, and without the render-scale
 * pill (it centres on the viewport, and an app whose surface sizes
 * itself has no render scale for it to set). Without `availableWidth`
 * / `availableHeight` the "Fit to Window" presets fit the viewport
 * area the frame last measured (`canvasPixelSize`, physical pixels,
 * over the device pixel ratio).
 */

import React from 'react';
import { useEngineStore } from '../../../store/engineStore';
import { FixedResolutionControls } from './FixedResolutionControls';
import { RENDER_SCALE_STEPS } from '../../../store/slices/viewportSlice';
import { getRenderScaleSource } from '../Viewport';

export interface ViewportModeControlsProps {
    /** Position of the controls container (absolute px from the
     *  viewport's top/left edge). Default: top-12px, left-12px. */
    top?: number;
    left?: number;
    /** The viewport container's current dimensions, used by the
     *  Fixed-mode aspect-ratio presets to compute "fit to window"
     *  dimensions. If omitted, presets fall back to the current
     *  fixedResolution. */
    availableWidth?: number;
    availableHeight?: number;
    /** In the flow of the parent, with no render-scale pill (see the header). */
    inline?: boolean;
}

/** Compact segmented picker for the user's render-scale multiplier.
 *  Reads/writes viewportSlice.renderScale by default; apps can register
 *  a custom source via setRenderScaleSource (e.g. GMT points at
 *  quality.aaLevel). The pill is rendered as one of two components so
 *  conditional hook calls are avoided. */
const RenderScaleControl: React.FC = () => {
    const source = getRenderScaleSource();
    return source ? <CustomScalePill source={source} /> : <DefaultScalePill />;
};

const PILL_OUTER = 'flex flex-nowrap items-center gap-0.5 bg-surface/80 px-1 py-1 rounded border border-line/10 shadow-sm backdrop-blur-md whitespace-nowrap';
const PILL_BTN = (active: boolean) =>
    `text-[9px] font-mono px-1.5 py-0.5 rounded transition-colors ${active
        ? 'bg-accent-500/20 text-accent-300 border border-accent-500/40'
        : 'text-fg-dim hover:text-fg-secondary border border-transparent'}`;
const PILL_TITLE = 'Render scale — pixel multiplier on top of the viewport size. 1.0 = match CSS pixels (cheap); 2.0 = supersampled (4× cost).';

const DefaultScalePill: React.FC = () => {
    const renderScale = useEngineStore((s) => s.renderScale);
    const setRenderScale = useEngineStore((s) => s.setRenderScale);
    return (
        <div className={PILL_OUTER} title={PILL_TITLE}>
            {RENDER_SCALE_STEPS.map((s) => {
                const active = Math.abs(s - renderScale) < 1e-3;
                return (
                    <button
                        key={s}
                        onClick={(e) => { e.stopPropagation(); setRenderScale(s); }}
                        className={PILL_BTN(active)}
                    >
                        {s}×
                    </button>
                );
            })}
        </div>
    );
};

const CustomScalePill: React.FC<{ source: NonNullable<ReturnType<typeof getRenderScaleSource>> }> = ({ source }) => {
    const [value, setValue] = source.use();
    const fmt = source.formatLabel ?? ((v: number) => `${v}×`);
    return (
        <div className={PILL_OUTER} title={PILL_TITLE}>
            {source.steps.map((s) => {
                const active = Math.abs(s - value) < 1e-3;
                return (
                    <button
                        key={s}
                        onClick={(e) => { e.stopPropagation(); setValue(s); }}
                        className={PILL_BTN(active)}
                    >
                        {fmt(s)}
                    </button>
                );
            })}
        </div>
    );
};

export const ViewportModeControls: React.FC<ViewportModeControlsProps> = ({
    top = 12,
    left = 12,
    availableWidth,
    availableHeight,
    inline = false,
}) => {
    const mode = useEngineStore((s) => s.resolutionMode);
    const fixedResolution = useEngineStore((s) => s.fixedResolution);
    const setMode = useEngineStore((s) => s.setResolutionMode);
    const setFixedResolution = useEngineStore((s) => s.setFixedResolution);
    const area = useEngineStore((s) => s.canvasPixelSize);
    const dpr = window.devicePixelRatio || 1;
    // Placed at top / left, or (inline) in the parent's flow.
    const placed = inline ? 'relative' : 'absolute';
    const at = inline ? undefined : { top, left };

    if (mode === 'Fixed') {
        const [w, h] = fixedResolution;
        // The render scale is centred on the viewport (about 210 px wide), the row above the picture's left
        // edge (about 190 px). Over a narrow picture, or on a phone, the first would lie on the row and hide
        // its Fill button: there it takes its place in the row, on a second line if it must.
        const areaW = availableWidth ?? area[0] / dpr;
        const scaleInRow = !inline && left + 190 > areaW / 2 - 110;
        return (
            <>
                {/* Top-left: resolution drag-pill + Fill button */}
                <div
                    className={`${placed} z-50 flex ${scaleInRow ? 'flex-wrap' : 'flex-nowrap'} items-center gap-2 whitespace-nowrap`}
                    style={at && scaleInRow ? { ...at, maxWidth: areaW - left } : at}
                >
                    <FixedResolutionControls
                        width={w}
                        height={h}
                        top={0}
                        left={0}
                        inline
                        maxAvailableWidth={areaW}
                        maxAvailableHeight={availableHeight ?? area[1] / dpr}
                        onSetResolution={setFixedResolution}
                        onSetMode={setMode}
                    />
                    {scaleInRow && <RenderScaleControl />}
                </div>
                {/* Top-center: render-scale (DPR multiplier) — only shown
                    in Fixed mode. Centred on the viewport via 50% + a
                    translateX(-50%) to keep it visually balanced on a
                    wide canvas. Not inline (header). */}
                {!inline && !scaleInRow && (
                    <div
                        className="absolute z-50 -translate-x-1/2"
                        style={{ top, left: '50%' }}
                    >
                        <RenderScaleControl />
                    </div>
                )}
            </>
        );
    }

    // Full mode: just the "Fixed" mode-switch button. The RenderScale
    // multiplier is intentionally hidden here — it's only meaningful when
    // the user is composing for a target output size (Fixed mode).
    return (
        <div className={`${placed} z-50 flex flex-nowrap items-center gap-2 whitespace-nowrap`} style={at}>
            <button
                onClick={(e) => { e.stopPropagation(); setMode('Fixed'); }}
                className="flex items-center gap-1.5 text-[9px] font-bold text-fg-tertiary bg-surface/80 px-2 py-1 rounded border border-line/10 hover:border-accent-500/50 hover:text-accent-400 hover:bg-accent-900/30 transition-all shadow-sm backdrop-blur-md group"
                title="Switch to Fixed Resolution Mode"
            >
                <span className="w-2 h-2 border border-current rounded-sm group-hover:scale-110 transition-transform" />
                Fixed
            </button>
        </div>
    );
};
