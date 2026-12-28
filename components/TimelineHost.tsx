/**
 * TimelineHost — shared animation-timeline chrome for any engine app.
 *
 * Mounts the lazy-loaded <Timeline> panel and the fixed-position
 * bottom-left toggle button that opens it. Reads `openContextMenu`
 * from the store for the button's right-click help menu.
 *
 * Any engine-based app that wants keyframe animation UI renders this
 * once (usually at the root, alongside the viewport). The keyframe
 * buttons on primitives are meaningless without it.
 *
 * THE RENDER DIALOG is the timeline toolbar's child, so it exists only
 * while the timeline is shown. This host therefore opens the timeline
 * when the dialog is asked for from elsewhere (`openRenderPopup()` in
 * `engine/animation/renderPopupRegistry.ts`), and clears that request
 * when the timeline goes, so it is not shown again by itself later.
 */

import React, { Suspense, useState, useCallback, useEffect } from 'react';
import { useEngineStore } from '../store/engineStore';
import { useAnimationStore } from '../store/animationStore';
import { TimelineOpenIcon } from './Icons';
import { useShortcut } from '../engine/plugins/Shortcuts';
import { lazyWithFallback } from './ui/lazyWithFallback';
import { closeRenderPopup, isRenderPopupOpen, subscribeRenderPopup } from '../engine/animation/renderPopupRegistry';

const Timeline = lazyWithFallback(() => import('./Timeline'), 'The timeline');

export interface TimelineHostProps {
    /** Hide the toggle + panel entirely (e.g. broadcast / clean-feed mode). */
    hidden?: boolean;
}

export const TimelineHost: React.FC<TimelineHostProps> = ({ hidden = false }) => {
    const [showTimeline, setShowTimeline] = useState(false);
    const openContextMenu = useEngineStore((s) => s.openContextMenu);
    // When hints are enabled, the toggle shows an "Animate" label so the
    // timeline (the create→share differentiator) is discoverable — icon-only
    // otherwise. Mirrors the showHints gating used by the HUD nav hints.
    const showHints = useEngineStore((s) => (s as any).showHints);

    // T toggles timeline visibility — matches GMT's KeyT binding. The
    // state lives in this component, so the shortcut is registered
    // here rather than in app/main where the rest of the bindings sit.
    const toggleTimeline = useCallback(() => setShowTimeline((s) => !s), []);
    useShortcut({
        id: 'engine.timeline.toggle',
        key: 't',
        description: 'Toggle timeline panel',
        category: 'Timeline',
        handler: toggleTimeline,
    });

    // Space → play/pause. Generic for any engine app: requires tracks
    // to exist and skips when an app puts the camera in 'Fly' mode (so
    // Space stays bound to fly-up). The 'timeline-hover' scope below
    // shadows this with priority 10, so hovering the timeline always
    // plays even in Fly mode.
    const togglePlay = useCallback(() => {
        const { isPlaying, play, pause, sequence } = useAnimationStore.getState();
        if (Object.keys(sequence.tracks).length === 0) return;
        if (isPlaying) pause();
        else play();
    }, []);
    // ONE DESCRIPTION FOR BOTH Space bindings, saying when each acts: a help page that lists the
    // registry shows them as one row (the deep zoomer's listed Space twice as "Play / pause
    // animation" and never said it flies up; STREAMLINE.md A12, 2026-10-17).
    const playDescription = 'Play / pause the animation (in Fly mode Space flies up instead, unless the pointer is over the timeline)';
    useShortcut({
        id: 'engine.timeline.toggle-play',
        key: 'Space',
        description: playDescription,
        category: 'Timeline',
        handler: togglePlay,
        when: () => {
            const s = useEngineStore.getState() as any;
            return s.cameraMode !== 'Fly';
        },
    });
    useShortcut({
        id: 'engine.timeline.toggle-play-hovered',
        key: 'Space',
        scope: 'timeline-hover',
        priority: 10,
        description: playDescription,
        category: 'Timeline',
        handler: togglePlay,
    });

    // The render dialog (see the header): asked for, it brings the timeline up; when the
    // timeline goes, so does the request.
    useEffect(() => subscribeRenderPopup(() => { if (isRenderPopupOpen()) setShowTimeline(true); }), []);
    useEffect(() => { if (!showTimeline || hidden) closeRenderPopup(); }, [showTimeline, hidden]);

    if (hidden) return null;

    const handleContextMenu = (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        openContextMenu(e.clientX, e.clientY, [], ['ui.timeline']);
    };

    return (
        <>
            {!showTimeline && (
                // Beside the left dock (Dock.tsx says how wide it is), so it covers no panel's last row.
                <div className="fixed bottom-4 z-50 flex gap-2" style={{ left: 'calc(var(--left-dock-width, 0px) + 1rem)' }}>
                    <button
                        type="button"
                        onClick={() => setShowTimeline(true)}
                        onContextMenu={handleContextMenu}
                        className={`flex items-center gap-1.5 rounded-full border shadow-lg transition-all bg-surface-header border-line/20 text-fg-muted hover:text-fg ${showHints ? 'pl-2 pr-3 py-2' : 'p-2'}`}
                        title="Open Timeline (T) — animate with keyframes"
                    >
                        <TimelineOpenIcon />
                        {showHints && <span className="text-[11px] font-semibold whitespace-nowrap">Animate</span>}
                    </button>
                </div>
            )}
            {showTimeline && (
                <Suspense fallback={null}>
                    <Timeline onClose={() => setShowTimeline(false)} />
                </Suspense>
            )}
        </>
    );
};
