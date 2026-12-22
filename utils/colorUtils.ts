
import * as Spectral from 'spectral.js';
import { GradientStop, GradientConfig, ColorSpaceMode, BlendColorSpace } from '../types';
import { decodeRampBytes, RAMP_TEXELS } from './gradientRamp';

/** Plain sRGB triple, 0–255 floats (pre-truncation). Structurally identical to palette `RGB`. */
export type RGB = { r: number; g: number; b: number };

/**
 * Parsed hex → packed 24-bit int, or -1 for "not a hex colour". The regex + three
 * `parseInt`s are the per-texel cost of every gradient render: `sampleSorted` parses TWO
 * stop colours per sample, so a 1536-px strip preview ran the regex 3072 times a frame for
 * the ~40 distinct colours a gradient actually has (measured 2026-09-11 profiling the
 * Adjust drag). Keyed on the string, so it is bounded by distinct colour literals in play.
 * `hexToRgb` still returns a FRESH object each call — several callers mutate what they get
 * back, and handing out a shared one would make this cache a source of colour corruption.
 */
const hexParseCache = new Map<string, number>();
const HEX_CACHE_CAP = 4096;
const parseHex = (hex: string): number => {
  const hit = hexParseCache.get(hex);
  if (hit !== undefined) return hit;
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  const packed = result ? (parseInt(result[1], 16) << 16) | (parseInt(result[2], 16) << 8) | parseInt(result[3], 16) : -1;
  // Plain cap rather than an LRU: the miss is cheap and the working set is tiny.
  if (hexParseCache.size >= HEX_CACHE_CAP) hexParseCache.clear();
  hexParseCache.set(hex, packed);
  return packed;
};

export const hexToRgb = (hex: string) => {
  const packed = parseHex(hex);
  return packed < 0 ? null : {
    r: (packed >> 16) & 255,
    g: (packed >> 8) & 255,
    b: packed & 255
  };
};

export const rgbToHex = (r: number | {r:number, g:number, b:number}, g?: number, b?: number): string => {
  if (typeof r === 'object') {
    g = r.g;
    b = r.b;
    r = r.r;
  }
  return "#" + ((1 << 24) + (Math.round(r) << 16) + (Math.round(g!) << 8) + Math.round(b!)).toString(16).slice(1).toUpperCase();
};

export const rgbToHsv = ({r, g, b}: {r: number, g: number, b: number}) => {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0, v = max;
  const d = max - min;
  s = max === 0 ? 0 : d / max;

  if (max !== min) {
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      case b: h = (r - g) / d + 4; break;
    }
    h /= 6;
  }
  return { h: h * 360, s: s * 100, v: v * 100 };
};

export const hsvToRgb = (h: number, s: number, v: number) => {
  h /= 360; s /= 100; v /= 100;
  let r = 0, g = 0, b = 0;
  const i = Math.floor(h * 6);
  const f = h * 6 - i;
  const p = v * (1 - s);
  const q = v * (1 - f * s);
  const t = v * (1 - (1 - f) * s);
  switch (i % 6) {
    case 0: r = v; g = t; b = p; break;
    case 1: r = q; g = v; b = p; break;
    case 2: r = p; g = v; b = t; break;
    case 3: r = p; g = q; b = v; break;
    case 4: r = t; g = p; b = v; break;
    case 5: r = v; g = p; b = q; break;
  }
  return { r: r * 255, g: g * 255, b: b * 255 };
};

/** Normalise a hue (degrees) into [0,360). */
export const wrapHue = (h: number): number => ((h % 360) + 360) % 360;

export const lerpRGB = (c1: {r:number, g:number, b:number}, c2: {r:number, g:number, b:number}, t: number) => {
  return {
    r: c1.r + (c2.r - c1.r) * t,
    g: c1.g + (c2.g - c1.g) * t,
    b: c1.b + (c2.b - c1.b) * t
  };
};

// --- HSV interpolation (shortest hue path) ---
export const lerpHSV = (c1: {r:number, g:number, b:number}, c2: {r:number, g:number, b:number}, t: number): {r:number, g:number, b:number} => {
    const hsv1 = rgbToHsv(c1);
    const hsv2 = rgbToHsv(c2);
    let dh = hsv2.h - hsv1.h;
    if (dh > 180) dh -= 360;
    if (dh < -180) dh += 360;
    const h = wrapHue(hsv1.h + dh * t);
    const s = hsv1.s + (hsv2.s - hsv1.s) * t;
    const v = hsv1.v + (hsv2.v - hsv1.v) * t;
    return hsvToRgb(h, s, v);
};

// --- HSV interpolation (longest / far hue path) ---
export const lerpHSVFar = (c1: {r:number, g:number, b:number}, c2: {r:number, g:number, b:number}, t: number): {r:number, g:number, b:number} => {
    const hsv1 = rgbToHsv(c1);
    const hsv2 = rgbToHsv(c2);
    let dh = hsv2.h - hsv1.h;
    // Take the LONG way around
    if (dh >= 0 && dh <= 180) dh -= 360;
    if (dh < 0 && dh >= -180) dh += 360;
    const h = wrapHue(hsv1.h + dh * t);
    const s = hsv1.s + (hsv2.s - hsv1.s) * t;
    const v = hsv1.v + (hsv2.v - hsv1.v) * t;
    return hsvToRgb(h, s, v);
};

// --- Oklab color space ---
// sRGB [0-255] -> linear [0-1]
const srgbToLinear01 = (c: number) => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
};

// linear [0-1] -> sRGB [0-255]
const linear01ToSrgb = (c: number) => {
    const v = Math.max(0, Math.min(1, c));
    return (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055) * 255;
};

const rgbToOklab = (c: {r:number, g:number, b:number}): {L:number, a:number, b:number} => {
    const lr = srgbToLinear01(c.r), lg = srgbToLinear01(c.g), lb = srgbToLinear01(c.b);
    const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
    const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
    const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
    return {
        L: 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
        a: 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
        b: 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s
    };
};

const oklabToRgb = (lab: {L:number, a:number, b:number}): {r:number, g:number, b:number} => {
    const l = lab.L + 0.3963377774 * lab.a + 0.2158037573 * lab.b;
    const m = lab.L - 0.1055613458 * lab.a - 0.0638541728 * lab.b;
    const s = lab.L - 0.0894841775 * lab.a - 1.2914855480 * lab.b;
    const l3 = l * l * l, m3 = m * m * m, s3 = s * s * s;
    return {
        r: linear01ToSrgb(+4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3),
        g: linear01ToSrgb(-1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3),
        b: linear01ToSrgb(-0.0041960863 * l3 - 0.7034186147 * m3 + 1.7076147010 * s3)
    };
};

/** Linear-light triple for an Oklab colour, BEFORE clamping — the gamut test below
 *  needs to see the overflow that `linear01ToSrgb` would otherwise clip away. */
const oklabToLinearTriple = (lab: {L:number, a:number, b:number}): [number, number, number] => {
    const l = lab.L + 0.3963377774 * lab.a + 0.2158037573 * lab.b;
    const m = lab.L - 0.1055613458 * lab.a - 0.0638541728 * lab.b;
    const s = lab.L - 0.0894841775 * lab.a - 1.2914855480 * lab.b;
    const l3 = l * l * l, m3 = m * m * m, s3 = s * s * s;
    return [
        +4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3,
        -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3,
        -0.0041960863 * l3 - 0.7034186147 * m3 + 1.7076147010 * s3,
    ];
};

const oklabInGamut = (lab: {L:number, a:number, b:number}): boolean =>
    oklabToLinearTriple(lab).every((v) => v >= -1e-4 && v <= 1 + 1e-4);

/**
 * Gamut-safe Oklab → sRGB: when the colour overflows sRGB, walk CHROMA down at
 * constant L and h until it fits (binary search), instead of clamping each linear
 * channel independently.
 *
 * Why this matters, measured 2026-09-10: `oklabToRgb`'s per-channel clamp shifts HUE,
 * and a chroma-preserving polar blend deliberately bows OUT of gamut, so it hit that
 * clamp constantly. #0000FF→#FFFF00 at t=0.25 came out #008DF8 (blue-cyan) where the
 * correct hue-preserving answer is #0087AC (teal) — 25.8° of hue drift, and up to
 * 25° across the other pairs tested. The polar path exists to protect hue; clamping
 * was destroying exactly what it protects.
 *
 * @invariant oklabToRgbGamut never shifts hue by more than 1° for any in-range Oklab
 *   input — proven by: `npm run test:palette-blendspaces`
 *   ("gamut mapping preserves hue within 1 degree").
 * @see palette/core/oklab.ts (oklabToRgbSafe — the same Ottosson chroma-clip, kept
 *   separate because that copy serves the generator/stop-fitter, not the sampler)
 */
const oklabToRgbGamut = (lab: {L:number, a:number, b:number}): {r:number, g:number, b:number} => {
    if (oklabInGamut(lab)) return oklabToRgb(lab);
    const L = lab.L;
    const C = Math.sqrt(lab.a * lab.a + lab.b * lab.b);
    const h = Math.atan2(lab.b, lab.a);
    let lo = 0, hi = C;
    for (let i = 0; i < 24; i++) {
        const mid = (lo + hi) / 2;
        if (oklabInGamut({ L, a: mid * Math.cos(h), b: mid * Math.sin(h) })) lo = mid; else hi = mid;
    }
    return oklabToRgb({ L, a: lo * Math.cos(h), b: lo * Math.sin(h) });
};

/**
 * Shared polar (LCh-style) interpolation for any Lab-like space: lerp L and chroma,
 * take the SHORT hue arc.
 *
 * NEAR GREY, the polar path FADES into the rectangular one over `hueFade` of chroma
 * rather than branching. Hue is genuinely undefined on the achromatic axis, so every
 * hard rule here just relocates the cliff:
 *   - the old `chroma < 0.005` branch put it at 0.005, where #827E7E and #847C7C —
 *     indistinguishable greys — blended to #BFA765 and #D7996F against the same target;
 *   - CSS Color 4's bare "powerless hue" rule puts it at exactly 0, where #808080 and
 *     #817F7F still differ by 24/255 (measured 2026-09-10), because one step off grey has a
 *     numerically real but meaningless hue that swings the whole arc.
 * Smoothstepping the two paths together removes it outright, and costs one extra lerp
 * only for colours within `hueFade` of grey.
 *
 * @invariant No blend cliff anywhere on the achromatic approach: a 1/255 change to a
 *   near-grey stop moves its whole ramp by under 6/255 — proven by:
 *   `npm run test:palette-blendspaces` ("no chroma cliff across a near-grey sweep").
 */
const HUE_FADE = 0.02;   // Oklab chroma below which an endpoint's hue is untrustworthy

const lerpPolarLab = <T extends {L:number, a:number, b:number}>(
    A: T,
    B: T,
    t: number,
    toRgb: (lab: {L:number, a:number, b:number}) => {r:number, g:number, b:number},
    hueFade: number = HUE_FADE,
): {r:number, g:number, b:number} => {
    const ca = Math.sqrt(A.a * A.a + A.b * A.b);
    const cb = Math.sqrt(B.a * B.a + B.b * B.b);
    const L = A.L + (B.L - A.L) * t;

    // The rectangular path, which is what the polar path must decay INTO near grey.
    const ra = A.a + (B.a - A.a) * t;
    const rb = A.b + (B.b - A.b) * t;

    // How much to trust the hues: a colour one 8-bit step off grey has a numerically
    // real but meaningless hue, and honouring it swings the whole arc. Fade rather than
    // branch — a hard `if (chroma < X)` just moves the cliff to X, which is exactly what
    // the old `< 0.005` branch did and what a naive powerless-hue rule still does at 0.
    const w = Math.min(ca, cb) / hueFade;
    const trust = w >= 1 ? 1 : w * w * (3 - 2 * w);   // smoothstep
    if (trust <= 0) return toRgb({ L, a: ra, b: rb });

    let h1 = Math.atan2(A.b, A.a);
    let h2 = Math.atan2(B.b, B.a);
    // powerless hue: a truly achromatic endpoint has no hue, so it borrows the other's
    if (ca < 1e-9) h1 = h2;
    if (cb < 1e-9) h2 = h1;
    let dh = h2 - h1;
    if (dh > Math.PI) dh -= 2 * Math.PI;
    if (dh < -Math.PI) dh += 2 * Math.PI;
    const h = h1 + dh * t;
    const c = ca + (cb - ca) * t;
    const pa = c * Math.cos(h);
    const pb = c * Math.sin(h);

    if (trust >= 1) return toRgb({ L, a: pa, b: pb });
    return toRgb({ L, a: ra + (pa - ra) * trust, b: rb + (pb - rb) * trust });
};

/** POLAR Oklab (OkLCh) — chroma-preserving, short hue arc. This is the `oklab` wire
 *  value and the mode labelled "OkLCh" in the pickers. @see types/graphics.ts */
export const lerpOklab = (c1: {r:number, g:number, b:number}, c2: {r:number, g:number, b:number}, t: number): {r:number, g:number, b:number} =>
    lerpPolarLab(rgbToOklab(c1), rgbToOklab(c2), t, oklabToRgbGamut);

/**
 * RECTANGULAR Oklab — the perceptual straight line, and the centre of the picker's
 * pigment↔tint axis. It passes through lower chroma than the polar mode: that is the
 * point, not a defect.
 *
 * "Straight" holds EXACTLY while the line stays inside sRGB; where it leaves (e.g.
 * #3300CC→#00CC33) `oklabToRgbGamut` pulls the midpoint back and the path bows by
 * ~0.004 in Oklab a/b. That is gamut mapping doing its job, not interpolation drift.
 *
 * @invariant Zero hue and lightness bow at the midpoint for any pair whose straight
 *   line is in gamut — proven by: `npm run test:palette-blendspaces`
 *   ("rectangular Oklab is exactly the straight line where it fits in sRGB").
 *
 * This is the `oklab-rect` wire value, labelled "Oklab". @see types/graphics.ts
 */
export const lerpOklabRect = (c1: {r:number, g:number, b:number}, c2: {r:number, g:number, b:number}, t: number): {r:number, g:number, b:number} => {
    const A = rgbToOklab(c1), B = rgbToOklab(c2);
    return oklabToRgbGamut({ L: A.L + (B.L - A.L) * t, a: A.a + (B.a - A.a) * t, b: A.b + (B.b - A.b) * t });
};

// --- CIE L*a*b* (D65, 2°) ---
// Deliberately NOT Oklab: CIE Lab's hue circle is wound differently, so its short arc
// takes a route no other mode offers (blue→yellow goes via magenta/red, not green).
const CIE_M  = [[0.4124564, 0.3575761, 0.1804375], [0.2126729, 0.7151522, 0.0721750], [0.0193339, 0.1191920, 0.9503041]];
const CIE_MI = [[3.2404542, -1.5371385, -0.4985314], [-0.9692660, 1.8760108, 0.0415560], [0.0556434, -0.2040259, 1.0572252]];
const CIE_WN = [0.95047, 1.0, 1.08883];
const cieF    = (t: number) => (t > 216 / 24389 ? Math.cbrt(t) : (841 / 108) * t + 4 / 29);
const cieFInv = (t: number) => (t > 6 / 29 ? t * t * t : (108 / 841) * (t - 4 / 29));

/** sRGB (0-255) → CIE L*a*b* (D65). Exported for `palette/core/curveSpaces.ts`, which
 *  offers CIE LCh as a curve-editing space — one implementation, not two. */
export const rgbToCieLab = (c: {r:number, g:number, b:number}): {L:number, a:number, b:number} => {
    const v = [srgbToLinear01(c.r), srgbToLinear01(c.g), srgbToLinear01(c.b)];
    const f = CIE_M.map((row) => row[0] * v[0] + row[1] * v[1] + row[2] * v[2]).map((x, i) => cieF(x / CIE_WN[i]));
    return { L: 116 * f[1] - 16, a: 500 * (f[0] - f[1]), b: 200 * (f[1] - f[2]) };
};

/** CIE L*a*b* → sRGB (0-255, unclamped). Exported alongside {@link rgbToCieLab}. */
export const cieLabToRgb = (lab: {L:number, a:number, b:number}): {r:number, g:number, b:number} => {
    const fy = (lab.L + 16) / 116, fx = fy + lab.a / 500, fz = fy - lab.b / 200;
    const xyz = [cieFInv(fx) * CIE_WN[0], cieFInv(fy) * CIE_WN[1], cieFInv(fz) * CIE_WN[2]];
    const v = CIE_MI.map((row) => row[0] * xyz[0] + row[1] * xyz[1] + row[2] * xyz[2]);
    return { r: linear01ToSrgb(v[0]), g: linear01ToSrgb(v[1]), b: linear01ToSrgb(v[2]) };
};

/**
 * POLAR CIE L*C*h — short hue arc on CIE Lab's differently-wound hue circle, which is
 * why blue→yellow routes via magenta/red here and via green/teal in OkLCh.
 *
 * The hue-fade threshold is passed EXPLICITLY because CIE Lab's chroma is on a wholly
 * different scale from Oklab's: sRGB tops out near C=133 here and near C=0.37 there, a
 * factor of ~360. Reusing Oklab's 0.02 would make the fade fire only for colours ~360x
 * closer to grey than intended, i.e. never.
 */
export const lerpCieLch = (c1: {r:number, g:number, b:number}, c2: {r:number, g:number, b:number}, t: number): {r:number, g:number, b:number} =>
    lerpPolarLab(rgbToCieLab(c1), rgbToCieLab(c2), t, cieLabToRgb, 7);

/**
 * Kubelka–Munk pigment mixing via spectral.js (MIT, Ronald van Wijnen) — the only mode
 * here that models absorption and scattering rather than interpolating coordinates, so
 * blue and yellow reach green and complements go to genuine mud.
 *
 * PERF: building a spectral `Color` derives a 38-band reflectance spectrum, which is
 * far more expensive than the mix itself. Memoising Colors on packed RGB takes a
 * 256-texel segment from 0.94 ms to 0.30 ms of mixing (measured 2026-09-10); the hex
 * round-trip through `toString` — which runs spectral's own gamut map — is the rest of
 * the ~1.2 ms total. Nothing pays this unless a gradient actually selects `spectral`.
 *
 * @invariant Memoising Colors never changes the result — proven by:
 *   `npm run test:palette-blendspaces` ("spectral memo matches a cold Color").
 */
const spectralColors = new Map<number, InstanceType<typeof Spectral.Color>>();
const spectralColor = (c: {r:number, g:number, b:number}) => {
    const key = (Math.round(c.r) << 16) | (Math.round(c.g) << 8) | Math.round(c.b);
    let col = spectralColors.get(key);
    if (!col) {
        // The Map is keyed on a 24-bit int, so it is bounded at 16.7M entries in theory
        // and at "distinct stop colours the user has touched" in practice.
        col = new Spectral.Color(rgbToHex(c));
        spectralColors.set(key, col);
    }
    return col;
};

export const lerpSpectral = (c1: {r:number, g:number, b:number}, c2: {r:number, g:number, b:number}, t: number): {r:number, g:number, b:number} => {
    if (t <= 0) return c1;
    if (t >= 1) return c2;
    const mixed = Spectral.mix([spectralColor(c1), 1 - t], [spectralColor(c2), t]);
    return hexToRgb(mixed.toString()) ?? lerpRGB(c1, c2, t);
};

/**
 * The blend spaces a chooser offers, in the order they are shown.
 *
 * ORDER IS MEANINGFUL and measured (2026-09-10), not alphabetical or historical. It runs
 * from pigment to tint by how a mode's midpoint departs from the perceptual straight
 * line — chroma relative to a straight lerp, and lightness:
 *
 *   spectral  0.45 chroma, -9.01 lightness   pigment: darker and duller
 *   rgb       0.45 chroma, -5.94 lightness
 *   oklab-rect 0.45 chroma, 0.00 lightness   the straight line itself, zero bow
 *   oklab     0.86 chroma, +0.00 lightness   (POLAR OkLCh)
 *   cielch    0.97 chroma, +0.78 lightness
 *   hsv       1.22 chroma, +9.15 lightness   tint: lighter and more saturated
 *
 * @see docs/adr/0113-blend-spaces-pigment-to-tint.md
 *
 * `hsv-far` is absent on purpose — retired from every chooser (owner, 2026-09-08) while
 * the renderer still honours it. A chooser showing the ACTIVE mode must therefore handle
 * a value that is not in this list.
 *
 * @invariant Every non-retired member of BlendColorSpace appears here exactly once —
 *   proven by: `npm run test:palette-blendspaces` ("the chooser order covers every
 *   non-retired blend space exactly once").
 */
export const BLEND_SPACE_ORDER: BlendColorSpace[] = ['spectral', 'rgb', 'oklab-rect', 'oklab', 'cielch', 'hsv'];

/** Chooser labels. NAMES ONLY — no "(perceptual)" / "(standard)" / "(short path)"
 *  descriptors (owner, 2026-09-10): the hover preview shows what a mode does, and a
 *  one-word claim next to it is both redundant and easy to argue with. Note `oklab`
 *  reads "OkLCh" and `oklab-rect` reads "Oklab"; @see types/graphics.ts for why the
 *  keys cannot be renamed to match. */
export const BLEND_SPACE_LABEL: Record<BlendColorSpace, string> = {
    spectral: 'Spectral',
    rgb: 'RGB',
    'oklab-rect': 'Oklab',
    oklab: 'OkLCh',
    cielch: 'CIE LCh',
    hsv: 'HSV',
    'hsv-far': 'HSV Far',
};

/** Dispatch color interpolation based on blend space */
export const blendLerp = (c1: {r:number, g:number, b:number}, c2: {r:number, g:number, b:number}, t: number, space: BlendColorSpace): {r:number, g:number, b:number} => {
    switch (space) {
        case 'spectral':   return lerpSpectral(c1, c2, t);
        case 'oklab-rect': return lerpOklabRect(c1, c2, t);
        case 'oklab':      return lerpOklab(c1, c2, t);   // POLAR OkLCh — see types/graphics.ts
        case 'cielch':     return lerpCieLch(c1, c2, t);
        case 'hsv':        return lerpHSV(c1, c2, t);
        case 'hsv-far':    return lerpHSVFar(c1, c2, t);
        default:           return lerpRGB(c1, c2, t);
    }
};

// Bias Helper: Maps t [0,1] such that input 'bias' maps to 0.5 output
const applyBias = (t: number, bias: number) => {
    if (Math.abs(bias - 0.5) < 0.001) return t;
    const safeBias = Math.max(0.001, Math.min(0.999, bias));
    const k = Math.log(0.5) / Math.log(safeBias);
    return Math.pow(t, k);
};

/** A gradient as a CSS `linear-gradient` for a preview. `angle` is the CSS direction: the
 *  default '90deg' runs position 0 to 1 left to right, '0deg' bottom to top. */
export const getGradientCssString = (input: GradientStop[] | GradientConfig | undefined, viewGamma: number = 1.0, angle: string = '90deg'): string => {
  let stops: GradientStop[];
  let blend: BlendColorSpace = 'rgb';

  if (!input) return `linear-gradient(${angle}, #000 0%, #fff 100%)`;

  // A RAMP gradient (ADR-0122): one CSS stop per texel. 256 is inside the ~384-stop budget the
  // note below sets for the Firefox compositor, and it is the only faithful preview — any
  // subsample aliases a dense ramp (a period-2 zebra sampled at 33 points reads as solid).
  if (!Array.isArray(input) && Array.isArray(input.stops) && input.stops.length === 0) {
    const bytes = decodeRampBytes(input.ramp);
    if (bytes) {
      const parts: string[] = new Array(RAMP_TEXELS);
      for (let i = 0; i < RAMP_TEXELS; i++) {
        const pos = Math.max(0, Math.min(1, Math.pow(i / (RAMP_TEXELS - 1), 1.0 / viewGamma))) * 100;
        parts[i] = `${rgbToHex(bytes[i * 3], bytes[i * 3 + 1], bytes[i * 3 + 2])} ${pos.toFixed(2)}%`;
      }
      return `linear-gradient(${angle}, ${parts.join(', ')})`;
    }
  }

  if (Array.isArray(input)) {
      stops = input;
  } else if (input && Array.isArray((input as GradientConfig).stops)) {
      stops = (input as GradientConfig).stops;
      blend = (input as GradientConfig).blendSpace || 'oklab';
  } else {
      // Fallback for malformed data
      return `linear-gradient(${angle}, #000 0%, #fff 100%)`;
  }

  if (!stops || stops.length === 0) return `linear-gradient(${angle}, #000 0%, #fff 100%)`;

  let sorted = [...stops].sort((a, b) => a.position - b.position);
  // Decimate an absurdly dense gradient before building the preview string — even
  // emitting one CSS stop per source stop would blow the budget below for a
  // thousands-of-stops gradient. The preview is an approximation (the real render
  // samples a 256-texel texture), so an evenly-spaced subset is visually identical.
  if (sorted.length > 256) {
    const n = sorted.length;
    sorted = Array.from({ length: 256 }, (_, i) => sorted[Math.round((i * (n - 1)) / 255)]);
  }
  const needsSampling = blend !== 'rgb';
  // Bound the total CSS stop count. This builds a `linear-gradient(...)` string used
  // as a backgroundImage for the histogram PREVIEW (the real render uses a 256-texel
  // texture). A non-RGB blend samples SAMPLES intermediate colours PER SEGMENT, so a
  // dense gradient (e.g. 152 stops) emitted ~1800 stops — and Firefox's WebRender
  // rasterises that onto a transformed, semi-transparent compositing layer, which
  // exhausts and CRASHES the GPU process (Coloring layer 1 mounts this histogram;
  // the env/sky gradient has no histogram, so it never crashed). A dense gradient's
  // segments are already tiny, so coarser sampling there is visually identical —
  // scale samples-per-segment down as the stop count grows. @see components/Histogram.tsx
  const MAX_SAMPLES = 12;
  const samplesPerSegment = Math.max(1, Math.min(MAX_SAMPLES, Math.floor(384 / Math.max(1, sorted.length - 1))));
  const parts: string[] = [];

  for (let i = 0; i < sorted.length; i++) {
      const s = sorted[i];

      let pos = Math.pow(s.position, 1.0 / viewGamma);
      pos = Math.max(0, Math.min(1, pos)) * 100;

      parts.push(`${s.color} ${pos.toFixed(2)}%`);

      if (i < sorted.length - 1) {
          const next = sorted[i + 1];
          const segmentBias = s.bias ?? 0.5;
          const interpolation = s.interpolation || 'linear';

          if (interpolation === 'step') {
               let nextPos = Math.pow(next.position, 1.0 / viewGamma);
               nextPos = Math.max(0, Math.min(1, nextPos)) * 100;
               parts.push(`${s.color} ${nextPos.toFixed(2)}%`);
               parts.push(`${next.color} ${nextPos.toFixed(2)}%`);
          }
          else if (needsSampling) {
              // Non-RGB blend: approximate by sampling intermediate colors. The
              // sample count is bounded by stop density (samplesPerSegment) so the
              // whole string stays small enough not to crash the GPU compositor.
              const c1 = hexToRgb(s.color) || {r:0,g:0,b:0};
              const c2 = hexToRgb(next.color) || {r:0,g:0,b:0};
              const SAMPLES = samplesPerSegment;
              for (let j = 1; j < SAMPLES; j++) {
                  let t = j / SAMPLES;
                  if (Math.abs(segmentBias - 0.5) > 0.001) t = applyBias(t, segmentBias);
                  if (interpolation === 'smooth' || interpolation === 'cubic') t = t * t * (3 - 2 * t);
                  const midColor = blendLerp(c1, c2, t, blend);
                  const midPos = s.position + (next.position - s.position) * (j / SAMPLES);
                  let viewMidPos = Math.pow(midPos, 1.0 / viewGamma) * 100;
                  viewMidPos = Math.max(0, Math.min(100, viewMidPos));
                  parts.push(`${rgbToHex(midColor)} ${viewMidPos.toFixed(2)}%`);
              }
          }
          else {
              if (Math.abs(segmentBias - 0.5) > 0.001) {
                  const absHintPos = s.position + (next.position - s.position) * segmentBias;
                  let viewHintPos = Math.pow(absHintPos, 1.0 / viewGamma) * 100;
                  viewHintPos = Math.max(0, Math.min(100, viewHintPos));
                  parts.push(`${viewHintPos.toFixed(2)}%`);
              }
          }
      }
  }

  return `linear-gradient(${angle}, ${parts.join(', ')})`;
};

const sRGBToLinear = (c: number) => srgbToLinear01(c) * 255.0;

const inverseACES = (c: number) => {
    const y = c / 255.0;
    if (y >= 0.99) return 255.0;
    const x = (Math.sqrt(-10127*y*y + 13702*y + 9) + 59*y - 3) / (502 - 486*y);
    return Math.max(0, x) * 255.0;
};

/**
 * Sample a PRE-SORTED stop list at a single position — the per-texel core that
 * `renderStopsToRamp` / `generateGradientTextureBuffer` loop over. The ramp renderer and
 * the single-position `sampleStops` share ONE code path through it and stay byte-identical
 * by construction. Honours bias + step/smooth/cubic easing + the colorSpace output
 * transform.
 *
 * Exported as `sampleSortedStops` for the two callers that already hold a sorted list and
 * sample it MANY times — the 1536-px strip preview in `AdvancedGradientEditor` and
 * `stopFit`'s `segmentError`. Both used to go through `sampleStops`, which copies and sorts
 * the list on every call: at 1536 px × ~40 stops that is 61k element copies and ~330k
 * comparisons a frame, all of it re-deriving an order the caller had already established
 * (measured 2026-09-11 profiling an Adjust drag). Sampling in a loop through `sampleStops`
 * is the mistake this export exists to prevent.
 *
 * The contract the name states: `sorted` MUST be ascending by `position`. Unsorted input
 * does not throw, it samples wrong — so sort at the seam, once, and pass it in.
 *
 * @see docs/adr/0117-one-sort-per-render-not-one-per-texel.md
 */
const sampleSorted = (
  sorted: GradientStop[],
  pos: number,
  blendSpace: BlendColorSpace,
  colorSpace: ColorSpaceMode,
): RGB => {
  let raw: RGB = { r: 0, g: 0, b: 0 };

  // An EMPTY list is a real state at this seam — a gradient mid-construction, a fit called
  // before its stops exist — and it used to be caught one level up in `sampleStops`. Now
  // that this function is exported the guard has to live here, or the first exported caller
  // reads `sorted[0].position` off undefined (it did, 2026-09-11). Same greyscale ramp
  // `sampleStops` always returned, so the two stay byte-identical.
  if (!sorted || sorted.length === 0) {
    const v = Math.floor(Math.max(0, Math.min(1, pos)) * 255);
    return { r: v, g: v, b: v };
  }

  if (pos <= sorted[0].position) {
    raw = hexToRgb(sorted[0].color) || { r: 0, g: 0, b: 0 };
  } else if (pos >= sorted[sorted.length - 1].position) {
    raw = hexToRgb(sorted[sorted.length - 1].color) || { r: 0, g: 0, b: 0 };
  } else {
    for (let i = 0; i < sorted.length - 1; i++) {
      if (pos >= sorted[i].position && pos <= sorted[i + 1].position) {
        const s1 = sorted[i];
        const s2 = sorted[i + 1];
        let t = (pos - s1.position) / (s2.position - s1.position);
        const bias = s1.bias ?? 0.5;
        if (Math.abs(bias - 0.5) > 0.001) t = applyBias(t, bias);
        const mode = s1.interpolation || 'linear';
        if (mode === 'step') {
          // Hold left color for full segment — switch happens at boundary.
          t = 0.0;
        } else if (mode === 'smooth' || mode === 'cubic') {
          t = t * t * (3 - 2 * t);
        }
        const c1 = hexToRgb(s1.color) || { r: 0, g: 0, b: 0 };
        const c2 = hexToRgb(s2.color) || { r: 0, g: 0, b: 0 };
        raw = blendLerp(c1, c2, t, blendSpace);
        break;
      }
    }
  }

  if (colorSpace === 'linear') return { r: sRGBToLinear(raw.r), g: sRGBToLinear(raw.g), b: sRGBToLinear(raw.b) };
  if (colorSpace === 'aces_inverse') return { r: inverseACES(raw.r), g: inverseACES(raw.g), b: inverseACES(raw.b) };
  return raw;
};

/** The per-texel sampler, for callers that already hold an ascending-by-position list and
 *  sample it many times. See `sampleSorted` above for why looping `sampleStops` is wrong. */
export const sampleSortedStops = sampleSorted;

/**
 * @assumption The CANONICAL single-position gradient sampler (engine-core). It is
 * the per-texel function `renderStopsToRamp` loops over — sampling at `i/255`
 * for `i in [0,256)` reproduces the ramp byte-for-byte. Bias + step/smooth/cubic
 * aware, so a colour read from here matches the baked ramp exactly (this fixes the
 * latent drift in AdvancedGradientEditor's old `getInterpolatedColor`, which omitted
 * bias/smooth). Pure: no DOM, no THREE. Returns un-truncated 0–255 floats.
 *
 * For a SINGLE read (eyedropper, new-knot colour). To fill a ramp do NOT loop this —
 * it sorts on every call; use `renderStopsToRamp`, which sorts once.
 * @see palette/core/gmtGradient.ts (re-exports this; the byte-exact mirror was collapsed)
 */
export const sampleStops = (
  stops: GradientStop[],
  pos: number,
  blendSpace: BlendColorSpace = 'oklab',
  colorSpace: ColorSpaceMode = 'srgb',
): RGB => {
  if (!stops || stops.length === 0) {
    const v = Math.floor(Math.max(0, Math.min(1, pos)) * 255); // public API: clamp pos so an out-of-range read can't overflow a channel
    return { r: v, g: v, b: v };
  }
  const sorted = [...stops].sort((a, b) => a.position - b.position);
  return sampleSorted(sorted, pos, blendSpace, colorSpace);
};

/**
 * Render stops to a 256-step colour ramp (RGB floats, pre-truncation). Engine
 * canonical — `palette/core/gmtGradient.ts` re-exports this. Use
 * `renderStopsToBuffer` for the byte-exact RGBA Uint8Array.
 */
export const renderStopsToRamp = (
  stops: GradientStop[],
  blendSpace: BlendColorSpace = 'oklab',
  colorSpace: ColorSpaceMode = 'srgb',
): RGB[] => {
  const width = 256;
  const out: RGB[] = new Array(width);
  if (!stops || stops.length === 0) {
    for (let i = 0; i < width; i++) {
      const v = Math.floor((i / 255) * 255);
      out[i] = { r: v, g: v, b: v };
    }
    return out;
  }
  const sorted = [...stops].sort((a, b) => a.position - b.position);
  for (let i = 0; i < width; i++) out[i] = sampleSorted(sorted, i / (width - 1), blendSpace, colorSpace);
  return out;
};

/** Byte-exact RGBA Uint8Array (256×1). Float→Uint8 truncation matches GMT's renderer. */
export const renderStopsToBuffer = (
  stops: GradientStop[],
  blendSpace: BlendColorSpace = 'oklab',
  colorSpace: ColorSpaceMode = 'srgb',
): Uint8Array => {
  const ramp = renderStopsToRamp(stops, blendSpace, colorSpace);
  const data = new Uint8Array(256 * 4);
  for (let i = 0; i < 256; i++) {
    data[i * 4] = ramp[i].r; // float→Uint8 truncation matches GMT
    data[i * 4 + 1] = ramp[i].g;
    data[i * 4 + 2] = ramp[i].b;
    data[i * 4 + 3] = 255;
  }
  return data;
};

/** The colorSpace output transform applied to one sRGB texel — the same one `sampleSorted`
 *  applies to a stop sample, so a ramp gradient and its 256-stop equivalent bake identically. */
const applyColorSpace = (r: number, g: number, b: number, colorSpace: ColorSpaceMode): RGB => {
  if (colorSpace === 'linear') return { r: sRGBToLinear(r), g: sRGBToLinear(g), b: sRGBToLinear(b) };
  if (colorSpace === 'aces_inverse') return { r: inverseACES(r), g: inverseACES(g), b: inverseACES(b) };
  return { r, g, b };
};

/**
 * THE gradient reader (ADR-0122). A 256-step ramp (RGB floats, pre-truncation) for either form:
 * a stop gradient renders its stops; a RAMP gradient (`stops: []` + `ramp`) decodes its texels.
 * Stops win when both are present. `colorSpace` overrides the config's own — pass `'srgb'` for
 * a DISPLAY ramp (previews, exports, the palette pipeline), leave it out for what the texture
 * bakes. A bare legacy `GradientStop[]` is accepted (oklab blend, as the engine always read it).
 * Anything malformed, or a config with neither stops nor a valid ramp, gets the greyscale ramp
 * `renderStopsToRamp([])` has always returned.
 */
export const renderGradientToRamp = (
  input: GradientStop[] | GradientConfig | undefined | null,
  colorSpace?: ColorSpaceMode,
): RGB[] => {
  if (Array.isArray(input)) return renderStopsToRamp(input, 'oklab', colorSpace ?? 'srgb');
  if (!input || !Array.isArray(input.stops)) return renderStopsToRamp([], 'oklab', 'srgb');
  const cs = colorSpace ?? input.colorSpace ?? 'srgb';
  if (input.stops.length > 0) return renderStopsToRamp(input.stops, input.blendSpace || 'oklab', cs);
  const bytes = decodeRampBytes(input.ramp);
  if (!bytes) return renderStopsToRamp([], 'oklab', 'srgb');
  const out: RGB[] = new Array(RAMP_TEXELS);
  for (let i = 0; i < RAMP_TEXELS; i++) out[i] = applyColorSpace(bytes[i * 3], bytes[i * 3 + 1], bytes[i * 3 + 2], cs);
  return out;
};

/** A display (sRGB) ramp of either gradient form — what previews, exports and the palette read. */
export const gradientDisplayRamp = (input: GradientStop[] | GradientConfig | undefined | null): RGB[] =>
  renderGradientToRamp(input, 'srgb');

/**
 * Generates a Uint8Array representing the gradient 256×1. Polymorphic: accepts a
 * legacy `GradientStop[]` or a `GradientConfig` of either form (ADR-0122). Every render path
 * in every app bakes its gradient texture here, so this is the one seam that has to know about
 * ramps — a stop gradient goes through the canonical `renderStopsToBuffer`, a ramp gradient
 * copies its texels (through the colorSpace transform) with no per-texel stop sampling at all.
 */
/** A gradient's brightness as picked, 0 to 1 in 256 steps, for a reader that uses it as a number (GMT's Gradient
 *  Maps). From the ramp and not from the texture's bytes: with Output Mode Linear those hold the dark end
 *  in jumps of up to 5% (one byte of linear light). */
export const gradientBrightness = (input: GradientStop[] | GradientConfig): Float32Array =>
  Float32Array.from(renderGradientToRamp(input, 'srgb'), (c) => (0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b) / 255);

export const generateGradientTextureBuffer = (input: GradientStop[] | GradientConfig): Uint8Array => {
  if (Array.isArray(input)) return renderStopsToBuffer(input, 'oklab', 'srgb');
  if (!input || !Array.isArray(input.stops)) return new Uint8Array(256 * 4); // malformed input → transparent buffer (unchanged)

  const colorSpace: ColorSpaceMode = input.colorSpace || 'srgb';
  if (input.stops.length === 0) {
    const bytes = decodeRampBytes(input.ramp);
    if (bytes) {
      const data = new Uint8Array(RAMP_TEXELS * 4);
      for (let i = 0; i < RAMP_TEXELS; i++) {
        const c = applyColorSpace(bytes[i * 3], bytes[i * 3 + 1], bytes[i * 3 + 2], colorSpace);
        data[i * 4] = c.r; // float→Uint8 truncation, as renderStopsToBuffer
        data[i * 4 + 1] = c.g;
        data[i * 4 + 2] = c.b;
        data[i * 4 + 3] = 255;
      }
      return data;
    }
  }
  return renderStopsToBuffer(input.stops, input.blendSpace || 'oklab', colorSpace);
};

/**
 * Convert color temperature in Kelvin to RGB color.
 * Based on Tanner Helland's algorithm.
 * Valid range: 1000K - 40000K (typical usable: 1000K - 10000K)
 * @param kelvin Temperature in Kelvin
 * @returns Object with r, g, b values (0-255)
 */
export const kelvinToRgb = (kelvin: number): { r: number, g: number, b: number } => {
  // Clamp to valid range
  const temp = Math.max(1000, Math.min(40000, kelvin)) / 100;
  
  let r: number, g: number, b: number;
  
  // Calculate Red
  if (temp <= 66) {
    r = 255;
  } else {
    r = temp - 60;
    r = 329.698727446 * Math.pow(r, -0.1332047592);
    r = Math.max(0, Math.min(255, r));
  }
  
  // Calculate Green
  if (temp <= 66) {
    g = temp;
    g = 99.4708025861 * Math.log(g) - 161.1195681661;
    g = Math.max(0, Math.min(255, g));
  } else {
    g = temp - 60;
    g = 288.1221695283 * Math.pow(g, -0.0755148492);
    g = Math.max(0, Math.min(255, g));
  }
  
  // Calculate Blue
  if (temp >= 66) {
    b = 255;
  } else if (temp <= 19) {
    b = 0;
  } else {
    b = temp - 10;
    b = 138.5177312231 * Math.log(b) - 305.0447927307;
    b = Math.max(0, Math.min(255, b));
  }
  
  return { r: Math.round(r), g: Math.round(g), b: Math.round(b) };
};

/**
 * Convert Kelvin temperature to hex color string
 * @param kelvin Temperature in Kelvin
 * @returns Hex color string (e.g., "#FFCC99")
 */
export const kelvinToHex = (kelvin: number): string => {
  const { r, g, b } = kelvinToRgb(kelvin);
  return rgbToHex(r, g, b);
};

/**
 * Preset color temperatures for UI convenience
 */
/**
 * TINT: the second axis of a light's colour, green to magenta, which a temperature alone
 * cannot express — the same pairing a camera's white balance uses (Kelvin plus tint). `t`
 * runs -100 (green) to +100 (magenta). Done as a trade between the green channel and the
 * red/blue pair, which is what that axis physically is; it stays in gamut by clamping.
 */
export const applyTint = (hex: string, t: number): string => {
  const rgb = hexToRgb(hex);
  if (!rgb || !t) return hex.toUpperCase();
  const k = Math.max(-100, Math.min(100, t)) / 100;
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return rgbToHex({
    r: clamp(rgb.r * (1 + k * 0.18)),
    g: clamp(rgb.g * (1 - k * 0.18)),
    b: clamp(rgb.b * (1 + k * 0.18)),
  });
};

/**
 * Move ONE channel of a colour and leave the rest of it alone. This is what a channel slider
 * means when several things are selected at once: everyone's red drops by the same amount,
 * nobody's green or blue moves, and the differences that made you select them survive (owner,
 * 2026-09-08). RGB clamps at the ends, per colour, so one hitting the wall does not drag the
 * others; hue wraps, since it is an angle.
 */
export const nudgeChannel = (hex: string, channel: 'r' | 'g' | 'b' | 'h' | 's' | 'v', delta: number): string => {
  const rgb = hexToRgb(hex);
  if (!rgb || !delta) return hex.toUpperCase();
  const clamp = (v: number, hi: number) => Math.max(0, Math.min(hi, v));
  if (channel === 'r' || channel === 'g' || channel === 'b') {
    return rgbToHex({ ...rgb, [channel]: Math.round(clamp(rgb[channel] + delta, 255)) });
  }
  const hsv = rgbToHsv(rgb);
  const next = channel === 'h'
    ? { ...hsv, h: wrapHue(hsv.h + delta) }
    : { ...hsv, [channel]: clamp(hsv[channel] + delta, 100) };
  return rgbToHex(hsvToRgb(next.h, next.s, next.v));
};

export const COLOR_TEMPERATURE_PRESETS = [
  { label: 'Candle', value: 1900 },
  { label: 'Tungsten', value: 2700 },
  { label: 'Halogen', value: 3000 },
  { label: 'Warm White', value: 3500 },
  { label: 'Neutral', value: 5000 },
  { label: 'Daylight', value: 6500 },
  { label: 'Overcast', value: 7500 },
  { label: 'Blue Sky', value: 10000 },
] as const;

// ─────────────────────────────────────────────────────────────────────────────
// Colour core for the W10 picker upgrade (RGB + HSB only — locked, no HSL).
// HSB is the SAME model as HSV (Brightness === Value); these are honest aliases of
// the existing rgbToHsv/hsvToRgb so there is no second representation to drift.
// Harmony generators rotate hue in HSB and return hex[] (directly mountable as
// swatches / passed to onColorChange). All pure + deterministic — no DOM, no random.
// ─────────────────────────────────────────────────────────────────────────────

/** RGB(0–255) → HSB. `{ h: 0–360, s: 0–100, v: 0–100 }` (v == brightness). */
export const rgbToHsb = rgbToHsv;
/** HSB → RGB(0–255). Args `(h: 0–360, s: 0–100, b: 0–100)`. */
export const hsbToRgb = hsvToRgb;

/** Rotate a hex colour's hue by `deg` in HSB (saturation/brightness preserved). */
export const rotateHue = (hex: string, deg: number): string => {
  const rgb = hexToRgb(hex);
  if (!rgb) return hex.toUpperCase();
  const { h, s, v } = rgbToHsv(rgb);
  return rgbToHex(hsvToRgb(wrapHue(h + deg), s, v));
};

/**
 * `n` swatches centred on `base`, each `stepDeg` apart in hue. The base hue itself is
 * included only for ODD `n` (the centre swatch); for even `n` the set straddles the base.
 */
export const analogous = (base: string, n = 5, stepDeg = 30): string[] => {
  const rgb = hexToRgb(base);
  if (!rgb) return Array.from({ length: n }, () => base.toUpperCase());
  const { h, s, v } = rgbToHsv(rgb);
  const half = (n - 1) / 2;
  return Array.from({ length: n }, (_, i) => rgbToHex(hsvToRgb(wrapHue(h + (i - half) * stepDeg), s, v)));
};

/**
 * `n` swatches sharing `base`'s hue/saturation, sweeping brightness evenly 15→100.
 * (A fixed lightness ramp of the base hue — it does not re-emit the base's own value.)
 */
export const monochromatic = (base: string, n = 5): string[] => {
  const rgb = hexToRgb(base);
  if (!rgb) return [base.toUpperCase()];
  const { h, s } = rgbToHsv(rgb);
  return Array.from({ length: n }, (_, i) => {
    const t = n === 1 ? 1 : i / (n - 1);
    return rgbToHex(hsvToRgb(h, s, 15 + t * 85));
  });
};

/** `[base, opposite]` — hue + 180°. */
export const complementary = (base: string): string[] => [base.toUpperCase(), rotateHue(base, 180)];

/**
 * The colour HARMONIES a wheel can hold, as HSV handles rather than hex strings, so a wheel
 * can place them (hue = angle, saturation = radius) and a drag can re-derive them from a new
 * base. The set follows the studio convention the owner referenced (Cinema 4D's Color
 * Chooser): index 0 is always the BASE, i.e. the colour being edited.
 *
 *   free         the handles are wherever the user put them (the host stores them)
 *   mono         one hue, spread along the radius — saturation is what differs, so the
 *                handles do not stack on one point of the disc
 *   complementary  two, opposite
 *   analogous    n around the base at `stepDeg` (15° or 30°, the classic pair)
 *   split        base + the two neighbours of its complement
 *   tetrad       two analogous pairs, complementary to each other
 *   equiangular  n spread evenly round the wheel
 */
export type ColorHarmony = 'free' | 'mono' | 'complementary' | 'analogous' | 'equiangular';

export interface HsvHandle { h: number; s: number; v: number }

/** Does this harmony take a handle COUNT, and within what range? */
export const HARMONY_COUNT: Record<ColorHarmony, [number, number] | null> = {
  free: null,
  mono: [2, 8],
  complementary: [2, 4],
  analogous: [2, 8],
  equiangular: [3, 8],
};

/**
 * The ANGLE dial, where a harmony has one, as [min, max, default] in degrees. Split
 * complementary and tetrad were separate modes until the owner noticed (2026-09-08) that they
 * are one family: a complementary pair whose ends SPLIT by an amount. So Complementary now
 * takes both a count and an angle — 2 is the classic pair, 3 splits the far end (the old split
 * complementary at 30°), 4 splits both ends (the old tetrad at 60°) — and Analogous uses the
 * same dial for its step, which used to be frozen at 30°.
 */
export const HARMONY_ANGLE: Record<ColorHarmony, [number, number, number] | null> = {
  free: null,
  mono: null,
  complementary: [0, 90, 30],
  analogous: [5, 60, 30],
  equiangular: null,
};

/** The handles a harmony puts on the wheel for `base`. `s` is 0..1, `v` 0..100. */
export const harmonyHandles = (base: HsvHandle, mode: ColorHarmony, count = 5, stepDeg = 30): HsvHandle[] => {
  const at = (h: number, s = base.s, v = base.v): HsvHandle => ({ h: wrapHue(h), s: Math.max(0, Math.min(1, s)), v });
  switch (mode) {
    case 'mono': {
      // along the radius: the base keeps its own saturation, the rest fan out from it
      const n = Math.max(2, count);
      return Array.from({ length: n }, (_, i) => (i === 0 ? at(base.h) : at(base.h, (i / (n - 1)) * 0.9 + 0.08)));
    }
    case 'complementary': {
      // one family: a complementary pair, its ends split by `stepDeg`
      const n = Math.max(2, Math.min(4, count));
      if (n === 2) return [at(base.h), at(base.h + 180)];
      if (n === 3) return [at(base.h), at(base.h + 180 - stepDeg), at(base.h + 180 + stepDeg)];
      return [at(base.h), at(base.h + stepDeg), at(base.h + 180), at(base.h + 180 + stepDeg)];
    }
    case 'analogous': {
      const n = Math.max(2, count);
      const half = (n - 1) / 2;
      // the base first, then its neighbours outward, so index 0 stays the edited colour
      const rest = Array.from({ length: n }, (_, i) => (i - half) * stepDeg).filter((d) => Math.abs(d) > 1e-9);
      return [at(base.h), ...rest.map((d) => at(base.h + d))];
    }
    case 'equiangular': {
      const n = Math.max(3, count);
      return Array.from({ length: n }, (_, i) => at(base.h + (i * 360) / n));
    }
    case 'free':
    default:
      return [at(base.h)];
  }
};

/** `[base, base+150°, base+210°]` — the two neighbours of the complement. */
export const splitComplementary = (base: string): string[] => [
  base.toUpperCase(),
  rotateHue(base, 150),
  rotateHue(base, 210),
];
