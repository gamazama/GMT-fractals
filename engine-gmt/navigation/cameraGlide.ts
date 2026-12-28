/**
 * Where a saved-camera recall is taking the camera, while the half-second glide lasts (else null).
 * Navigation.tsx owns the glide and is the only writer. The undo reads it: during a glide the live
 * camera is at a pose nobody chose, so what gets recorded is the glide's end.
 */
import type { CameraState } from '../types';

export const cameraGlide: { target: CameraState | null } = { target: null };
