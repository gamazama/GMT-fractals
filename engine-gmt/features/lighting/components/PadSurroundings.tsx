/**
 * What lies behind a light pad's handles: the surroundings, painted by the pad's own rule
 * (features/sunsky/envPicture.ts). The direction pad of a Directional or Sun light
 * (LightDirectionControl) and the Environment's pad (components/widgets/EnvironmentPad.tsx) both
 * mount it, with the radii of their 90-degree ring. It paints on a change of the picture, the
 * environment's Rotation or the camera, never on a clock.
 */
import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { useEngineStore } from '../../../../store/engineStore';
import { CameraUtils } from '../../../utils/CameraUtils';
import { onEnvPicture, paintPad } from '../../sunsky/envPicture';
import { environmentTurn } from '../../sunsky/environmentTurn';

/** The live camera's orientation; the component renders again when it changes. */
export function useLiveCamera(): THREE.Quaternion {
    const [camera, setCamera] = useState(() => CameraUtils.getRotationFromEngine());
    useEffect(() => {
        let frame = 0;
        const look = () => {
            const now = CameraUtils.getRotationFromEngine();
            setCamera((was) => (was.equals(now) ? was : now));
            frame = requestAnimationFrame(look);
        };
        look();
        return () => cancelAnimationFrame(frame);
    }, []);
    return camera;
}

export const PadSurroundings: React.FC<{ width: number; height: number; rx: number; ry: number; camera: THREE.Quaternion }> = ({ width, height, rx, ry, camera }) => {
    const canvas = useRef<HTMLCanvasElement>(null);
    const [version, setVersion] = useState(0);
    const [shown, setShown] = useState(false);
    const x = useEngineStore((s) => s.materials?.envRotationX ?? 0);
    const y = useEngineStore((s) => s.materials?.envRotation ?? 0);
    const z = useEngineStore((s) => s.materials?.envRotationZ ?? 0);
    useEffect(() => onEnvPicture(() => setVersion((v) => v + 1)), []);
    useEffect(() => {
        if (canvas.current && paintPad(canvas.current, rx, ry, camera, environmentTurn({ envRotationX: x, envRotation: y, envRotationZ: z }))) setShown(true);
    }, [version, width, height, rx, ry, camera, x, y, z]);
    return <canvas ref={canvas} data-pad-surroundings width={width} height={height}
        className={`absolute inset-0 pointer-events-none transition-opacity duration-200 ${shown ? 'opacity-100' : 'opacity-0'}`} />;
};
