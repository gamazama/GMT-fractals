
import React, { useState, useRef } from 'react';
import * as THREE from 'three';
import { useEngineStore } from '../../../../store/engineStore';
import { useLiveVec } from '../../../../engine/typedSlices';
import { useAnimationStore } from '../../../../store/animationStore';
import { getLightFromSlice } from '../index';
import { getProxy } from '../../../engine/worker/WorkerProxy';
const engine = getProxy();
import { getViewportCamera } from '../../../engine/worker/ViewportRefs';
import Slider from '../../../../components/Slider';
import { mappingForScale, mappingForVirtual, LIGHT_RADIUS_SCALE } from '../../../../engine/features/modulation/paramMapping';
import { Vector3Input } from '../../../../components/vector-input';
import EmbeddedColorPicker from '../../../../components/EmbeddedColorPicker';
import { KeyIcon, KeyStatus, AnchorIcon, UnanchoredIcon, MenuIcon, DragHandleIcon, CloseIcon } from '../../../../components/Icons';
import { buildCoreLightMenuItems, buildLightActionItems, sunShapePatch } from '../utils/lightMenuUtils';
import { KeyframeButton } from '../../../../components/KeyframeButton';
import { evaluateTrackValue } from '../../../../utils/timelineUtils';
import { LightType, isDirectionalType } from '../../../types';
import type { SunShape } from '../../../types/graphics';
import { SUN_SHAPE_ORDER, sunShapeOf, MOON_PHASE_DEFAULT } from '../../sunsky/sunShapes';
import { Dropdown } from '../../../../components/Dropdown';
import { LightDirectionControl } from './LightDirectionControl';
import { kelvinToHex, COLOR_TEMPERATURE_PRESETS } from '../../../../utils/colorUtils';
import { SectionLabel } from '../../../../components/SectionLabel';
import { Popover } from '../../../../components/Popover';
import { useTutorAnchor, mergeRefs } from '../../../../engine/plugins/Tutorial';

// Canonical slider mappings for the per-light controls — module-scope so they
// aren't reallocated per render. See components/inputs/primitives/FormatUtils.
const RADIUS_MAPPING = mappingForScale(
    LIGHT_RADIUS_SCALE.scale, LIGHT_RADIUS_SCALE.min, LIGHT_RADIUS_SCALE.max,
    { reserveZero: LIGHT_RADIUS_SCALE.reserveZero });
// Light curves resolve from engine/features/modulation/paramMapping.ts. They
// used to be duplicated verbatim in BOTH light widgets (this file and the
// other), agreeing by luck; now they are one definition the modulation compose
// path reads too. Sphere lights run 0..10000, every other type 0..100.
const POWER_SPHERE_MAPPING = mappingForVirtual('lighting.light0_intensity', 'Sphere');
const POWER_MAPPING = mappingForVirtual('lighting.light0_intensity', 'Point');
const RANGE_MAPPING = mappingForVirtual('lighting.light0_falloff');
/** A Sun's angular size, degrees: from a tenth of the real sun to a wall of light. */
const SUN_SIZE_MAPPING = mappingForScale('log', 0.05, 120);

/** How far a press on a light orb (or on the light bar's "+") moves before it is a drag rather than a tap (CSS px). */
export const ORB_DRAG_SLOP_PX = 6;

export const LightOrb = ({ index, color, active, type, rotation, onClick, onDragStart }: { index: number, color: string, active: boolean, type?: LightType, rotation?: {x:number, y:number, z:number}, onClick: () => void, onDragStart: () => void }) => {
    
    // Calculate highlight position for Directional Light
    // Returns just the coordinates, style applied in JSX
    const getHighlightPos = () => {
        if (!rotation) return { x: 50, y: 50 };
        const yaw = rotation.y;
        return {
            x: 50 + Math.sin(yaw) * 35,
            y: 50 - Math.cos(yaw) * 35
        };
    };
    
    const highlight = getHighlightPos();
    
    // Generate 12 rays for the Sun icon
    const sunRays = Array.from({length: 12}).map((_, i) => i * 30);

    return (
        <div 
            className={`group relative flex flex-col items-center justify-center cursor-grab active:cursor-grabbing transition-all duration-300 touch-none ${active ? 'opacity-100 scale-100' : 'opacity-50 hover:opacity-100 scale-90 hover:scale-100'}`}
            onPointerDown={(e) => {
                if (e.button !== 0) return;
                e.stopPropagation();
                // A press becomes a drag only once the pointer moves (open on move, not
                // on down). Starting it on down hid the light's popup for the length of
                // every tap and showed it again on release; on a phone that change under
                // the finger cost the tap its click, so a second tap re-showed the popup
                // instead of turning the light off.
                const x0 = e.clientX, y0 = e.clientY;
                const move = (ev: PointerEvent) => {
                    if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < ORB_DRAG_SLOP_PX) return;
                    stop();
                    onDragStart();
                };
                const stop = () => {
                    window.removeEventListener('pointermove', move);
                    window.removeEventListener('pointerup', stop);
                    window.removeEventListener('pointercancel', stop);
                };
                window.addEventListener('pointermove', move);
                window.addEventListener('pointerup', stop);
                window.addEventListener('pointercancel', stop);
            }}
            onClick={(e) => {
                e.stopPropagation();
                onClick();
            }}
        >
            {!active && (
                <div className="absolute top-full mt-2 left-1/2 -translate-x-1/2 bg-surface-raised border border-line/20 text-[9px] font-bold text-fg-tertiary px-2 py-1 rounded shadow-xl opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none z-50">
                    Drag to Screen
                    <div className="absolute -top-1 left-1/2 -translate-x-1/2 w-2 h-2 bg-surface-raised border-t border-l border-line/20 transform rotate-45" />
                </div>
            )}

            <div className="w-8 h-8 relative">
                
                {/* LAYER 1: Outer Glow (Unclipped) */}
                {active && (
                    <div 
                        className="absolute inset-0 rounded-full transition-all duration-300"
                        style={{
                            boxShadow: `0 0 ${isDirectionalType(type) ? '12px' : '20px'} ${color}`,
                            opacity: isDirectionalType(type) ? 0.6 : 1.0,
                            backgroundColor: isDirectionalType(type) ? 'transparent' : color
                        }}
                    />
                )}

                {/* LAYER 2: Sun Rays (Unclipped) - Static */}
                {active && isDirectionalType(type) && (
                    <div className="absolute inset-0 pointer-events-none">
                        {sunRays.map(deg => (
                            <div 
                                key={deg}
                                className="absolute w-px h-[3px] rounded-full"
                                style={{
                                    backgroundColor: color,
                                    top: '50%', left: '50%',
                                    marginTop: '-1.5px', // Half height
                                    marginLeft: '-0.5px', // Half width
                                    // Translate Y: 16px radius + 1px gap = 17px distance
                                    transform: `rotate(${deg}deg) translateY(-17px)`, 
                                    boxShadow: `0 0 2px ${color}`
                                }}
                            />
                        ))}
                    </div>
                )}

                {/* LAYER 3: Surface & Gradient (Strictly Clipped) */}
                {/* 'isolate' creates a new stacking context, helping WebKit clip children correctly */}
                <div 
                    className="absolute inset-0 rounded-full border border-fg overflow-hidden z-10 shadow-[inset_0_0_6px_rgba(255,255,255,0.4)] isolate"
                    style={{
                        backgroundColor: isDirectionalType(type) ? '#000000' : color
                    }}
                >
                    
                    {/* Directional Gradient Child */}
                    {active && isDirectionalType(type) && (
                        <div 
                            className="absolute inset-0 w-full h-full"
                            style={{
                                background: `radial-gradient(circle at ${highlight.x}% ${highlight.y}%, ${color} 0%, transparent 65%)`,
                                opacity: 1.0
                            }}
                        />
                    )}
                </div>
                
                {/* LAYER 4: Ping Animation (Point Light) — three pings, then still.
                    An INFINITE animation here kept the whole page compositing at
                    60 Hz for as long as a point light existed, converged scene or
                    not; on the GMT viewport that alone was enough to starve the
                    render worker (see the @invariant on SinglePositionGizmo). It
                    replays whenever the orb remounts or the light changes type. */}
                {active && !isDirectionalType(type) && (
                    <div className="absolute inset-0 rounded-full border border-line/50 animate-ping [animation-iteration-count:3] opacity-20 pointer-events-none" />
                )}
            </div>
            
            <SectionLabel variant="tiny" className="absolute -bottom-4 opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
                L{index + 1}
            </SectionLabel>
        </div>
    );
};

export const LightSettingsContent = ({ index, onClose, detached = false, onHandlePointerDown }: { index: number; onClose?: () => void; detached?: boolean; onHandlePointerDown?: (e: React.PointerEvent) => void }) => {
    const light = useEngineStore(s => getLightFromSlice(s.lighting, index));
    const renderMode = useEngineStore(s => s.lighting?.renderMode);
    const ptAreaLights = useEngineStore(s => s.lighting?.ptAreaLights);
    const setLighting = useEngineStore(s => s.setLighting);
    const updateLight = useEngineStore(s => s.updateLight);
    const openContextMenu = useEngineStore(s => s.openContextMenu);
    const { handleInteractionStart, handleInteractionEnd } = useEngineStore();
    // Modulated reading for the detached-panel position editor. Without it the
    // widget is keyframeable (it has trackKeys) but blind to modulation — the
    // light moves and the control shows no live indicator.
    const posLive = useLiveVec(
        [`lighting.light${index}_posX`, `lighting.light${index}_posY`, `lighting.light${index}_posZ`],
        light?.position ?? { x: 0, y: 0, z: 0 },
    ) as THREE.Vector3 | undefined;

    const menuBtnRef = useRef<HTMLButtonElement>(null);
    const lightAnchorRef = useTutorAnchor('light-anchor');
    const lightMenuAnchorRef = useTutorAnchor('light-popup-menu');

    // Animation Store for Keyframing
    const { addTrack, addKeyframe, removeKeyframe, removeTracks, snapshot, currentFrame, sequence, isPlaying } = useAnimationStore();
    
    // Temperature mode state - default to temperature if light has useTemperature flag
    const [useTempMode, setUseTempMode] = useState(light.useTemperature ?? false);
    const [tempKelvin, setTempKelvin] = useState(light.temperature ?? 6500);

    const handleMenuClick = (e: React.MouseEvent) => {
        e.stopPropagation();
        const r = menuBtnRef.current?.getBoundingClientRect();
        if (!r) return;
        const items = [
            ...buildCoreLightMenuItems(index, (params) => {
                handleInteractionStart('param');
                updateLight({ index, params });
                handleInteractionEnd();
            }),
            ...buildLightActionItems(index),
        ];
        openContextMenu(r.left, r.bottom + 4, items, ['panel.light']);
    };

    if (!detached && !light.visible) return null;

    const handleToggleFixed = () => {
         const wasFixed = light.fixed;
         let newPos = light.position;
         let newRot = light.rotation;
         const cam = getViewportCamera();

         if (cam) {
             if (!isDirectionalType(light.type)) {
                 const o = engine.sceneOffset;
                 if (wasFixed) {
                     const worldPos = new THREE.Vector3(newPos.x, newPos.y, newPos.z);
                     worldPos.applyQuaternion(cam.quaternion);
                     worldPos.add(cam.position);
                     newPos = { x: worldPos.x + o.x + (o.xL ?? 0), y: worldPos.y + o.y + (o.yL ?? 0), z: worldPos.z + o.z + (o.zL ?? 0) };
                 } else {
                     const worldPos = new THREE.Vector3(newPos.x - o.x - (o.xL ?? 0), newPos.y - o.y - (o.yL ?? 0), newPos.z - o.z - (o.zL ?? 0));
                     worldPos.sub(cam.position);
                     worldPos.applyQuaternion(cam.quaternion.clone().invert());
                     newPos = { x: worldPos.x, y: worldPos.y, z: worldPos.z };
                 }
             } else {
                 const dir = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(newRot.x, newRot.y, newRot.z, 'YXZ'));
                 dir.applyQuaternion(wasFixed ? cam.quaternion : cam.quaternion.clone().invert());
                 const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, -1), dir);
                 const e = new THREE.Euler().setFromQuaternion(q, 'YXZ');
                 newRot = { x: e.x, y: e.y, z: e.z };
             }
         }

         updateLight({ index, params: { fixed: !wasFixed, position: newPos, rotation: newRot } });
    };

    const posTrackIds = ['X', 'Y', 'Z'].map(axis => `lighting.light${index}_pos${axis}`);

    const handlePositionKey = () => {
        const axes = ['X', 'Y', 'Z'];
        axes.forEach(axis => {
            const id = `lighting.light${index}_pos${axis}`; // e.g. lighting.light0_posX
            if (!sequence.tracks[id]) addTrack(id, `Light ${index+1} Pos ${axis}`);
            addKeyframe(id, currentFrame, light.position[axis.toLowerCase() as 'x' | 'y' | 'z']);
        });
    };

    const handleDeletePositionKey = () => {
        let snapped = false;
        posTrackIds.forEach(id => {
            const k = sequence.tracks[id]?.keyframes.find(k => Math.abs(k.frame - currentFrame) < 0.1);
            if (k) { if (!snapped) { snapshot(); snapped = true; } removeKeyframe(id, k.id); }
        });
    };

    const handleDeletePositionTrack = () => {
        const ids = posTrackIds.filter(id => sequence.tracks[id]);
        if (ids.length) removeTracks(ids);
    };

    // Calculate aggregated status for 3 tracks (X, Y, Z)
    const getPosKeyStatus = (): KeyStatus => {
        const axes = ['X', 'Y', 'Z'] as const;
        let hasAnyTrack = false;
        let hasKeyAtFrame = false;
        let isDirty = false;

        axes.forEach(axis => {
            const id = `lighting.light${index}_pos${axis}`;
            const track = sequence.tracks[id];
            if (track) {
                hasAnyTrack = true;
                const k = track.keyframes.find(k => Math.abs(k.frame - currentFrame) < 0.1);
                
                if (k) hasKeyAtFrame = true;

                if (!isPlaying) {
                    const currentVal = light.position[axis.toLowerCase() as 'x'|'y'|'z'];
                    let timelineVal = 0;
                    
                    if (k) {
                        timelineVal = k.value;
                    } else {
                        timelineVal = evaluateTrackValue(track.keyframes, currentFrame, false);
                    }
                    
                    if (Math.abs(timelineVal - currentVal) > 0.0001) isDirty = true;
                }
            }
        });

        if (!hasAnyTrack) return 'none';
        
        if (hasKeyAtFrame) {
            return isDirty ? 'keyed-dirty' : 'keyed';
        } else {
            return isDirty ? 'dirty' : 'partial';
        }
    };

    const posStatus = getPosKeyStatus();

    const prefix = `lighting.light${index}`;

    // Smart 5-digit formatter for UI
    const formatValue = (val: number) => {
        if (val === 0) return "0";
        if (Math.abs(val) < 1.0) return val.toFixed(3);
        const s = val.toPrecision(5);
        return s.includes('.') ? s.replace(/\.?0+$/, "") : s;
    };

    const isSun = light.type === 'Sun';

    // A Sun's Shape and the controls that shape uses (ADR-0144): Size for all; Aspect (a
    // rectangle's width / height) and Roll for Softbox and Strip; Thickness for a Ring; Roll and the
    // Phase (Auto: lit by the first Sun; sunShapes.ts moonLightOf) for a Moon.
    const renderSunShapeSection = () => {
        const s = sunShapeOf(light);
        const rect = s.shape === 'Softbox' || s.shape === 'Strip';
        const moon = s.shape === 'Moon';
        const phaseAuto = light.phaseAuto !== false;
        const deg = (v: number) => `${v < 10 ? v.toFixed(2) : v.toFixed(1)}°`;
        return (
            <div className="space-y-1 pt-1">
                <Dropdown
                    label="Shape"
                    value={s.shape}
                    options={SUN_SHAPE_ORDER.map((v) => ({ label: v, value: v }))}
                    onChange={(v) => {
                        const patch = sunShapePatch(light, v as SunShape);
                        if (patch.useTemperature === false) setUseTempMode(false);
                        handleInteractionStart('param');
                        updateLight({ index, params: patch });
                        handleInteractionEnd();
                    }}
                    fullWidth
                />
                <Slider
                    label={s.shape === 'Ring' ? 'Size (outer)' : rect ? 'Size (height)' : 'Size'}
                    value={s.size}
                    min={0.05} max={120} step={0.01}
                    mapping={SUN_SIZE_MAPPING}
                    mapTextInput={false}
                    overrideInputText={deg(s.size)}
                    onChange={(v) => updateLight({ index, params: { size: v } })}
                />
                {rect && (
                    <Slider
                        label="Aspect"
                        value={s.aspect}
                        min={0.05} max={4} step={0.01}
                        onChange={(v) => updateLight({ index, params: { aspect: v } })}
                    />
                )}
                {s.shape === 'Ring' && (
                    <Slider
                        label="Thickness"
                        value={s.aspect}
                        min={0.02} max={1} step={0.01}
                        onChange={(v) => updateLight({ index, params: { aspect: v } })}
                    />
                )}
                {(rect || moon) && (
                    <Slider
                        label="Roll"
                        value={s.roll}
                        min={-180} max={180} step={0.5}
                        overrideInputText={deg(s.roll)}
                        onChange={(v) => updateLight({ index, params: { roll: v } })}
                    />
                )}
                {moon && (
                    <div className="flex items-center justify-between px-2">
                        <label className="text-xs text-fg-muted font-medium">Auto Phase</label>
                        <button
                            onClick={() => {
                                handleInteractionStart('param');
                                updateLight({ index, params: { phaseAuto: !phaseAuto } });
                                handleInteractionEnd();
                            }}
                            className={`text-[9px] font-bold px-2 py-0.5 rounded border transition-colors ${
                                phaseAuto
                                    ? 'bg-accent-500/20 text-accent-300 border-accent-500/50'
                                    : 'bg-line/5 text-fg-muted border-line/20 hover:border-line/40'
                            }`}
                            title="On: the Moon is lit by your first Sun light, as the real one is (full with none). Off: set its Phase yourself."
                        >
                            {phaseAuto ? 'ON' : 'OFF'}
                        </button>
                    </div>
                )}
                {moon && !phaseAuto && (
                    <Slider
                        label="Phase"
                        value={light.phase ?? MOON_PHASE_DEFAULT}
                        min={0} max={1} step={0.005}
                        onChange={(v) => updateLight({ index, params: { phase: v } })}
                    />
                )}
                <Slider
                    label="Edge Softness"
                    value={s.softness}
                    min={0} max={2.0} step={0.01}
                    onChange={(v) => updateLight({ index, params: { softness: v } })}
                    trackId={`${prefix}_softness`}
                />
            </div>
        );
    };

    // For Sphere lights the "Visible Sphere" toggle controls only the rendered
    // emitter via hideEmitter — radius stays > 0 so area sampling is unaffected.
    // Point lights keep the legacy radius==0 means "invisible analytical light".
    const renderEmitterSection = () => {
        if (isDirectionalType(light.type)) return null;
        const isSphereLight = light.type === 'Sphere';
        const emitterShown = isSphereLight ? !light.hideEmitter : (light.radius ?? 0) > 0.001;
        const showSliders = isSphereLight || emitterShown;
        const onToggle = () => {
            handleInteractionStart('param');
            if (isSphereLight) {
                updateLight({ index, params: { hideEmitter: emitterShown } });
            } else {
                updateLight({ index, params: { radius: emitterShown ? 0 : 0.1 } });
            }
            handleInteractionEnd();
        };
        return (
            <div className="space-y-1">
                <div className="flex items-center justify-between px-2">
                    <label className="text-xs text-fg-muted font-medium">Visible Sphere</label>
                    <button
                        onClick={onToggle}
                        className={`text-[9px] font-bold px-2 py-0.5 rounded border transition-colors ${
                            emitterShown
                                ? 'bg-accent-500/20 text-accent-300 border-accent-500/50'
                                : 'bg-line/5 text-fg-muted border-line/20 hover:border-line/40'
                        }`}
                        title={isSphereLight
                            ? 'Show or hide the visible emitter ball. Light continues to integrate as an area light either way.'
                            : 'Toggle visible emitter sphere. Off = invisible analytical point light.'}
                    >
                        {emitterShown ? 'ON' : 'OFF'}
                    </button>
                </div>
                {showSliders && (
                    <>
                        <Slider
                            label={isSphereLight ? 'Light Radius' : 'Sphere Radius'}
                            value={light.radius ?? 0.1}
                            min={0.0001} max={5.0} step={0.0001}
                            mapping={RADIUS_MAPPING}
                            mapTextInput={false}
                            overrideInputText={formatValue(light.radius ?? 0.1)}
                            onChange={(v) => updateLight({ index, params: { radius: v } })}
                            trackId={`${prefix}_radius`}
                        />
                        <Slider
                            label="Edge Softness"
                            value={light.softness ?? 0.0}
                            min={0} max={2.0} step={0.01}
                            onChange={(v) => updateLight({ index, params: { softness: v } })}
                            trackId={`${prefix}_softness`}
                        />
                    </>
                )}
            </div>
        );
    };

    return (
            <div className="relative space-y-3 pb-2" data-light-popup>
                <div
                    className={detached
                        ? "flex items-center justify-between gap-2 px-2 py-1.5 bg-surface-header border-b border-line/10 rounded-t-xl select-none cursor-move touch-none"
                        : "flex items-center justify-between border-b border-line/10 px-2 pt-2 pb-1.5"}
                    // Detached: the whole heading drags the panel (like a normal
                    // floating panel), minus the action buttons so they still click.
                    onPointerDown={detached && onHandlePointerDown
                        ? (e) => { if (!(e.target as HTMLElement).closest('button')) onHandlePointerDown(e); }
                        : undefined}
                >
                    <div className="flex items-center gap-2 min-w-0">
                        {!detached && onHandlePointerDown && (
                            // Anchored popup only: the 2-line handle tears the panel
                            // off. Once detached, the heading itself is the drag grip.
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
                        {!detached && !isDirectionalType(light.type) && <KeyframeButton status={posStatus} label={`Light ${index + 1} Position`} onClick={handlePositionKey} onDeleteKey={handleDeletePositionKey} onDeleteTrack={handleDeletePositionTrack} />}
                        <SectionLabel>Light {index + 1}</SectionLabel>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                        {/* A Sun is part of the environment, always world-anchored: no anchor. */}
                        {!isSun && <button
                            onClick={(e) => {
                                e.stopPropagation();
                                handleInteractionStart('param');
                                handleToggleFixed();
                                handleInteractionEnd();
                            }}
                            ref={lightAnchorRef}
                            className={`p-1 rounded transition-colors ${light.fixed ? 'text-warn hover:text-warn hover:bg-warn/15' : 'text-accent-400 hover:text-cyan-200 hover:bg-accent-900/20'}`}
                            title={light.fixed ? 'Attached to Camera (click to unanchor)' : 'World Anchored (click to attach to camera)'}
                        >
                            {light.fixed ? <UnanchoredIcon /> : <AnchorIcon />}
                        </button>}
                        <button
                            ref={mergeRefs(menuBtnRef, lightMenuAnchorRef)}
                            onClick={handleMenuClick}
                            className="p-1 text-fg-muted hover:text-fg hover:bg-line/10 rounded transition-colors"
                            title="Light options"
                        >
                            <MenuIcon />
                        </button>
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

                {light.type === 'Sphere' && (renderMode !== 1.0 || !ptAreaLights) && (
                    <div className="mx-2 text-[10px] text-warn bg-warn/15 border border-warn/30 rounded px-2 py-1 leading-tight space-y-1">
                        <div>
                            Sphere area lights need Path Tracing mode + True Area Lights. Currently rendering as a Point at the sphere center.
                        </div>
                        <button
                            onClick={(e) => {
                                e.stopPropagation();
                                const updates: Record<string, any> = {};
                                if (renderMode !== 1.0) updates.renderMode = 1.0;
                                if (!ptAreaLights) updates.ptAreaLights = true;
                                if (Object.keys(updates).length === 0) return;
                                // CompileScheduler emits is_compiling on rebuild boundary.
                                setLighting(updates);
                            }}
                            className="px-2 py-0.5 bg-warn/30 hover:bg-warn/50 text-warn text-[9px] font-bold rounded transition-colors w-full"
                            title="Switches to Path Tracing and compiles in True Area Lights support."
                        >
                            Enable & Compile
                        </button>
                    </div>
                )}

                <div className="space-y-1">
                    {/* Add Direction Control for Sun Lights */}
                    {isDirectionalType(light.type) && (
                        <div className="mb-2 px-2">
                            <LightDirectionControl 
                                index={index}
                                value={light.rotation}
                                onChange={(v) => updateLight({ index, params: { rotation: v } })}
                                isFixed={light.fixed && !isSun}
                                width={180}
                                height={110}
                            />
                        </div>
                    )}

                    {/* Sphere lights get EV ceiling 20 (≈1M×) and raw ceiling 10000 with
                        log mapping. That dates from when the path tracer faded them with
                        distance² on top of their own falloff; migration v9
                        (app-gmt/migrations.ts) now writes that fade into Range + Power, and
                        a converted light can sit anywhere up to these ceilings — which the
                        migration reads. Point/Directional lights keep the original ranges. */}
                    {light.intensityUnit === 'ev' ? (
                        <Slider
                            label="Power (EV)"
                            value={light.intensity}
                            min={-4} max={light.type === 'Sphere' ? 20 : 10} step={0.1}
                            onChange={(v) => updateLight({ index, params: { intensity: v } })}
                            mapTextInput={false}
                            overrideInputText={`${formatValue(light.intensity)} EV`}
                            trackId={`${prefix}_intensity`}
                        />
                    ) : light.type === 'Sphere' ? (
                        <Slider
                            label="Power"
                            value={light.intensity}
                            min={0} max={10000} step={0.01}
                            onChange={(v) => updateLight({ index, params: { intensity: v } })}
                            mapping={POWER_SPHERE_MAPPING}
                            mapTextInput={false}
                            overrideInputText={formatValue(light.intensity)}
                            trackId={`${prefix}_intensity`}
                        />
                    ) : (
                        <Slider
                            label="Power"
                            value={light.intensity}
                            min={0} max={100} step={0.1}
                            onChange={(v) => updateLight({ index, params: { intensity: v } })}
                            mapping={POWER_MAPPING}
                            mapTextInput={false}
                            overrideInputText={formatValue(light.intensity)}
                            trackId={`${prefix}_intensity`}
                        />
                    )}

                    {!isDirectionalType(light.type) && (
                        <Slider
                            label="Range"
                            value={light.range ?? 0}
                            min={0} max={100} step={0.1}
                            onChange={(v) => updateLight({ index, params: { range: v } })}
                            mapping={RANGE_MAPPING}
                            mapTextInput={false}
                            overrideInputText={(light.range ?? 0) < 0.01 ? 'Infinite' : formatValue(light.range ?? 0)}
                            // `_range`, the field this slider writes. It was `_falloff` until
                            // 2026-12-18, whose keys play back into the legacy falloff
                            // coefficient, which the renderer reads only at Range Infinite.
                            trackId={`${prefix}_range`}
                        />
                    )}
                    {renderEmitterSection()}
                    {isSun && renderSunShapeSection()}
                </div>

                <div className="pt-2 px-2 border-t border-line/10 space-y-2">
                    {/* Color/Temperature Toggle - Color first */}
                    <div className="flex items-center gap-1 mb-2">
                        <button
                            onClick={() => {
                                setUseTempMode(false);
                                updateLight({ index, params: { useTemperature: false } });
                            }}
                            className={`text-[9px] font-bold px-2 py-0.5 rounded border transition-colors ${
                                !useTempMode 
                                    ? 'bg-accent-500/20 text-accent-300 border-accent-500/50' 
                                    : 'bg-line/5 text-fg-muted border-line/20 hover:border-line/40'
                            }`}
                        >
                            COLOR
                        </button>
                        <button
                            onClick={() => {
                                const newMode = !useTempMode;
                                setUseTempMode(newMode);
                                if (newMode) {
                                    // Switching to temperature mode - update color from current temp
                                    const newColor = kelvinToHex(tempKelvin);
                                    updateLight({ index, params: { color: newColor, useTemperature: true, temperature: tempKelvin } });
                                } else {
                                    updateLight({ index, params: { useTemperature: false } });
                                }
                            }}
                            className={`text-[9px] font-bold px-2 py-0.5 rounded border transition-colors ${
                                useTempMode 
                                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/50' 
                                    : 'bg-line/5 text-fg-muted border-line/20 hover:border-line/40'
                            }`}
                        >
                            TEMPERATURE
                        </button>
                    </div>
                    
                    {useTempMode ? (
                        /* Temperature Slider */
                        <div className="space-y-1">
                            <div className="flex items-center justify-between">
                                <label className="text-[10px] text-fg-muted font-medium">Temperature (K)</label>
                                <span className="text-[10px] text-fg-tertiary font-mono">{tempKelvin}</span>
                            </div>
                            <input
                                type="range"
                                min={1000}
                                max={10000}
                                step={100}
                                value={tempKelvin}
                                onChange={(e) => {
                                    const kelvin = parseInt(e.target.value);
                                    setTempKelvin(kelvin);
                                    const newColor = kelvinToHex(kelvin);
                                    updateLight({ index, params: { temperature: kelvin, color: newColor } });
                                }}
                                className="w-full h-1.5 bg-gradient-to-r from-orange-500 via-yellow-200 to-blue-200 rounded-full appearance-none cursor-pointer"
                                style={{
                                    background: 'linear-gradient(to right, #ff6b35, #ffcc66, #ffffff, #cce5ff, #66b3ff)'
                                }}
                            />
                        </div>
                    ) : (
                        /* Color Picker */
                        <EmbeddedColorPicker 
                            color={light.color} 
                            onColorChange={(c) => updateLight({ index, params: { color: c } })}
                        />
                    )}
                    
                    <div className="flex items-center justify-between pt-1">
                        <label className="text-xs text-fg-muted font-medium">Cast Shadows</label>
                        <input
                            type="checkbox"
                            checked={light.castShadow}
                            onChange={(e) => {
                                handleInteractionStart('param');
                                updateLight({ index, params: { castShadow: e.target.checked } });
                                handleInteractionEnd();
                            }}
                            className="w-3 h-3 accent-cyan-500 bg-surface-header border-line/20 rounded cursor-pointer"
                        />
                    </div>
                </div>

                {/* Detached panels get a full position editor at the bottom (the
                    keyframe diamond that lives next to the title in the anchored
                    popup moves here). Positional lights only — Directional lights
                    aim via the Heliotrope control above. */}
                {detached && !isDirectionalType(light.type) && (
                    <div className="pt-2 border-t border-line/10" data-help-id="light.pos">
                        <Vector3Input
                            label={light.fixed ? 'Offset XYZ' : 'World Position'}
                            value={new THREE.Vector3(light.position.x, light.position.y, light.position.z)}
                            liveValue={posLive}
                            onChange={(v) => updateLight({ index, params: { position: { x: v.x, y: v.y, z: v.z } } })}
                            min={-10} max={10} step={0.01}
                            interactionMode="param"
                            trackKeys={[`lighting.light${index}_posX`, `lighting.light${index}_posY`, `lighting.light${index}_posZ`]}
                            trackLabels={[`Light ${index + 1} Pos X`, `Light ${index + 1} Pos Y`, `Light ${index + 1} Pos Z`]}
                        />
                    </div>
                )}
            </div>
    );
};

/**
 * Anchored hover popup — the inline Light Studio popover under an orb. Wraps the
 * shared content in a Popover; grabbing the header drag-handle tears it off into
 * a free-floating panel (handled by CenterHUD via `onHandlePointerDown`).
 */
export const LightSettingsPopup = ({ index, onClose, onHandlePointerDown, onMouseEnter, onMouseLeave }: { index: number; onClose?: () => void; onHandlePointerDown?: (e: React.PointerEvent) => void; onMouseEnter?: React.MouseEventHandler<HTMLDivElement>; onMouseLeave?: React.MouseEventHandler<HTMLDivElement> }) => (
    // onMouseEnter/Leave forward to the portalled panel: the popup is hover-driven
    // by the orb wrapper, but the panel is no longer a DOM descendant of it, so
    // hovering the panel must re-fire the orb's enter/leave to keep it open (ADR-0082).
    <Popover width="w-52" padding="flush" onClose={onClose} onMouseEnter={onMouseEnter} onMouseLeave={onMouseLeave}>
        <LightSettingsContent index={index} onClose={onClose} onHandlePointerDown={onHandlePointerDown} />
    </Popover>
);
