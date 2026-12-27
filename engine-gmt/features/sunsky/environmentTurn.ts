/**
 * Turning the environment by hand: its Rotation, and with it the Sun lights, which are lights of their
 * own (ADR-0144) and hold still when only the Rotation's numbers change. The Environment's pad turns
 * both, so the sky moves as one piece: a sunset stays a sunset.
 */
import * as THREE from 'three';
import type { LightParams } from '../../types';
import { fromAboveHorizon } from './sunSky';

export interface EnvironmentRotation { envRotationX?: number; envRotation?: number; envRotationZ?: number }

const TAU = Math.PI * 2;
const euler = new THREE.Euler();

/** The environment's frame turned into the world (Euler YXZ: UniformManager, grep envFrame). */
export const environmentTurn = (m: EnvironmentRotation): THREE.Quaternion =>
    new THREE.Quaternion().setFromEuler(euler.set(m.envRotationX ?? 0, m.envRotation ?? 0, m.envRotationZ ?? 0, 'YXZ'));

/** Rotation's three numbers for a frame; the spin is the turn nearest `near`, so a drag's numbers run on. */
export function environmentRotation(q: THREE.Quaternion, near = 0): Required<EnvironmentRotation> {
    euler.setFromQuaternion(q, 'YXZ');
    const spin = euler.y + Math.round((near - euler.y) / TAU) * TAU;
    return { envRotationX: euler.x, envRotation: Math.abs(spin) > TAU ? spin % TAU : spin, envRotationZ: euler.z };
}

/** A light's rotation after the world has turned by `turn` under it. */
export function turnLight(rotation: LightParams['rotation'], turn: THREE.Quaternion): LightParams['rotation'] {
    const d = new THREE.Vector3(0, 0, -1).applyEuler(euler.set(rotation.x, rotation.y, rotation.z, 'YXZ')).applyQuaternion(turn);
    euler.setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, -1), d), 'YXZ');
    return { x: euler.x, y: euler.y, z: euler.z };
}

/** The rotation that has a light shine from `bearing` degrees to the right of where the camera looks (180:
 *  from behind it) and `elevation` degrees above the Sky's horizon line (`horizon`, its own height). */
export function lightFrom(bearing: number, elevation: number, camera: THREE.Quaternion, m: EnvironmentRotation, horizon = 0): LightParams['rotation'] {
    const env = environmentTurn(m), toEnv = env.clone().invert();
    const ahead = new THREE.Vector3(0, 0, -1).applyQuaternion(camera).applyQuaternion(toEnv);
    // Looking straight up or down the environment's axis: the way the view's up points.
    if (Math.hypot(ahead.x, ahead.z) < 1e-3) ahead.set(0, 1, 0).applyQuaternion(camera).applyQuaternion(toEnv);
    const n = Math.hypot(ahead.x, ahead.z), hx = ahead.x / n, hz = ahead.z / n;
    const b = bearing * Math.PI / 180, e = fromAboveHorizon(elevation, horizon) * Math.PI / 180, c = Math.cos(e);
    const from = new THREE.Vector3(c * (Math.cos(b) * hx - Math.sin(b) * hz), Math.sin(e), c * (Math.cos(b) * hz + Math.sin(b) * hx)).applyQuaternion(env);
    euler.setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, -1), from.negate()), 'YXZ');
    return { x: euler.x, y: euler.y, z: euler.z };
}
