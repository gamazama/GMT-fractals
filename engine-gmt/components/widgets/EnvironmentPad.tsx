/**
 * EnvironmentPad — the light pad with the whole environment on it, first in the Environment popup.
 *
 * The same pad a Sun is aimed with (LightDirectionControl; one rule, GizmoMath padCoordToLightEuler):
 * the middle is over your shoulder, the ring is 90 degrees off, the left and right ends are what the
 * camera sees behind the fractal, and the surroundings are painted behind it (PadSurroundings). Its ring
 * is smaller than a light's pad has, so that a Sun in view is on the pad too.
 *
 * - Every Sun light has a handle, by its shape: drag it to aim that light, click it for its settings
 *   (CenterHUD opens them beside the popup, grep LIGHT_PANEL).
 * - Anywhere else takes hold of the surroundings: sideways turns them round their own up, up and down tilts
 *   them, whichever way the drag starts; the Suns go with them (features/sunsky/environmentTurn.ts).
 *
 * One drag is one undo entry, and with keyframe recording on it keys what it moved.
 */
import React, { useLayoutEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { useEngineStore } from '../../../store/engineStore';
import { useAnimationStore } from '../../../store/animationStore';
import { requestSectionOpen } from '../../../components/sectionReveal';
import { useInteractionDrag } from '../../../engine/hooks/useInteractionDrag';
import { INTERACTION_SOURCES } from '../../interaction/interactionSources';
import { PadSurroundings, useLiveCamera } from '../../features/lighting/components/PadSurroundings';
import { lightEulerToPadCoord, padCoordToLightEuler } from '../../features/lighting/utils/GizmoMath';
import { environmentRotation, environmentTurn, turnLight } from '../../features/sunsky/environmentTurn';
import { sunShapeOf } from '../../features/sunsky/sunShapes';
import { CameraUtils } from '../../utils/CameraUtils';
import type { LightParams } from '../../types';
import type { SunShape } from '../../types/graphics';

/** requestSectionOpen's id for a light's settings beside this popup, before the light's own id. */
export const LIGHT_PANEL = 'light:';

const HEIGHT = 132;
const RING_X = 0.31, RING_Y = 0.42;   // of the pad: its corners are straight ahead, its ends 35 degrees short of it
const SLOP = 3;

const HANDLE: Record<SunShape, string> = {
    Sun: 'w-3.5 h-3.5 rounded-full bg-yellow-400',
    Moon: 'w-3.5 h-3.5 rounded-full bg-slate-200',
    Softbox: 'w-4 h-3 rounded-[3px] bg-white',
    Strip: 'w-1.5 h-4 rounded-[2px] bg-white',
    Ring: 'w-4 h-4 rounded-full border-[3px] border-white',
};

interface Drag {
    /** The Sun light held, or null for the surroundings. */
    light: number | null;
    x: number; y: number;
    /** From the pointer to the handle's middle, so a handle does not jump under the finger. */
    dx: number; dy: number;
    env: THREE.Quaternion; spin: number;
    suns: { index: number; rotation: LightParams['rotation'] }[];
    axis: 'turn' | 'tilt' | null;
    moved: boolean;
}

/** Key what a drag moved, if keyframes are being recorded. */
function recordKeys(d: Drag): void {
    const a = useAnimationStore.getState(), s = useEngineStore.getState();
    if (!a.isRecording) return;
    const key = (id: string, label: string, value: number) => {
        if (!a.sequence.tracks[id]) a.addTrack(id, label);
        a.addKeyframe(id, a.currentFrame, value);
    };
    if (d.light === null) {
        const m = s.materials;
        key('materials.envRotationX', 'Rotation X', m.envRotationX ?? 0);
        key('materials.envRotation', 'Rotation Y', m.envRotation ?? 0);
        key('materials.envRotationZ', 'Rotation Z', m.envRotationZ ?? 0);
    }
    for (const { index } of d.suns) {
        const r = s.lighting?.lights?.[index]?.rotation;
        if (!r || (d.light !== null && d.light !== index)) continue;
        key(`lighting.light${index}_rotX`, `Light ${index + 1} Pitch`, r.x);
        key(`lighting.light${index}_rotY`, `Light ${index + 1} Yaw`, r.y);
        key(`lighting.light${index}_rotZ`, `Light ${index + 1} Roll`, r.z);
    }
}

export const EnvironmentPad: React.FC = () => {
    const root = useRef<HTMLDivElement>(null);
    const [width, setWidth] = useState(0);
    useLayoutEffect(() => { setWidth(root.current?.clientWidth ?? 0); }, []);
    const lights = useEngineStore((s) => s.lighting?.lights) as LightParams[] | undefined;
    const camera = useLiveCamera();
    const session = useInteractionDrag(INTERACTION_SOURCES.slider);
    const drag = useRef<Drag | null>(null);
    const [holding, setHolding] = useState(false);
    const rx = width * RING_X, ry = HEIGHT * RING_Y;

    const suns = (lights ?? []).map((light, index) => ({ light, index })).filter(({ light }) => light.type === 'Sun').map(({ light, index }) => {
        const at = lightEulerToPadCoord(light.rotation, false, camera), edge = 9;
        return { index, light, shape: sunShapeOf(light).shape,
            x: Math.min(width - edge, Math.max(edge, width / 2 + at.x * rx)), y: Math.min(HEIGHT - edge, Math.max(edge, HEIGHT / 2 + at.y * ry)) };
    });

    const down = (e: React.PointerEvent) => {
        if (e.button !== 0) return;
        e.preventDefault();
        e.stopPropagation();
        const box = root.current!.getBoundingClientRect(), x = e.clientX - box.left, y = e.clientY - box.top;
        const handle = (e.target as HTMLElement).closest<HTMLElement>('[data-sun]');
        const held = handle ? suns.find((s) => s.index === Number(handle.dataset.sun)) : undefined;
        const s = useEngineStore.getState();
        s.handleInteractionStart('param');
        session.onPointerDown();
        root.current!.setPointerCapture(e.pointerId);
        drag.current = { light: held?.index ?? null, x, y, dx: held ? held.x - x : 0, dy: held ? held.y - y : 0,
            env: environmentTurn(s.materials), spin: s.materials.envRotation ?? 0,
            suns: suns.map(({ index, light }) => ({ index, rotation: light.rotation })), axis: null, moved: false };
        setHolding(true);
    };

    const move = (e: React.PointerEvent) => {
        const d = drag.current;
        if (!d) return;
        const box = root.current!.getBoundingClientRect(), x = e.clientX - box.left, y = e.clientY - box.top;
        if (!d.moved && Math.hypot(x - d.x, y - d.y) < SLOP) return;
        d.moved = true;
        const s = useEngineStore.getState(), view = CameraUtils.getRotationFromEngine();
        if (d.light !== null) {
            s.updateLight({ index: d.light, params: { rotation: padCoordToLightEuler((x + d.dx - width / 2) / rx, (y + d.dy - HEIGHT / 2) / ry, false, view) } });
            return;
        }
        d.axis ??= Math.abs(x - d.x) >= Math.abs(y - d.y) ? 'turn' : 'tilt';
        // What is held follows the finger: a quarter turn per ring radius, the pad's own scale.
        const up = new THREE.Vector3(0, 1, 0).applyQuaternion(d.env), viewUp = new THREE.Vector3(0, 1, 0).applyQuaternion(view);
        const turn = d.axis === 'turn'
            ? new THREE.Quaternion().setFromAxisAngle(up, ((x - d.x) / rx) * (Math.PI / 2) * (up.dot(viewUp) < 0 ? -1 : 1))
            : new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0).applyQuaternion(view), ((y - d.y) / ry) * (Math.PI / 2));
        s.setMaterials(environmentRotation(turn.clone().multiply(d.env), s.materials.envRotation ?? d.spin));
        for (const { index, rotation } of d.suns) s.updateLight({ index, params: { rotation: turnLight(rotation, turn) } });
    };

    const release = () => {
        const d = drag.current;
        if (!d) return;
        drag.current = null;
        setHolding(false);
        if (d.moved) recordKeys(d);
        session.onPointerUp();
        useEngineStore.getState().handleInteractionEnd();
        const light = d.light !== null && !d.moved ? lights?.[d.light] : undefined;
        if (light) requestSectionOpen(LIGHT_PANEL + light.id);
    };

    return (
        <div
            ref={root}
            data-env-pad
            data-help-id="scene.background"
            className={`relative overflow-hidden touch-none select-none bg-surface-section border-b border-line/10 ${holding ? 'cursor-grabbing' : 'cursor-grab'}`}
            style={{ height: HEIGHT }}
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={release}
            onPointerCancel={release}
            onLostPointerCapture={release}
        >
            {width > 0 && <>
                <PadSurroundings width={width} height={HEIGHT} rx={rx} ry={ry} camera={camera} />
                <div className="absolute rounded-[50%] border border-white/25 pointer-events-none"
                    style={{ left: width / 2 - rx, top: HEIGHT / 2 - ry, width: rx * 2, height: ry * 2 }} />
                {suns.map((s) => (
                    <button
                        key={s.light.id ?? s.index}
                        type="button"
                        data-sun={s.index}
                        aria-label={s.shape}
                        title={`${s.shape}: drag to aim it, click for its settings`}
                        className={`absolute grid place-items-center w-7 h-7 -ml-3.5 -mt-3.5 ${s.light.visible ? '' : 'opacity-40'} cursor-move`}
                        style={{ left: s.x, top: s.y }}
                    >
                        <span className={`block ${HANDLE[s.shape]}`} style={{ boxShadow: '0 0 0 1.5px rgba(0,0,0,.6), 0 0 9px rgba(255,255,255,.8)' }} />
                    </button>
                ))}
            </>}
        </div>
    );
};
