/**
 * Sun lights' shapes: what a Sun light (LightType 'Sun') looks like in the environment, and the
 * per-shape defaults the light's popup and Light Type menu apply (ADR-0144).
 *
 * A Sun is a light at infinity with an angular size, aimed by its `rotation` exactly as a
 * Directional light. Path tracing bakes every visible Sun into the environment's suns texture
 * (MaterialController, grep ENV OVERLAY) with `bakeSun`; Direct mode lights each as a directional
 * light whose size sets its shadow's penumbra (UniformManager, grep SUN LIGHTS).
 *
 * Units: a Sun's irradiance is the integral of its radiance over its solid angle (RGB). bakeSun
 * scales the shape so that it delivers exactly that, whatever its size, softness or the texture's
 * resolution: a texel gets the shape's radiance times the share of the texel it covers
 * (supersampled), and the total is renormalised to the texels' exact solid angles. A real sun is
 * about 1.5 texels wide at 1024 x 512; testing texel centres put it in 0 to 4 whole texels as it
 * moved (ADR-0142).
 *
 * Frame: the bake runs in the environment's frame (sunSky.ts convention: +Y up, rows from +Y
 * down, column u at longitude atan2(z, x) = (u - 0.5)·2π). The caller turns the light's world
 * direction and height axis into it.
 */
import type { LightParams, SunShape } from '../../types/graphics';
import type { V3 } from './sunSky';

export interface SunShapeDefaults {
    /** Degrees: a disc's diameter, a rectangle's height, a ring's outer diameter. */
    size: number;
    /** A rectangle's width / height; a ring's thickness as a fraction of its radius. */
    aspect: number;
    /** Degrees about the light's axis (rectangles). */
    roll: number;
    /** Edge fade as a fraction of the shape's half-size. */
    softness: number;
}

/** Each shape's defaults, applied when a light becomes that shape. */
export const SUN_SHAPES: Record<SunShape, SunShapeDefaults> = {
    Sun:     { size: 0.5358, aspect: 1, roll: 0, softness: 0 },          // the real sun
    Moon:    { size: 0.52, aspect: 1, roll: 0, softness: 0 },
    Softbox: { size: 35, aspect: 25 / 35, roll: 0, softness: 0.1 },      // 25 x 35 deg
    Strip:   { size: 45, aspect: 8 / 45, roll: 0, softness: 0.1 },       // 8 x 45 deg
    Ring:    { size: 30, aspect: 0.2, roll: 0, softness: 0.1 },
};

export const SUN_SHAPE_ORDER: SunShape[] = ['Sun', 'Moon', 'Softbox', 'Strip', 'Ring'];

/** A Moon is dim: this share of the Power it had as a Sun, and the colour it takes. */
export const MOON_POWER = 0.05;
export const MOON_COLOR = '#dde6ff';

/** The shape a light has (defaults filled in), whatever fields it carries. */
export function sunShapeOf(l: Partial<LightParams>): SunShapeDefaults & { shape: SunShape } {
    const shape: SunShape = l.shape && SUN_SHAPES[l.shape] ? l.shape : 'Sun';
    const d = SUN_SHAPES[shape];
    return {
        shape,
        size: l.size ?? d.size,
        aspect: l.aspect ?? d.aspect,
        roll: l.roll ?? d.roll,
        softness: l.softness ?? d.softness,
    };
}

/** Half the angle across a shape's widest extent, radians: Direct mode's shadow penumbra. */
export function sunHalfAngle(s: SunShapeDefaults & { shape: SunShape }): number {
    return Math.max(1e-4, s.size * 0.5 * Math.PI / 180);
}

/**
 * The shape's height axis for a light pointing `dir` (unit, toward the light): the world's up
 * projected square to it, so a softbox stands upright as seen from the subject; along the
 * vertical the world's +Z instead. World-anchored, like the light.
 */
export function sunUpAxis(dir: ArrayLike<number>): V3 {
    let ux = 0, uy = 1, uz = 0;
    if (Math.abs(dir[1]) > 0.999) { uy = 0; uz = 1; }
    const k = ux * dir[0] + uy * dir[1] + uz * dir[2];
    ux -= k * dir[0]; uy -= k * dir[1]; uz -= k * dir[2];
    const n = Math.hypot(ux, uy, uz) || 1;
    return [ux / n, uy / n, uz / n];
}

/** A visible Sun light as the render worker hands it to the environment (UniformManager, grep SUN
 *  LIGHTS -> MaterialController setEnvSuns), in light order, in the environment's frame. */
export interface EnvSun {
    /** Unit direction TOWARD the light. */
    dir: V3;
    /** Unit height axis (sunUpAxis of the world direction, turned into the environment). */
    up: V3;
    shape: SunShape;
    size: number;
    aspect: number;
    roll: number;
    softness: number;
    /** Linear colour x Power, before the Sky's physical factor (sunSky.ts sunIrradiance). */
    rgb: V3;
}

/**
 * The Sun lights that light the atmosphere while the Sky is on: every visible Sun, whatever its
 * shape (the Sky is the outdoors / studio switch; ADR-0144 as revised by the owner 2026-12-18).
 * Each adds its own sky at its height, takes the real sun's light (sunSky.ts sunIrradiance
 * `physical`) and lights the clouds. THE one choice, read by the sky and cloud bake
 * (MaterialController) and Direct mode's lights (UniformManager): change it here and both follow.
 * A Moon's phase is not this: it is lit by the first Sun of shape Sun.
 * @see docs/adr/0145-every-sun-lights-the-sky.md
 */
export function skySuns<T>(suns: readonly T[]): T[] {
    return suns.slice();
}

/** One Sun for bakeSun, everything in the bake's (environment's) frame. */
export interface SunBake {
    /** Unit direction TOWARD the light. */
    dir: ArrayLike<number>;
    /** Unit height axis, square to dir (sunUpAxis), before roll. */
    up: ArrayLike<number>;
    shape: SunShape;
    size: number;
    aspect: number;
    roll: number;
    softness: number;
    /** RGB irradiance it delivers (for a Moon: when full). */
    irradiance: ArrayLike<number>;
    /** A Moon's light: unit direction toward the Sun that lights it; null = a full moon. */
    lightDir?: ArrayLike<number> | null;
}

/** Linear limb darkening of the sun's disc, I(mu) / I(centre) = 1 - u (1 - mu), visible light. */
const LIMB_U = 0.6;

const smoothEdge = (sd: number, w: number) => {
    if (w <= 0) return sd <= 0 ? 1 : 0;
    const t = Math.min(1, Math.max(0, 0.5 - sd / w));
    return t * t * (3 - 2 * t);
};

/**
 * Add one Sun into an RGBA float equirect (`out`, W x H, rows from +Y down), area-weighted and
 * energy-exact (see the file header).
 */
export function bakeSun(out: Float32Array, W: number, H: number, s: SunBake): void {
    const E = s.irradiance;
    if (!(E[0] + E[1] + E[2] > 0)) return;
    const d = s.dir;
    // The shape's frame: b = height axis turned by roll, t = width axis.
    const roll = (s.roll || 0) * Math.PI / 180, cr = Math.cos(roll), sr = Math.sin(roll);
    const u0 = s.up;
    const w0: V3 = [d[1] * u0[2] - d[2] * u0[1], d[2] * u0[0] - d[0] * u0[2], d[0] * u0[1] - d[1] * u0[0]];   // dir x up
    const b: V3 = [u0[0] * cr + w0[0] * sr, u0[1] * cr + w0[1] * sr, u0[2] * cr + w0[2] * sr];
    const t: V3 = [w0[0] * cr - u0[0] * sr, w0[1] * cr - u0[1] * sr, w0[2] * cr - u0[2] * sr];
    const DEG = Math.PI / 180;
    const R = Math.max(0.01, s.size) * 0.5 * DEG;                       // half-size, radians
    const soft = Math.max(0, s.softness || 0);
    const rect = s.shape === 'Softbox' || s.shape === 'Strip';
    const ring = s.shape === 'Ring';
    const halfH = Math.tan(Math.min(R, 1.5)), halfW = Math.tan(Math.min(R * Math.max(0.01, s.aspect), 1.5));
    const ringT = Math.min(1, Math.max(0.01, s.aspect)) * R, ringMid = R - ringT / 2;
    const edgeW = rect ? soft * Math.min(halfW, halfH) : ring ? soft * ringT / 2 : soft * R;
    const reach = rect ? Math.atan(Math.hypot(halfW, halfH) + edgeW) : R + edgeW;
    const L = s.lightDir;

    /** The shape's brightness along direction (x, y, z): [as baked, as when full]. */
    const shapeAt = (x: number, y: number, z: number): [number, number] => {
        const c = x * d[0] + y * d[1] + z * d[2];
        if (c <= 0) return [0, 0];
        if (rect) {
            const px = (x * t[0] + y * t[1] + z * t[2]) / c, py = (x * b[0] + y * b[1] + z * b[2]) / c;
            const qx = Math.abs(px) - halfW, qy = Math.abs(py) - halfH;
            const sd = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0);
            const m = smoothEdge(sd, edgeW);
            return [m, m];
        }
        const ang = Math.acos(Math.min(1, c));
        if (ring) { const m = smoothEdge(Math.abs(ang - ringMid) - ringT / 2, edgeW); return [m, m]; }
        const m = smoothEdge(ang - R, edgeW);
        if (!m) return [0, 0];
        const rho = Math.min(1, ang / R), mu = Math.sqrt(1 - rho * rho);
        if (s.shape === 'Moon') {
            // The visible face of a sphere lit from L (Lambert): its normal at this point of the
            // disc is rho along the offset from the centre plus mu toward the viewer (-dir).
            if (!L) return [m * mu, m * mu];
            let ox = x - c * d[0], oy = y - c * d[1], oz = z - c * d[2];
            const on = Math.hypot(ox, oy, oz) || 1; ox /= on; oy /= on; oz /= on;
            const nx = rho * ox - mu * d[0], ny = rho * oy - mu * d[1], nz = rho * oz - mu * d[2];
            return [m * Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]), m * mu];
        }
        const limb = s.shape === 'Sun' ? 1 - LIMB_U * (1 - mu) : 1;
        return [m * limb, m * limb];
    };

    // The texels the shape can touch.
    const dTheta = Math.PI / H, dPhi = 2 * Math.PI / W;
    const theta0 = Math.acos(Math.max(-1, Math.min(1, d[1]))), phi0 = Math.atan2(d[2], d[0]);
    const span = reach + 2 * Math.max(dTheta, dPhi);
    const j0 = Math.max(0, Math.floor((theta0 - span) / dTheta)), j1 = Math.min(H - 1, Math.ceil((theta0 + span) / dTheta));
    let iFrom = 0, iCount = W;
    if (theta0 - span > 0 && theta0 + span < Math.PI) {
        const halfPhi = Math.asin(Math.min(1, Math.sin(span) / Math.sin(theta0)));
        const iSpan = Math.ceil(halfPhi / dPhi) + 2;
        if (2 * iSpan + 1 < W) { iFrom = Math.floor((phi0 / (2 * Math.PI) + 0.5) * W) - iSpan; iCount = 2 * iSpan + 1; }
    }
    const texels = 2 * reach / dTheta;
    const N = texels < 16 ? 8 : texels < 64 ? 4 : 2;                     // subsamples per texel side
    const cover: number[] = [];                                         // [texel, baked share, full share] ...
    let total = 0;
    for (let j = j0; j <= j1; j++) {
        const texelOmega = dPhi * (Math.cos(j * dTheta) - Math.cos((j + 1) * dTheta));
        for (let ii = iFrom; ii < iFrom + iCount; ii++) {
            const i = ((ii % W) + W) % W;
            let baked = 0, full = 0;
            for (let a = 0; a < N; a++) {
                const th = (j + (a + 0.5) / N) * dTheta, st = Math.sin(th), ct = Math.cos(th);
                for (let q = 0; q < N; q++) {
                    const ph = ((i + (q + 0.5) / N) / W - 0.5) * 2 * Math.PI;
                    const [m, mf] = shapeAt(Math.cos(ph) * st, ct, Math.sin(ph) * st);
                    baked += m; full += mf;
                }
            }
            if (!full && !baked) continue;
            baked /= N * N; full /= N * N;
            cover.push(j * W + i, baked, full);
            total += full * texelOmega;
        }
    }
    if (!(total > 0)) return;
    // Radiance at full brightness, so the shape delivers exactly E when full.
    for (let k = 0; k < cover.length; k += 3) {
        const texel = cover[k], f = cover[k + 1] / total;
        if (!f) continue;
        out[texel * 4] += E[0] * f; out[texel * 4 + 1] += E[1] * f; out[texel * 4 + 2] += E[2] * f;
    }
}
