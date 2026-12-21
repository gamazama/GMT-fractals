/**
 * PT Lab scenes — the one description both renderers read.
 *
 * A LAB scene is a test with a known answer: an exact sphere (lab-sphere.gmf), one
 * material, one sky and/or a sun, rendered by GMT and by Mitsuba 3 from this same
 * record (run.mts builds the GMT preset, mitsuba.py builds the Mitsuba scene). Keep
 * every field physical: linear albedo, radiance, irradiance, degrees.
 * shape 'oven' (lab-oven.gmf) is lycium's second light-oven test instead: a closed
 * room around the camera where every surface reflects a and emits a, so every pixel
 * must read a·(1 − a^N)/(1 − a) for N path-traced bounces; no Mitsuba needed.
 *
 * A HERO scene is a public gallery scene, rendered as users see it. It has no outside
 * reference; the lab measures its noise (two independent runs) and how its brightness
 * moves between lab runs.
 *
 * Skies (built once into debug/scratch/pt-lab/cache by mitsuba.py):
 *   uniform.hdr  — radiance 1.0 in every direction (the white furnace)
 *   sunsky.hdr   — Mitsuba's Hosek-Wilkie sun + sky, sun at SUN_DIR, over a grey
 *                  ground lit by that sky. Both renderers read the same file.
 */
export type V3 = [number, number, number];
/** GMT's own sky (ADR-0144): the Sky layer on, one Sun light (shape Sun, white) and a Solid ground.
 *  elevation/azimuth in degrees (azimuth 0 = toward +Z, 90 = toward +X); `ground` is the ground's
 *  linear albedo, which the atmosphere also sees; `sunPower` the Sun light's Power (raw). */
export interface SunSky { elevation: number; azimuth: number; turbidity: number; ground: number; sunSize: number; sunPower: number }

export interface Material {
    /** Linear base colour: diffuse albedo, or a metal's F0. */
    albedo: V3;
    /** 0 = dielectric (GMT Reflectivity 0), 1 = metal (Reflectivity 1). */
    metal: 0 | 1;
    roughness: number;
    /** GMT Specular (dielectric F0 = 0.04 x specular). Mitsuba side: 0 = pure diffuse. */
    specular: number;
}

export interface LabScene {
    kind: 'lab';
    id: string;
    group: string;
    /** The question the scene answers, in plain words. */
    question: string;
    size: [number, number];
    spp: number;
    camera: { pos: V3; target: V3; fovY: number };
    sphere: { radius: number };
    /** 'sphere' (default, vs Mitsuba), 'oven' (closed emissive room, analytic) or 'chart'
     *  (lab-chart.gmf: the CHART_SRGB patches; no reference, measured like a hero scene). */
    shape?: 'sphere' | 'oven' | 'chart';
    material: Material;
    /** A sky file from the cache, or GMT's own Sky + Sun light (generated in the worker; Mitsuba
     *  lights with an environment map of the same bake, features/sunsky/environment.ts). */
    sky?: { file: 'uniform.hdr' | 'sunsky.hdr'; strength: number } | { sunsky: SunSky; strength: number };
    /** Directional light: dir points TOWARD the light; irradiance on a surface facing it. */
    sun?: { dir: V3; irradiance: number };
    /** A Sun light (shape Sun, `size` degrees) instead of the Directional one: in path tracing it lives
     *  in the environment. Mitsuba's reference is the directional emitter of the same irradiance. */
    sunLight?: { dir: V3; irradiance: number; size: number };
    /** Exact expected brightness of the object, where one exists (furnace: the sky's radiance). */
    analytic?: number;
    /** Fog (volumetric.ptVolumetric, ADR-0151): a homogeneous medium filling the ball of radius `reach`
     *  around the camera. `density` is the extinction per unit, `albedo` the linear single-scattering
     *  albedo (Scatter Tint), `g` the Henyey-Greenstein anisotropy. Mitsuba: a `homogeneous` medium
     *  inside a null-BSDF sphere centred on the sensor, `volpath`. */
    medium?: { density: number; reach: number; g: number; albedo: number };
    /** A sized light (a Point with a Size: a sphere area light, ADR-0153), centre and radius, and the
     *  radiance of Mitsuba's sphere emitter. GMT's sized light keeps a Point's distance law (Power ·
     *  falloff over the solid angle of its cone, falling off from its centre), so the lab gives it an
     *  inverse-square falloff steep enough to be exact (Quadratic, k = SPHERE_LIGHT_K) and Power =
     *  radiance · π · r² · k: then its light at a receiver d from the centre is the sphere's to within
     *  (r/d)²/4 (GMT the dimmer), 0.1-0.2% in these scenes. Its ball is hidden, and out of frame. */
    sphereLight?: { pos: V3; radius: number; radiance: number };
}

export interface HeroScene {
    kind: 'hero';
    id: string;
    group: string;
    question: string;
    size: [number, number];
    spp: number;
    gallery: string;   // gallery slug
}

export type Scene = LabScene | HeroScene;

/** Toward the sun: 35° up, from the camera's front-left. Shared by sunsky.hdr and the sun scenes. */
export const SUN_DIR: V3 = (() => {
    const el = 35 * Math.PI / 180, az = -40 * Math.PI / 180;   // az 0 = toward the camera (+Z)
    return [Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)];
})();

/** The 24 ColorChecker Classic patches as sRGB (D65), row-major from the top left. */
export const CHART_SRGB = [
    '#735244', '#c29682', '#627a9d', '#576c43', '#8580b1', '#67bdaa',
    '#d67e2c', '#505ba6', '#c15a63', '#5e3c6c', '#9dbc40', '#e0a32e',
    '#383d96', '#469449', '#af363c', '#e7c71f', '#bb5695', '#0885a1',
    '#f3f3f2', '#c8c8c8', '#a0a0a0', '#7a7a79', '#555555', '#343434',
];

const CAM = { pos: [0, 0.35, 3.6] as V3, target: [0, 0, 0] as V3, fovY: 38 };
const BALL = { radius: 1 };
const LAB_SIZE: [number, number] = [512, 512];
const LAB_SPP = 1024;
/** The fog scenes' medium: reach 6 holds the ball (4.6 from the camera at its far side); the sky is
 *  dimmed to exp(-density · reach) = 1/2. */
const FOG_REACH = 6;
const FOG_DENSITY = Math.LN2 / FOG_REACH;

/** The sized-light scenes' light: up, left and in front of the ball, out of frame, 4.1 from its centre. */
const SPHERE_LIGHT = { pos: [-1.6, 3.2, 2.0] as V3, radius: 0.3, radiance: 64 };
/** The sized light's Quadratic falloff coefficient in the lab: 1/(1 + k·d²) is 1/(k·d²) to 1e-5 here. */
export const SPHERE_LIGHT_K = 1.0e4;

const white = (metal: 0 | 1, roughness: number): Material => ({ albedo: [1, 1, 1], metal, roughness, specular: metal ? 1 : 0 });

export const SCENES: Scene[] = [
    // ── Energy: the white furnace. Every path from a white object in a uniform sky carries
    // the sky's radiance; the object must come out exactly as bright as the sky.
    { kind: 'lab', id: 'furnace-matte', group: 'Energy', question: 'A white matte ball in a uniform sky must be exactly as bright as the sky.',
      size: LAB_SIZE, spp: LAB_SPP, camera: CAM, sphere: BALL, material: white(0, 0.5), sky: { file: 'uniform.hdr', strength: 0.5 }, analytic: 0.5 },
    { kind: 'lab', id: 'furnace-metal-25', group: 'Energy', question: 'White metal, roughness 0.25, in a uniform sky: how much light does the material lose?',
      size: LAB_SIZE, spp: LAB_SPP, camera: CAM, sphere: BALL, material: white(1, 0.25), sky: { file: 'uniform.hdr', strength: 0.5 }, analytic: 0.5 },
    { kind: 'lab', id: 'furnace-metal-50', group: 'Energy', question: 'White metal, roughness 0.5, in a uniform sky: how much light does the material lose?',
      size: LAB_SIZE, spp: LAB_SPP, camera: CAM, sphere: BALL, material: white(1, 0.5), sky: { file: 'uniform.hdr', strength: 0.5 }, analytic: 0.5 },
    { kind: 'lab', id: 'furnace-metal-100', group: 'Energy', question: 'White metal, roughness 1, in a uniform sky: how much light does the material lose?',
      size: LAB_SIZE, spp: LAB_SPP, camera: CAM, sphere: BALL, material: white(1, 1.0), sky: { file: 'uniform.hdr', strength: 0.5 }, analytic: 0.5 },

    { kind: 'lab', id: 'oven', group: 'Energy', question: 'Closed room, camera inside: every surface reflects half the light and glows at 0.5 — every pixel must read the same (≈1, under 8 bounces). Checks emission, bounces, Russian roulette and leaks together, on a Menger sponge.',
      size: LAB_SIZE, spp: LAB_SPP, camera: { pos: [0.4, 0.9, 4.0], target: [0.2, -0.1, 0], fovY: 60 }, sphere: BALL, shape: 'oven',
      material: { albedo: [0.5, 0.5, 0.5], metal: 0, roughness: 0.5, specular: 0 } },

    // ── Colour: what you pick is what you see. A flat chart in a uniform white sky at 0 EV, in the
    // default material (Specular 1): with tone mapping None every patch shows its picked colour, so
    // a tone mapper or gradient mode is judged by how far it moves them (debug/scratch look sheet).
    { kind: 'lab', id: 'chart', group: 'Colour', question: 'ColorChecker chart in white light, default material: how far does each tone mapper move picked colours?',
      size: [768, 512], spp: 256, camera: { pos: [0, 0, 7.5], target: [0, 0, 0], fovY: 36 }, sphere: BALL, shape: 'chart',
      material: { albedo: [1, 1, 1], metal: 0, roughness: 0.5, specular: 1 }, sky: { file: 'uniform.hdr', strength: 1 } },

    // ── The lookdev trio, under a real sun + sky.
    { kind: 'lab', id: 'grey-ball', group: 'Sky light', question: 'An 18% grey matte ball under sun and sky: does it match Mitsuba?',
      size: LAB_SIZE, spp: LAB_SPP, camera: CAM, sphere: BALL, material: { albedo: [0.18, 0.18, 0.18], metal: 0, roughness: 0.5, specular: 0 },
      sky: { file: 'sunsky.hdr', strength: 1 } },
    { kind: 'lab', id: 'chrome-ball', group: 'Reflections', question: 'A mirror ball: is the sky reflected in the right place, sharp, and at the right brightness?',
      size: LAB_SIZE, spp: LAB_SPP, camera: CAM, sphere: BALL, material: { albedo: [0.9, 0.9, 0.9], metal: 1, roughness: 0.04, specular: 1 },
      sky: { file: 'sunsky.hdr', strength: 1 } },
    { kind: 'lab', id: 'gold-ball', group: 'Reflections', question: 'Gold at roughness 0.3: does a glossy highlight of the sun match Mitsuba?',
      size: LAB_SIZE, spp: LAB_SPP, camera: CAM, sphere: BALL, material: { albedo: [1.0, 0.766, 0.336], metal: 1, roughness: 0.3, specular: 1 },
      sky: { file: 'sunsky.hdr', strength: 1 } },

    { kind: 'lab', id: 'sunsky-ball', group: 'Sky light', question: "An 18% grey ball under GMT's own Sky and a Sun light (generated in the renderer): does the whole sky path match Mitsuba?",
      size: LAB_SIZE, spp: LAB_SPP, camera: CAM, sphere: BALL, material: { albedo: [0.18, 0.18, 0.18], metal: 0, roughness: 0.5, specular: 0 },
      sky: { sunsky: { elevation: 30, azimuth: 300, turbidity: 3, ground: 0.3, sunSize: 0.5358, sunPower: 1 }, strength: 1 } },

    // ── A directional light alone: the simplest lighting there is (L = albedo/pi * E * cos).
    { kind: 'lab', id: 'sun-ball', group: 'Lights', question: 'A matte ball lit only by a directional light: right brightness and falloff to the terminator?',
      size: LAB_SIZE, spp: LAB_SPP, camera: CAM, sphere: BALL, material: { albedo: [0.5, 0.5, 0.5], metal: 0, roughness: 0.5, specular: 0 },
      sun: { dir: SUN_DIR, irradiance: 3 } },
    { kind: 'lab', id: 'sunlight-ball', group: 'Lights', question: 'The same ball lit only by a Sun light the size of the sun (in path tracing it lives in the environment): as bright as the directional light?',
      size: LAB_SIZE, spp: LAB_SPP, camera: CAM, sphere: BALL, material: { albedo: [0.5, 0.5, 0.5], metal: 0, roughness: 0.5, specular: 0 },
      sunLight: { dir: SUN_DIR, irradiance: 3, size: 0.5358 } },

    // ── Sized lights (ADR-0153): a Point with a Size is a sphere area light, lit from both sides of MIS
    // (light sampling, and the bounce ray that hits it). Black sky: the light is all there is.
    { kind: 'lab', id: 'sphere-light-matte', group: 'Lights', question: 'A matte ball lit only by a sized Point (a sphere light): right brightness, and a soft terminator?',
      size: LAB_SIZE, spp: LAB_SPP, camera: CAM, sphere: BALL, material: { albedo: [0.5, 0.5, 0.5], metal: 0, roughness: 0.5, specular: 0 },
      sphereLight: SPHERE_LIGHT },
    { kind: 'lab', id: 'sphere-light-glossy', group: 'Lights', question: 'A glossy metal ball (roughness 0.2) lit only by the sphere light: the highlight, where light sampling and the bounce ray share the work (MIS), counted once?',
      size: LAB_SIZE, spp: LAB_SPP, camera: CAM, sphere: BALL, material: { albedo: [0.9, 0.9, 0.9], metal: 1, roughness: 0.2, specular: 1 },
      sphereLight: SPHERE_LIGHT },

    // ── Fog: the medium (ADR-0151). The sunsky-ball / sun-ball scenes inside fog that fills a ball of
    // radius 6 around the camera (the ball is inside it); exp(-density · 6) = 1/2 dims the sky to half.
    { kind: 'lab', id: 'fog-sunsky-g0', group: 'Fog', question: 'The grey ball under GMT\'s Sky and a Sun light, inside isotropic fog (albedo 0.8) that dims the sky to half: do the ball, the haze and the sky match Mitsuba?',
      size: LAB_SIZE, spp: LAB_SPP, camera: CAM, sphere: BALL, material: { albedo: [0.18, 0.18, 0.18], metal: 0, roughness: 0.5, specular: 0 },
      sky: { sunsky: { elevation: 30, azimuth: 300, turbidity: 3, ground: 0.3, sunSize: 0.5358, sunPower: 1 }, strength: 1 },
      medium: { density: FOG_DENSITY, reach: FOG_REACH, g: 0, albedo: 0.8 } },
    { kind: 'lab', id: 'fog-sunsky-g6', group: 'Fog', question: 'The same in forward-scattering fog (g 0.6): a glow around the sun, and the sky and the ball still right?',
      size: LAB_SIZE, spp: LAB_SPP, camera: CAM, sphere: BALL, material: { albedo: [0.18, 0.18, 0.18], metal: 0, roughness: 0.5, specular: 0 },
      sky: { sunsky: { elevation: 30, azimuth: 300, turbidity: 3, ground: 0.3, sunSize: 0.5358, sunPower: 1 }, strength: 1 },
      medium: { density: FOG_DENSITY, reach: FOG_REACH, g: 0.6, albedo: 0.8 } },
    { kind: 'lab', id: 'fog-sun-g6', group: 'Fog', question: 'The matte ball lit only by a directional light, in forward-scattering fog (g 0.6) and a black sky: the light\'s haze and the shadowed fog right?',
      size: LAB_SIZE, spp: LAB_SPP, camera: CAM, sphere: BALL, material: { albedo: [0.5, 0.5, 0.5], metal: 0, roughness: 0.5, specular: 0 },
      sun: { dir: SUN_DIR, irradiance: 3 }, medium: { density: FOG_DENSITY, reach: FOG_REACH, g: 0.6, albedo: 0.8 } },

    // ── Hero scenes from the public gallery, path traced as saved.
    { kind: 'hero', id: 'bonetower', group: 'Hero', question: 'Sky HDRI, sunlight and bounce light on a pale surface.', size: [960, 540], spp: 256, gallery: 'bonetower' },
    { kind: 'hero', id: 'metallonian', group: 'Hero', question: 'A rough metal ball reflecting an HDRI.', size: [960, 540], spp: 256, gallery: 'metallonian' },
    { kind: 'hero', id: 'kleinsideoutside', group: 'Hero', question: 'A bright glow inside a glossy interior: hard light paths and fireflies.', size: [960, 540], spp: 256, gallery: 'kleinsideoutside' },
];
