/**
 * The light bar's Environment square and its popup content (ADR-0144: the environment is a
 * ground, a sky and suns that are lights; the suns sit in the light slots, the ground and the
 * sky here). CenterHUD places the square first in the bar and owns the popup's open state and
 * its tear-off (`detachedPanels` key 'environment', the light panels' mechanism).
 *
 * - `EnvironmentSwatch`: the 32x32 square. It previews the environment with plain CSS from the
 *   store, no GPU readback: the Ground's Solid colour, its Gradient bottom (position 0) to top
 *   (position 1), or for an Image a neutral fill with a landscape glyph; with the Sky on, a fixed
 *   daylight band over the top half.
 * - `EnvironmentContent`: the popup / torn-off card. A header (tear-off handle, or the X once
 *   detached), then `ENVIRONMENT_ITEMS` (engine-gmt/panels.ts) through PanelRouter's
 *   `PanelItems`: the controls are manifest items, the same ones the Scene tab's Background &
 *   Sky section rendered before it moved here.
 *
 * Pitfall: the popup holds a gradient editor, an image loader that opens an OS file dialog and
 * the Sky Library, so it opens on click, never on hover (a hover popup closes mid-use).
 */
import React from 'react';
import { useEngineStore } from '../../store/engineStore';
import { PanelItems } from '../../components/PanelRouter';
import { SectionLabel } from '../../components/SectionLabel';
import { DragHandleIcon, CloseIcon, LandscapeIcon } from '../../components/Icons';
import { getGradientCssString } from '../../utils/colorUtils';
import { ENVIRONMENT_ITEMS } from '../panels';

/** The `detachedPanels` key of the torn-off Environment card. */
export const ENV_PANEL_KEY = 'environment';

/** Popup and card width (light popups are w-52). Measured 2026-12-18 over w-52 / w-60 / w-64 with
 *  each Source: nothing is laid out past the right edge at any of them, but at w-52 the Rotation
 *  fields and the Solid colour's hex field clip their values; w-60 is the narrowest that shows them. */
export const ENV_PANEL_WIDTH = 'w-60';

/** The Sky's band on the square: a fixed daylight blue, not the baked sky. */
const SKY_BAND = '#7fb2e5';

const SOLID = 2, GRADIENT = 1;

/** A colour param's value as CSS (a THREE.Color in the store, a hex string from a preset). */
const colorCss = (v: unknown): string => {
    if (typeof v === 'string') return v;
    const c = v as { getHexString?: () => string } | null | undefined;
    return c?.getHexString ? `#${c.getHexString()}` : '#000000';
};

export const EnvironmentSwatch: React.FC<{
    open: boolean;
    onClick: (e: React.MouseEvent<HTMLButtonElement>) => void;
    onContextMenu: (e: React.MouseEvent<HTMLButtonElement>) => void;
}> = ({ open, onClick, onContextMenu }) => {
    const source = useEngineStore((s) => s.materials?.envSource ?? GRADIENT);
    const stops = useEngineStore((s) => s.materials?.envGradientStops);
    const skyOn = useEngineStore((s) => !!s.materials?.skyEnabled);
    const solid = useEngineStore((s) => colorCss(s.atmosphere?.fogColor));

    const isImage = source < 0.5;
    const ground: React.CSSProperties = source > 1.5 ? { backgroundColor: solid }
        : source > 0.5 ? { backgroundImage: getGradientCssString(stops, 1.0, '0deg') }
        : {};

    return (
        <button
            type="button"
            onClick={onClick}
            onContextMenu={onContextMenu}
            title="Environment"
            aria-label="Environment"
            aria-expanded={open}
            className={`env-slot-btn relative w-8 h-8 shrink-0 rounded-md border overflow-hidden transition-colors ${open ? 'border-accent-500/60' : 'border-line/10 hover:border-accent-500/50'}`}
        >
            <span className={`absolute inset-0 ${isImage ? 'bg-surface-raised' : ''}`} style={ground} />
            {skyOn && <span className="absolute inset-x-0 top-0 h-1/2" style={{ backgroundColor: SKY_BAND }} />}
            {isImage && (
                <span className={`absolute inset-x-0 bottom-0 flex items-center justify-center text-fg-dim ${skyOn ? 'h-1/2 scale-75' : 'top-0'}`}>
                    <LandscapeIcon />
                </span>
            )}
        </button>
    );
};

export const EnvironmentContent: React.FC<{
    detached?: boolean;
    onHandlePointerDown?: (e: React.PointerEvent) => void;
    onClose?: () => void;
}> = ({ detached = false, onHandlePointerDown, onClose }) => (
    <div className="relative space-y-2" data-env-popup data-help-id="scene.background">
        <div
            className={detached
                ? 'flex items-center justify-between gap-2 px-2 py-1.5 -mx-1 -mt-1 bg-surface-header border-b border-line/10 rounded-t-xl select-none cursor-move touch-none'
                : 'flex items-center justify-between border-b border-line/10 px-2 pt-1 pb-1.5'}
            // Detached: the whole heading drags the card, minus its buttons (as a light's does).
            onPointerDown={detached && onHandlePointerDown
                ? (e) => { if (!(e.target as HTMLElement).closest('button')) onHandlePointerDown(e); }
                : undefined}
        >
            <div className="flex items-center gap-2 min-w-0">
                {!detached && onHandlePointerDown && (
                    <button
                        type="button"
                        onPointerDown={onHandlePointerDown}
                        onDragStart={(e) => e.preventDefault()}
                        draggable={false}
                        className="p-1 -ml-1 rounded text-fg-dim hover:text-fg hover:bg-line/10 transition-colors cursor-grab active:cursor-grabbing select-none touch-none shrink-0"
                        title="Drag off to detach panel"
                    >
                        <DragHandleIcon />
                    </button>
                )}
                <SectionLabel>Environment</SectionLabel>
            </div>
            {detached && onClose && (
                <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); onClose(); }}
                    className="p-1 rounded text-fg-dim hover:text-danger hover:bg-danger/10 transition-colors"
                    title="Close panel"
                >
                    <CloseIcon />
                </button>
            )}
        </div>
        <PanelItems items={ENVIRONMENT_ITEMS} />
    </div>
);
