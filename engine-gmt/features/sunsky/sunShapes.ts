/**
 * Sun lights' shapes: what a Sun light (LightType 'Sun') looks like in the environment, and the
 * per-shape defaults the light's popup and Light Type menu apply (ADR-0144).
 *
 * A Sun is a light at infinity with an angular size, aimed by its `rotation` exactly as a
 * Directional light. The GPU draws the shapes (chunks/lighting/sky.ts sunShapeAt): path tracing
 * bakes every visible Sun into the environment's suns texture (MaterialController, grep ENV
 * OVERLAY); Direct mode lights each as a directional light whose size sets its shadow's penumbra
 * (UniformManager, grep SUN LIGHTS). This file packs them for the GPU (`packSuns`).
 *
 * Units: a Sun's irradiance is the integral of its radiance over its solid angle (RGB). The bake
 * scales the shape so that it delivers exactly that, whatever its size, softness or the texture's
 * resolution: a texel gets the shape's radiance times the share of the texel it covers
 * (supersampled, `packSuns` picks how finely), and the total is the very texels' sum
 * (EnvironmentPasses TOTALS). A real sun is about 1.5 texels wide at 1024 x 512; testing texel
 * centres put it in 0 to 4 whole texels as it moved (ADR-0142).
 *
 * Frame: everything in the environment's frame (sunSky.ts convention: +Y up, rows from +Y down,
 * column u at longitude atan2(z, x) = (u - 0.5)·2π). The caller turns the light's world direction
 * and height axis into it.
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

/** Each shape's defaults, applied when a light becomes that shape. A Moon is lit by the first Sun
 *  (`phaseAuto`); its manual phase starts full. */
export const SUN_SHAPES: Record<SunShape, SunShapeDefaults> = {
    Sun:     { size: 0.5358, aspect: 1, roll: 0, softness: 0 },          // the real sun
    Moon:    { size: 0.52, aspect: 1, roll: 0, softness: 0 },
    Softbox: { size: 35, aspect: 25 / 35, roll: 0, softness: 0.1 },      // 25 x 35 deg
    Strip:   { size: 45, aspect: 8 / 45, roll: 0, softness: 0.1 },       // 8 x 45 deg
    Ring:    { size: 30, aspect: 0.2, roll: 0, softness: 0.1 },
};

export const SUN_SHAPE_ORDER: SunShape[] = ['Sun', 'Moon', 'Softbox', 'Strip', 'Ring'];

/** A Moon with Auto off and no phase set: full. */
export const MOON_PHASE_DEFAULT = 0.5;

/** A Moon is dim: this share of the Power it had as a Sun, and the colour it takes. The colour
 *  tints its light and its face (its map, public/textures/moon: NASA's Scientific Visualization
 *  Studio; LROC: NASA/GSFC/Arizona State University). */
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

/**
 * Direct mode lights a Sun as a directional light. On a smooth surface (roughness under
 * DIRECT_BAKED_SUN_ROUGH) one whose half-size passes DIRECT_BAKED_SUN_MIN (radians: a Softbox, Strip
 * or Ring at their sizes, or a Sun drawn larger than 4 deg) takes its highlight from the
 * environment's bake of it instead of a point's, so a mirror reflects its shape and not a dot:
 * MaterialController bakes the large ones (grep DIRECT_BAKED_SUN) onto an octahedral map that
 * shading.ts reads along the reflection, and while that map is live UniformManager gives each such
 * light the type DIRECT_BAKED_SUN_TYPE (a directional light, 0.5..1.5) so pbr.ts drops its own.
 * Rougher, the light's own highlight stays: a box-filtered lookup along the reflection lacks the GGX
 * lobe's tails and its shift off the mirror direction (a 0.4 metal read 12% short, a 0.6 one 30%),
 * where the point's highlight is within 1% in total (debug/scratch/stage-h2/model_softbox.py). The
 * two agree within 2% at 0.2, where the switch is. The switch reads the material's roughness on the
 * CPU and the pixel's on the GPU (the same: materials.ts clamps uRoughness), as a per-pixel weight in
 * the light loop cost 0.04-0.09 s of Direct's cold compile.
 * @see docs/adr/0148-direct-lights-with-the-environment-as-the-path-tracer-does.md
 */
export const DIRECT_BAKED_SUN_MIN = 2 * Math.PI / 180;
export const DIRECT_BAKED_SUN_TYPE = 1.25;
export const DIRECT_BAKED_SUN_ROUGH = 0.2;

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
    /** How much of its full light a Moon sends (`moonLightOf`; 1 for every other shape). */
    phase: number;
    /** A Moon's light: unit direction toward what lights it, or null = full (`moonLightOf`). */
    moonLight: V3 | null;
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

/** One Sun for the GPU (`packSuns`), everything in the environment's frame. */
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
    /** RGB irradiance it delivers (for a Moon: when full), before clouds. */
    irradiance: ArrayLike<number>;
    /** A Moon's light: unit direction toward what lights it; null = a full moon. */
    lightDir?: ArrayLike<number> | null;
    /** Vertical squash in camera (refraction near the horizon, `refractionSquash`); 1 = round. */
    squash?: number;
}

/** Linear limb darkening of the sun's disc, I(mu) / I(centre) = 1 - u (1 - mu), visible light. */
const LIMB_U = 0.6;
/** The constants the GPU's shapes are built from (chunks/lighting/sky.ts). */
export const SUN_GLSL_CONSTS = { LIMB_U };
/** The GPU's shape codes (sky.ts sunShapeAt). */
const SHAPE_ID: Record<SunShape, number> = { Sun: 0, Moon: 1, Softbox: 2, Strip: 3, Ring: 4 };

/** The shape's frame: b = the height axis turned by roll (degrees), t = the width axis (dir x up
 *  turned by roll: to the right as seen from the subject looking at the light). */
export function sunFrame(dir: ArrayLike<number>, up: ArrayLike<number>, roll: number): { b: V3; t: V3 } {
    const r = (roll || 0) * Math.PI / 180, cr = Math.cos(r), sr = Math.sin(r);
    const w: V3 = [dir[1] * up[2] - dir[2] * up[1], dir[2] * up[0] - dir[0] * up[2], dir[0] * up[1] - dir[1] * up[0]];
    return {
        b: [up[0] * cr + w[0] * sr, up[1] * cr + w[1] * sr, up[2] * cr + w[2] * sr],
        t: [w[0] * cr - up[0] * sr, w[1] * cr - up[1] * sr, w[2] * cr - up[2] * sr],
    };
}

/** Lambert's phase law: the light a Lambertian sphere sends at phase angle psi (radians, 0 =
 *  full), relative to full. */
export const lambertPhase = (psi: number) => (Math.sin(psi) + (Math.PI - psi) * Math.cos(psi)) / Math.PI;

/**
 * A Moon's light: `light`, the unit direction toward what lights it (null = full), and `phase`,
 * the share of its full light it sends (Lambert's phase law: its direct light, its share of the
 * Sky, the clouds' and the Lit ground's light all follow it). Auto (`phaseAuto`, the default): lit
 * by `firstSun`, the first Sun light of shape Sun (unit direction toward it; null = none, so full).
 * Manual: `phase` 0 to 1 across a lunar cycle, 0 new, 0.5 full; the lit side faces right at 0.25
 * (first quarter) and left at 0.75 (last quarter) as seen with Roll 0, turning with Roll: the light
 * comes from sin(2 pi p) x the Moon's width axis + cos(2 pi p) x its direction (sunFrame).
 */
export function moonLightOf(moon: { dir: ArrayLike<number>; up: ArrayLike<number>; roll: number },
    phaseAuto: boolean, phase: number, firstSun: ArrayLike<number> | null): { light: V3 | null; phase: number } {
    const d = moon.dir;
    let L: V3;
    if (phaseAuto) {
        if (!firstSun) return { light: null, phase: 1 };
        L = [firstSun[0], firstSun[1], firstSun[2]];
    } else {
        const { t } = sunFrame(d, moon.up, moon.roll);
        const a = 2 * Math.PI * (((phase % 1) + 1) % 1), s = Math.sin(a), c = Math.cos(a);
        L = [t[0] * s + d[0] * c, t[1] * s + d[1] * c, t[2] * s + d[2] * c];
    }
    const cosPsi = -(L[0] * d[0] + L[1] * d[1] + L[2] * d[2]);
    return { light: L, phase: lambertPhase(Math.acos(Math.max(-1, Math.min(1, cosPsi)))) };
}

/**
 * How much refraction flattens a Sun's disc at `h` degrees above the Horizon line (in camera only;
 * its light and the lighting image keep it round): 1 + dR/dh for Bennett's (1982) refraction
 * R(h) = cot(h + 7.31 / (h + 4.4)) arcminutes, the difference across the disc per its height.
 * About 0.79 on the line, 0.99 at 10 degrees; clamped at -1 degree.
 */
export function refractionSquash(h: number): number {
    const e = Math.max(-1, Math.min(90, h)), k = e + 4.4;
    const x = (e + 7.31 / k) * Math.PI / 180;
    const dRdh = -(Math.PI / 180) * (1 - 7.31 / (k * k)) / (Math.sin(x) ** 2);   // arcmin per degree
    return Math.min(1, Math.max(0.5, 1 + dRdh / 60));
}

/** The Sun lights' uniforms (chunks/lighting/sky.ts): per sun its direction, frame, shape, light,
 *  a Moon's light, and (cos of its texel reach, subsamples per texel side, reach, squash). */
export interface SunPack {
    count: number;
    dir: Float32Array;
    up: Float32Array;
    side: Float32Array;
    shape: Float32Array;
    E: Float32Array;
    moon: Float32Array;
    info: Float32Array;
}

/** The shape's angular reach (radians) and its rough solid angle (for the half-float scale). */
function reachOf(s: SunBake): { reach: number; omega: number } {
    const R = Math.max(0.01, s.size) * 0.5 * Math.PI / 180, soft = Math.max(0, s.softness || 0);
    if (s.shape === 'Softbox' || s.shape === 'Strip') {
        const halfH = Math.tan(Math.min(R, 1.5)), halfW = Math.tan(Math.min(R * Math.max(0.01, s.aspect), 1.5));
        return { reach: Math.atan(Math.hypot(halfW, halfH) + soft * Math.min(halfW, halfH)), omega: 4 * Math.atan(halfW) * Math.atan(halfH) };
    }
    if (s.shape === 'Ring') {
        const ringT = Math.min(1, Math.max(0.01, s.aspect)) * R;
        return { reach: R + soft * ringT / 2, omega: 2 * Math.PI * (Math.cos(Math.max(0, R - ringT)) - Math.cos(R)) };
    }
    const k = s.shape === 'Sun' ? 1 - LIMB_U / 3 : s.shape === 'Moon' ? 2 / 3 : 1;
    return { reach: R + soft * R, omega: 2 * Math.PI * (1 - Math.cos(R)) * k };
}

/** The brightest radiance any of these suns can put in a texel or a pixel (a little over: the
 *  half-float scale, uEnvSunsScale). */
export function sunsPeak(suns: readonly SunBake[]): number {
    let peak = 0;
    for (const s of suns) peak = Math.max(peak, Math.max(s.irradiance[0], s.irradiance[1], s.irradiance[2]) / Math.max(1e-12, reachOf(s).omega));
    return peak;
}

/** Pack the suns for a W x H bake (and the backdrop), at most `max`. */
export function packSuns(suns: readonly SunBake[], W: number, H: number, max = 8): SunPack {
    const out: SunPack = { count: 0, dir: new Float32Array(max * 3), up: new Float32Array(max * 3), side: new Float32Array(max * 3),
        shape: new Float32Array(max * 4), E: new Float32Array(max * 3), moon: new Float32Array(max * 4), info: new Float32Array(max * 4) };
    const dTheta = Math.PI / H, dPhi = 2 * Math.PI / W;
    for (const s of suns) {
        if (out.count >= max) break;
        const k = out.count++;
        const { b, t } = sunFrame(s.dir, s.up, s.roll);
        const { reach } = reachOf(s);
        const texels = 2 * reach / dTheta;
        out.dir.set([s.dir[0], s.dir[1], s.dir[2]], k * 3);
        out.up.set(b, k * 3);
        out.side.set(t, k * 3);
        out.shape.set([SHAPE_ID[s.shape], Math.max(0.01, s.size) * 0.5 * Math.PI / 180, s.aspect, Math.max(0, s.softness || 0)], k * 4);
        out.E.set([s.irradiance[0], s.irradiance[1], s.irradiance[2]], k * 3);
        if (s.lightDir) out.moon.set([s.lightDir[0], s.lightDir[1], s.lightDir[2], 1], k * 4);
        out.info.set([Math.cos(Math.min(Math.PI, reach + 2 * Math.max(dTheta, dPhi))), texels < 16 ? 8 : texels < 64 ? 4 : 2, reach, s.squash ?? 1], k * 4);
    }
    return out;
}
