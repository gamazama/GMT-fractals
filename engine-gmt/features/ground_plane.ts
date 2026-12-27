/**
 * engine-gmt/features/ground_plane.ts - the Ground Plane: a flat floor under the fractal that takes its
 * shadows, in both render modes. On screen it is the **Floor** (the light bar's Environment popup): the
 * Ground there is what lies below the Sky's horizon.
 *
 * NOT PART OF THE DISTANCE ESTIMATOR, unlike the Water Plane. A plane's distance to a ray is one
 * division, so each ray finds it once (`groundRay`) and the fractal's march stops there: no per-step
 * cost, and a ray that meets the floor marches less. Every ray that marches asks:
 *   - the camera ray (main.ts) and the path tracer's bounce (tracePTBounce): `groundHit` after the march,
 *     whose length `groundRay` caps (trace.ts groundPlane);
 *   - the path tracer's rays to the sky: a direction under the floor's horizon is blocked;
 *   - Direct's raymarched reflections (reflections/shader.ts) and AO (ao/shader.ts).
 *
 * Shadow rays do not: a light under the floor is switched off on the CPU (UniformManager, grep groundOn),
 * and one above it is never behind it. Their first step is halved while the floor is on
 * (SHADOW_FIRST_STEP_UNIFORM): the floor reaches past the escape radius (uDeBailout), where the formula has
 * not run and its distance is too long, and a full step from there went clean over the fractal, so long
 * shadows ended in an arc. Halved, they reach some 20 units from the fractal at DE Bailout 100. A number
 * from the CPU, because anything worked out per ray there took 11% of Direct's frame with the floor off
 * (measured 2026-12-22).
 *
 * OFF IS AN UP OF 0 AND A HEIGHT OUT OF REACH (UniformManager, grep GROUND_OFF): no switch in the shader
 * and no compile. So is a camera under the floor: from below it is not there, and every point a ray
 * starts from is above it. Its up is the Environment's, so it stays level with the horizon.
 *
 * THE FLOOR IS ITS OWN MATERIAL. It takes the scene's Reflectivity but none of the fractal's Metallic,
 * Coat, Thin Film, Rim or Self-illumination: the lighting tells it by its normal, GROUND_NORMAL_LENGTH long
 * (material_eval.ts, grep surfMetal). One exception, for speed: in Direct, light highlights on it follow
 * the scene's Metallic (pbr.ts).
 *
 * @see docs/adr/0157-the-ground-plane-is-a-ray-test-not-part-of-the-distance.md
 */
import * as THREE from 'three';
import { FeatureDefinition } from '../engine/FeatureSystem';

export interface GroundPlaneState {
    active: boolean;
    height: number;
    color: THREE.Color;
    roughness: number;
}

/** Height's default. Turning the floor on by hand puts it under what is in view instead (groundTurnOn.ts). */
export const GROUND_HEIGHT_DEFAULT = -1.2;
/** xyz: the plane's up, world, 0 when it is off; w: the camera's height above it. */
export const GROUND_PLANE_UNIFORM = 'uGroundPlane';
/** The share of its first step a shadow ray takes (shadows.ts, pathtracer.ts neeVisibility): 1, or this with the floor on. */
export const SHADOW_FIRST_STEP_UNIFORM = 'uShadowFirstStep';
export const GROUND_SHADOW_FIRST_STEP = 0.5;
/** The up's length: over 1 by more than normalize() errs, which marks the floor's normal as its own. */
export const GROUND_NORMAL_LENGTH = 1.000001;
/** w when the plane is off: out of reach of any ray. */
export const GROUND_OFF = 1.0e10;

const GROUND_GLSL = `
// --- GROUND PLANE (features/ground_plane.ts) ---
#define MATERIAL_GROUND 20.0    // result.w at a hit on it (a fractal's is 0 to 1, the water's 10)
float groundAbove(vec3 p) { return dot(${GROUND_PLANE_UNIFORM}.xyz, p) + ${GROUND_PLANE_UNIFORM}.w; }
// How far along the ray the plane is; 1e20 for a ray that never meets it from above.
float groundRay(vec3 ro, vec3 rd) {
    float s = dot(${GROUND_PLANE_UNIFORM}.xyz, rd);
    return s < 0.0 ? max(groundAbove(ro), 0.0) / -s : 1.0e20;
}
// After a march: the plane, where the ray meets it before what the march found. Held short of
// MISS_DIST, which the fog and the alpha pass read as sky; that far off it is the horizon.
bool groundHit(vec3 ro, vec3 rd, bool hit, inout float d, inout vec4 result) {
    float t = groundRay(ro, rd);
    bool ground = t < (hit ? d : 1.0e9);
    d = ground ? min(t, 0.85 * MISS_DIST) : d;
    result = ground ? vec4(0.0, 0.0, 0.0, MATERIAL_GROUND) : result;
    return hit || ground;
}
`;

const GROUND_MATERIAL_LOGIC = `
    // --- The Ground Plane's own material ---
    // The scene's Diffuse is the fractal's: divided out.
    bool onGround = result.w > 15.0;
    albedo = onGround ? uGroundPlaneColor / max(uDiffuse, 1.0e-3) : albedo;
    n = onGround ? ${GROUND_PLANE_UNIFORM}.xyz : n;
    roughness = onGround ? max(uGroundPlaneRoughness, 0.02) : roughness;
    emission = onGround ? vec3(0.0) : emission;
`;

export const GroundPlaneFeature: FeatureDefinition = {
    id: 'groundPlane',
    shortId: 'gp',
    name: 'Floor',
    category: 'Scene',
    dependsOn: ['materials'],   // its material overrides theirs: injected after
    groups: {
        main: {
            label: 'Floor',
            description: 'A flat floor under the fractal that takes its shadows.',
            helpId: 'scene.groundPlane',
        },
    },
    extraUniforms: [
        { name: GROUND_PLANE_UNIFORM, type: 'vec4', default: new THREE.Vector4(0, 1, 0, GROUND_OFF) },
        { name: SHADOW_FIRST_STEP_UNIFORM, type: 'float', default: 1.0 },
    ],
    params: {
        active: {
            type: 'boolean', default: false, label: 'Floor', shortId: 'on', uniform: 'uGroundPlaneOn', group: 'main',
            description: 'A flat floor under the fractal that takes its shadows. It is level with the Environment\'s horizon.',
            helpId: 'scene.groundPlane',
        },
        height: {
            type: 'float', layout: 'half', default: GROUND_HEIGHT_DEFAULT, label: 'Height', shortId: 'ht', uniform: 'uGroundPlaneHeight', min: -5.0, max: 5.0, step: 0.001, group: 'main',
            parentId: 'active', condition: { bool: true },
            description: 'Raise it until the fractal stands on it.',
            helpId: 'scene.groundPlane',
        },
        roughness: {
            type: 'float', layout: 'half', default: 0.6, label: 'Roughness', shortId: 'ro', uniform: 'uGroundPlaneRoughness', min: 0.0, max: 1.0, step: 0.01, group: 'main',
            parentId: 'active', condition: { bool: true },
            description: 'Low is polished, high is matte.',
            helpId: 'scene.groundPlane',
        },
        color: {
            type: 'color', default: new THREE.Color('#9a9a9a'), label: 'Color', shortId: 'cl', uniform: 'uGroundPlaneColor', group: 'main',
            parentId: 'active', condition: { bool: true },
            helpId: 'scene.groundPlane',
        },
    },
    inject: (builder, _config, variant) => {
        // The histogram, the camera's distance probe (Physics) and a mesh do not see the floor.
        if (variant !== 'Main') return;
        builder.addFunction(GROUND_GLSL);
        builder.addMaterialLogic(GROUND_MATERIAL_LOGIC);
    },
};
