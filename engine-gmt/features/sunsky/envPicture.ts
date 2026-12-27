/**
 * The surroundings behind a light pad: the environment as the renderer has it (its Ground and Sky,
 * without the Sun lights), painted by the pad's own rule. A point of the pad is the direction light
 * comes from there (GizmoMath.ts padCoordToLightEuler: the middle is over your shoulder, the ring is
 * 90 degrees off, the rim is what the camera sees behind the fractal), so a handle lies on the spot of
 * sky its light comes from.
 *
 * The worker draws the picture small and sends it on every change, only while a pad is open
 * (MaterialController, grep THE LIGHT PADS' PICTURE). This side keeps the last one, so the next pad
 * opens with it, and works out the pad's pixels on the CPU: turning the camera or the environment
 * needs nothing from the worker.
 */
import * as THREE from 'three';
import { getProxy } from '../../engine/worker/WorkerProxy';

/** The last picture, ready to show: RGB 0..255, rows from straight down. */
let picture: { W: number; H: number; rgb: Uint8ClampedArray } | null = null;
const listeners = new Set<() => void>();
let stop: (() => void) | null = null;

/** Linear to screen, at an exposure that shows where the light is: a bright sky is toned down, and a night or a
 *  dark studio lifted a little, so it is not a black pad but still looks dark. */
function develop(W: number, H: number, data: Float32Array): void {
    const lum: number[] = [];
    for (let y = 0; y < H; y += 2) for (let x = y % 4; x < W; x += 4) {
        const i = (y * W + x) * 4;
        lum.push(0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]);
    }
    lum.sort((a, b) => a - b);
    const gain = Math.min(2.5, Math.max(0.3, 0.5 / Math.max(lum[Math.floor(lum.length * 0.85)], 1e-4)));
    const out = new Uint8ClampedArray(W * H * 3);
    for (let i = 0; i < W * H; i++) for (let c = 0; c < 3; c++) {
        const v = data[i * 4 + c] * gain, s = v / (1 + Math.max(0, v - 0.6) * 0.8);
        out[i * 3 + c] = 255 * (s <= 0.0031308 ? s * 12.92 : 1.055 * Math.pow(s, 1 / 2.4) - 0.055);
    }
    picture = { W, H, rgb: out };
    listeners.forEach((f) => f());
}

/** Be told when the picture changes; the worker draws it while anyone listens. */
export function onEnvPicture(changed: () => void): () => void {
    listeners.add(changed);
    stop ??= getProxy().watchEnvPicture(develop);
    return () => {
        listeners.delete(changed);
        if (!listeners.size) { stop?.(); stop = null; }
    };
}

/** For each pixel of a w x h pad whose ring has the radii rx, ry: where its light comes from, in view space. */
function padDirections(w: number, h: number, rx: number, ry: number): Float32Array {
    const out = new Float32Array(w * h * 3);
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 3) {
        const nx = (x + 0.5 - w / 2) / rx, ny = (y + 0.5 - h / 2) / ry, r = Math.hypot(nx, ny);
        const theta = Math.min(r * Math.PI / 2, Math.PI), s = r > 0 ? Math.sin(theta) / r : 0;
        out[i] = s * nx; out[i + 1] = -s * ny; out[i + 2] = Math.cos(theta);
    }
    return out;
}

const q = new THREE.Quaternion(), m = new THREE.Matrix4();
let dirs: { key: string; data: Float32Array } | null = null;

/** Paint the surroundings on a pad's canvas, for the camera's and the environment's orientation (each turning its
 *  own frame into the world). Whether there was a picture to paint. */
export function paintPad(canvas: HTMLCanvasElement, rx: number, ry: number, camera: THREE.Quaternion, env: THREE.Quaternion): boolean {
    const g = canvas.getContext('2d');
    if (!picture || !g) return false;
    const w = canvas.width, h = canvas.height, key = `${w} ${h} ${rx} ${ry}`;
    if (dirs?.key !== key) dirs = { key, data: padDirections(w, h, rx, ry) };
    const d = dirs.data, e = m.makeRotationFromQuaternion(q.copy(env).invert().multiply(camera)).elements, { W, H, rgb: p } = picture;
    const img = g.createImageData(w, h), px = img.data;
    for (let i = 0, o = 0; i < d.length; i += 3, o += 4) {
        const a = d[i], b = d[i + 1], c = d[i + 2];
        const x = e[0] * a + e[4] * b + e[8] * c, y = e[1] * a + e[5] * b + e[9] * c, z = e[2] * a + e[6] * b + e[10] * c;
        const u = (Math.atan2(z, x) / (2 * Math.PI) + 0.5) * W - 0.5, v = (1 - Math.acos(Math.max(-1, Math.min(1, y))) / Math.PI) * H - 0.5;
        const u0 = Math.floor(u), v0 = Math.floor(v), fu = u - u0, fv = v - v0;
        const xa = (u0 + W) % W, xb = (u0 + 1) % W, ya = Math.max(0, v0) * W, yb = Math.min(H - 1, v0 + 1) * W;
        const i00 = (ya + xa) * 3, i10 = (ya + xb) * 3, i01 = (yb + xa) * 3, i11 = (yb + xb) * 3;
        const w00 = (1 - fu) * (1 - fv), w10 = fu * (1 - fv), w01 = (1 - fu) * fv, w11 = fu * fv;
        px[o] = p[i00] * w00 + p[i10] * w10 + p[i01] * w01 + p[i11] * w11;
        px[o + 1] = p[i00 + 1] * w00 + p[i10 + 1] * w10 + p[i01 + 1] * w01 + p[i11 + 1] * w11;
        px[o + 2] = p[i00 + 2] * w00 + p[i10 + 2] * w10 + p[i01 + 2] * w01 + p[i11 + 2] * w11;
        px[o + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    return true;
}
