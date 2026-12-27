import React from 'react';
import * as THREE from 'three';
import { useEngineStore } from '../../../store/engineStore';
import { CameraUtils } from '../../utils/CameraUtils';
import type { LabelSuffixProps } from '../../../engine/PanelManifest';
import { environmentRotation, environmentTurn } from '../../features/sunsky/environmentTurn';

const UP = new THREE.Vector3(0, 1, 0);

/**
 * "Align" beside the environment's Rotation (manifest `labelSuffixes`, envRotationVec): turns the
 * environment so its up is the camera's up — a fractal has no down, so "level" is whatever the
 * view says. The smallest turn that does it, applied on top of the current Rotation, so the sky
 * keeps its spin as far as it can. Writes the three scalar backers (Euler YXZ, grep envFrame in
 * UniformManager) in one undoable step.
 */
export const EnvAlignButton: React.FC<LabelSuffixProps> = () => (
    <button type="button"
        // pointer-events-auto: a vector row's label is `pointer-events: none`
        className="pointer-events-auto ml-1 px-1.5 rounded-sm text-[9px] font-medium leading-4 bg-line/10 text-fg-tertiary hover:text-fg hover:bg-line/20"
        title="Turn the sky so its up is the view's up"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => {
            e.stopPropagation();
            const s = useEngineStore.getState();
            const m = s.materials;
            const env = environmentTurn(m);
            const envUp = UP.clone().applyQuaternion(env);
            const camUp = UP.clone().applyQuaternion(CameraUtils.getRotationFromEngine());
            const turned = new THREE.Quaternion().setFromUnitVectors(envUp, camUp).multiply(env);
            s.handleInteractionStart('param');
            s.setMaterials(environmentRotation(turned, m.envRotation));
            s.handleInteractionEnd();
        }}>
        Align
    </button>
);
