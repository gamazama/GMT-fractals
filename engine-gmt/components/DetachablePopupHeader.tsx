import React from 'react';
import { SectionLabel } from '../../components/SectionLabel';
import { DragHandleIcon, CloseIcon } from '../../components/Icons';

/**
 * The heading of a popup that tears off into a floating card: a light's settings and the
 * Environment popup (CenterHUD's light bar). Anchored, a two-line handle at the left tears it off;
 * detached, the whole heading drags the card, minus its buttons so they still click, and a close
 * button ends the row. Docked in a panel (the Light tab) it is the detached form with neither.
 * Store-free: the caller passes what the heading shows and does.
 */
export const DetachablePopupHeader: React.FC<{
    detached: boolean;
    /** Starts the tear-off (anchored) or the card's drag (detached). */
    onHandlePointerDown?: (e: React.PointerEvent) => void;
    /** Detached only: the close button. */
    onClose?: () => void;
    label: React.ReactNode;
    /** Between the handle and the label (a light's position key). */
    leading?: React.ReactNode;
    /** The row's buttons, before the close button. */
    trailing?: React.ReactNode;
}> = ({ detached, onHandlePointerDown, onClose, label, leading, trailing }) => (
    <div
        className={detached
            ? `flex items-center justify-between gap-2 px-2 py-1.5 bg-surface-header border-b border-line/10 rounded-t-xl${onHandlePointerDown ? ' select-none cursor-move touch-none' : ''}`
            : 'flex items-center justify-between border-b border-line/10 px-2 pt-2 pb-1.5'}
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
            {leading}
            <SectionLabel>{label}</SectionLabel>
        </div>
        <div className="flex items-center gap-1 shrink-0">
            {trailing}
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
    </div>
);
