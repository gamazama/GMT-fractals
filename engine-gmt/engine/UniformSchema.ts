
import * as THREE from 'three';
import { Uniforms } from './UniformNames';
import { featureRegistry } from './FeatureSystem';
import { registerFeatures } from '../features';

// Ensure features are registered before schema is built
registerFeatures();

export type GLSLType = 'float' | 'int' | 'vec2' | 'vec3' | 'vec4' | 'sampler2D' | 'mat4' | 'mat3' | 'mat2';

export interface UniformDefinition {
    name: string;
    type: GLSLType;
    default: any;
    arraySize?: number;
    comment?: string;
    /** If true, creates the Three.js uniform backing but skips GLSL declaration.
     *  Use for uniforms that are only needed for specific formula variants (e.g. Modular).
     *
     *  @enforcement `engine-gmt/shaders/chunks/uniforms.ts` is the sole
     *    enforcement site — skips GLSL declaration emit when true.
     *    `ShaderBuilder.buildUniformsBlock` and `createUniforms` ignore
     *    this flag. */
    backingOnly?: boolean;
}

// Base Schema — three categories:
//   1. True engine core: time, resolution, camera basis, pipeline (history/blend/jitter).
//   2. Tool/export slots that no-op at defaults (image-tile, histogram layer,
//      output-pass A/B/depth, region rect).
//   3. CPU-derived caches of feature uniforms (pre/post/world rot matrices,
//      env rotation, fog linear, pixel-size base). Computed once on CPU to
//      avoid per-fragment work; the feature still owns the source-of-truth.
const BASE_SCHEMA: UniformDefinition[] = [
    // Core
    { name: Uniforms.Time, type: 'float', default: 0 },
    { name: Uniforms.FrameCount, type: 'int', default: 0 },
    { name: Uniforms.Resolution, type: 'vec2', default: new THREE.Vector2(100, 100) },
    
    // Precision & Scale
    { name: Uniforms.SceneOffsetHigh, type: 'vec3', default: new THREE.Vector3() },
    { name: Uniforms.SceneOffsetLow, type: 'vec3', default: new THREE.Vector3() },
    { name: Uniforms.CameraPosition, type: 'vec3', default: new THREE.Vector3() },
    { name: Uniforms.CamBasisX, type: 'vec3', default: new THREE.Vector3() },
    { name: Uniforms.CamBasisY, type: 'vec3', default: new THREE.Vector3() },
    { name: Uniforms.CamForward, type: 'vec3', default: new THREE.Vector3() },

    // Render Region (Core Viewport Feature)
    { name: Uniforms.RegionMin, type: 'vec2', default: new THREE.Vector2(0, 0) },
    { name: Uniforms.RegionMax, type: 'vec2', default: new THREE.Vector2(1, 1) },

    // Image-Tile Export (bucket render tiling; all defaults produce identical behavior to untiled render)
    { name: Uniforms.ImageTileOrigin, type: 'vec2', default: new THREE.Vector2(0, 0) },
    { name: Uniforms.ImageTileSize, type: 'vec2', default: new THREE.Vector2(1, 1) },
    { name: Uniforms.FullOutputResolution, type: 'vec2', default: new THREE.Vector2(100, 100) },
    { name: Uniforms.TilePixelOrigin, type: 'vec2', default: new THREE.Vector2(0, 0) },

    // Progressive / Pipeline
    { name: Uniforms.HistoryTexture, type: 'sampler2D', default: null },
    { name: Uniforms.BlendFactor, type: 'float', default: 1.0 },
    { name: Uniforms.Jitter, type: 'vec2', default: new THREE.Vector2(0,0) },
    { name: Uniforms.BlueNoiseTexture, type: 'sampler2D', default: null },
     { name: Uniforms.BlueNoiseResolution, type: 'vec2', default: new THREE.Vector2(128, 128) }, // Blue noise texture is 128x128 (updated on load via MaterialController callback)
    
    // Tools (Histogram)
    { name: Uniforms.HistogramLayer, type: 'int', default: 0 },
    
    // Export/Render Scale
    { name: Uniforms.InternalScale, type: 'float', default: 1.0 },
    { name: Uniforms.PixelSizeBase, type: 'float', default: 0.01, comment: 'CPU: length(uCamBasisY)/resolution.y*2, avoids per-fragment sqrt' },

    // Multi-pass export (WorkerExporter drives these per session; harmless no-op at defaults).
    { name: Uniforms.OutputPass, type: 'float', default: 0.0, comment: '0=beauty, 1=alpha, 2=depth' },
    { name: Uniforms.DepthMin, type: 'float', default: 0.0 },
    { name: Uniforms.DepthMax, type: 'float', default: 5.0 },

    // Optimizations (Shared by Geometry & Lighting)
    { name: Uniforms.PreRotMatrix, type: 'mat3', default: new THREE.Matrix3() },
    { name: Uniforms.PostRotMatrix, type: 'mat3', default: new THREE.Matrix3() },
    { name: Uniforms.WorldRotMatrix, type: 'mat3', default: new THREE.Matrix3() },
    { name: Uniforms.EnvRotationMatrix, type: 'mat3', default: new THREE.Matrix3() },   // world -> environment frame (UniformManager, grep envFrame)
    { name: Uniforms.FogColorLinear, type: 'vec3', default: new THREE.Vector3(0, 0, 0), comment: 'CPU: InverseACESFilm(uFogColor)' },

    // MB3D derived rotation bank — CPU-computed from live angle lanes each frame
    // (rotationMath via UniformManager.syncDerivedRotations); shaders receive
    // finished matrices / sin-cos pairs, never raw angles. Which lane feeds which
    // bank entry is declared per formula via shader.derivedRotations (stamped by
    // constPacker.bindOptions). Sizing: mat3 cap 6 = the vec3-shaped lane ceiling
    // (3 uVec3* + 3 vec4-holders); identity/(0,1) defaults are inert when unused.
    { name: 'uMb3dRotM0', type: 'mat3', default: new THREE.Matrix3() },
    { name: 'uMb3dRotM1', type: 'mat3', default: new THREE.Matrix3() },
    { name: 'uMb3dRotM2', type: 'mat3', default: new THREE.Matrix3() },
    { name: 'uMb3dRotM3', type: 'mat3', default: new THREE.Matrix3() },
    { name: 'uMb3dRotM4', type: 'mat3', default: new THREE.Matrix3() },
    { name: 'uMb3dRotM5', type: 'mat3', default: new THREE.Matrix3() },
    { name: 'uMb3dRotSC0', type: 'vec2', default: new THREE.Vector2(0, 1) },
    { name: 'uMb3dRotSC1', type: 'vec2', default: new THREE.Vector2(0, 1) },
    { name: 'uMb3dRotSC2', type: 'vec2', default: new THREE.Vector2(0, 1) },
    { name: 'uMb3dRotSC3', type: 'vec2', default: new THREE.Vector2(0, 1) },
    { name: 'uMb3dRotSC4', type: 'vec2', default: new THREE.Vector2(0, 1) },
    { name: 'uMb3dRotSC5', type: 'vec2', default: new THREE.Vector2(0, 1) },
    { name: 'uMb3dRot4D0', type: 'mat4', default: new THREE.Matrix4() },
    { name: 'uMb3dRot4D1', type: 'mat4', default: new THREE.Matrix4() },
];

const featureUniforms = featureRegistry.getUniformDefinitions();

// Collision detection at module-load time. Two failure modes the convention
// alone can't catch:
//   1. A feature redeclares a base-schema name (e.g. `uTime`).
//   2. Two features collide on a name (last registered would silently win
//      `UNIFORM_DEFAULTS`'s reduce). Themed prefixes (uPT*/uLight*/uModular*)
//      are the convention, but registry composition order can drift.
// Both cases throw on first import so the breakage is loud and immediate
// instead of presenting as a mysterious wrong-default at render time.
const baseNames = new Set(BASE_SCHEMA.map(u => u.name));
const baseCollisions = featureUniforms.filter(u => baseNames.has(u.name)).map(u => u.name);
if (baseCollisions.length > 0) {
    throw new Error(
        `[UniformSchema] Feature uniform(s) shadow base schema: ${baseCollisions.join(', ')}. ` +
        `Rename in the feature def (themed prefix: uPT*/uLight*/uModular*) or remove the base entry.`
    );
}
const seenFeatureNames = new Set<string>();
const featureCollisions: string[] = [];
for (const u of featureUniforms) {
    if (seenFeatureNames.has(u.name)) featureCollisions.push(u.name);
    else seenFeatureNames.add(u.name);
}
if (featureCollisions.length > 0) {
    throw new Error(
        `[UniformSchema] Two features declare the same uniform: ${featureCollisions.join(', ')}. ` +
        `Rename one (themed prefix convention: uPT*/uLight*/uModular*).`
    );
}

export const UNIFORM_SCHEMA = [...BASE_SCHEMA, ...featureUniforms];

export const UNIFORM_DEFAULTS = UNIFORM_SCHEMA.reduce((acc, item) => {
    acc[item.name] = item.default;
    return acc;
}, {} as Record<string, any>);

export const createUniforms = () => {
    const uniforms: Record<string, { value: any }> = {};
    
    UNIFORM_SCHEMA.forEach(def => {
        let val = def.default;
        if (val && typeof val === 'object') {
            if (val.clone) val = val.clone();
            else if (Array.isArray(val)) val = val.map((v: any) => v.clone ? v.clone() : v);
            else if (val instanceof Float32Array) val = new Float32Array(val);
        }
        uniforms[def.name] = { value: val };
    });
    
    return uniforms;
};
