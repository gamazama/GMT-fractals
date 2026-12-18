
export type ColorMapping = 'Trap' | 'Iterations' | 'Radial' | 'Z-Depth' | 'Angle' | 'Normal' | 'Decomposition' | 'Raw Iterations' | 'Last Length';
export type BlendMode = 'Mix' | 'Add' | 'Multiply' | 'Overlay' | 'Screen' | 'Bump';
export type AAMode = 'Off' | 'Auto' | 'Always';
export type FalloffType = 'Linear' | 'Quadratic';
export type IntensityUnit = 'raw' | 'ev';
export type EmissionMode = 'Full' | 'Layer1' | 'Layer2' | 'Layer3' | 'Solid';
export type DrosteTiling = 'Repeat' | 'Mirror' | 'Clamp' | 'Transparent';

export interface GradientStop {
  id: string;
  position: number;
  color: string;
  bias?: number;
  interpolation?: 'linear' | 'step' | 'smooth' | 'cubic';
}

export type ColorSpaceMode = 'srgb' | 'linear' | 'aces_inverse';

/** How colors blend between gradient stops */
/** `hsv-far` is RETIRED from every chooser; the type and the renderer keep it so older
 *  gradients still render (owner, 2026-09-08). See types/graphics.ts.
 *
 *  MUST stay identical to the union in types/graphics.ts — these two trees are
 *  duplicated, and that file carries the naming trap for `oklab` vs `oklab-rect`. */
export type BlendColorSpace =
    | 'spectral'
    | 'rgb'
    | 'oklab-rect'
    | 'oklab'
    | 'cielch'
    | 'hsv'
    | 'hsv-far';

// The new Rich Object container
/** MUST stay identical to types/graphics.ts, which carries the two-form contract (ADR-0122):
 *  a stop gradient, or `stops: []` + a `ramp` string. */
export interface GradientConfig {
    stops: GradientStop[];
    /** 256 sRGB texels, base64 of 768 bytes. Present ONLY when `stops` is empty. */
    ramp?: string;
    colorSpace: ColorSpaceMode;
    blendSpace: BlendColorSpace;
}

/** 'Sun' (2026-12-18): a light at infinity with an angular size and a Shape, aimed by `rotation`
 *  exactly as a Directional light and always world-anchored (`fixed` is ignored). The path
 *  tracer bakes it into the environment; Direct mode lights it as a directional light.
 *  MUST stay identical in engine-gmt/types/graphics.ts and types/graphics.ts. */
export type LightType = 'Point' | 'Directional' | 'Sphere' | 'Sun';

/** The look of a Sun light: a disc (Sun, with limb darkening; Moon, lit from the first Sun), a
 *  rectangle (Softbox, Strip) or a Ring, for daylight and studio setups. */
export type SunShape = 'Sun' | 'Moon' | 'Softbox' | 'Strip' | 'Ring';

/** A light with no position, aimed by its `rotation`: Directional, and Sun. */
export const isDirectionalType = (type: LightType | undefined): boolean => type === 'Directional' || type === 'Sun';

// Monotonic counter for generating stable light IDs
let _lightIdCounter = 0;
export function generateLightId(): string {
    return `l${++_lightIdCounter}`;
}

export interface LightParams {
    /** Stable identity — survives array reorder, used for React keys & gizmo refs.
     *  Optional in formula defaults — generated at runtime by normalizeLights(). */
    id?: string;
    type: LightType;
    position: { x: number, y: number, z: number };
    rotation: { x: number, y: number, z: number };
    color: string;
    intensity: number;
    falloff: number;
    falloffType: FalloffType;
    fixed: boolean;
    visible: boolean;
    castShadow: boolean;
    // Temperature in Kelvin (1000K - 40000K, typical usable range 1000-10000K)
    temperature?: number;
    useTemperature?: boolean;
    // Power+Range model: max light distance. 0 = infinite (no range cutoff).
    range?: number;
    // Intensity unit: 'raw' = linear multiplier, 'ev' = exposure value (stops, 2^ev).
    intensityUnit?: IntensityUnit;
    // Visible radius in world-space units. 0 = invisible analytical light.
    radius?: number;
    // Soft edge width as a fraction of radius. 0 = hard edge, 1 = fade extends one full radius beyond sphere.
    // A Sun light: the edge's fade as a fraction of the shape's half-size (a ring's: its half-thickness).
    softness?: number;
    // Hide the visible emitter sphere from the viewport. For Sphere area lights
    // this lets the user keep the physical light radius active for area sampling
    // while suppressing the rendered glowing ball. Defaults to false.
    hideEmitter?: boolean;
    // Bookkeeping for migration v9 (app-gmt/migrations.ts), read by nothing else.
    // Until 2026-10-13 the path tracer gave a Sphere light a built-in
    // inverse-square on top of its own falloff; v9 rewrites such a light's
    // Falloff / Range / Power so it keeps its look under the one falloff model.
    // Saves do not record which migrations ran, so this key is what stops the
    // rewrite repeating: a Sphere light WITHOUT it is an unconverted old one.
    // Anything that makes a light a Sphere must therefore set it.
    unifiedFalloff?: boolean;
    // Sun lights only (type 'Sun'; defaults per shape: engine-gmt/features/sunsky/sunShapes.ts).
    shape?: SunShape;
    /** Main angular size, degrees: a disc's diameter, a rectangle's height, a ring's outer diameter. */
    size?: number;
    /** A rectangle's width / height; a ring's thickness as a fraction of its radius. */
    aspect?: number;
    /** Degrees: turns a rectangle (or a Moon's face) about the light's axis. */
    roll?: number;
    /** A Moon: lit from the first Sun light of shape Sun (full with none). Default true. */
    phaseAuto?: boolean;
    /** A Moon with phaseAuto off: 0 to 1 across a lunar cycle (0 new, 0.25 first quarter lit on the
     *  right as seen with Roll 0, 0.5 full, 0.75 last quarter). */
    phase?: number;
}
