/**
 * CenterHUD — GMT's center-topbar widget.
 *
 * Ported verbatim from `h:/GMT/gmt-0.8.5/components/topbar/CenterHUD.tsx`
 * with mechanical import-path rewrites only. Sole logic deviation: the light
 * drags open a param transaction (`beginLightDragUndo`) so they're undoable
 * under the engine-fork's snapshot-diff undo model — the original relied on a
 * different history mechanism. See the comment on `beginLightDragUndo`.
 *
 * Composition:
 *   - Environment square (EnvironmentSlot.tsx), first in the bar, outside the
 *     orbs container: a CSS preview of the Ground and the Sky. Click toggles its
 *     popup (the pad, looks, Color/Gradient/Image/Sky, the Floor: ENVIRONMENT_ITEMS); never on hover, as it holds
 *     a gradient editor, a file dialog and the Sky Library. It closes on an
 *     outside press, Escape, or the square again, and tears off like a light
 *     panel (`detachedPanels` key 'environment'). Right-click: its help.
 *   - 3-light collapsed view + 8-light expanded 3x3 grid (click to
 *     toggle enable, context-menu for per-light settings, drag to
 *     move a light into 3D space via the SingleLightGizmo overlay).
 *     Drag placement lives in useInteractionManager: Point lights
 *     land at the ray-hit surface; Directional lights are AIMED by mapping
 *     the drop point through the Heliotrope pad logic (padCoordToLightEuler).
 *   - Empty (+) slot: a click opens the "Add Light" menu (Point,
 *     Directional, Sun; one undo entry each, newLightPatch aims a Directional
 *     or Sun from the camera; then Sun & Sky (replace), which swaps every light
 *     for one Sun under the Sky, sunsky/skyTurnOn.ts replaceWithSunAndSky);
 *     dragging it out past the orb's slop creates a
 *     Point light and places it where released (same gesture as an orb).
 *   - Tear-off panels: the hover popup's 2-line header handle detaches the
 *     light panel into a free-floating window (`detachedPanels`, FloatingPanel)
 *     that stays open until its X is clicked — no hover auto-close. Detached
 *     panels swap the title keyframe diamond for a bottom Vec3 position editor.
 *   - Shadow toggle + ShadowSettingsPopup.
 *   - Light-Gizmo toggle — shows per-light gizmos in the viewport.
 *
 * Registered by `registerGmtTopbar()` in engine-gmt/topbar.tsx into the
 * TopBar plugin's 'center' slot.
 */

import React, { useState, useRef, useEffect } from 'react';
import { useEngineStore } from '../../store/engineStore';
import { LightOrb, LightSettingsPopup, LightSettingsContent, startDragPastSlop } from '../features/lighting/components/LightControls';
import ShadowSettingsPopup from '../features/lighting/components/ShadowControls';
import { FloatingPanel } from '../../components/ui';
import { Popover } from '../../components/Popover';
import { useDismiss } from '../../hooks/useDismiss';
import { subscribeSectionOpen } from '../../components/sectionReveal';
import { EnvironmentSwatch, EnvironmentContent, ENV_PANEL_KEY, ENV_PANEL_WIDTH } from './EnvironmentSlot';
import { Z } from '../../components/ui/zIndex';
import { ShadowIcon, GizmoIcon, ChevronDown, ChevronUp, PlusIcon } from '../../components/Icons';
import { getLightFromSlice } from '../features/lighting';
import { LIGHT_PANEL } from '../components/widgets/EnvironmentPad';
import { activeLightPopup } from '../features/lighting/utils/GizmoMath';
import { buildCoreLightMenuItems, buildLightActionItems, newLightPatch, newLightSizePatch, markNewLightPlacing } from '../features/lighting/utils/lightMenuUtils';
import { replaceWithSunAndSky } from '../features/sunsky/skyTurnOn';
import type { LightType } from '../types';
import { MAX_LIGHTS } from '../../data/constants';
import { useTutorAnchor } from '../../engine/plugins/Tutorial';

/** A light's menu, about: the area the popup's hover is held over once the menu has closed. */
const MENU_BRIDGE = { w: 240, h: 480 };

export const CenterHUD: React.FC<{ isMobileMode: boolean, vibrate: (ms: number | number[]) => void }> = ({ isMobileMode, vibrate }) => {
    const lighting = useEngineStore((s: any) => s.lighting);
    const draggedLightIndex = useEngineStore((s: any) => s.draggedLightIndex);
    const showLightGizmo = useEngineStore((s: any) => s.showLightGizmo);
    const orbsAnchor = useTutorAnchor('light-orbs');
    const expandAnchor = useTutorAnchor('lights-expand');
    const shadowAnchor = useTutorAnchor('shadow-btn');
    const gizmoAnchor = useTutorAnchor('light-gizmo-btn');
    const actions = useEngineStore.getState() as any; // the actions only: they never change
    const { openContextMenu, handleInteractionStart, handleInteractionEnd, setOpenLightPopupIndex, setShadowPanelOpen } = actions;
    const showShadowMenu = useEngineStore((s: any) => s.shadowPanelOpen);

    const [hoveredLight, setHoveredLight] = useState<number | null>(null);
    const [activeMenuIndex, setActiveMenuIndex] = useState<number | null>(null);
    const [isExpanded, setIsExpanded] = useState(false);
    const [menuBridge, setMenuBridge] = useState<{ x: number; y: number } | null>(null);
    // Light panels torn off the studio into free-floating windows, keyed by
    // light id → top-left screen position. Present = detached (no auto-close).
    const [detachedPanels, setDetachedPanels] = useState<Record<string, { x: number; y: number }>>({});
    // The Environment square's popup (click-toggled, not hover: see the file JSDoc).
    const [envOpen, setEnvOpen] = useState(false);
    const envSlotRef = useRef<HTMLDivElement>(null);
    // Set once a press on "+" moves past the slop: that press is a drag-out, not a click.
    const addDragStartedRef = useRef(false);

    const lightHoverTimeoutRef = useRef<number | null>(null);
    const menuBridgeTimeoutRef = useRef<number | null>(null);
    const mouseOverMenuBridgeRef = useRef(false);
    const mouseInsideLightOrbRef = useRef(false);
    const shadowMenuRef = useRef<HTMLDivElement>(null);
    const hudRef = useRef<HTMLDivElement>(null);
    const expandRef = useRef<HTMLDivElement>(null);

    // Keep popup alive while context menu is open; drop a bridge when it closes
    const isContextMenuOpen = useEngineStore((s: any) => s.contextMenu.visible);
    const prevContextMenuOpenRef = useRef(false);
    useEffect(() => {
        const wasOpen = prevContextMenuOpenRef.current;
        prevContextMenuOpenRef.current = isContextMenuOpen;
        if (wasOpen && !isContextMenuOpen && hoveredLight !== null && !mouseInsideLightOrbRef.current) {
            // Bridge the menu's last screen area, so the popup doesn't hide while the
            // mouse is still where the menu was (the effect below).
            const { x, y } = (useEngineStore.getState() as any).contextMenu;
            setMenuBridge({ x, y });
            // Auto-expire the bridge after 700ms in case the mouse never moves
            if (menuBridgeTimeoutRef.current) clearTimeout(menuBridgeTimeoutRef.current);
            menuBridgeTimeoutRef.current = window.setTimeout(() => {
                setMenuBridge(null);
                if (!mouseInsideLightOrbRef.current && !mouseOverMenuBridgeRef.current) {
                    setHoveredLight(null);
                }
            }, 700);
        }
    }, [isContextMenuOpen, hoveredLight]);

    // The bridge itself: the popup stays while the mouse is over the area the menu covered. It
    // watches the mouse and puts nothing on the page: an invisible element there took the clicks
    // meant for whatever lay under it.
    useEffect(() => {
        if (!menuBridge) return;
        const onMove = (e: MouseEvent) => {
            const inside = e.clientX >= menuBridge.x && e.clientX < menuBridge.x + MENU_BRIDGE.w
                && e.clientY >= menuBridge.y && e.clientY < menuBridge.y + MENU_BRIDGE.h;
            if (inside) {
                mouseOverMenuBridgeRef.current = true;
                if (lightHoverTimeoutRef.current) clearTimeout(lightHoverTimeoutRef.current);
                if (menuBridgeTimeoutRef.current) clearTimeout(menuBridgeTimeoutRef.current);
                return;
            }
            mouseOverMenuBridgeRef.current = false;
            setMenuBridge(null);
            if (!mouseInsideLightOrbRef.current) {
                if (lightHoverTimeoutRef.current) clearTimeout(lightHoverTimeoutRef.current);
                lightHoverTimeoutRef.current = window.setTimeout(() => setHoveredLight(null), 200);
            }
        };
        window.addEventListener('mousemove', onMove);
        return () => window.removeEventListener('mousemove', onMove);
    }, [menuBridge]);

    // Sync active light popup ref for gizmo range circle + store for tutorial trigger.
    //
    // @assumption Module-mutable singleton — bypasses the store on purpose
    //   so per-frame gizmo reads don't trigger React renders. If a future
    //   "edit light from dock panel" interaction wants the same gizmo
    //   highlight, `LightPanelControls` must also write here.
    //   Source: features/lighting/utils/GizmoMath.
    useEffect(() => {
        const idx = hoveredLight ?? activeMenuIndex ?? -1;
        activeLightPopup.index = idx;
        setOpenLightPopupIndex(idx);
        return () => { activeLightPopup.index = -1; setOpenLightPopupIndex(-1); };
    }, [hoveredLight, activeMenuIndex]);

    // Handle clicks outside menus
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent | TouchEvent) => {
            const target = event.target as HTMLElement;
            // Popovers (shadow panel, per-light settings) now portal to the layer
            // host, so they are NOT DOM descendants of these refs — a click inside
            // a portalled popover must still count as "inside" or the first control
            // press would self-dismiss the menu (ADR-0082 portal-vs-trap gotcha). The app's
            // context menu counts as inside too: an item picked from it (a light's menu, the
            // "+" menu in the expanded grid) must not collapse what it acts on.
            if (target.closest('[data-popover], .fractal-context-menu')) return;
            if (shadowMenuRef.current && !shadowMenuRef.current.contains(target) && !target.closest('.shadow-toggle-btn')) {
                setShadowPanelOpen(false);
            }
            if (isMobileMode && activeMenuIndex !== null && !target.closest('.light-orb-wrapper')) {
                setActiveMenuIndex(null);
            }
            if (isExpanded && expandRef.current && !expandRef.current.contains(target) && !target.closest('.expand-trigger')) {
                setIsExpanded(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('touchstart', handleClickOutside);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('touchstart', handleClickOutside);
        };
    }, [activeMenuIndex, isMobileMode, isExpanded]);

    // The Environment popup closes on a press outside it or on Escape. Inside: the square
    // itself (so a second click toggles it shut), any portalled popover (the popup is one) and the
    // open context menu, the same rule as handleClickOutside above. Capture phase, so a control
    // that stops pointerdown (an orb, "+") still closes it.
    useDismiss(envSlotRef, {
        onClose: () => setEnvOpen(false),
        enabled: envOpen,
        capture: true,
        ignore: '[data-popover], [data-light-popup], .fractal-context-menu',
    });
    useEffect(() => subscribeSectionOpen((id) => {
        if (id === ENV_PANEL_KEY) setEnvOpen(true);
        // LIGHT_PANEL: a Sun clicked on the Environment's pad. Its settings come up beside the popup, as a
        // torn-off panel; a phone has no room beside it, so there they take the popup's place.
        if (!id.startsWith(LIGHT_PANEL)) return;
        const lightId = id.slice(LIGHT_PANEL.length), all = useEngineStore.getState().lighting?.lights ?? [];
        const index = all.findIndex((l: { id?: string; visible: boolean }) => l.id === lightId && l.visible);
        if (index < 0) return;
        if (isMobileMode) { setEnvOpen(false); if (index > 2) setIsExpanded(true); setActiveMenuIndex(index); return; }
        const r = document.querySelector('[data-env-popup]')?.getBoundingClientRect();
        setDetachedPanels((was) => (was[lightId] ? was : { ...was, [lightId]: { x: (r?.right ?? 700) + 10, y: r?.top ?? 70 } }));
    }), [isMobileMode]);
    // It makes way for the gradient window (palette/store/gradientStudio.ts), which it would cover.
    const gradientWindow = useEngineStore((s) => !!s.panels.GradientStudio?.isOpen);
    useEffect(() => { if (gradientWindow) setEnvOpen(false); }, [gradientWindow]);

    const handleContextMenu = (e: React.MouseEvent, ids: string[]) => {
        e.preventDefault(); e.stopPropagation();
        openContextMenu(e.clientX, e.clientY, [], ids);
    };

    const handleLightContextMenu = (e: React.MouseEvent, index: number) => {
        e.preventDefault(); e.stopPropagation();
        const light = getLightFromSlice(lighting, index);

        const items = [
            { label: `Light ${index + 1}`, isHeader: true },
            {
                label: 'Enabled',
                checked: light.visible,
                action: () => {
                    handleInteractionStart('param');
                    actions.updateLight({ index, params: { visible: !light.visible } });
                    handleInteractionEnd();
                }
            },
            ...buildCoreLightMenuItems(index, (params: any) => {
                handleInteractionStart('param');
                actions.updateLight({ index, params });
                handleInteractionEnd();
            }),
            ...buildLightActionItems(index),
        ];

        openContextMenu(e.clientX, e.clientY, items, ['panel.light']);
    };

    const handleLightInteraction = (i: number) => {
        const light = getLightFromSlice(lighting, i);

        if (!isMobileMode) {
            vibrate(5);
            handleInteractionStart('param');
            actions.updateLight({ index: i, params: { visible: !light.visible } });
            handleInteractionEnd();
            return;
        }

        if (!light.visible) {
            vibrate(10);
            handleInteractionStart('param');
            actions.updateLight({ index: i, params: { visible: true } });
            handleInteractionEnd();
            setActiveMenuIndex(null);
        } else if (activeMenuIndex !== i) {
            vibrate(5);
            setActiveMenuIndex(i);
        } else {
            vibrate([10, 30, 10]);
            handleInteractionStart('param');
            actions.updateLight({ index: i, params: { visible: false } });
            handleInteractionEnd();
            setActiveMenuIndex(null);
        }
    };

    const handleLightMouseEnter = (index: number, e: React.MouseEvent) => {
        if (isMobileMode || (e.nativeEvent as any).pointerType === 'touch') return;
        if (lightHoverTimeoutRef.current) clearTimeout(lightHoverTimeoutRef.current);
        mouseInsideLightOrbRef.current = true;
        setHoveredLight(index);
    };

    const handleLightMouseLeave = () => {
        if (isMobileMode) return;
        mouseInsideLightOrbRef.current = false;
        lightHoverTimeoutRef.current = window.setTimeout(() => {
            // Don't hide while the context menu is open — the popup stays until menu closes
            if (!(useEngineStore.getState() as any).contextMenu.visible) {
                setHoveredLight(null);
            }
        }, 600);
    };

    // A HUD light drag (new-light drag-out OR existing-orb reposition) mutates the
    // lighting slice through useInteractionManager's placement loop. That loop opens
    // only the 'gizmo' INTERACTION session (the quality / adaptive-resolution axis,
    // ADR-0061) — NOT a param transaction — so nothing records the change for undo.
    // Wrap the whole gesture in a param transaction here: snapshot at drag start,
    // diff on release, so the add + placement collapse into a single undo entry.
    // Mirrors LightGizmo's handleInteractionStart('param') → handleInteractionEnd().
    const beginLightDragUndo = () => {
        handleInteractionStart('param');
        const endLightDragUndo = () => {
            handleInteractionEnd();
            window.removeEventListener('pointerup', endLightDragUndo);
            window.removeEventListener('pointercancel', endLightDragUndo);
        };
        window.addEventListener('pointerup', endLightDragUndo);
        window.addEventListener('pointercancel', endLightDragUndo);
    };

    const handleDragStartLogic = (i: number) => {
        vibrate(5);
        beginLightDragUndo();
        const light = lights[i];
        actions.setDraggedLight(light?.id ?? null);
        if (!isMobileMode) {
             setActiveMenuIndex(null);
             setHoveredLight(null);
        }
    };

    // Drag-out from an empty (+) slot: create a fresh Point light and hand it to
    // the placement gesture (useInteractionManager) so it drops where released.
    // Fired on pointerdown so a plain click (no drag) still just adds the light.
    const handleAddLightDragStart = () => {
        vibrate(5);
        // Snapshot BEFORE addLight so undo removes the new light entirely (not just
        // reverts it to the default spawn position).
        beginLightDragUndo();
        actions.addLight();
        const newLights = (useEngineStore.getState() as any).lighting?.lights ?? [];
        const newLight = newLights[newLights.length - 1];
        if (newLight) {
            // Its Size follows where it lands (newLightSizePatch; useInteractionManager places it).
            actions.updateLight({ index: newLights.length - 1, params: newLightSizePatch(newLight) });
            markNewLightPlacing(newLight.id, true);
            actions.setDraggedLight(newLight.id);
        }
        if (!isMobileMode) {
            setActiveMenuIndex(null);
            setHoveredLight(null);
        }
    };

    // A press on "+" becomes the drag-out only once it moves past the orb's slop; a release before
    // that is a click, which opens the Add Light menu (onClick below).
    const handleAddSlotPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
        if (e.button !== 0) return;
        e.stopPropagation();
        addDragStartedRef.current = false;
        startDragPastSlop(e, () => {
            addDragStartedRef.current = true;
            handleAddLightDragStart();
        });
    };

    // Add a light of `type` as ONE undo entry: the add and its type patch in one transaction.
    const addLightOfType = (type: LightType) => {
        vibrate(5);
        const before = useEngineStore.getState().lighting?.lights?.length ?? 0;
        handleInteractionStart('param');
        actions.addLight();
        const after = useEngineStore.getState().lighting?.lights ?? [];
        if (after.length > before) {
            const index = after.length - 1;
            actions.updateLight({ index, params: newLightPatch(after[index], type) });
        }
        handleInteractionEnd();
    };

    const openAddLightMenu = (btn: HTMLElement) => {
        const r = btn.getBoundingClientRect();
        openContextMenu(r.left, r.bottom + 4, [
            { label: 'Add Light', isHeader: true },
            { label: 'Point', action: () => addLightOfType('Point') },
            { label: 'Directional', action: () => addLightOfType('Directional') },
            { label: 'Sun', action: () => addLightOfType('Sun') },
            { label: 'Sun & Sky (replace)', action: () => {
                vibrate(5);
                handleInteractionStart('param');
                replaceWithSunAndSky();
                handleInteractionEnd();
            } },
        ], ['panel.light']);
    };

    // Tear-off / move drag for a light panel's 2-line handle. Window listeners
    // (not pointer capture) so the gesture survives the hover-popup → floating-
    // panel DOM swap — same pattern as the orb drag. Seamless: on tear-off the
    // floating panel materialises exactly where the hover popup sat, with the
    // cursor still gripping the handle, then it tracks the pointer.
    const beginLightPanelDrag = (id: string, e: React.PointerEvent) => {
        if (e.button !== 0) return;
        e.preventDefault();
        e.stopPropagation();
        const startX = e.clientX, startY = e.clientY;
        const existing = detachedPanels[id];
        let grabDX: number, grabDY: number;
        if (existing) {
            grabDX = startX - existing.x;
            grabDY = startY - existing.y;
        } else {
            // Anchor where the hover popup's card sits. Both popups are flush
            // (Popover padding "flush"), so the content's box IS the card's: the
            // floating card lands over the same pixels (the handle stays under
            // the cursor).
            const popupEl = (e.currentTarget as HTMLElement).closest('[data-light-popup], [data-env-popup]') as HTMLElement | null;
            const r = popupEl?.getBoundingClientRect();
            const left = r ? r.left : startX - 120;
            const top = r ? r.top : startY - 12;
            grabDX = startX - left;
            grabDY = startY - top;
            setDetachedPanels(prev => ({ ...prev, [id]: { x: left, y: top } }));
            if (id === ENV_PANEL_KEY) setEnvOpen(false);
            else if (!isMobileMode) { setActiveMenuIndex(null); setHoveredLight(null); }
        }
        const onMove = (ev: PointerEvent) => {
            setDetachedPanels(prev => (prev[id]
                ? { ...prev, [id]: { x: ev.clientX - grabDX, y: ev.clientY - grabDY } }
                : prev));
        };
        const onUp = () => {
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
            window.removeEventListener('pointercancel', onUp);
        };
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
        window.addEventListener('pointercancel', onUp);
    };

    const closeDetachedPanel = (id: string) => {
        setDetachedPanels(prev => {
            if (!prev[id]) return prev;
            const next = { ...prev };
            delete next[id];
            return next;
        });
    };

    const lights = lighting?.lights || [];

    const renderSlot = (i: number) => {
        const l = lights[i];
        if (l) {
             return (
                <div
                    key={i}
                    className="relative light-orb-wrapper flex justify-center w-8 h-8"
                    onMouseEnter={(e) => handleLightMouseEnter(i, e)}
                    onMouseLeave={handleLightMouseLeave}
                    onContextMenu={(e) => handleLightContextMenu(e, i)}
                >
                    <LightOrb
                        index={i}
                        color={l.color}
                        active={l.visible}
                        type={l.type}
                        rotation={l.rotation}
                        onClick={() => handleLightInteraction(i)}
                        onDragStart={() => handleDragStartLogic(i)}
                    />
                    {/* A light that is off has no settings to show (LightSettingsContent returns
                        null for it), so it gets no popup: the Popover's frame would be empty. */}
                    {draggedLightIndex !== l.id && !detachedPanels[l.id] && l.visible && (hoveredLight === i || activeMenuIndex === i) && (
                        <>
                            {/* Transparent bridge covering the Popover's mt-3 gap so
                                moving from the orb to the popup doesn't fire mouseleave */}
                            <div className="absolute top-full left-1/2 -translate-x-1/2 w-56 h-4 pointer-events-auto" />
                            <LightSettingsPopup
                                index={i}
                                onHandlePointerDown={(e) => beginLightPanelDrag(l.id, e)}
                                // The popup portals out of this wrapper, so hovering it
                                // must re-fire the orb's enter/leave to keep it open.
                                onMouseEnter={(e) => handleLightMouseEnter(i, e)}
                                onMouseLeave={handleLightMouseLeave}
                            />
                        </>
                    )}
                </div>
             );
        } else {
             // Placeholder for adding light
             if (i < MAX_LIGHTS) {
                 return (
                    <div key={i} className="flex justify-center items-center w-8 h-8">
                        <button
                            onPointerDown={handleAddSlotPointerDown}
                            onClick={(e) => {
                                e.stopPropagation();
                                if (addDragStartedRef.current) { addDragStartedRef.current = false; return; }
                                openAddLightMenu(e.currentTarget);
                            }}
                            className="w-8 h-8 rounded-full border border-line/10 flex items-center justify-center text-fg-dim hover:text-accent-400 hover:border-accent-500/50 hover:bg-line/5 transition-all touch-none cursor-grab active:cursor-grabbing"
                            title="Add Light (or drag to place a Point)"
                        >
                            <PlusIcon />
                        </button>
                    </div>
                 );
             }
             return <div key={i} className="w-8 h-8" />;
        }
    };

    return (
        <>
        <div ref={hudRef} className={`flex items-center bg-line/5 pr-2 ${isMobileMode ? 'pl-4' : 'pl-6'} py-1.5 rounded-full border border-line/5 shadow-inner z-[65]`}>

            {/* Environment square: OUTSIDE the orbs container, so the expanded grid's
                offset (relative to that container) still lines up with the orbs. */}
            <div ref={envSlotRef} className={`relative flex ${isMobileMode ? 'mr-4' : 'mr-6'}`}>
                <EnvironmentSwatch
                    open={envOpen && !detachedPanels[ENV_PANEL_KEY]}
                    onClick={(e) => {
                        e.stopPropagation();
                        vibrate(5);
                        // Torn off, its card is the one copy: the square does not open a second.
                        if (!detachedPanels[ENV_PANEL_KEY]) setEnvOpen(o => !o);
                    }}
                    onContextMenu={(e) => handleContextMenu(e, ['scene.background'])}
                />
                {envOpen && !detachedPanels[ENV_PANEL_KEY] && (
                    <Popover width={ENV_PANEL_WIDTH} align="start" padding="flush">
                        <EnvironmentContent onHandlePointerDown={(e) => beginLightPanelDrag(ENV_PANEL_KEY, e)} />
                    </Popover>
                )}
            </div>

            <div className="relative">
                {/* COLLAPSED VIEW */}
                <div ref={orbsAnchor} className={`flex items-center ${isMobileMode ? 'gap-4' : 'gap-6'} transition-opacity duration-200 ${isExpanded ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}>
                    {/* Always render 3 slots to maintain layout consistency */}
                    {[0, 1, 2].map(i => renderSlot(i))}

                    {/* Expand Trigger. With exactly 3 lights the bar's slots are full
                        and the grid would show nothing more than empty slots, so it
                        is a "+" instead: the same Add Light menu and drag-out as an
                        empty slot's "+". A phone has the grid only for lights 4-8:
                        with fewer than 3, its empty slots already have their "+". */}
                    {lights.length === 3 && (
                        <button
                            ref={expandAnchor}
                            onPointerDown={handleAddSlotPointerDown}
                            onClick={(e) => {
                                e.stopPropagation();
                                if (addDragStartedRef.current) { addDragStartedRef.current = false; return; }
                                openAddLightMenu(e.currentTarget);
                            }}
                            className={`${isMobileMode ? 'w-7 h-7' : 'w-5 h-5'} flex items-center justify-center rounded-full bg-line/5 hover:bg-line/10 text-fg-muted hover:text-accent-400 transition-colors ml-[-8px] touch-none`}
                            title="Add Light (or drag to place a Point)"
                        >
                            <PlusIcon />
                        </button>
                    )}
                    {(isMobileMode ? lights.length > 3 : lights.length !== 3) && (
                        <button
                            onClick={() => { vibrate(5); setIsExpanded(true); }}
                            ref={expandAnchor}
                            className={`expand-trigger ${isMobileMode ? 'w-7 h-7' : 'w-5 h-5'} flex items-center justify-center rounded-full bg-line/5 hover:bg-line/10 text-fg-muted hover:text-fg transition-colors ml-[-8px]`}
                            title="Expand Light Studio"
                        >
                            <ChevronDown />
                        </button>
                    )}
                </div>

                {/* EXPANDED VIEW (3x3 Grid) */}
                {isExpanded && (
                    <div
                        ref={expandRef}
                        // Positioning: left/top at -20px offsets the p-5 padding, aligning Grid Slot 0 with Collapsed Slot 0
                        className="absolute top-[-20px] left-[-20px] bg-surface border border-line/20 p-5 rounded-2xl shadow-2xl z-[80]"
                    >
                        <div className="grid grid-cols-3 gap-6">
                             {/* 8 Light Slots */}
                             {Array.from({length: 8}).map((_, i) => renderSlot(i))}

                             {/* 9th slot: Collapse Button */}
                             <div className="flex justify-center items-center w-8 h-8">
                                <button
                                    onClick={() => setIsExpanded(false)}
                                    className="w-8 h-8 rounded-full border border-line/10 flex items-center justify-center text-fg-dim hover:text-fg hover:bg-line/10 transition-colors"
                                    title="Collapse"
                                >
                                    <ChevronUp />
                                </button>
                             </div>
                        </div>
                    </div>
                )}
            </div>

            <div className={`h-6 w-px bg-line/10 ${isMobileMode ? 'mx-2' : 'mx-4'}`} />

            <div className="flex items-center gap-2">
                <div className="relative" ref={shadowMenuRef}>
                    <button
                        // UPDATED: Simply toggle menu, do not toggle state directly
                        onClick={(e) => { e.stopPropagation(); vibrate(5); setShadowPanelOpen(!showShadowMenu); }}
                        onContextMenu={(e) => handleContextMenu(e, ['shadows'])}
                        ref={shadowAnchor}
                        className={`shadow-toggle-btn p-2 rounded-full border transition-all duration-300 ${lighting?.shadows ? 'bg-yellow-500/10 border-yellow-500/50 text-yellow-300 shadow-[0_0_10px_rgba(234,179,8,0.1)]' : 'bg-transparent border-transparent text-fg-faint hover:text-fg-tertiary hover:bg-line/5'}`}
                        title="Shadow Settings"
                    >
                        <ShadowIcon />
                    </button>
                    {showShadowMenu && <ShadowSettingsPopup />}
                </div>
                <button
                    onClick={() => {
                        vibrate(5);
                        handleInteractionStart('param');
                        actions.setShowLightGizmo(!showLightGizmo);
                        handleInteractionEnd();
                    }}
                    onContextMenu={(e) => handleContextMenu(e, ['ui.viewport'])}
                    ref={gizmoAnchor}
                    title="Light gizmos"
                    aria-label="Light gizmos"
                    aria-pressed={!!showLightGizmo}
                    className={`p-2 rounded-full border transition-all duration-300 ${showLightGizmo ? 'bg-accent-500/20 border-accent-500 text-accent-300 shadow-[0_0_10px_rgb(var(--accent-glow)/0.2)]' : 'bg-transparent border-transparent text-fg-faint hover:text-fg-tertiary hover:bg-line/5'}`}
                >
                    <GizmoIcon />
                </button>
            </div>
        </div>

        {detachedPanels[ENV_PANEL_KEY] && (
            <FloatingPanel
                key={ENV_PANEL_KEY}
                z={Z.panel}
                position={detachedPanels[ENV_PANEL_KEY]}
                onPositionChange={(p) => setDetachedPanels(prev => (prev[ENV_PANEL_KEY] ? { ...prev, [ENV_PANEL_KEY]: p } : prev))}
                draggable={false}
                showClose={false}
                className={`glass-panel flex flex-col overflow-hidden rounded-xl shadow-[0_10px_40px_rgba(0,0,0,0.5)] ${ENV_PANEL_WIDTH}`}
                // Flush, as the popup (Popover padding "flush"): the cards and rows inside carry their
                // own padding.
                bodyClassName="p-0 overflow-y-auto overflow-x-hidden custom-scroll flex-1"
            >
                <EnvironmentContent
                    detached
                    onHandlePointerDown={(e) => beginLightPanelDrag(ENV_PANEL_KEY, e)}
                    onClose={() => closeDetachedPanel(ENV_PANEL_KEY)}
                />
            </FloatingPanel>
        )}

        {/* Detached light panels — torn off the studio, styled like the docked
            draggable windows (coloured header bar, drag handle, X). They float
            free (portalled, on-screen-clamped) and stay open until closed. */}
        {lights.map((l: any, idx: number) => {
            const pos = detachedPanels[l.id];
            if (!pos) return null;
            return (
                <FloatingPanel
                    key={l.id}
                    z={Z.panel}
                    position={pos}
                    onPositionChange={(p) => setDetachedPanels(prev => (prev[l.id] ? { ...prev, [l.id]: p } : prev))}
                    draggable={false}
                    showClose={false}
                    className="glass-panel flex flex-col overflow-hidden rounded-xl shadow-[0_10px_40px_rgba(0,0,0,0.5)] w-52"
                    // Flush, as the anchored popup (Popover padding "flush").
                    bodyClassName="p-0 overflow-y-auto overflow-x-hidden custom-scroll flex-1"
                >
                    <LightSettingsContent
                        index={idx}
                        detached
                        onHandlePointerDown={(e) => beginLightPanelDrag(l.id, e)}
                        onClose={() => closeDetachedPanel(l.id)}
                    />
                </FloatingPanel>
            );
        })}
        </>
    );
};
