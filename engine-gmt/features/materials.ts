
import { FeatureDefinition } from '../engine/FeatureSystem';
import * as THREE from 'three';
import { GradientStop, GradientConfig } from '../types/graphics';
import { LIGHTING_ENV } from '../shaders/chunks/lighting/env';

export interface MaterialState {
    diffuse: number;
    reflection: number;
    specular: number;
    roughness: number;
    /** The Coat: a clear layer over the surface (lacquer, car paint), 0 none. Its own Roughness,
     *  IOR and Color (the tint of the light that passes through it to the base). */
    coat: number;
    coatRoughness: number;
    coatIor: number;
    coatColor: THREE.Color;
    /** Thin Film: interference colours on the reflection (soap, oil, anodised metal), 0 none. */
    film: number;
    /** Nanometres: where the film is thinnest, when a layer varies it. */
    filmThickness: number;
    /** What varies the thickness over the surface: 0 nothing, 1-3 the brightness of that colour layer. */
    filmSource: number;
    /** Nanometres added where that layer is white. */
    filmVariation: number;
    filmIor: number;
    rim: number;
    rimExponent: number;
    rimColor: THREE.Color;
    /** Strength: how bright the environment is; it lights the scene (features/envLevels.ts). */
    envIntensity: number;
    /** Visible: how much of it the camera sees, a multiplier of Strength (features/envLevels.ts). */
    envVisible: number;
    envSource: number; // the GROUND layer: 0=Sky Image, 1=Gradient, 2=Solid (ADR-0098, ADR-0144)
    /** The Ground is a surface lit by the suns and the Sky: its colour is a reflectance (env.ts uGroundLight). */
    groundLit: boolean;
    envMapData: string | null;
    envMapColorSpace: number; // 0=sRGB, 1=Linear, 2=ACES
    useEnvMap: boolean;
    /** The environment's Rotation, radians, Euler YXZ: X and Z tilt it, `envRotation` is the
     *  spin around its up (the shipped param, so saved scenes keep their spin). */
    envRotation: number;
    envRotationX: number;
    envRotationZ: number;
    /** The Sky layer: the physical atmosphere over the upper half, the ground below (ADR-0144). */
    skyEnabled: boolean;
    skyTurbidity: number;
    /** Where the Sky's edge sits, degrees above (or below) the environment's horizon. */
    skyHorizon: number;
    /** Clouds in the Sky (features/sunsky/clouds.ts): cover 0 is none. */
    cloudCover: number;
    cloudSize: number;
    cloudDensity: number;
    cloudDrift: number;
    /** The stars' brightness in a night sky (chunks/lighting/sky.ts envStars): 0 none, 1 natural, 2 bright. */
    skyStars: number;
    envGradientStops: GradientStop[] | GradientConfig;
    emission: number;
    emissionMode: number;
    emissionColor: THREE.Color;
    ptEmissionMult: number;
}

const MATERIAL_LOGIC = `
    // The Thin Film's thickness here, nm: uFilmBy.w, and what the picked colour layer's brightness adds
    // (.xyz: Layers 1-3; UniformManager, grep uFilmBy; all 0 without a film; no
    // condition here, by design: material_eval.ts, g_filmNm).
    const vec3 filmLum = vec3(0.2126, 0.7152, 0.0722);
    g_filmNm = uFilmBy.w + dot(uFilmBy.xyz, vec3(dot(col1, filmLum), dot(col2, filmLum), noiseVal * 0.5 + 0.5));
    roughness = clamp(uRoughness, 0.02, 1.0);
    vec3 emitSource = albedo; 
    if (abs(uEmissionMode - 1.0) < 0.1) emitSource = col1;
    else if (abs(uEmissionMode - 2.0) < 0.1) emitSource = col2;
    else if (abs(uEmissionMode - 3.0) < 0.1) {
        float n01 = noiseVal * 0.5 + 0.5;
        emitSource = uLayer3Color * n01;
    }
    else if (abs(uEmissionMode - 4.0) < 0.1) emitSource = uEmissionColor; 
    emission = emitSource * uEmission;
`;

// The environment's lighting scale, Strength, in both render modes. Direct read a third of it
// until Stage H (envLevels.ts LEGACY_DIRECT_ENV_SCALE: old scenes convert, so they keep their look).
const MAIN_HEADER = `
    #define uEnvStrength uEnvStrengthSlider
`;

export const MaterialFeature: FeatureDefinition = {
    id: 'materials',
    shortId: 'm',
    name: 'Material',
    category: 'Rendering',
    tabConfig: {
        label: 'Shader', // Renamed from Shading
    },
    // Env. Light and Sky Visibility, replaced by Strength and Visible: old share links carry them
    // under these aliases, and the v11 migration (app-gmt) converts them (features/envLevels.ts).
    retiredParams: { envStrength: 'es', envBackgroundStrength: 'eb' },
    groups: {
        surface: {
            label: 'Surface',
            description: 'What the surface is made of, for every light and both render modes.',
            helpId: 'mat.surface',
        },
        env: {
            label: 'Environment',
            description: 'Image-based lighting and sky source for indirect light.',
            helpId: 'scene.background',
        },
        emission: {
            label: 'Self-Illumination',
            description: 'Surface glow that emits its own light independently of scene lighting.',
            helpId: 'mat.emission',
        },
    },
    params: {
        // --- SURFACE ---
        diffuse: {
            type: 'float',
            default: 1.0,
            label: 'Diffuse (Color)',
            shortId: 'di',
            uniform: 'uDiffuse',
            min: 0.0, max: 2.0, step: 0.01,
            group: 'surface',
            description: 'Strength of the gradient colour applied to lit surfaces.',
            helpId: 'mat.diffuse',
        },
        reflection: {
            type: 'float',
            default: 0.0,
            label: 'Metallic',
            shortId: 're',
            uniform: 'uReflection',
            min: 0.0, max: 1.0, step: 0.01,
            group: 'surface',
            description: '0 is plastic or stone. 1 is metal: no colour of its own, only reflections tinted by it.',
            helpId: 'mat.metallic',
        },
        specular: {
            type: 'float',
            default: 0.3,
            label: 'Reflectivity',
            shortId: 'sp',
            uniform: 'uSpecular',
            min: 0.0, max: 2.0, step: 0.01,
            group: 'surface',
            description: 'How much a surface that is not metal reflects. 0.5 is water, 1 is plastic or glass.',
            helpId: 'mat.specular',
        },
        roughness: {
            type: 'float',
            default: 0.5,
            label: 'Roughness',
            shortId: 'ro',
            uniform: 'uRoughness',
            min: 0.001, max: 1.0, step: 0.001,
            group: 'surface',
            description: 'Spreads highlights wider as roughness increases.',
            helpId: 'mat.roughness',
        },

        // --- COAT ---
        // A clear dielectric layer over the whole surface, as OpenPBR's and Redshift's coat: it
        // reflects its share of the light (Fresnel from its IOR, GGX at its own roughness) and the
        // surface under it gets the rest, tinted by its Color (pathtracer.ts and pbr.ts, grep coatPass).
        // At 0 the shading is the same as before it existed, so old scenes need no migration.
        // @see docs/adr/0150-the-coat-a-clear-layer-over-the-material.md
        coat: {
            type: 'float',
            default: 0.0,
            label: 'Coat',
            shortId: 'ct',
            uniform: 'uCoat',
            min: 0.0, max: 1.0, step: 0.01,
            group: 'surface',
            description: 'A clear layer over the surface, like lacquer or car paint. 0 is none.',
            helpId: 'mat.coat',
        },
        coatRoughness: {
            type: 'float',
            default: 0.0,
            label: 'Roughness',
            shortId: 'ctr',
            uniform: 'uCoatRoughness',
            min: 0.0, max: 1.0, step: 0.001,
            group: 'surface',
            parentId: 'coat',
            condition: { gt: 0.0 },
            description: 'How blurred the coat\'s reflection is. 0 is glossy.',
            helpId: 'mat.coat',
        },
        coatIor: {
            type: 'float',
            default: 1.5,
            label: 'IOR',
            shortId: 'cti',
            uniform: 'uCoatIor',
            min: 1.0, max: 3.0, step: 0.01,
            group: 'surface',
            parentId: 'coat',
            condition: { gt: 0.0 },
            description: 'How strongly the coat reflects. 1.5 is lacquer or glass.',
            helpId: 'mat.coat',
        },
        coatColor: {
            type: 'color',
            default: new THREE.Color(1, 1, 1),
            label: 'Color',
            shortId: 'ctc',
            uniform: 'uCoatColor',
            group: 'surface',
            parentId: 'coat',
            condition: { gt: 0.0 },
            description: 'Tints the surface seen through the coat. White is clear.',
            helpId: 'mat.coat',
        },

        // --- THIN FILM ---
        // A film a few hundred nanometres thick on the surface, under the Coat: the light its two
        // sides reflect interferes, so the reflection takes a colour that turns with the angle and
        // the thickness (shared.ts, grep thinFilmF0). At 0 the shading is as before it existed.
        film: {
            type: 'float',
            default: 0.0,
            label: 'Thin Film',
            shortId: 'tf',
            uniform: 'uFilm',
            min: 0.0, max: 1.0, step: 0.01,
            group: 'surface',
            description: 'Colours the reflection as soap, oil or heated metal does. 0 is none.',
            helpId: 'mat.film',
        },
        filmThickness: {
            type: 'float',
            default: 400.0,
            label: 'Thickness',
            shortId: 'tft',
            uniform: 'uFilmThickness',
            min: 50.0, max: 1200.0, step: 1.0,
            group: 'surface',
            parentId: 'film',
            condition: { gt: 0.0 },
            description: 'In nanometres. It sets which colours appear; past about 1000 they fade together.',
            helpId: 'mat.film',
        },
        // @see docs/adr/0156-thin-film-interference-on-the-reflection.md
        filmSource: {
            type: 'float',
            default: 0.0,
            label: 'Vary By',
            shortId: 'tfs',
            uniform: 'uFilmSource',
            min: 0.0, max: 3.0, step: 1.0,
            group: 'surface',
            parentId: 'film',
            condition: { gt: 0.0 },
            options: [
                { label: 'Nothing', value: 0.0 },
                { label: 'Layer 1', value: 1.0 },
                { label: 'Layer 2', value: 2.0 },
                { label: 'Layer 3', value: 3.0 },
            ],
            description: 'Makes the film thicker where this colour layer is bright, for rainbow bands across the surface.',
            helpId: 'mat.film',
        },
        filmVariation: {
            type: 'float',
            default: 600.0,
            label: 'Variation',
            shortId: 'tfv',
            uniform: 'uFilmVariation',
            min: 0.0, max: 2000.0, step: 1.0,
            group: 'surface',
            parentId: 'film',
            condition: [{ param: 'film', gt: 0.0 }, { param: 'filmSource', gt: 0.5 }],
            description: 'How much thicker, in nanometres, where the layer is white. More gives more bands.',
            helpId: 'mat.film',
        },
        filmIor: {
            type: 'float',
            default: 1.8,
            label: 'IOR',
            shortId: 'tfi',
            uniform: 'uFilmIor',
            min: 1.0, max: 3.0, step: 0.01,
            group: 'surface',
            parentId: 'film',
            condition: { gt: 0.0 },
            description: 'How strong the colours are. 1.33 is soapy water, 1.5 oil, 2 and up metal oxides.',
            helpId: 'mat.film',
        },

        // --- RIM ---
        rim: {
            type: 'float',
            default: 0.0,
            label: 'Rim Light',
            shortId: 'ri',
            uniform: 'uRim',
            min: 0.0, max: 5.0, step: 0.01,
            group: 'surface',
            description: 'Adds a glow along edges that face away from the camera.',
            helpId: 'mat.rim',
        },
        rimExponent: {
            type: 'float',
            default: 4.0,
            label: 'Rim Sharpness',
            shortId: 'rx',
            uniform: 'uRimExponent',
            min: 1.0, max: 16.0, step: 0.1,
            group: 'surface',
            parentId: 'rim',
            condition: { gt: 0.0 },
            description: 'Higher values keep the rim glow tight to the silhouette.',
            helpId: 'mat.rim',
        },
        rimColor: {
            type: 'color',
            default: new THREE.Color(0.5, 0.7, 1.0),
            label: 'Rim Color',
            shortId: 'rc',
            uniform: 'uRimColor',
            group: 'surface',
            parentId: 'rim',
            condition: { gt: 0.0 },
            description: 'Tint of the rim glow.',
            helpId: 'mat.rim',
        },

        // --- ENVIRONMENT (the light bar's Environment square: ENVIRONMENT_ITEMS in panels.ts) ---
        // ONE environment (the Ground and the Sky), read by the backdrop, surface lighting,
        // reflections and the fog colour (atmosphere Fog Tint). Definition order = render order:
        // its two levels first, then what it is (Source/Upload/Rotation, the Sky).
        // The two levels (owner design 2026-12-18; the model and the Strength-0 rule are in
        // features/envLevels.ts). They replaced Env. Light (`envStrength`, 'es') and Sky
        // Visibility (`envBackgroundStrength`, 'eb'), both defaulting to 0: new keys and new
        // shortIds, so a file's keys say which model it is in and the app-gmt v11 migration
        // converts by key (retiredParams above keeps old share links decodable for it).
        // @see docs/adr/0146-environment-strength-and-visible.md
        envIntensity: {
            type: 'float',
            default: 1.0,
            label: 'Strength',
            shortId: 'ei',
            // The LIGHTING scale (MAIN_HEADER's uEnvStrength; MaterialController's importance map).
            // The backdrop's scale is derived from this and Visible (uEnvBackgroundStrength below).
            uniform: 'uEnvStrengthSlider',
            min: 0.0, max: 5.0, step: 0.01,
            group: 'env',
            description: 'How brightly the environment lights the fractal. Sun lights have their own Power.',
            helpId: 'scene.background',
        },
        envVisible: {
            // NOT gated on Strength: at Strength 0 it sets the backdrop on its own (the owner's
            // rule), a background that lights nothing.
            type: 'float',
            default: 1.0,
            label: 'Visible',
            shortId: 'ew',
            // Read as-is only by the Sun lights a camera ray sees (chunks/envPasses.ts backdrop).
            uniform: 'uEnvVisible',
            // The slider's range; a typed value may go past it (DDFS max is soft). Converted
            // scenes stop at VISIBLE_CONVERTED_MAX, / 0.33 for one made in Direct (features/envLevels.ts).
            min: 0.0, max: 4.0, step: 0.01,
            group: 'env',
            description: 'How much of it you see behind the fractal. Its light stays the same.',
            helpId: 'scene.background',
        },
        envSource: {
            type: 'float',
            default: 1.0,
            label: 'Source',
            shortId: 'eo',
            uniform: 'uEnvSource',
            group: 'env',
            // The GROUND layer (ADR-0144): the Sky toggle below lays the atmosphere over its upper
            // half, and Sun lights are drawn over both.
            options: [
                { label: 'Solid', value: 2.0 },
                { label: 'Gradient', value: 1.0 },
                { label: 'Sky Image', value: 0.0 }
            ],
            description: 'The environment: a solid colour, a gradient or an image. Under a Sky, it is the Ground.',
            helpId: 'scene.background',
        },
        // Lit ground: the Ground's colour becomes a reflectance lit by the Sun lights and the Sky
        // (MaterialController, grep GROUND LIGHT; env.ts multiplies the ground by uGroundLight).
        // A runtime uniform: no recompile. Under Source, for every Source.
        groundLit: {
            type: 'boolean', default: false, label: 'Lit', shortId: 'gl', uniform: 'uGroundLit',
            group: 'env', parentId: 'envSource',
            description: 'Lights the Ground like real ground, by your Sun lights and the Sky.',
            helpId: 'scene.background',
        },
        envMapData: {
            type: 'image',
            default: null,
            label: 'Upload Texture',
            shortId: 'et',
            group: 'env',
            parentId: 'envSource',
            condition: { eq: 0.0 },
            // Hidden: the 'sky-library' customUI component owns the whole
            // loader row for this param ([Load Image | Skies | profile chip] +
            // the sample/user sky shelf) — the generic image widget would
            // duplicate it. State/serialisation unchanged.
            hidden: true,
            uniform: 'uEnvMapTexture',
            textureSettings: {
                mapping: THREE.EquirectangularReflectionMapping,
                minFilter: THREE.LinearMipmapLinearFilter,
                generateMipmaps: true
            },
            linkedParams: {
                colorSpace: 'envMapColorSpace'
            },
            description: 'An equirectangular HDR or LDR panorama.',
            helpId: 'scene.background',
        },
        // Linked Color Space Param (Hidden, controlled by Image UI)
        envMapColorSpace: {
            type: 'float',
            default: 0.0,
            label: 'Env Profile',
            // 'ec' until 2026-07-28, when it was found to collide with
            // `emissionMode` below. Param shortIds need only be unique WITHIN a
            // feature, and these two are both in materials, so they aliased onto
            // one dictionary entry and this one lost. `emissionMode` keeps 'ec'
            // because it is the side that was surviving — existing share links
            // therefore decode unchanged and merely gain this value.
            shortId: 'ev',
            uniform: 'uEnvMapColorSpace',
            group: 'env',
            hidden: true
            // Removed noAccumReset: true to ensure accumulation resets on change
        },
        useEnvMap: {
            type: 'boolean',
            default: false,
            label: 'Use Env Map',
            shortId: 'eu',
            uniform: 'uUseEnvMap',
            hidden: true,
            group: 'env'
        },
        // The environment's Rotation: a full orientation, since a fractal has no down. Three scalar
        // backers (animation and modulation key on scalars) composed into one vec3 control;
        // `envRotation`, the shipped spin, is its Y. UniformManager builds uEnvRotationMatrix
        // (grep envFrame); the Align action turns the environment's up to the camera's.
        envRotationX: { type: 'float', default: 0.0, label: 'Rotation X', shortId: 'erx', uniform: 'uEnvRotationX', min: -Math.PI, max: Math.PI, step: 0.01, scale: 'pi', group: 'env', hidden: true },
        envRotation: {
            type: 'float',
            default: 0.0,
            label: 'Rotation Y',
            shortId: 'er',
            uniform: 'uEnvRotation',
            min: 0.0, max: 6.28, step: 0.01,
            group: 'env',
            hidden: true,
            description: 'Spins the sky around its up.',
            helpId: 'scene.background',
        },
        envRotationZ: { type: 'float', default: 0.0, label: 'Rotation Z', shortId: 'erz', uniform: 'uEnvRotationZ', min: -Math.PI, max: Math.PI, step: 0.01, scale: 'pi', group: 'env', hidden: true },
        envRotationVec: {
            type: 'vec3', default: new THREE.Vector3(0, 0, 0), label: 'Rotation',
            composeFrom: ['envRotationX', 'envRotation', 'envRotationZ'],
            min: -2 * Math.PI, max: 2 * Math.PI, step: 0.01, scale: 'pi',
            group: 'env',
            parentId: 'envSource',
            // A Solid ground has no direction, but the Sky over it does.
            condition: { or: [{ lt: 1.5 }, { param: 'skyEnabled', bool: true }] },
            description: 'Turns the whole environment. Align matches the view\'s up.',
            helpId: 'scene.background',
        },
        envGradientStops: {
            type: 'gradient',
            default: [
                { id: 'sky', position: 0.0, color: '#000000', bias: 0.5, interpolation: 'smooth' },
                { id: 'hor', position: 0.5, color: "#223344", bias: 0.5, interpolation: 'smooth' },
                { id: 'zen', position: 1.0, color: '#88ccff', bias: 0.5, interpolation: 'smooth' }
            ],
            label: 'Sky Gradient',
            shortId: 'eg',
            uniform: 'uEnvGradient',
            group: 'env',
            parentId: 'envSource',
            condition: { eq: 1.0 },
            description: 'Colours from the ground up to the zenith.',
            helpId: 'scene.background',
        },
        // --- The Sky layer (ADR-0144): Hosek-Wilkie's atmosphere over the upper half of the
        // environment, the ground (Source) below, lit by every visible Sun light. Baked by the
        // worker into the environment overlay (MaterialController, grep ENV OVERLAY); its
        // uniforms only carry the values there.
        skyEnabled: {
            type: 'boolean', default: false, label: 'Sky', shortId: 'sk', uniform: 'uSkyEnabled', group: 'env',
            description: 'A physical sky, lit by your Sun lights.',
            helpId: 'scene.background',
        },
        skyTurbidity: {
            type: 'float', default: 3, label: 'Haze', shortId: 'sh', uniform: 'uSkyTurbidity',
            min: 1, max: 10, step: 0.01, group: 'env', parentId: 'skyEnabled', condition: { bool: true },
            description: '1 is crystal clear, 10 hazy with a redder sun.',
        },
        // The Sky's edge (sunsky/sunSky.ts aboveHorizon): the sky and the suns' heights count from
        // it; the Ground does not move.
        skyHorizon: {
            type: 'float', default: 0, label: 'Horizon', shortId: 'shz', uniform: 'uSkyHorizon',
            min: -30, max: 30, step: 0.1, group: 'env', parentId: 'skyEnabled', condition: { bool: true },
            description: 'Raises or lowers the horizon, in degrees.',
            helpId: 'scene.background',
        },
        // Clouds (sunsky/clouds.ts): a layer baked into the Sky with it, lit by the sky's Sun.
        cloudCover: {
            type: 'float', default: 0, label: 'Clouds', shortId: 'cc', uniform: 'uCloudCover',
            min: 0, max: 1, step: 0.01, group: 'env', parentId: 'skyEnabled', condition: { bool: true },
            description: '0 is clear, 1 overcast.',
            helpId: 'scene.background',
        },
        cloudSize: {
            type: 'float', default: 1.5, label: 'Size', shortId: 'cz', uniform: 'uCloudSize',
            min: 0.25, max: 8, step: 0.01, scale: 'log', group: 'env', parentId: 'cloudCover', condition: { gt: 0 },
            description: 'Cloud size, in kilometres.',
            helpId: 'scene.background',
        },
        cloudDensity: {
            type: 'float', default: 0.5, label: 'Density', shortId: 'cd', uniform: 'uCloudDensity',
            min: 0, max: 1, step: 0.01, group: 'env', parentId: 'cloudCover', condition: { gt: 0 },
            description: 'Thin and wispy at 0, thick and dark at 1.',
            helpId: 'scene.background',
        },
        cloudDrift: {
            type: 'float', default: 0, label: 'Drift', shortId: 'cf', uniform: 'uCloudDrift',
            min: -10, max: 10, step: 0.01, group: 'env', parentId: 'cloudCover', condition: { gt: 0 },
            description: 'Moves the clouds. Keyframe it to animate them.',
            helpId: 'scene.background',
        },
        // Stars (chunks/lighting/sky.ts envStars): drawn per pixel by the backdrop pass, at night only
        // (uEnvNight, set by the bake). A runtime uniform: no recompile.
        skyStars: {
            type: 'float', default: 1, label: 'Stars', shortId: 'st', uniform: 'uSkyStars',
            min: 0, max: 2, step: 0.01, group: 'env', parentId: 'skyEnabled', condition: { bool: true },
            description: 'Brightness of the night\'s stars. 0 hides them.',
            helpId: 'scene.background',
        },

        // --- EMISSION ---
        emission: {
            type: 'float',
            default: 0.0,
            label: 'Self-illumination',
            shortId: 'em',
            uniform: 'uEmission',
            min: 0.0000, max: 5.0, step: 0.001,
            scale: 'square',
            group: 'emission',
            description: 'How brightly the surface glows on its own, independent of lights.',
            helpId: 'mat.emission',
        },
        emissionMode: {
            type: 'float',
            default: 0.0,
            label: 'Emission Source',
            shortId: 'ec',
            uniform: 'uEmissionMode',
            min: 0.0, max: 4.0, step: 1.0,
            group: 'emission',
            parentId: 'emission',
            condition: { gt: 0.0001 },
            options: [
                { label: 'Full Surface', value: 0.0 },
                { label: 'Layer 1', value: 1.0 },
                { label: 'Layer 2', value: 2.0 },
                { label: 'Layer 3', value: 3.0 },
                { label: 'Solid Color', value: 4.0 }
            ],
            description: 'Which part of the surface colour drives the glow.',
            helpId: 'mat.emission',
        },
        emissionColor: {
            type: 'color',
            default: new THREE.Color(1,1,1),
            label: 'Solid Color',
            shortId: 'el',
            uniform: 'uEmissionColor',
            group: 'emission',
            parentId: 'emissionMode',
            condition: { eq: 4.0 },
            description: 'Constant glow tint when Emission Source is Solid Color.',
            helpId: 'mat.emission',
        },
        ptEmissionMult: {
            type: 'float',
            default: 1.0,
            label: 'Illumination Power',
            shortId: 'ep',
            uniform: 'uPTEmissionMult',
            min: 0.0, max: 10.0, step: 0.1,
            group: 'emission',
            parentId: 'emission',
            condition: [
                { gt: 0.0001 },
                { param: '$renderMode', eq: 'PathTracing' }
            ],
            description: 'Path-tracing only: boosts how much light the glow casts onto other surfaces.',
            helpId: 'mat.emission',
        }
    },
    // Sky loader + library — owns the envMapData row (the param is hidden):
    // [Load Image | Skies ▾ | profile chip] with bundled samples + IndexedDB
    // user skies behind the toggle. App-registered ('sky-library',
    // app-gmt/registerFeatures.ts); apps that don't register it (fluid-toy)
    // silently skip the entry — but then have no env upload UI, so register
    // it if the env section is surfaced there.
    // The environment OVERLAY (ADR-0144), written by the render worker (MaterialController, grep
    // ENV OVERLAY), read by chunks/lighting/env.ts. Both textures are equirect in the
    // environment's frame, like the ground: the Sky (rgb premultiplied, a = how much it covers
    // the ground) and, in path tracing, the Sun lights (stored / uEnvSunsScale to fit half floats).
    extraUniforms: [
        // The Thin Film's thickness and what varies it, worked out per frame (UniformManager, grep uFilmBy).
        { name: 'uFilmBy', type: 'vec4', default: new THREE.Vector4(0, 0, 0, 0) },
        { name: 'uLayer2Mode', type: 'float', default: 0 },
        { name: 'uLayer3Amount', type: 'float', default: 0 },
        // The BACKDROP's scale, Strength x Visible with Strength 0 read as 1: derived every frame
        // by UniformManager.syncFrame through envBackdropScale (features/envLevels.ts), the one
        // place that rule is written. Read by the backdrop pass (chunks/envPasses.ts).
        { name: 'uEnvBackgroundStrength', type: 'float', default: 1 },
        { name: 'uEnvOverlay', type: 'sampler2D', default: null },
        { name: 'uEnvOverlayOn', type: 'float', default: 0 },
        { name: 'uEnvOverlayMaxMip', type: 'float', default: 10 },
        // The whole composite's solid-angle average (ground and Sky): rough lookups blend to it.
        { name: 'uEnvOverlayAvg', type: 'vec3', default: new THREE.Vector3(0, 0, 0) },
        { name: 'uEnvSuns', type: 'sampler2D', default: null },
        { name: 'uEnvSunsOn', type: 'float', default: 0 },
        { name: 'uEnvSunsScale', type: 'float', default: 1 },
        // THE BACKDROP (Stage G): what a camera ray sees behind the fractal, rendered each frame by
        // the environment's backdrop pass (EnvironmentPasses) over a rect of the full output
        // (pixels: origin, size; the frame or a bucket, plus a margin), stored / uBackdropScale to
        // fit half floats; uBackdropTexel = 1 / the texture's size. main.ts backdropAt reads it.
        { name: 'uBackdrop', type: 'sampler2D', default: null },
        { name: 'uBackdropRect', type: 'vec4', default: new THREE.Vector4(0, 0, 1, 1) },
        { name: 'uBackdropTexel', type: 'vec2', default: new THREE.Vector2(1, 1) },
        { name: 'uBackdropScale', type: 'float', default: 1 },
        // A Lit ground's light (E / pi), (1, 1, 1) while Lit is off: MaterialController, GROUND LIGHT.
        { name: 'uGroundLight', type: 'vec3', default: new THREE.Vector3(1, 1, 1) },
        // Direct's ambient (Stage H): the environment's irradiance / pi on nine spherical harmonics,
        // world frame, 9 x 1 float (texel k = coefficient k), rendered by the environment's
        // irradiance pass (MaterialController, grep IRRADIANCE); read by shading.ts envIrradiance.
        { name: 'uEnvIrradiance', type: 'sampler2D', default: null },
    ],
    customUI: [
        {
            componentId: 'sky-library',
            group: 'env',
            parentId: 'envSource',
            condition: { eq: 0.0 }, // Sky Image source
            placement: 'top',       // loader row ABOVE Rotation (owner)
        },
    ],
    inject: (builder, _config, variant) => {
        if (variant === 'Mesh') return; // Mesh SDF library doesn't use materials or env map
        builder.addHeader(MAIN_HEADER);
        builder.addMaterialLogic(MATERIAL_LOGIC);

        // Inject Environment Map Logic used by Lighting and Path Tracer
        builder.addFunction(LIGHTING_ENV);
    }
};
