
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
/** `hsv-far` (hue the long way round) is RETIRED: no chooser offers it any more, but the
 *  type and the renderer keep it so gradients already saved in it still render (owner,
 *  2026-09-08). Do not add it back to a picker.
 *
 *  NAMING TRAP — `oklab` is the POLAR (OkLCh) blend and is labelled "OkLCh" in every
 *  chooser; `oklab-rect` is the straight-line Oklab blend and is labelled "Oklab". The
 *  key/label mismatch is deliberate: `oklab` is the wire value in every saved gradient,
 *  share URL and preset since long before the rectangular mode existed, so renaming the
 *  key would silently reset those to the fallback. Read the LABEL, not the key.
 *
 *  Ordered here along the axis the picker uses — pigment (darker, duller) through the
 *  perceptual straight line to tint (lighter, more saturated). @see utils/colorUtils.ts */
export type BlendColorSpace =
    | 'spectral'    // Kubelka–Munk pigment mixing
    | 'rgb'         // straight channel lerp
    | 'oklab-rect'  // straight line in Oklab — zero hue bow by construction
    | 'oklab'       // POLAR OkLCh (labelled "OkLCh")
    | 'cielch'      // polar CIE L*C*h
    | 'hsv'         // polar HSV, short hue arc
    | 'hsv-far';    // retired, renderer-only

// The new Rich Object container
/**
 * A gradient is one of exactly two forms (ADR-0122): a STOP gradient (`stops.length > 0`,
 * no `ramp`) or a RAMP gradient (`stops: []` + `ramp`). Read it through
 * `renderGradientToRamp` / `generateGradientTextureBuffer` (utils/colorUtils.ts), never by
 * walking `stops` — a ramp gradient has none. Codec + predicates: utils/gradientRamp.ts.
 * @see docs/adr/0122-the-ramp-is-the-gradient.md
 */
export interface GradientConfig {
    /** The optional authoring layer. `[]` on a ramp gradient. */
    stops: GradientStop[];
    /** 256 sRGB texels, base64 of 768 bytes. Present ONLY when `stops` is empty; ignored otherwise. */
    ramp?: string;
    colorSpace: ColorSpaceMode;
    /** How stops blend. Inert on a ramp gradient (the blend is already baked into its texels). */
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
    /** Degrees: turns a rectangle about the light's axis. */
    roll?: number;
}
