
import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown } from '../../../components/Icons';
import { useHelpContextMenu } from '../../../hooks/useHelpContextMenu';
import { ASPECT_RATIOS, type AspectRatioValue } from '../../../data/resolutionPresets';
import { snap8 } from '../../../utils/resolutionUtils';
import { Button } from '../../../components/Button';

interface FixedResolutionControlsProps {
    width: number;
    height: number;
    top: number;
    left: number;
    /** In the flow of its parent (a HUD slot) instead of placed at `top` / `left`; its menus open
     *  below it either way. */
    inline?: boolean;
    maxAvailableWidth: number;
    maxAvailableHeight: number;
    onSetResolution: (w: number, h: number) => void;
    onSetMode: (mode: 'Full' | 'Fixed') => void;
}

export const FixedResolutionControls: React.FC<FixedResolutionControlsProps> = ({
    width, height, top, left, inline = false, maxAvailableWidth, maxAvailableHeight, onSetResolution, onSetMode
}) => {
    const [showResMenu, setShowResMenu] = useState(false);
    const [showCustomDialog, setShowCustomDialog] = useState(false);
    const presetMenuRef = useRef<HTMLDivElement>(null);
    
    // Track X and Y start positions
    const dragResRef = useRef<{ startX: number, startY: number, startW: number, startH: number, hasMoved: boolean } | null>(null);
    
    const handleContextMenu = useHelpContextMenu();

    useEffect(() => {
        if (!showResMenu) return;
        const handleClick = (e: MouseEvent) => {
            if (presetMenuRef.current && !presetMenuRef.current.contains(e.target as Node)) {
                setShowResMenu(false);
            }
        };
        window.addEventListener('mousedown', handleClick);
        return () => window.removeEventListener('mousedown', handleClick);
    }, [showResMenu]);

    const handleResDown = (e: React.PointerEvent) => {
        e.preventDefault();
        e.stopPropagation();
        (e.target as Element).setPointerCapture(e.pointerId);
        
        dragResRef.current = {
            startX: e.clientX,
            startY: e.clientY,
            startW: width,
            startH: height,
            hasMoved: false
        };
    };

    const handleResMove = (e: React.PointerEvent) => {
        if (!dragResRef.current) return;
        
        // Invert X so dragging LEFT (negative mouse movement) creates a POSITIVE delta
        const dx = dragResRef.current.startX - e.clientX; 
        const dy = dragResRef.current.startY - e.clientY; // Invert Y so UP is positive
        
        if (Math.abs(dx) > 3 || Math.abs(dy) > 3) dragResRef.current.hasMoved = true;
        
        // Coarse Control: Up/Down (4px per step)
        const coarseSteps = Math.round(dy / 4);
        // Precision Control: Left/Right (20px per step - 5x slower)
        const fineSteps = Math.round(dx / 20);

        const totalSteps = coarseSteps + fineSteps;
        // Each step is 8px
        const delta = totalSteps * 8;
        
        if (delta !== 0) {
            const ratio = dragResRef.current.startW / dragResRef.current.startH;
            
            const snappedW = snap8(dragResRef.current.startW + delta);
            const snappedH = snap8(snappedW / ratio);
            onSetResolution(snappedW, snappedH);
        }
    };

    const handleResUp = (e: React.PointerEvent) => {
        (e.target as Element).releasePointerCapture(e.pointerId);
        if (dragResRef.current && !dragResRef.current.hasMoved) {
            // It was a click, toggle menu
            setShowResMenu(prev => !prev);
        }
        dragResRef.current = null;
    };
    
    // Fit Logic: Finds the largest WxH that fits in the window with padding
    const applyPreset = (targetRatio: AspectRatioValue) => {
        if (targetRatio === 'Free') return;
        if (targetRatio === 'Custom') {
            setShowResMenu(false);
            setShowCustomDialog(true);
            return;
        }
        const padding = 40;
        const availW = Math.max(100, maxAvailableWidth - padding);
        const availH = Math.max(100, maxAvailableHeight - padding);
        
        let newW, newH;

        if (targetRatio === 'Max') {
            newW = availW;
            newH = availH;
        } else {
            const currentScreenRatio = availW / availH;

            if (currentScreenRatio > targetRatio) {
                // Screen is wider than target -> Height is the bottleneck
                newH = availH;
                newW = newH * targetRatio;
            } else {
                // Screen is taller/narrower -> Width is the bottleneck
                newW = availW;
                newH = newW / targetRatio;
            }
        }
        
        onSetResolution(snap8(newW), snap8(newH));
        setShowResMenu(false);
    };

    return (
        <div
            className={`${inline ? 'relative' : 'absolute'} flex flex-nowrap items-center gap-2 z-50 whitespace-nowrap transition-all duration-100 ease-out`}
            style={inline ? undefined : { top, left }}
            data-help-id="ui.resolution"
            onContextMenu={handleContextMenu}
        >
            <div 
                className="relative text-[10px] font-mono text-fg-muted bg-surface/80 px-2 py-1 rounded border border-line/10 shadow-sm backdrop-blur-md cursor-ns-resize hover:text-fg hover:border-accent-500/50 transition-colors select-none flex items-center gap-2"
                onPointerDown={handleResDown}
                onPointerMove={handleResMove}
                onPointerUp={handleResUp}
                title="Drag Up or Left to Increase Size"
            >
                <span>{width} <span className="text-fg-faint">x</span> {height}</span>
                <span className="opacity-50"><ChevronDown /></span>
            </div>
            
            {showResMenu && (
                <div
                    ref={presetMenuRef}
                    className="absolute top-8 left-0 w-48 bg-surface border border-line/20 rounded shadow-xl z-50 overflow-y-auto flex flex-col py-1"
                    style={{ maxHeight: 'calc(100dvh - 140px)' }}   // a phone on its side is shorter than the list
                >
                    {/* Custom sits at the top — it's an explicit W×H entry, not a
                        fit-to-window preset, so it's separated from the list below. */}
                    <button
                        onClick={() => applyPreset('Custom')}
                        className="text-left px-3 py-1.5 text-[10px] text-fg-tertiary hover:bg-line/10 hover:text-fg transition-colors flex justify-between items-center whitespace-nowrap"
                    >
                        <span>Custom…</span>
                        <span className="text-[8px] text-fg-faint font-mono">W × H</span>
                    </button>
                    <div className="border-t border-line/10 my-1" />
                    <div className="px-3 py-1 text-[8px] font-bold text-fg-dim border-b border-line/10 mb-1">Fit to Window</div>
                    {ASPECT_RATIOS.filter(p => p.ratio !== 'Custom').map(p => (
                        <button
                            key={p.label}
                            onClick={() => applyPreset(p.ratio)}
                            className="text-left px-3 py-1.5 text-[10px] text-fg-tertiary hover:bg-line/10 hover:text-fg transition-colors flex justify-between whitespace-nowrap"
                        >
                            <span>{p.label}</span>
                        </button>
                    ))}
                </div>
            )}

            <button
                onClick={(e) => { e.stopPropagation(); onSetMode('Full'); }}
                className="flex items-center gap-1.5 text-[9px] font-bold text-fg-tertiary bg-surface/80 px-2 py-1 rounded border border-line/10 hover:border-accent-500/50 hover:text-accent-400 hover:bg-accent-900/30 transition-all shadow-sm backdrop-blur-md group"
                title="Return to Fullscreen Mode"
            >
                <span className="w-2 h-2 border border-current rounded-sm group-hover:scale-110 transition-transform"></span>
                Fill
            </button>

            {showCustomDialog && (
                <CustomResolutionPopover
                    initialWidth={width}
                    initialHeight={height}
                    onClose={() => setShowCustomDialog(false)}
                    onApply={(w, h) => {
                        onSetResolution(snap8(w), snap8(h));
                        setShowCustomDialog(false);
                    }}
                />
            )}
        </div>
    );
};

interface CustomResolutionPopoverProps {
    initialWidth: number;
    initialHeight: number;
    onClose: () => void;
    onApply: (w: number, h: number) => void;
}

/**
 * Small, non-blocking popover anchored below the resolution pill — no
 * backdrop, so the rest of the app stays interactive while it's open.
 * Opens with the Width field focused and its text selected so the user
 * can type a value immediately; Enter applies, Escape / outside-click
 * dismiss.
 */
const CustomResolutionPopover: React.FC<CustomResolutionPopoverProps> = ({
    initialWidth, initialHeight, onClose, onApply,
}) => {
    const [w, setW] = useState(initialWidth);
    const [h, setH] = useState(initialHeight);
    const rootRef = useRef<HTMLDivElement>(null);
    const widthRef = useRef<HTMLInputElement>(null);

    // Latest-ref so window listeners register once but always see current
    // values / callbacks. Plain dep array would re-bind on every keystroke.
    const latestRef = useRef({ w, h, onClose, onApply });
    latestRef.current = { w, h, onClose, onApply };

    // Focus + select the Width field on open so typing replaces it outright.
    useEffect(() => {
        const el = widthRef.current;
        if (el) { el.focus(); el.select(); }
    }, []);

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            const cur = latestRef.current;
            if (e.key === 'Escape') { e.stopPropagation(); cur.onClose(); }
            else if (e.key === 'Enter') { e.stopPropagation(); cur.onApply(cur.w, cur.h); }
        };
        // Outside-click dismiss — non-blocking, so we watch the document
        // ourselves instead of relying on a backdrop. Inner mousedowns
        // stopPropagation (below), so they never reach this.
        const onDown = (e: MouseEvent) => {
            if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
                latestRef.current.onClose();
            }
        };
        window.addEventListener('keydown', onKey);
        window.addEventListener('mousedown', onDown);
        return () => {
            window.removeEventListener('keydown', onKey);
            window.removeEventListener('mousedown', onDown);
        };
    }, []);

    const inputCls = 'w-full h-6 bg-surface-sunken rounded border border-line/10 px-2 text-[11px] font-mono text-fg text-center focus:border-accent-500/60 focus:outline-none';

    return (
        <div
            ref={rootRef}
            className="absolute top-8 left-0 w-52 bg-surface border border-line/20 rounded shadow-xl z-[60] p-3"
            onMouseDown={e => e.stopPropagation()}
        >
            <div className="text-[10px] font-bold text-fg-dim mb-2">Custom Resolution</div>
            <div className="flex items-end gap-1.5 mb-3">
                <label className="flex-1">
                    <span className="block text-[8px] font-bold text-fg-dim mb-0.5">Width</span>
                    <input
                        ref={widthRef}
                        type="number"
                        value={w}
                        min={64}
                        max={32768}
                        step={8}
                        onChange={e => setW(Number(e.currentTarget.value))}
                        onFocus={e => e.currentTarget.select()}
                        className={inputCls}
                    />
                </label>
                <span className="text-fg-faint text-[10px] pb-1.5">×</span>
                <label className="flex-1">
                    <span className="block text-[8px] font-bold text-fg-dim mb-0.5">Height</span>
                    <input
                        type="number"
                        value={h}
                        min={64}
                        max={32768}
                        step={8}
                        onChange={e => setH(Number(e.currentTarget.value))}
                        onFocus={e => e.currentTarget.select()}
                        className={inputCls}
                    />
                </label>
            </div>
            <div className="flex justify-end gap-2">
                <Button size="small" label="Cancel" onClick={onClose} />
                <Button size="small" variant="primary" active label="OK" onClick={() => onApply(w, h)} />
            </div>
        </div>
    );
};
