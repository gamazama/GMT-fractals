
import { FeatureDefinition } from '../engine/FeatureSystem';
import * as THREE from 'three';

export interface WaterPlaneState {
    waterEnabled: boolean; // Engine Switch (Compile Time)
    active: boolean;       // Runtime Switch
    height: number;
    color: THREE.Color;
    roughness: number;
    waveStrength: number;
    waveSpeed: number;
    waveFrequency: number;
}

const WATER_GLSL_FUNCS = `
// --- WATER PLANE LOGIC ---

// Helper: Multi-octave wave function
float getWaterHeight(vec3 p, float t, float freq, float strength) {
    if (strength <= 0.001) return 0.0;
    
    float h = 0.0;
    vec3 q = p * freq;
    
    // Layer 1: Rolling Swell (Sine based for mass)
    float wave1 = sin(q.x * 1.0 + t) * cos(q.z * 0.8 + t * 0.8);
    h += wave1 * 0.5;
    
    // Layer 2: Organic Surface (Simplex Noise)
    // Moving opposing direction for turbulence
    vec3 nP = q * 2.5 + vec3(t * 0.5, 0.0, -t * 0.5);
    float noise = snoise(nP);
    h += noise * 0.3;
    
    // Layer 3: Fine Choppiness
    vec3 nP2 = q * 6.0 + vec3(-t, 0.0, t * 0.2);
    h += snoise(nP2) * 0.1;

    return h * strength;
}

// Returns distance to water. On waves the height over the plane is more than the distance, so it is
// scaled by the cosine of their steepest slope (about 3 x height x frequency, the octaves' slopes
// added), never below 0.6. Calm water keeps its true distance: Ambient Occlusion measures with it, and
// at a constant 0.6 (until 2026-12-26) it read open water as 40% closed in.
float mapWater(vec3 p) {
    if (uWaterActive < 0.5) return 1e10;
    
    float level = uWaterHeight;
    float disp = 0.0;
    
    // Only calculate noise close to the plane to save performance
    // Bounding box check: if |y - level| > max_wave_height, return simple plane
    float distPlane = p.y - level;
    
    if (uWaterWaveStrength > 0.001) {
        // Optimization: If far away, treat as flat plane
        if (abs(distPlane) < uWaterWaveStrength * 2.0) {
            float t = uTime * uWaterWaveSpeed;
            disp = getWaterHeight(p, t, uWaterWaveFreq, uWaterWaveStrength);
        }
    }
    
    float slope = 3.0 * uWaterWaveStrength * uWaterWaveFreq;
    return (distPlane - disp) * max(inversesqrt(1.0 + slope * slope), 0.6);
}

// Override material if water is hit
void applyWaterMaterial(inout vec3 albedo, inout float roughness, inout vec3 normal, vec3 p) {
    if (uWaterActive > 0.5) {
        
        // 1. Recalculate Normal via Finite Difference
        // This ensures the reflection/specular matches the wave geometry perfectly
        if (uWaterWaveStrength > 0.001) {
             float t = uTime * uWaterWaveSpeed;
             float eps = 0.05; // Sampling delta
             
             // Sample height at 3 points
             float h0 = getWaterHeight(p, t, uWaterWaveFreq, uWaterWaveStrength);
             float hx = getWaterHeight(p + vec3(eps, 0.0, 0.0), t, uWaterWaveFreq, uWaterWaveStrength);
             float hz = getWaterHeight(p + vec3(0.0, 0.0, eps), t, uWaterWaveFreq, uWaterWaveStrength);
             
             // Construct tangent vectors
             vec3 v1 = vec3(eps, hx - h0, 0.0);
             vec3 v2 = vec3(0.0, hz - h0, eps);
             
             // N = v2 x v1 (Cross product for Up-facing normal)
             normal = normalize(cross(v2, v1));
        } else {
             normal = vec3(0.0, 1.0, 0.0);
        }
        
        // 2. Physics Material
        albedo = uWaterColor;
        roughness = uWaterRoughness;
        
        // 3. Fake Depth Absorption (Fresnel darken)
        // Darken albedo when looking straight down (deep water)
        // Lighten at grazing angles
        float viewAngle = max(0.0, dot(normal, normalize(uCameraPosition - p)));
        albedo *= mix(0.4, 1.0, 1.0 - viewAngle);
    }
}
`;

// GLSL injected into map() — water distance check with material sentinel
const WATER_POST_MAP_CODE = `
    // --- Water Plane (feature-injected) ---
    float dWater = mapWater(p_fractal);
    if (dWater < finalD) {
        finalD = dWater;
        decomp = MATERIAL_WATER;
        smoothIter = 0.0;
        outTrap = 0.0;
    }
`;

// GLSL injected into mapDist() — geometry-only water distance check
const WATER_POST_DIST_CODE = `
    // --- Water Plane (feature-injected) ---
    float dWater = mapWater(p_fractal);
    if (dWater < finalD) {
        finalD = dWater;
    }
`;

// GLSL injected into getSurfaceMaterial() — water material override
const WATER_MATERIAL_LOGIC = `
    // --- Water Plane Material (feature-injected) ---
    if (result.w >= 5.0) {
        applyWaterMaterial(albedo, roughness, n, p_fractal);
        emission = vec3(0.0);
    }
`;

export const WaterPlaneFeature: FeatureDefinition = {
    id: 'waterPlane',
    shortId: 'wp',
    name: 'Water Plane',
    category: 'Scene',
    engineConfig: {
        toggleParam: 'waterEnabled',
        mode: 'compile',
        label: 'Water Plane',
        groupFilter: 'engine_settings'
    },
    params: {
        // --- MASTER SWITCH (Compile Time) ---
        waterEnabled: {
            type: 'boolean', default: false, label: 'Enable Water', shortId: 'we', group: 'engine_settings',
            onUpdate: 'compile', noAccumReset: true, hidden: true
        },

        // --- RUNTIME SWITCH ---
        // NOTE: no noAccumReset — toggling uWaterActive adds/removes the water
        // surface from the SDF map(), so the converged image changes and the
        // accumulation buffer MUST reset (matching the sibling runtime params
        // height/color/roughness). See ADR-0078.
        active: { type: 'boolean', default: true, label: 'Visible', shortId: 'on', uniform: 'uWaterActive', group: 'main', condition: { param: 'waterEnabled', bool: true },
            description: 'Toggle the water plane on or off without recompiling.',
            helpId: 'water.settings',
        },

        height: { type: 'float', default: -2.0, label: 'Height (Y)', shortId: 'ht', uniform: 'uWaterHeight', min: -10.0, max: 10.0, step: 0.01, group: 'geometry', condition: { param: 'active', bool: true },
            description: 'World-space Y position of the water surface.',
            helpId: 'water.settings',
        },
        color: { type: 'color', default: new THREE.Color('#001133'), label: 'Water Color', shortId: 'cl', uniform: 'uWaterColor', group: 'material', condition: { param: 'active', bool: true },
            description: 'Albedo tint of the water (deep colour).',
            helpId: 'water.settings',
        },
        roughness: { type: 'float', default: 0.02, label: 'Roughness', shortId: 'ro', uniform: 'uWaterRoughness', min: 0.0, max: 1.0, step: 0.01, group: 'material', condition: { param: 'active', bool: true },
            description: 'Surface roughness; low values give mirror-like reflections.',
            helpId: 'water.settings',
        },
        waveStrength: { type: 'float', default: 0.1, label: 'Wave Height', shortId: 'ws', uniform: 'uWaterWaveStrength', min: 0.0, max: 1.5, step: 0.001, group: 'waves', condition: { param: 'active', bool: true },
            description: 'Amplitude of the wave displacement.',
            helpId: 'water.settings',
        },
        waveSpeed: { type: 'float', default: 1.0, label: 'Wave Speed', shortId: 'wv', uniform: 'uWaterWaveSpeed', min: 0.0, max: 5.0, step: 0.1, group: 'waves', condition: [{ param: 'active', bool: true }, { param: 'waveStrength', gt: 0.0 }],
            description: 'How fast the waves animate over time.',
            helpId: 'water.settings',
        },
        waveFrequency: { type: 'float', default: 1.5, label: 'Wave Freq', shortId: 'wf', uniform: 'uWaterWaveFreq', min: 0.1, max: 10.0, step: 0.1, group: 'waves', condition: [{ param: 'active', bool: true }, { param: 'waveStrength', gt: 0.0 }],
            description: 'Spatial frequency of the wave pattern; higher = tighter ripples.',
            helpId: 'water.settings',
        }
    },
    inject: (builder, config, variant) => {
        const state = config.waterPlane as WaterPlaneState;

        if (state && state.waterEnabled && variant === 'Main') {
            // Define material sentinel
            builder.addDefine('MATERIAL_WATER', '10.0');

            // Inject water GLSL functions (pre-DE, position 8)
            builder.addFunction(WATER_GLSL_FUNCS);

            // Inject distance checks into map() and mapDist() (position 9, accumulative)
            builder.addPostMapCode(WATER_POST_MAP_CODE);
            builder.addPostDistCode(WATER_POST_DIST_CODE);

            // Inject material override into getSurfaceMaterial() (position 11)
            builder.addMaterialLogic(WATER_MATERIAL_LOGIC);
        }
        // No stubs needed — water call sites are no longer hardcoded in core files
    }
};
