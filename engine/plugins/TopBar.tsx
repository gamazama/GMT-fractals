/**
 * @engine/topbar — slot-based host for the application's top chrome.
 *
 * Any app that installs this plugin can mount <TopBarHost /> in its
 * layout and register items into left/center/right slots. Other
 * plugins (viewport, scene-io, screenshot, undo) register their own
 * buttons when installed, so apps get a consistent topbar without
 * composing it themselves.
 *
 * Registration API:
 *
 *   topbar.register({
 *     id: 'save-menu',              // globally unique; re-register replaces
 *     slot: 'left' | 'center' | 'right',
 *     order: number,                // ascending; lower renders first
 *     component: React.FC,          // renderless in isolation is fine
 *     when?: () => boolean,         // optional visibility predicate
 *   });
 *
 *   topbar.unregister(id);
 *
 * installTopBar({ hideDefaults?: boolean }) — idempotent. Auto-registers
 * a baseline set (project name, FPS counter, adaptive badge) unless
 * hideDefaults is set. Plugins that want to contribute register on
 * their own install hook.
 *
 * <TopBarHost hidden={isBroadcastMode} yields={['share-link', 'fps']} /> —
 * renders the slots as a horizontal header. `yields` names the items that
 * leave the bar, first to last, while the window is too narrow for all of
 * them; without it the right slot's end (in GMT the File, System and Help
 * menus) runs off the window, where nothing can reach it.
 */

import React, { useCallback, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { ProjectName } from './topbar/ProjectName';
import { FpsCounter } from './topbar/FpsCounter';
import { AdaptiveResolutionBadge } from './viewport/AdaptiveResolutionBadge';
import { useEngineStore } from '../../store/engineStore';
import { createListRegistry } from '../../store/createListRegistry';

export type TopBarSlot = 'left' | 'center' | 'right';

export interface TopBarItem {
    id: string;
    slot: TopBarSlot;
    order: number;
    component: React.FC;
    when?: () => boolean;
}

// Module-level registry. Keep registration synchronous (no store) so item
// availability matches module-load order. Backed by the shared id-keyed
// `createListRegistry` primitive — ONE `Map<id, item>` across every slot, so an
// id reused against a different slot replaces the earlier entry instead of
// adding a second one. To move an existing item, `unregister(id)` first. (Or skip the
// default: `engine-gmt/topbar.tsx` registers its own left-slot 'fps' after
// `installTopBar({ hideDefaults: true })`.)
const _registry = createListRegistry<TopBarItem>();

export const topbar = {
    register(item: TopBarItem) { _registry.register(item); },
    unregister(id: string) { _registry.unregister(id); },
    list(): TopBarItem[] { return _registry.getAll(); },
    clear() { _registry.clear(); },
};

let _installed = false;

export interface InstallTopBarOptions {
    /** Skip the default items (ProjectName / FpsCounter / AdaptiveResolutionBadge).
     *  Apps with fully custom topbar chrome opt out; most apps want the defaults. */
    hideDefaults?: boolean;
}

export const installTopBar = (options: InstallTopBarOptions = {}) => {
    if (_installed) return;
    _installed = true;

    if (options.hideDefaults) return;

    topbar.register({ id: 'project-name', slot: 'left',  order: 0,   component: ProjectName });
    topbar.register({ id: 'fps',          slot: 'right', order: -10, component: FpsCounter });
    topbar.register({ id: 'adaptive',     slot: 'right', order: 0,   component: AdaptiveResolutionBadge });
};

// Lets tests / hot-reload restart install cleanly.
export const uninstallTopBar = () => {
    topbar.clear();
    _installed = false;
};

// ── <TopBarHost> — the visual shell ────────────────────────────────────

interface TopBarHostProps {
    /** Hide the whole bar (broadcast/clean-feed modes). */
    hidden?: boolean;
    /** Extra classes on the <header>. */
    className?: string;
    /** Item ids that leave the bar while it is too narrow for all, first to last. Name what is also
     *  reached another way (a menu, a panel, a key) before what is not. */
    yields?: readonly string[];
}

const NO_YIELDS: readonly string[] = [];
/** The slots' gap-2, and the least space between two slots. */
const GAP = 8;

/** How many of `present` (the yielding items there are, in the order they leave) must be gone for the bar
 *  to fit. It adds up widths, an absent item's as last seen, so its answer does not depend on how many are
 *  gone now and it never swings between two. */
const useYielding = (yields: readonly string[], present: string[]) => {
    const headerRef = useRef<HTMLElement>(null);
    const shown = useRef(new Map<string, HTMLElement>());
    const widths = useRef(new Map<string, number>());
    const [gone, setGone] = useState(0);
    const key = present.join();
    const fit = useCallback(() => {
        const header = headerRef.current;
        if (!header || yields.length === 0) return;
        shown.current.forEach((el, id) => widths.current.set(id, el.offsetWidth));
        const ids = key ? key.split(',') : [];
        const width = (id: string) => { const w = widths.current.get(id) ?? 0; return w > 0 ? w + GAP : 0; };
        const pad = getComputedStyle(header);
        const room = header.clientWidth - parseFloat(pad.paddingLeft) - parseFloat(pad.paddingRight) - 2 * GAP;
        let need = 0;
        for (const slot of Array.from(header.children)) need += (slot as HTMLElement).offsetWidth;
        for (const id of ids) if (!shown.current.has(id)) need += width(id);
        let n = 0;
        while (need > room && n < ids.length) need -= width(ids[n++]);
        setGone(n);
    }, [yields, key]);
    useLayoutEffect(() => {
        const header = headerRef.current;
        if (!header || yields.length === 0) return;
        fit();
        const seen = new ResizeObserver(fit);   // the window's width, and what the slots hold
        seen.observe(header);
        for (const slot of Array.from(header.children)) seen.observe(slot);
        return () => seen.disconnect();
    }, [fit, yields]);
    const hold = (id: string) => (el: HTMLElement | null) => { if (el) shown.current.set(id, el); else shown.current.delete(id); };
    return { headerRef, hold, gone: new Set(present.slice(0, gone)) };
};

export const TopBarHost: React.FC<TopBarHostProps> = ({ hidden = false, className = '', yields = NO_YIELDS }) => {
    // Subscribe to the module-level registry so registrations after mount
    // still propagate. getAll() is a stable snapshot (safe getSnapshot).
    const items = useSyncExternalStore(_registry.subscribe, _registry.getAll, _registry.getAll);
    // Redraw when a `when:` predicate changes its answer, and at no other store write.
    useEngineStore(() => items.map((i) => !i.when || i.when()).join());

    const there = items.filter((i) => !i.when || i.when());
    const { headerRef, hold, gone } = useYielding(hidden ? NO_YIELDS : yields, yields.filter((id) => there.some((i) => i.id === id)));

    if (hidden) return null;

    const slotItems = (slot: TopBarSlot) =>
        there
            .filter((i) => i.slot === slot && !gone.has(i.id))
            .sort((a, b) => a.order - b.order);

    const renderItem = (item: TopBarItem) => {
        const Component = item.component;
        return yields.includes(item.id)
            ? <div key={item.id} ref={hold(item.id)} className="flex items-center"><Component /></div>
            : <Component key={item.id} />;
    };

    return (
        <header ref={headerRef} className={`relative shrink-0 w-full h-14 z-[500] bg-surface border-b border-line/10 flex items-center justify-between px-6 select-none ${className}`}>
            <div className="flex items-center gap-2">
                {slotItems('left').map(renderItem)}
            </div>
            <div className="flex items-center gap-2">
                {slotItems('center').map(renderItem)}
            </div>
            <div className="flex items-center gap-2">
                {slotItems('right').map(renderItem)}
            </div>
        </header>
    );
};

// Re-export the default components so apps can mount them directly
// (outside the host) if they prefer a custom layout.
export { ProjectName } from './topbar/ProjectName';
export { FpsCounter } from './topbar/FpsCounter';
