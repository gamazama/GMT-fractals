/**
 * @engine/menu — generic dropdown-menu host for the topbar.
 *
 * Any plugin or app can create a named menu (Help, System, User, …) that
 * appears as a button in one of @engine/topbar's slots. Other plugins
 * register items into those menus by id. Zero app-specific chrome.
 *
 * Why generic: GMT has three nearly-identical topbar dropdowns (System,
 * Help, Hardware). Apps built on this engine shouldn't each reinvent
 * that pattern — we factor it out once so the Help plugin can register
 * a menu and items via a uniform API, and the same component renders
 * any future menu (user preferences, plugin toggles, app-specific tools).
 *
 * Registration API:
 *
 *   menu.register({
 *     id: 'help',
 *     slot: 'right',
 *     order: 50,
 *     icon: HelpIcon,                  // React FC or node
 *     label?: 'Help',                  // optional text next to icon
 *     title?: 'Help & tips',
 *     align?: 'end',                   // Popover alignment
 *     width?: 'w-56',                  // Popover width
 *   });
 *
 *   menu.registerItem('help', {
 *     id: 'show-hints',
 *     order?: number,                   // ascending; lower renders first
 *     type: 'toggle',
 *     label: 'Show Hints',
 *     shortcut: 'H',                    // rendered as [H] next to label
 *     isActive: () => store.showHints,
 *     onToggle: () => store.setShowHints(!store.showHints),
 *   });
 *
 * Item types:
 *   - 'button'    — runs onSelect, closes the menu (unless closeOnSelect=false)
 *   - 'toggle'    — shows ON/OFF badge, flips via onToggle; keeps menu open
 *   - 'separator' — horizontal divider
 *   - 'section'   — small all-caps header label
 *   - 'custom'    — render a React FC passed a { close } prop
 *
 * installMenu() is idempotent. It has no side effects beyond subscribing
 * to the topbar registry on first call, so apps can skip it and just
 * call menu.register() when they want their first menu.
 *
 * Hosting a menu WITHOUT a TopBarHost (added 2026-09-13, the Gradient
 * Explorer v2 shell): `menu.register()` still slots an anchor into the
 * topbar registry, but nothing renders it when the app mounts no
 * TopBarHost. Such a host opens the menu from its own button instead:
 *
 *   const { def, items } = useMenuItems('help');   // live, `when`-filtered
 *   <MenuItemList items={items} close={close} />   // the engine's own rows
 *
 * inside whatever positioned surface it owns (`AnchoredMenu` is the
 * primitive). The rows are the SAME renderer the topbar popover and
 * <MobileMenuHost /> use, so an item registered once — a toggle's live
 * ON/OFF, a custom Support row — behaves identically in every host, and a
 * host can prepend its own MenuItem objects to compose one menu from
 * several. Toggle rows re-render on store changes only once installMenu()
 * has run (it is what subscribes the registry to the store).
 * Pitfall: do not copy another plugin's items into a host-local list — the
 * copy stops following re-registration, `when` predicates and badges.
 */

import React, { useSyncExternalStore, useCallback, useState, useRef, useEffect, useLayoutEffect } from 'react';
import { topbar, TopBarSlot } from './TopBar';
import { useEngineStore } from '../../store/engineStore';
import { useMobileLayout } from '../../hooks/useMobileLayout';
import { CloseIcon } from '../../components/Icons';
import { ChevronDown } from '../../components/Icons2';
import { useDismiss } from '../../hooks/useDismiss';
import { useRenderPause } from '../../hooks/useRenderPause';
import { Layer } from '../../components/ui';
import { isPhone } from '../HardwareDetection';

// ── Types ──────────────────────────────────────────────────────────────

type IconRenderable = React.ReactNode | React.FC;

export type MenuItemType = 'button' | 'toggle' | 'separator' | 'section' | 'custom';

interface MenuItemBase {
    id: string;
    /** Ascending sort within a menu. Defaults to insertion order (0 + counter). */
    order?: number;
    /** Optional predicate — if false, item is hidden. Re-evaluated each render. */
    when?: () => boolean;
    className?: string;
}

export interface MenuButtonItem extends MenuItemBase {
    type: 'button';
    /** Static text or a getter re-evaluated each render for live labels
     *  (e.g. `Slot 3 ✓` once the slot is filled). */
    label: string | (() => string);
    icon?: IconRenderable;
    shortcut?: string;
    title?: string;
    onSelect: () => void;
    /** Default true — runs onSelect then closes the popover. */
    closeOnSelect?: boolean;
    /** Grey-out the row and suppress onSelect. Bool or predicate for
     *  live state (e.g. Undo/Redo disabled when stack is empty). */
    disabled?: boolean | (() => boolean);
    /** Optional "unseen"/notification indicator — when the getter returns
     *  true, the row is highlighted and shows a small NEW badge. Re-evaluated
     *  each render (e.g. an update the user hasn't opened yet). */
    badge?: () => boolean;
}

export interface MenuToggleItem extends MenuItemBase {
    type: 'toggle';
    /** Static text or a getter re-evaluated each render for live labels. */
    label: string | (() => string);
    icon?: IconRenderable;
    shortcut?: string;
    title?: string;
    /** Returns current on/off state. Re-read on render for live updates. */
    isActive: () => boolean;
    onToggle: () => void;
    /** Badge color. Default 'cyan'. */
    color?: 'cyan' | 'green' | 'purple';
    /** Grey-out the row and suppress onToggle. Bool or predicate. */
    disabled?: boolean | (() => boolean);
}

export interface MenuSeparatorItem extends MenuItemBase {
    type: 'separator';
}

export interface MenuSectionItem extends MenuItemBase {
    type: 'section';
    label: string;
}

export interface MenuCustomItem extends MenuItemBase {
    type: 'custom';
    /** Receives a `close()` callback to dismiss the menu after rendering UI. */
    component: React.FC<{ close: () => void }>;
}

export type MenuItem =
    | MenuButtonItem
    | MenuToggleItem
    | MenuSeparatorItem
    | MenuSectionItem
    | MenuCustomItem;

export interface MenuDef {
    id: string;
    slot: TopBarSlot;
    order: number;
    /** Shown inside the topbar button. FC (preferred) or plain node. */
    icon?: IconRenderable;
    /** Optional text rendered next to the icon. */
    label?: string;
    /** Native title attribute (tooltip). */
    title?: string;
    align?: 'start' | 'end' | 'center';
    width?: string;
    /** Visibility of the topbar button itself. */
    when?: () => boolean;
    /** Optional notification indicator — when the getter returns true, a dot
     *  renders on the topbar anchor. Re-evaluated each render. Attach it
     *  post-registration (e.g. to a menu another plugin registered) via
     *  `menu.setBadge(id, getter)`. */
    badge?: () => boolean;
}

// ── Registry ───────────────────────────────────────────────────────────

const _menus = new Map<string, MenuDef>();
const _items = new Map<string, Map<string, MenuItem>>();
const _insertCounter = new Map<string, number>();
const _subscribers = new Set<() => void>();
const _tell = () => _subscribers.forEach((fn) => fn());
/** The registry changed: every anchor redraws. (A store change only tells, see installMenu.) */
const _notify = () => { _registryRev++; _tell(); };
let _registryRev = 0;

const subscribe = (fn: () => void) => {
    _subscribers.add(fn);
    return () => { _subscribers.delete(fn); };
};

// ── Mobile menu state ──────────────────────────────────────────────────
//
// On mobile, menus replace the right dock instead of overflowing as a
// popover *when an app mounts <MobileMenuHost />*. Apps that don't
// (the engine's generic <App />, fluid-toy, fractal-toy) fall back to
// the desktop popover so menus still work.
//
// The active-menu id lives on the engine store as `mobileActiveMenu`
// so existing Zustand subscriber machinery handles updates. The
// host-mount counter is module-local — it tracks render-tree presence,
// which is a Menu plugin implementation detail, not user state.

/**
 * @assumption Counter, not boolean — two `MobileMenuHost` mounts in the
 *   same render tree (StrictMode dev double-mount) increment/decrement
 *   symmetrically; one bool would false-clear on the second mount's
 *   cleanup.
 */
let _hostMounts = 0;
const _hostListeners = new Set<() => void>();
const _bumpHostMount = (delta: 1 | -1) => {
    _hostMounts = Math.max(0, _hostMounts + delta);
    _hostListeners.forEach((fn) => fn());
};
const _subscribeHostMount = (cb: () => void) => {
    _hostListeners.add(cb);
    return () => { _hostListeners.delete(cb); };
};
const _hasMobileMenuHost = () => _hostMounts > 0;

export const mobileMenu = {
    open(id: string) { useEngineStore.getState().setMobileActiveMenu(id); },
    close() { useEngineStore.getState().setMobileActiveMenu(null); },
    toggle(id: string) {
        const cur = useEngineStore.getState().mobileActiveMenu;
        useEngineStore.getState().setMobileActiveMenu(cur === id ? null : id);
    },
    getActive(): string | null { return useEngineStore.getState().mobileActiveMenu; },
};

export const menu = {
    register(def: MenuDef) {
        _menus.set(def.id, def);
        if (!_items.has(def.id)) _items.set(def.id, new Map());
        if (!_insertCounter.has(def.id)) _insertCounter.set(def.id, 0);
        // Each menu owns one topbar slot entry. Re-registering replaces it.
        topbar.register({
            id: `menu:${def.id}`,
            slot: def.slot,
            order: def.order,
            when: def.when,
            component: () => <MenuAnchor menuId={def.id} />,
        });
        _notify();
    },
    unregister(id: string) {
        if (_menus.delete(id)) {
            _items.delete(id);
            _insertCounter.delete(id);
            topbar.unregister(`menu:${id}`);
            _notify();
        }
    },
    registerItem(menuId: string, item: MenuItem) {
        if (!_items.has(menuId)) _items.set(menuId, new Map());
        if (!_insertCounter.has(menuId)) _insertCounter.set(menuId, 0);
        // Preserve insertion order when no explicit order is supplied.
        const resolved: MenuItem = item.order === undefined
            ? { ...item, order: _insertCounter.get(menuId)! }
            : item;
        _insertCounter.set(menuId, _insertCounter.get(menuId)! + 1);
        _items.get(menuId)!.set(item.id, resolved);
        _notify();
    },
    unregisterItem(menuId: string, itemId: string) {
        if (_items.get(menuId)?.delete(itemId)) _notify();
    },
    /** Attach (or clear, with null) a notification-dot getter on an already
     *  registered menu anchor. Lets an app light up a menu owned by a plugin
     *  (e.g. GMT flags the engine Help menu when there's an unseen update). */
    setBadge(menuId: string, badge: (() => boolean) | null) {
        const def = _menus.get(menuId);
        if (!def) return;
        _menus.set(menuId, { ...def, badge: badge ?? undefined });
        _notify();
    },
    /** Force anchors + open popovers to re-render (re-evaluate badge/label
     *  getters). Use after mutating state a badge getter reads. */
    refresh() { _notify(); },
    listMenus(): MenuDef[] {
        return Array.from(_menus.values());
    },
    listItems(menuId: string): MenuItem[] {
        const map = _items.get(menuId);
        if (!map) return [];
        return Array.from(map.values()).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    },
    clear() {
        Array.from(_menus.keys()).forEach((id) => topbar.unregister(`menu:${id}`));
        _menus.clear();
        _items.clear();
        _insertCounter.clear();
        _notify();
    },
};

let _installed = false;
let _unsubStore: (() => void) | null = null;
/**
 * @assumption `queueMicrotask(_tell)` defer is load-bearing — Zustand
 *   fires subscribers synchronously during `setState`; immediate
 *   `_tell` calls `setState` on MenuAnchor's `useSyncExternalStore`
 *   while React is still committing, triggering "Cannot update a
 *   component while rendering" warning.
 */
export const installMenu = () => {
    if (_installed) return;
    _installed = true;
    // Pure API plugin — no auto-registered menus. Apps and other plugins
    // create menus via menu.register().
    //
    // Tell on every engine-store change too, so an OPEN menu's toggle
    // rows show the current ON/OFF. A closed anchor redraws only when its
    // dot changes (MenuAnchor's snapshot).
    //
    // Defer the notify via queueMicrotask — Zustand fires the
    // subscriber synchronously during `setState`, so if setState
    // happens while React is rendering a different component,
    // immediate `_tell()` calls `setState` on MenuAnchor's
    // useSyncExternalStore subscribers while it's still committing,
    // triggering React's "Cannot update a component while rendering
    // a different component" warning. Microtask batching moves the
    // notify to after the current render completes.
    _unsubStore = useEngineStore.subscribe(() => {
        queueMicrotask(_tell);
    });
};
export const uninstallMenu = () => {
    menu.clear();
    _unsubStore?.();
    _unsubStore = null;
    _installed = false;
};

// ── Anchor + Popover rendering ─────────────────────────────────────────

const renderIcon = (icon: IconRenderable | undefined): React.ReactNode => {
    if (!icon) return null;
    if (typeof icon === 'function') {
        const Icon = icon as React.FC;
        return <Icon />;
    }
    return icon;
};

interface MenuAnchorProps {
    menuId: string;
}

const MenuAnchor: React.FC<MenuAnchorProps> = ({ menuId }) => {
    const [open, setOpen] = useState(false);
    // Open: anything may change a row. Closed: the registry (label, icon) or the dot.
    const seen = () => (open ? _notifyRev : `${_registryRev} ${!!_menus.get(menuId)?.badge?.()}`);
    useSyncExternalStore<number | string>(subscribe, seen, seen);
    // Subscribe to the active mobile menu so the button's highlight
    // updates when one menu opens another. Direct store selector — no
    // separate pubsub needed.
    const mobileActive = useEngineStore((s) => s.mobileActiveMenu);
    const { isMobile } = useMobileLayout();
    // Only route to the mobile side-panel path when an app has actually
    // mounted <MobileMenuHost />. Apps that haven't (generic <App />,
    // fluid-toy, fractal-toy) get the desktop popover even on mobile —
    // a working fallback rather than a silent dead-tap.
    const hasMobileHost = useSyncExternalStore(_subscribeHostMount, _hasMobileMenuHost, _hasMobileMenuHost);
    const useSidePanel = isMobile && hasMobileHost;

    const def = _menus.get(menuId);
    const rootRef = useRef<HTMLDivElement>(null);
    const dropdownRef = useRef<HTMLDivElement>(null);
    const [triggerRect, setTriggerRect] = useState<DOMRect | null>(null);
    const close = useCallback(() => setOpen(false), []);

    // Outside-click dismissal — popover path only (desktop, or mobile when no
    // MobileMenuHost is mounted). Both the trigger anchor AND the portalled
    // dropdown count as "inside" (the dropdown is portalled out of rootRef, so
    // without listing it a click on a toggle row would self-dismiss). The
    // side-panel path dismisses via <MobileMenuHost> (outside-tap + X button).
    useDismiss([rootRef, dropdownRef], { onClose: close, enabled: open && !useSidePanel, escape: false });

    // If a side panel takes over while a popover was open, close the
    // local state so re-toggling back doesn't resurface a stale popover.
    useEffect(() => { if (useSidePanel && open) close(); }, [useSidePanel, open, close]);

    // Measure the trigger so the portalled dropdown can position `fixed` below
    // it (the dropdown leaves rootRef's stacking context to clear the floating
    // panels — a shell-trapped `absolute` dropdown can't, no matter its z).
    useLayoutEffect(() => {
        if (!open || useSidePanel) { setTriggerRect(null); return; }
        const measure = () => { if (rootRef.current) setTriggerRect(rootRef.current.getBoundingClientRect()); };
        measure();
        window.addEventListener('resize', measure);
        window.addEventListener('scroll', measure, true);
        return () => {
            window.removeEventListener('resize', measure);
            window.removeEventListener('scroll', measure, true);
        };
    }, [open, useSidePanel]);

    // Side-panel route: button toggles the global state, no popover.
    // Popover route (desktop, or mobile without a host): local state.
    const isOpenForVisual = useSidePanel ? mobileActive === menuId : open;

    // Pause the render loop while this menu is open — covers both the popover
    // and mobile side-panel paths via `isOpenForVisual`.
    useRenderPause(isOpenForVisual);

    if (!def) return null;

    const items = menu.listItems(menuId).filter((i) => !i.when || i.when());

    const handleClick = (e: React.MouseEvent) => {
        e.stopPropagation();
        if (useSidePanel) {
            mobileMenu.toggle(menuId);
        } else {
            setOpen((o) => !o);
        }
    };

    return (
        <div className="relative" ref={rootRef} data-menu-anchor>
            <button
                type="button"
                onClick={handleClick}
                className={`flex items-center gap-1 text-[10px] font-medium ${isOpenForVisual ? 'text-accent-300 border-accent-500/40' : 'text-fg-tertiary hover:text-fg border-line/10 hover:border-accent-500/40'} bg-surface-tabbar hover:bg-line/5 border rounded px-2 py-1 transition-colors`}
                title={def.title}
                aria-label={def.title || def.label || def.id}
            >
                {renderIcon(def.icon)}
                {def.label && <span>{def.label}</span>}
                {/* Chevron signals dropdown affordance — every menu is a
                    dropdown so this is unconditional for consistency
                    across Camera / System / File / Help / etc. */}
                <ChevronDown size={10} className="opacity-60" />
            </button>
            {/* Notification dot — an app can light the anchor via menu.setBadge().
                Ringed so it reads against the topbar regardless of button state. */}
            {def.badge?.() && (
                <span
                    className="pointer-events-none absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-accent-400 ring-2 ring-surface-tabbar"
                    aria-hidden="true"
                />
            )}
            {/* Popover path — desktop, or mobile when no MobileMenuHost. Portalled
                at the `popover` tier so it floats above the floating panels (an
                inline `absolute` dropdown is trapped in the shell — see ADR-0082). */}
            {open && !useSidePanel && triggerRect && (
                <Layer
                    ref={dropdownRef}
                    tier="popover"
                    className={`${def.width || 'w-56'} bg-surface border border-line/15 rounded-lg shadow-2xl p-1`}
                    style={{
                        top: triggerRect.bottom + 8, // mt-2
                        ...(def.align === 'end'
                            ? { left: triggerRect.right, transform: 'translateX(-100%)' }
                            : def.align === 'center'
                              ? { left: triggerRect.left + triggerRect.width / 2, transform: 'translateX(-50%)' }
                              : { left: triggerRect.left }),
                    }}
                    onClick={(e) => e.stopPropagation()}
                >
                    <MenuItemList items={items} close={close} />
                </Layer>
            )}
        </div>
    );
};

// Monotonic revision bumped every _tell() so useSyncExternalStore has
// a cheap, stable "has anything changed" snapshot.
/**
 * @assumption `_bumpRev` MUST be the FIRST entry in `_subscribers`. `_tell`
 *   iterates the Set in insertion order, and this `add` runs at module
 *   evaluation — before any component can mount and call `subscribe()`. So the
 *   revision is already incremented by the time React's `handleStoreChange`
 *   callbacks run and re-read `getSnapshot`. Register it any later (or clear
 *   and re-add the set) and every subscriber would read the OLD `_notifyRev`,
 *   `useSyncExternalStore` would see an unchanged snapshot, and menus would
 *   silently stop re-rendering on registration / badge / toggle changes.
 */
let _notifyRev = 0;
const _bumpRev = () => { _notifyRev++; };
_subscribers.add(_bumpRev);

// ── Item renderers ─────────────────────────────────────────────────────

const BADGE_COLORS = {
    cyan:   { on: 'bg-accent-500/30 text-accent-300 border-accent-500/40',     off: 'bg-line/[0.04] text-fg-faint border-line/5' },
    green:  { on: 'bg-ok/30 text-ok border-ok/40',  off: 'bg-line/[0.04] text-fg-faint border-line/5' },
    purple: { on: 'bg-secondary/30 text-secondary border-secondary/40', off: 'bg-line/[0.04] text-fg-faint border-line/5' },
};

const OnOffBadge: React.FC<{ active: boolean; color: 'cyan' | 'green' | 'purple' }> = ({ active, color }) => (
    <span className={`px-1.5 py-0.5 text-[8px] font-bold rounded-sm border transition-colors ${active ? BADGE_COLORS[color].on : BADGE_COLORS[color].off}`}>
        {active ? 'ON' : 'OFF'}
    </span>
);

interface MenuItemViewProps {
    item: MenuItem;
    close: () => void;
}

/** The key that does the same as the row. Not on a phone, which has no keys. */
const ShortcutName: React.FC<{ keys?: string }> = ({ keys }) =>
    keys && !isPhone() ? <span className="text-[9px] text-fg-dim font-mono">[{keys}]</span> : null;

const MenuItemView: React.FC<MenuItemViewProps> = ({ item, close }) => {
    switch (item.type) {
        case 'separator':
            return <div className={`h-px bg-line/10 my-1 ${item.className || ''}`} />;
        case 'section':
            return (
                <div className={`text-[9px] font-bold text-fg-dim uppercase tracking-wider px-2 py-1 ${item.className || ''}`}>
                    {item.label}
                </div>
            );
        case 'button': {
            const b = item;
            const isDisabled = typeof b.disabled === 'function' ? b.disabled() : !!b.disabled;
            const labelText = typeof b.label === 'function' ? b.label() : b.label;
            const hasBadge = !isDisabled && (b.badge?.() ?? false);
            return (
                <button
                    type="button"
                    title={b.title}
                    disabled={isDisabled}
                    onClick={(e) => {
                        e.stopPropagation();
                        if (isDisabled) return;
                        b.onSelect();
                        if (b.closeOnSelect !== false) close();
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 text-left rounded text-xs transition-colors ${isDisabled ? 'text-fg-faint cursor-not-allowed' : hasBadge ? 'text-accent-200 bg-accent-500/10 hover:bg-accent-500/15' : 'text-fg-tertiary hover:text-fg hover:bg-line/10'} ${b.className || ''}`}
                >
                    <span className="flex items-center gap-2 min-w-0">
                        {renderIcon(b.icon)}
                        <span className="truncate">{labelText}</span>
                        <ShortcutName keys={b.shortcut} />
                    </span>
                    {hasBadge && (
                        <span className="shrink-0 px-1.5 py-0.5 text-[8px] font-bold rounded-sm bg-accent-500/25 text-accent-200 border border-accent-500/40">NEW</span>
                    )}
                </button>
            );
        }
        case 'toggle': {
            const t = item;
            const active = t.isActive();
            const isDisabled = typeof t.disabled === 'function' ? t.disabled() : !!t.disabled;
            const labelText = typeof t.label === 'function' ? t.label() : t.label;
            return (
                <button
                    type="button"
                    title={t.title}
                    disabled={isDisabled}
                    onClick={(e) => { e.stopPropagation(); if (!isDisabled) t.onToggle(); }}
                    className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 text-left rounded text-xs transition-colors ${isDisabled ? 'text-fg-faint cursor-not-allowed' : active ? 'text-fg hover:bg-line/10' : 'text-fg-tertiary hover:text-fg hover:bg-line/10'} ${t.className || ''}`}
                >
                    <span className="flex items-center gap-2 min-w-0">
                        {renderIcon(t.icon)}
                        <span className="truncate">{labelText}</span>
                        <ShortcutName keys={t.shortcut} />
                    </span>
                    <OnOffBadge active={active} color={t.color || 'cyan'} />
                </button>
            );
        }
        case 'custom': {
            const C = item.component;
            return <C close={close} />;
        }
    }
};

/**
 * The engine's rows for a list of menu items, plus the "(empty)" line — the ONE render
 * path shared by the topbar popover, <MobileMenuHost /> and any app that hosts a menu
 * from its own button (see the module header). Renders a fragment, so a host's own
 * container decides the chrome.
 */
export const MenuItemList: React.FC<{ items: MenuItem[]; close: () => void }> = ({ items, close }) => (
    <>
        {items.map((item) => (
            <MenuItemView key={item.id} item={item} close={close} />
        ))}
        {items.length === 0 && (
            <div className="px-3 py-2 text-[10px] text-fg-faint italic">(empty)</div>
        )}
    </>
);

/**
 * A registered menu's definition and its visible items, live: re-renders on
 * (un)registration, badge changes and — once installMenu() has run — any engine-store
 * change, so toggle rows show the current ON/OFF. For hosts without a TopBarHost.
 */
export const useMenuItems = (menuId: string): { def: MenuDef | undefined; items: MenuItem[] } => {
    useSyncExternalStore(subscribe, () => _notifyRev, () => _notifyRev);
    return {
        def: _menus.get(menuId),
        items: menu.listItems(menuId).filter((i) => !i.when || i.when()),
    };
};

// ── Mobile menu host ──────────────────────────────────────────────────
//
// On mobile, menus replace the right dock instead of overflowing as a
// popover. Apps mount <MobileMenuHost /> in the right-dock slot (or
// wherever they want the menu panel to land) and gate their own dock
// rendering on `mobileMenu.getActive()` being null.
//
// The host renders nothing when no menu is active. When active, it
// renders the items in a scrollable panel sized like the right dock.

interface MobileMenuHostProps {
    /** Width class for the panel. Defaults to `w-72` (288px). */
    width?: string;
    /** Extra classes on the panel wrapper. */
    className?: string;
}

export const MobileMenuHost: React.FC<MobileMenuHostProps> = ({ width = 'w-72', className = '' }) => {
    const activeId = useEngineStore((s) => s.mobileActiveMenu);
    // Live labels / when() predicates while the panel is open.
    const seen = () => (activeId ? _notifyRev : 0);
    useSyncExternalStore(subscribe, seen, seen);

    // Tell MenuAnchor a host exists so it routes to the side panel
    // instead of falling back to the popover. Counter (not bool) so
    // StrictMode's double-mount in dev doesn't false-clear it.
    useEffect(() => {
        _bumpHostMount(1);
        return () => _bumpHostMount(-1);
    }, []);

    // Outside-tap dismissal for the mobile side panel (previously X-only).
    // Excludes the menu triggers ([data-menu-anchor]) so tapping a trigger
    // toggles cleanly instead of close-then-reopen.
    const asideRef = useRef<HTMLElement>(null);
    useDismiss(asideRef, {
        onClose: () => mobileMenu.close(),
        enabled: !!activeId,
        ignore: '[data-menu-anchor]',
        escape: false,
    });

    if (!activeId) return null;
    const def = _menus.get(activeId);
    if (!def) return null;
    const items = menu.listItems(activeId).filter((i) => !i.when || i.when());
    const close = () => mobileMenu.close();

    return (
        <aside
            ref={asideRef}
            className={`${width} h-full flex flex-col bg-surface border-l border-line/10 ${className}`}
            // Touch panning inside the scroll region; prevents the page
            // from absorbing vertical-scroll gestures meant for the menu.
            style={{ touchAction: 'pan-y' }}
        >
            <header className="flex items-center justify-between px-3 py-2 border-b border-line/10 shrink-0">
                <div className="flex items-center gap-2 text-xs text-fg-secondary font-medium">
                    {renderIcon(def.icon)}
                    <span>{def.label || def.title || activeId}</span>
                </div>
                <button
                    type="button"
                    onClick={close}
                    className="text-fg-muted hover:text-fg px-2 py-1 rounded hover:bg-line/10 transition-colors"
                    aria-label="Close menu"
                    title="Close"
                >
                    <CloseIcon />
                </button>
            </header>
            <div className="flex-1 overflow-y-auto mobile-scroll p-1">
                <MenuItemList items={items} close={close} />
            </div>
        </aside>
    );
};
