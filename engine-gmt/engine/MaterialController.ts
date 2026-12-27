
import * as THREE from 'three';
import { ShaderConfig, ShaderFactory } from './ShaderFactory';
import { createUniforms } from './UniformSchema';
import { createGGXAlbedoTexture } from '../shaders/ggxAlbedoTable';
import { cloudSunlight, elevationOf, packSky, starVisibility, sunIrradiance, type V3 } from '../features/sunsky/sunSky';
import { packSuns, refractionSquash, skySuns, sunsPeak, sunHalfAngle, DIRECT_BAKED_SUN_MIN, type EnvSun, type SunBake } from '../features/sunsky/sunShapes';
import { MAP_COUNT } from '../features/coloring/layerUniforms';
import { cloudParamsFrom, fieldStatsFrom, packClouds, type CloudParams, type FieldStats } from '../features/sunsky/clouds';
import { groundPixels, groundFromImage, groundAlbedo, inverseACES, type GroundSpec } from '../features/sunsky/environment';
import { EnvironmentPasses, ENV_W, ENV_H } from './EnvironmentPasses';
import { Uniforms, UniformName } from './UniformNames';
import { updateModularUniforms } from '../utils/GraphCompiler';
import { generateGradientTextureBuffer, gradientBrightness } from '../../utils/colorUtils';
import { GradientStop, GradientConfig } from '../types';
import { VERTEX_SHADER } from '../shaders/chunks/vertex';
import { generatePostProcessFrag } from '../shaders/chunks/post_process';
import { FractalEvents, FRACTAL_EVENTS } from './FractalEvents';
import { featureRegistry } from './FeatureSystem';
import { LightingState } from '../features/lighting';
import { createBlueNoiseTexture } from '../../data/BlueNoiseData';
import { buildEnvCDF, cdfTexturesOf, extractEnvImageSource, type EnvCDFData, type EnvCDFTextures, type EnvImageSource } from '../features/reflections/env_cdf';
import { buildEnvCDFData } from '../features/reflections/env_cdf_build';

const cloneUniforms = (src: { [key: string]: THREE.IUniform }) => {
    const clone: { [key: string]: THREE.IUniform } = {};
    for (const key in src) {
        const val = src[key].value;
        if (val instanceof THREE.Vector2) clone[key] = { value: val.clone() };
        else if (val instanceof THREE.Vector3) clone[key] = { value: val.clone() };
        else if (val instanceof THREE.Color) clone[key] = { value: val.clone() };
        else if (val instanceof Float32Array) clone[key] = { value: new Float32Array(val) };
        else if (Array.isArray(val)) {
             clone[key] = { value: val.map((v: any) => v.clone ? v.clone() : v) };
        }
        else clone[key] = { value: val };
    }
    return clone;
};

// Simple string hash for checksums
const cyrb53 = (str: string, seed = 0) => {
    let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed;
    for (let i = 0, ch; i < str.length; i++) {
        ch = str.charCodeAt(i);
        h1 = Math.imul(h1 ^ ch, 2654435761);
        h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return 4294967296 * (2097151 & h2) + (h1 >>> 0);
};

/** What a bake drew (MaterialController, grep ENV OVERLAY): its readbacks are read against it. */
interface BakedEnv {
    gen: number;
    pt: boolean;
    skyOn: boolean;
    groundLit: boolean;
    /** The visible Sun lights, in the order the GPU packed them. */
    suns: EnvSun[];
    /** Those with the real sun's light (sunShapes.ts skySuns, with the Sky on). */
    physical: Set<EnvSun>;
    /** Those lighting the atmosphere (a Moon's light by its phase). */
    lit: EnvSun[];
    turbidity: number;
    horizon: number;
    clouds: CloudParams;
    envStrength: number;
    /** Each Sun light's key (setEnvSuns) as the bake drew them: the importance map built from the
     *  bake holds those Suns (sunsLagging). */
    sunKeys: string[];
}

export class MaterialController {
    // We maintain two main materials to allow instant switching
    public materialDirect: THREE.ShaderMaterial;
    public materialPT: THREE.ShaderMaterial;
    
    // Aux materials
    public histogramMaterial: THREE.ShaderMaterial;
    public displayMaterial: THREE.ShaderMaterial; 
    public exportMaterial: THREE.ShaderMaterial;  
    
    public mainUniforms: { [key: string]: THREE.IUniform };
    public histogramUniforms: { [key: string]: THREE.IUniform };
    
    // Cache to prevent redundant compiles
    private lastGeneratedFrag: string = "";
    private activeDirectChecksum: string = "";
    private activePTChecksum: string = "";

    private currentMode: 'Direct' | 'PathTracing' = 'Direct';

    // Lazy Compilation State
    private storedConfig: ShaderConfig | null = null;
    private directDirty: boolean = true;
    private ptDirty: boolean = true;

    // Tracks whether compileDirect/compilePT produced a new shader.
    // Three.js Material.needsUpdate is a write-only setter (no getter), so we can't
    // read it back to detect changes. This flag is the reliable alternative.
    public shaderDirty: boolean = false;

    // Two-stage compile: tracks whether we're currently showing a preview shader
    public isPreviewActive: boolean = false;
    
    constructor(initialConfig: ShaderConfig) {
        const baseUniforms = createUniforms();
        
        // Initialize Blue Noise Texture
        // onLoad callback syncs uBlueNoiseResolution to the actual texture dimensions.
        // The default (128x128) handles the procedural fallback; this corrects it if
        // the real PNG has different dimensions.
        const blueNoiseTex = createBlueNoiseTexture((w, h) => {
            this.mainUniforms[Uniforms.BlueNoiseResolution].value.set(w, h);
        });
        baseUniforms[Uniforms.BlueNoiseTexture].value = blueNoiseTex;
        // Static: the GGX lobe's directional albedo, for the path tracer's multiple-scattering compensation.
        baseUniforms[Uniforms.GGXAlbedo].value = createGGXAlbedoTexture();

        this.mainUniforms = cloneUniforms(baseUniforms);
        this.histogramUniforms = cloneUniforms(baseUniforms);
        
        // Initialize both materials with placeholder shaders
        this.materialDirect = new THREE.ShaderMaterial({
            vertexShader: VERTEX_SHADER,
            fragmentShader: 'layout(location = 0) out vec4 pc_fragColor; void main() { pc_fragColor = vec4(0.0); }', 
            uniforms: this.mainUniforms,
            depthWrite: false, depthTest: false,
            blending: THREE.NoBlending,
            glslVersion: THREE.GLSL3 // WebGL 2 Support
        });

        this.materialPT = new THREE.ShaderMaterial({
            vertexShader: VERTEX_SHADER,
            fragmentShader: 'layout(location = 0) out vec4 pc_fragColor; void main() { pc_fragColor = vec4(0.0); }',
            uniforms: this.mainUniforms, // SHARE UNIFORMS
            depthWrite: false, depthTest: false,
            blending: THREE.NoBlending,
            glslVersion: THREE.GLSL3 // WebGL 2 Support
        });

        // Initialize Aux
        this.histogramMaterial = new THREE.ShaderMaterial({
            vertexShader: VERTEX_SHADER,
            fragmentShader: 'layout(location = 0) out vec4 pc_fragColor; void main() { pc_fragColor = vec4(0.0); }',
            uniforms: this.histogramUniforms,
            glslVersion: THREE.GLSL3
        });

        this.displayMaterial = this.createPostProcessMaterial();
        this.exportMaterial = this.createPostProcessMaterial();
        
        // Sync Initial Uniforms ONLY (No Shader Build)
        this.syncConfigUniforms(initialConfig);
        
        // Build histogram shader on initialization
        const configAux = { 
            ...initialConfig, 
            renderMode: 'Direct' as const,
            lighting: { ...(initialConfig.lighting || {}), renderMode: 0.0 }
        };
        this.histogramMaterial.fragmentShader = ShaderFactory.generateHistogramShader(configAux);
        this.histogramMaterial.needsUpdate = true;
    }
    
    // Legacy getter - returns active material
    public get mainMaterial() {
        return this.currentMode === 'PathTracing' ? this.materialPT : this.materialDirect;
    }

    public getMaterial(mode: 'Direct' | 'PathTracing') {
        this.setMode(mode);
        
        // Lazy Load: If switching to a mode that is dirty, compile it now
        if (mode === 'Direct' && this.directDirty && this.storedConfig) {
            this.compileDirect(this.storedConfig);
        } else if (mode === 'PathTracing' && this.ptDirty && this.storedConfig) {
            this.compilePT(this.storedConfig);
        }
        
        return mode === 'PathTracing' ? this.materialPT : this.materialDirect;
    }
    
    private createPostProcessMaterial(): THREE.ShaderMaterial {
        const uniforms: { [key: string]: THREE.IUniform } = {
            map: { value: null },
            uResolution: { value: new THREE.Vector2(1,1) },
            uEncodeOutput: { value: 1.0 },
            uBloomTexture: { value: null },   // Set by BloomPass in worker
            // Live-blit downsample taps (NxN box average). 1 = single sample
            // (default, normal rendering). >1 = bucket render at high export
            // resolution where the source target is much larger than the canvas.
            uPreviewBoxTaps: { value: 1.0 }
            // uOutputPass / uDepthMin / uDepthMax are SHARED from mainUniforms (declared in UniformSchema
            // so the main fractal shader and both post-process materials see the same value). Setting
            // `engine.mainUniforms.uOutputPass.value = 1` inside the worker updates the preview (display),
            // the export pipeline, AND the main shader's alpha-pass branch in one write.
        };

        // SHARED REFERENCE OPTIMIZATION:
        // Instead of creating new uniform objects, we share the references from mainUniforms.
        // This ensures that when UniformManager updates mainUniforms (e.g., uTime),
        // the PostProcess material sees the update instantly without manual syncing.
        for (const key in this.mainUniforms) {
            if (!uniforms[key]) {
                uniforms[key] = this.mainUniforms[key];
            }
        }

        return new THREE.ShaderMaterial({
            uniforms: uniforms,
            vertexShader: VERTEX_SHADER,
            fragmentShader: generatePostProcessFrag(), 
            depthTest: false,
            depthWrite: false,
            glslVersion: THREE.GLSL3
        });
    }

    public getLastFrag(): string { return this.lastGeneratedFrag; }
    
    public updateConfig(config: ShaderConfig) {
        // Store config for lazy compilation of the other mode later
        this.storedConfig = config;

        const lighting = config.lighting as LightingState;
        // DDFS: renderMode from lighting slice (0=Direct, 1=PT)
        if (lighting && lighting.renderMode !== undefined) {
             this.setMode(lighting.renderMode === 1.0 ? 'PathTracing' : 'Direct');
        } else {
             this.setMode(config.renderMode || 'Direct');
        }

        // LAZY LOGIC: Only compile the ACTIVE shader. Mark other as dirty.
        if (this.currentMode === 'Direct') {
            this.compileDirect(config);
            this.ptDirty = true;
        } else {
            this.compilePT(config);
            this.directDirty = true;
        }

        // 3. Aux Shaders (Always Direct Mode logic, lighter)
        const configAux = { 
            ...config, 
            renderMode: 'Direct' as const,
            lighting: { ...(config.lighting || {}), renderMode: 0.0 }
        };
        
        this.histogramMaterial.fragmentShader = ShaderFactory.generateHistogramShader(configAux);
        this.histogramMaterial.needsUpdate = true;
        
        // Sync Uniforms from Config (Both Modular and Features)
        this.syncConfigUniforms(config);
    }
    
    private compileMode(config: ShaderConfig, mode: 'Direct' | 'PathTracing') {
        const modeConfig = {
            ...config,
            renderMode: mode,
            lighting: { ...(config.lighting || {}), renderMode: mode === 'PathTracing' ? 1.0 : 0.0 }
        };
        const frag = ShaderFactory.generateFragmentShader(modeConfig);
        const checksum = cyrb53(frag).toString(16);

        const mat = mode === 'Direct' ? this.materialDirect : this.materialPT;
        const prevChecksum = mode === 'Direct' ? this.activeDirectChecksum : this.activePTChecksum;

        if (checksum !== prevChecksum) {
            mat.fragmentShader = frag;
            mat.needsUpdate = true;
            if (mode === 'Direct') this.activeDirectChecksum = checksum;
            else this.activePTChecksum = checksum;
            this.shaderDirty = true;
            FractalEvents.emit(FRACTAL_EVENTS.SHADER_CODE, frag);
        }
        this.lastGeneratedFrag = frag;
        if (mode === 'Direct') this.directDirty = false;
        else this.ptDirty = false;
    }

    private compileDirect(config: ShaderConfig) { this.compileMode(config, 'Direct'); }
    private compilePT(config: ShaderConfig) { this.compileMode(config, 'PathTracing'); }

    /**
     * Two-stage compile: Stage 1 — Generate and apply a preview shader with lighting stubs.
     * This compiles in <1s on Windows/Chrome (fxc DCEs all formula copies from lighting paths).
     * Returns true if a new preview shader was actually generated.
     *
     * @assumption Returns FALSE when lighting is already off (preview == full).
     *   CompileScheduler drops to single-stage in that case — there is no
     *   preview material to swap to.
     */
    public compilePreview(config: ShaderConfig): boolean {
        this.storedConfig = config;

        const lighting = config.lighting as LightingState;
        if (lighting && lighting.renderMode !== undefined) {
            this.setMode(lighting.renderMode === 1.0 ? 'PathTracing' : 'Direct');
        } else {
            this.setMode(config.renderMode || 'Direct');
        }

        // If lighting is already disabled, preview === full — skip two-stage
        if (lighting && !lighting.advancedLighting) {
            return false;
        }

        // Build preview config with advancedLighting forced off
        const previewConfig: ShaderConfig = {
            ...config,
            lighting: { ...(config.lighting || {}), advancedLighting: false }
        };

        if (this.currentMode === 'Direct') {
            this.compileDirect(previewConfig);
            this.ptDirty = true;
        } else {
            this.compilePT(previewConfig);
            this.directDirty = true;
        }

        // Sync uniforms (formulas, etc.)
        this.syncConfigUniforms(config);

        // Update histogram (always uses Direct mode)
        const configAux = {
            ...config,
            renderMode: 'Direct' as const,
            lighting: { ...(config.lighting || {}), renderMode: 0.0 }
        };
        this.histogramMaterial.fragmentShader = ShaderFactory.generateHistogramShader(configAux);
        this.histogramMaterial.needsUpdate = true;

        this.isPreviewActive = true;
        return true;
    }

    /**
     * Two-stage compile: Stage 2 — Build a full-quality ShaderMaterial for async compilation.
     * Returns a new material (sharing mainUniforms) that can be compiled on a dummy scene
     * via renderer.compileAsync() without blocking the render loop.
     */
    public buildFullMaterial(config: ShaderConfig): THREE.ShaderMaterial {
        const lighting = config.lighting as LightingState;
        let targetMode: 'Direct' | 'PathTracing';
        if (lighting && lighting.renderMode !== undefined) {
            targetMode = lighting.renderMode === 1.0 ? 'PathTracing' : 'Direct';
        } else {
            targetMode = config.renderMode || 'Direct';
        }

        const modeConfig = targetMode === 'Direct'
            ? { ...config, renderMode: 'Direct' as const, lighting: { ...(config.lighting || {}), renderMode: 0.0 } }
            : { ...config, renderMode: 'PathTracing' as const, lighting: { ...(config.lighting || {}), renderMode: 1.0 } };

        const frag = ShaderFactory.generateFragmentShader(modeConfig);
        const checksum = cyrb53(frag).toString(16);

        const fullMat = new THREE.ShaderMaterial({
            vertexShader: VERTEX_SHADER,
            fragmentShader: frag,
            uniforms: this.mainUniforms, // Share uniforms — no duplication
            depthWrite: false, depthTest: false,
            blending: THREE.NoBlending,
            glslVersion: THREE.GLSL3
        });

        // Store metadata for swapFullMaterial
        (fullMat as any)._gmtChecksum = checksum;
        (fullMat as any)._gmtFrag = frag;
        (fullMat as any)._gmtMode = targetMode;

        return fullMat;
    }

    /**
     * Two-stage compile: Swap the async-compiled full material into the active slot.
     * Called after renderer.compileAsync() resolves.
     *
     * @assumption Disposes the OLD material before reassigning
     *   `materialDirect` / `materialPT`. Anything that cached a reference
     *   to the old material (outside the `mainMaterial` getter) is at
     *   risk. The scheduler reassigns the mesh via `sceneCtrl.setMaterial`.
     */
    public swapFullMaterial(fullMat: THREE.ShaderMaterial): void {
        const checksum = (fullMat as any)._gmtChecksum as string;
        const frag = (fullMat as any)._gmtFrag as string;
        const targetMode = (fullMat as any)._gmtMode as 'Direct' | 'PathTracing' || this.currentMode;
        this.setMode(targetMode);

        if (targetMode === 'Direct') {
            this.materialDirect.dispose();
            this.materialDirect = fullMat;
            this.activeDirectChecksum = checksum;
            this.directDirty = false;
        } else {
            this.materialPT.dispose();
            this.materialPT = fullMat;
            this.activePTChecksum = checksum;
            this.ptDirty = false;
        }

        this.lastGeneratedFrag = frag;
        this.isPreviewActive = false;
        this.shaderDirty = true;
        FractalEvents.emit(FRACTAL_EVENTS.SHADER_CODE, frag);
    }
    
    /** `clampEnds`: the environment's Gradient ground (uEnvGradient), read at dir.y from straight
     *  down (0) to straight up (1): a repeating ramp blended its two ends there (a dot at each pole). */
    private _makeGradientTexture(buffer: Uint8Array, clampEnds = false): THREE.DataTexture {
        const tex = new THREE.DataTexture(buffer as any, 256, 1, THREE.RGBAFormat);
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.wrapS = clampEnds ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
        tex.needsUpdate = true;
        return tex;
    }

    /** mapGradients: the Gradient Maps' gradients, a row each of one texture (features/gradientMaps.ts), so
     *  all of them cost one texture unit. Alpha: the brightness of the colour as picked, 0 to 1. */
    private mapGradients: THREE.DataTexture | null = null;
    private writeMapGradient(row: number, buffer: Uint8Array, source: GradientStop[] | GradientConfig) {
        if (!this.mapGradients) {
            // Half floats: Bump reads the slope of the brightness, and bytes would terrace it.
            const tex = new THREE.DataTexture(new Uint16Array(256 * MAP_COUNT * 4), 256, MAP_COUNT, THREE.RGBAFormat, THREE.HalfFloatType);
            tex.minFilter = tex.magFilter = THREE.LinearFilter;
            tex.wrapS = THREE.RepeatWrapping;
            this.mainUniforms['uMapGradients'].value = this.mapGradients = tex;
        }
        const out = this.mapGradients.image.data as unknown as Uint16Array, at = row * 1024;
        const half = THREE.DataUtils.toHalfFloat, brightness = gradientBrightness(source);
        for (let i = 0; i < 1024; i += 4) {
            for (let c = 0; c < 3; c++) out[at + i + c] = half(buffer[i + c] / 255);
            out[at + i + 3] = half(brightness[i / 4]);
        }
        this.mapGradients.needsUpdate = true;
    }

    public getUniform(key: string): any {
        return this.mainUniforms[key]?.value;
    }

    // ---------------------------------------------------------------- ENV OVERLAY
    // The environment is three layers (ADR-0144). The GROUND is materials.envSource (Solid,
    // Gradient, or the loaded sky image, which stays bound to uEnvMapTexture). The SKY
    // (materials.skyEnabled: Hosek-Wilkie's atmosphere, lit by the Suns skySuns picks, with its
    // Horizon and its Clouds) and the SUN lights are drawn on the GPU by the environment's own
    // program (EnvironmentPasses, Stage G) into the overlay textures env.ts lays over the ground
    // (uEnvOverlay, uEnvSuns), 1024 x 512 in the environment's frame, on EVERY change, at once: no
    // small bake, no settle. This side keeps what must be CPU: each sun's Hosek-Wilkie coefficients
    // and light, the night factor, the clouds' threshold (the features/sunsky pack* functions), the
    // Sky's ground albedo, and the ground light. Path tracing keeps the suns in the overlay and samples
    // them through the importance map, built from the GPU's own composite (CDF WORKER below); Direct
    // mode lights them as directional lights (UniformManager, grep SUN LIGHTS), dimmed by the clouds
    // in front of them as the GPU drew them (STATS: `sunTransmittance`, read back).
    // READBACKS: a bake's STATS (each sun's cloud transmittance; the Sky's light on a level surface;
    // the ground's and the Sky's averages) come back asynchronously, a frame or so later; then the
    // ground light and the rough-reflection average are set and, in path tracing, the composite is
    // rendered and read back for the importance map. `flushEnvironment` does all of it at once.
    // NIGHT (Stage E): the bake also sets how visible the stars are (uEnvNight, sunSky.ts
    // starVisibility), for the backdrop pass, which draws them.
    // THE BACKDROP (Stage G): what the camera sees behind the fractal is drawn by the environment's
    // backdrop pass, per output pixel at full detail, for the frame (or the bucket) plus a margin,
    // whenever anything it shows changes (renderBackdrop); the main shader looks it up (main.ts
    // backdropAt).
    // GROUND LIGHT: a Lit ground (materials.groundLit) is a reflectance lit by the suns and the Sky
    // on a level surface: uGroundLight = E / pi, (1, 1, 1) while Lit is off; the shader (env.ts)
    // and the composite both multiply the ground by it.
    // IRRADIANCE (Stage H): Direct mode's ambient is the environment's irradiance (the lit Ground
    // under the Sky) on nine spherical harmonics, rendered by the environment's irradiance pass into
    // a 9 x 1 float texture the main shader reads (uEnvIrradiance), whenever anything it integrates
    // changed (renderIrradiance); never in path tracing, which samples the environment itself.
    private envImage: THREE.Texture | null = null;
    /** The image's own importance map, kept so the overlay's can replace it and give it back. */
    private envImageCDF: EnvCDFTextures | null = null;
    /** The image resampled to GROUND_SIZE RGB (raw), for the Sky's ground albedo: read once per image. */
    private envGround: { tex: THREE.Texture; rgb: Float32Array } | null = null;
    private overlayCDF: EnvCDFTextures | null = null;
    /** The Sun lights (their keys) the live importance map was built from (null: none), and those of
     *  the composite in flight and of the worker's job. */
    private cdfSunKeys: Set<string> | null = null;
    private compositeSunKeys: string[] = [];
    private cdfJobSunKeys: string[] = [];
    private overlayOn = false;
    private envKey = '';
    private envDirty = true;
    /** The visible Sun lights, environment frame, light order (setEnvSuns). */
    private envSuns: EnvSun[] = [];
    private envSunsKey = '';
    /** Each visible Sun light's own key, in envSuns order (sunsLagging). */
    private envSunKeys: string[] = [];
    private passes: EnvironmentPasses | null = null;
    private renderer: THREE.WebGLRenderer | null = null;
    /** What the last bake drew: its readbacks belong to it. */
    private baked: BakedEnv | null = null;
    private bakeGen = 0;
    /** Each baked sun's cloud transmittance (STATS), for Direct mode's lights. */
    private sunT: number[] = [];
    private fieldStats: FieldStats | null = null;
    /** Path tracing wants a new importance map (the stats of a newer bake have landed). */
    private compositeWanted = false;
    private cdfWorker: Worker | null = null;
    private cdfBusy = false;
    private cdfGen = 0;
    private pollTimer: ReturnType<typeof setTimeout> | null = null;
    /** Bumps whenever the environment's own uniforms change (the backdrop re-renders). */
    private envVersion = 0;
    /** The baked suns' brightest radiance (the half-float scales). */
    private sunPeak = 0;
    private backdropKey = '';
    /** A bucket render's current bucket, full-output pixels (x, y, w, h); null = the whole frame. */
    private backdropRegion: [number, number, number, number] | null = null;
    /** Uniforms whose CHANGE can change the overlay (config syncs re-send every value). */
    private static readonly ENV_UNIFORMS = new Set(['uEnvSource', 'uUseEnvMap', 'uEnvMapColorSpace', 'uSkyEnabled', 'uSkyTurbidity', 'uEnvStrengthSlider', 'uFogColor', 'uEnvGradient',
        'uSkyHorizon', 'uCloudCover', 'uCloudSize', 'uCloudDensity', 'uCloudDrift', 'uGroundLit']);
    private static readonly GROUND_SIZE = [256, 128] as const;
    /** Set by FractalEngine: a new sky invalidates the accumulated image. */
    public onEnvChanged: (() => void) | null = null;

    /** A sky image arrived (renderWorker): the ground's image. */
    public setEnvImage(tex: THREE.Texture) {
        if (this.envImage && this.envImage !== tex) this.envImage.dispose();
        this.envImage = tex;
        this.bindEnv(tex);
        this.scheduleEnv();
    }

    /** The render mode changed: the overlay is baked per mode (suns only in path tracing). */
    private setMode(mode: 'Direct' | 'PathTracing') {
        if (mode === this.currentMode) return;
        this.currentMode = mode;
        this.scheduleEnv();
    }

    /**
     * The visible Sun lights, from UniformManager's light packing (every frame): copied and
     * acted on only when they change.
     */
    public setEnvSuns(suns: EnvSun[]) {
        const keys = suns.map((s) => `${s.shape} ${s.size} ${s.aspect} ${s.roll} ${s.softness} ${s.dir} ${s.up} ${s.rgb} ${s.phase} ${s.moonLight};`);
        const key = keys.join('');
        if (key === this.envSunsKey) return;
        this.envSunsKey = key;
        this.envSunKeys = keys;
        this.envSuns = suns.map((s) => ({ ...s, dir: [...s.dir], up: [...s.up], rgb: [...s.rgb], moonLight: s.moonLight ? [...s.moonLight] : null }));
        this.scheduleEnv();
    }

    /** Each visible Sun light's cloud transmittance, as the GPU drew the clouds (STATS readback; a
     *  frame late while things change, exact after flushEnvironment). 1 before the first. */
    public sunTransmittance(index: number): number {
        return this.sunT[index] ?? 1;
    }

    private scheduleEnv() {
        this.envDirty = true;
    }

    /**
     * The environment's work for this frame, before its render (FractalEngine.compute): a bake on
     * any change, and in path tracing the composite for a new importance map once a bake's stats
     * have landed.
     */
    public renderEnvironment(renderer: THREE.WebGLRenderer) {
        this.renderer = renderer;
        if (this.envDirty) this.updateEnvironment(renderer, false);
        this.stepComposite(renderer, false);
        if (this.pictureWanted && !this.pictureTimer) this.followPicture();
    }

    /** THE LIGHT PADS' PICTURE (features/sunsky/envPicture.ts): while a pad is open, the surroundings are
     *  drawn small and handed to `onPicture` whenever they change. No render reads it. */
    private pictureWanted = false;
    private pictureKey = '';
    private pictureTimer: ReturnType<typeof setTimeout> | null = null;
    public onPicture: ((data: Float32Array) => void) | null = null;
    public wantPicture(on: boolean) {
        this.pictureWanted = on;
        this.pictureKey = '';
        if (on) this.followPicture();
    }
    /** Until the pads have the surroundings as they are, on its own clock: a finished render draws no frames. */
    private followPicture() {
        this.pictureTimer = null;
        if (this.pictureWanted && this.renderer && this.stepPicture(this.renderer)) this.pictureTimer = setTimeout(() => this.followPicture(), 8);
    }
    /** One step towards it. Whether there is more to do. */
    private stepPicture(renderer: THREE.WebGLRenderer): boolean {
        const passes = this.ensurePasses();
        if (passes.pictureRead.pending) {
            const data = passes.pictureRead.collect(renderer);
            if (!data) return true;
            this.onPicture?.(data);
        }
        // What it shows: the irradiance's inputs without the Rotation (it is in the environment's frame).
        const key = this.surroundingsKey();
        if (this.envDirty || key === this.pictureKey) return false;   // a bake to come brings the next frame, and that this
        if (passes.ready(renderer, 'picture')) {
            this.pictureKey = key;
            passes.picture(renderer);
        }
        return true;
    }

    /** Text that changes with the Ground (lit) and the Sky, as the shaders read them, bar the Rotation. */
    private surroundingsKey(): string {
        const vec = (k: string) => this.uniformKey(k);
        const tex = (k: string) => this.textureKey(k);
        return [this.envVersion, vec('uEnvSource'), vec('uFogColorLinear'), tex('uEnvGradient'),
            vec('uUseEnvMap'), tex('uEnvMapTexture'), vec('uEnvMapColorSpace'), vec('uEnvAvgColor'), vec('uEnvMaxMip'),
            vec('uGroundLight'), vec('uEnvOverlayOn'), tex('uEnvOverlay')].join('|');
    }

    /**
     * Bake the environment NOW, for the inputs as they stand, and wait for everything a frame reads
     * from it: the stats (ground light, Direct's cloud dimming) and in path tracing the importance
     * map, built on this thread. For a frame rendered synchronously after its state is applied
     * (WorkerExporter renderFrame, GmtBucketHost beginRender): its timed work cannot run inside it.
     * Returns whether anything a light reads changed (the caller re-syncs its lights). A no-op when
     * all of it is current.
     */
    public flushEnvironment(renderer: THREE.WebGLRenderer | null = this.renderer): boolean {
        if (!renderer) return false;
        this.renderer = renderer;
        let changed = false;
        if (this.envDirty) changed = this.updateEnvironment(renderer, true);
        const passes = this.passes;
        if (passes?.statsRead.pending) {
            const tag = passes.statsRead.tag;
            const data = passes.statsRead.collect(renderer, true);
            if (data && this.baked && tag === this.baked.gen) { this.applyStats(data, this.baked); changed = true; }
        }
        if (this.baked?.pt && this.overlayOn && (this.compositeWanted || passes?.compositeRead.pending || this.cdfBusy)) {
            passes?.compositeRead.cancel(renderer);
            this.cdfGen++;                    // a CDF still in the worker is dropped when it lands
            this.cdfBusy = false;
            this.compositeWanted = true;
            this.stepComposite(renderer, true);
            changed = true;
        }
        // Direct's ambient, after the stats (the Lit ground's light). The main shader reads it on the
        // GPU: nothing for the caller to re-sync.
        this.renderIrradiance(renderer, true);
        return changed;
    }

    /** A bucket render's bucket (full-output pixels), or null for the whole frame (GmtBucketHost). */
    public setBackdropRegion(region: [number, number, number, number] | null) {
        this.backdropRegion = region;
    }

    /**
     * THE BACKDROP for the frame about to render (FractalEngine.pipelineRender; WorkerExporter after
     * its flush): the backdrop pass over the frame, or the current bucket, plus a margin wide enough
     * for the lens (the main shader clamps a ray past it to the edge), re-rendered only when
     * something it shows changed: the camera, the output, the environment, the levels.
     */
    public renderBackdrop(renderer: THREE.WebGLRenderer) {
        const passes = this.ensurePasses();
        // A bucket render (a region) or an export frame cannot wait for the background compile.
        const sync = this.syncBackdrop || this.backdropRegion !== null;
        // Direct's ambient first: a live frame that brings it a new one starts its samples over
        // (this frame is the first). A synchronous frame had it from flushEnvironment.
        if (this.renderIrradiance(renderer, sync) && !sync) this.onEnvChanged?.();
        if (!passes.ready(renderer, 'backdrop', sync)) return;
        const u = this.mainUniforms;
        const full = u[Uniforms.FullOutputResolution].value as THREE.Vector2;
        const m = this.backdropMargin();
        const r = this.backdropRegion;
        const rect: [number, number, number, number] = r
            ? [r[0] - m, r[1] - m, r[2] + 2 * m, r[3] + 2 * m]
            : [-m, -m, Math.round(full.x) + 2 * m, Math.round(full.y) + 2 * m];
        const vec = (k: string) => this.uniformKey(k);
        const tex = (k: string) => this.textureKey(k);
        const key = [rect.join(','), full.x, full.y, this.envVersion,
            vec('uCamForward'), vec('uCamBasisX'), vec('uCamBasisY'), vec('uCamType'), vec('uDOFStrength'),
            vec('uEnvRotationMatrix'), vec('uEnvSource'), vec('uFogColorLinear'), tex('uEnvGradient'), vec('uUseEnvMap'), tex('uEnvMapTexture'),
            vec('uEnvMapColorSpace'), vec('uEnvAvgColor'), vec('uEnvMaxMip'), vec('uGroundLight'),
            vec('uEnvBackgroundStrength'), vec('uEnvVisible'), vec('uSkyStars')].join('|');
        if (key === this.backdropKey) return;
        this.backdropKey = key;
        const scale = Math.max(1, this.sunPeak * this.num('uEnvVisible', 1) / 30000);
        const out = passes.backdrop(renderer, rect, scale);
        this.assignTexture('uBackdrop', out.texture);
        (u.uBackdropRect.value as THREE.Vector4).set(rect[0], rect[1], rect[2], rect[3]);
        (u.uBackdropTexel.value as THREE.Vector2).set(1 / out.size[0], 1 / out.size[1]);
        u.uBackdropScale.value = scale;
    }

    /** A main uniform's value as text, for the passes' change keys. */
    private uniformKey(k: string): string {
        const v = this.mainUniforms[k]?.value;
        return v && typeof v === 'object' && 'toArray' in v ? (v as { toArray(): number[] }).toArray().join(',') : String(v);
    }
    private textureKey(k: string): string { return (this.mainUniforms[k]?.value as THREE.Texture | null)?.uuid ?? '-'; }

    private irradianceKey = '';
    /**
     * IRRADIANCE: render Direct's ambient (EnvironmentPasses.irradiance) when anything it integrates
     * changed: the ground (its source, Solid colour, Gradient, image and its profile and mips), the
     * Lit ground's light, the Sky (envVersion bumps on every bake and its stats), the environment's
     * Rotation (the result is in the world frame). Strength and fog are applied by the main shader.
     * Not in path tracing; a return to Direct finds the key changed if the environment did. Until
     * the program first compiles the texture is zeros (no ambient), and the frame that brings the
     * first one restarts accumulation (renderBackdrop). Returns whether it rendered.
     */
    private renderIrradiance(renderer: THREE.WebGLRenderer, sync: boolean): boolean {
        if (this.currentMode === 'PathTracing') return false;
        const passes = this.ensurePasses();
        const key = `${this.uniformKey('uEnvRotationMatrix')}|${this.surroundingsKey()}`;
        if (key === this.irradianceKey) return false;
        if (!passes.ready(renderer, 'irradiance', sync)) return false;
        this.irradianceKey = key;
        passes.irradiance(renderer);
        return true;
    }

    /** Compile the backdrop synchronously (an export frame cannot wait for the background compile). */
    private syncBackdrop = false;

    /** Render the backdrop now, its program compiled at once if it is not yet (a synchronous frame). */
    public renderBackdropNow(renderer: THREE.WebGLRenderer) {
        this.syncBackdrop = true;
        try { this.renderBackdrop(renderer); } finally { this.syncBackdrop = false; }
    }

    /**
     * The backdrop's margin, output pixels: the lens's widest swing (main.ts depth of field: up to
     * 1.3 x 1.16 x Camera Blur over the focus distance) in pixels, plus 2; at most 256 (past it the
     * main shader reads the edge).
     */
    private backdropMargin(): number {
        const dof = this.num('uDOFStrength', 0), type = this.num('uCamType', 0);
        if (!(dof > 1e-6) || (type > 0.5 && type < 1.5)) return 2;
        const H = (this.mainUniforms[Uniforms.FullOutputResolution].value as THREE.Vector2).y;
        const basisY = this.mainUniforms[Uniforms.CamBasisY].value as THREE.Vector3;
        const pix = type > 1.5 ? Math.PI / H : 2 * basisY.length() / H;
        const lens = 1.3 * 1.16 * dof / Math.max(this.num('uDOFFocus', 1), 1e-6);
        return Math.min(256, Math.ceil(lens / Math.max(pix, 1e-9)) + 2);
    }

    /**
     * The environment as the main shader returns it as light (env.ts envLight at roughness 0, at
     * Strength, the suns in it in path tracing), 1024 x 512 RGBA float, rows from straight down,
     * after a flush. Null while there is no Sky and no baked Sun. For debug tools and the PT Lab,
     * which hands Mitsuba this very picture.
     */
    public captureEnvironment(renderer: THREE.WebGLRenderer): { width: number; height: number; data: Float32Array } | null {
        this.flushEnvironment(renderer);
        const passes = this.passes, baked = this.baked;
        if (!passes || !baked || !this.overlayOn) return null;
        const gl = this.mainUniforms['uGroundLight']?.value as THREE.Vector3;
        const data = passes.composite(renderer, gl, this.num('uEnvStrengthSlider', 1), baked.pt && baked.suns.length > 0, baked.gen, true);
        return data ? { width: ENV_W, height: ENV_H, data } : null;
    }

    private num(key: string, fallback: number): number {
        const v = this.mainUniforms[key]?.value;
        return typeof v === 'number' ? v : typeof v === 'boolean' ? (v ? 1 : 0) : fallback;
    }

    /** The ground layer as the CPU needs it (the Sky's albedo), and a key that changes when it does. */
    private groundSpec(): { key: string; spec: () => GroundSpec } {
        const source = this.num('uEnvSource', 1);
        if (source > 1.5) {
            const c = this.mainUniforms['uFogColor']?.value as { r: number; g: number; b: number } | undefined;
            const color = c ? [inverseACES(c.r), inverseACES(c.g), inverseACES(c.b)] : [0, 0, 0];   // uFogColorLinear
            return { key: `solid ${color}`, spec: () => ({ kind: 'solid', color }) };
        }
        if (source > 0.5) {
            const data = ((this.mainUniforms['uEnvGradient']?.value as THREE.DataTexture | null)?.image?.data ?? new Uint8Array(1024)) as Uint8Array;
            let h = 2166136261;
            for (let k = 0; k < data.length; k++) h = Math.imul(h ^ data[k], 16777619);
            const ramp = Uint8Array.from(data);
            return { key: `gradient ${h >>> 0}`, spec: () => ({ kind: 'gradient', ramp }) };
        }
        if (this.num('uUseEnvMap', 0) < 0.5) return { key: 'procedural', spec: () => ({ kind: 'procedural' }) };
        const img = this.envImage;
        if (!img) return { key: 'none', spec: () => ({ kind: 'solid', color: [0, 0, 0] }) };
        const profile = Math.round(this.num('uEnvMapColorSpace', 0));
        return {
            key: `image ${img.uuid} ${profile}`,
            spec: () => {
                if (this.envGround?.tex !== img) {
                    const src = this.readEnvImage(img);
                    this.envGround = src ? { tex: img, rgb: groundFromImage(src, ...MaterialController.GROUND_SIZE) } : null;
                }
                if (!this.envGround) return { kind: 'solid', color: [0, 0, 0] };
                const [width, height] = MaterialController.GROUND_SIZE;
                return { kind: 'image', rgb: this.envGround.rgb, width, height, profile };
            },
        };
    }

    private ensurePasses(): EnvironmentPasses {
        if (!this.passes) {
            this.passes = new EnvironmentPasses(this.mainUniforms);
            // A program came in: bake what waited for it (and wake an idle render loop).
            this.passes.onReady = () => { this.envDirty = true; this.onEnvChanged?.(); };
            this.assignTexture('uEnvIrradiance', this.passes.irradianceTexture);
        }
        return this.passes;
    }

    /**
     * Bake for the inputs as they stand (the Sky's inputs, the ground, the suns, the render mode).
     * Acts only on a real change of what it bakes: every config update re-syncs every uniform, so
     * anything less re-baked and reset accumulation on every bloom or grading tweak. Returns whether
     * it baked.
     */
    private updateEnvironment(renderer: THREE.WebGLRenderer, sync: boolean): boolean {
        this.envDirty = false;
        const pt = this.currentMode === 'PathTracing';
        const skyOn = this.num('uSkyEnabled', 0) > 0.5;
        const groundLit = this.num('uGroundLit', 0) > 0.5;
        const suns = this.envSuns;
        const sunsInBake = pt && suns.length > 0;
        // DIRECT_BAKED_SUN: Direct lights a Sun as a directional light, but a large one (a Softbox, Strip
        // or Ring) takes its highlight from this bake of it: the overlay's Sun image is drawn in Direct
        // too, with the large ones only, and copied onto an octahedral map (uEnvSunsOct) that
        // shading.ts reads (sunsHighlight); pbr.ts drops their own while it is live (directSunsBaked).
        const directSuns = !pt && suns.some((s) => sunHalfAngle(s) > DIRECT_BAKED_SUN_MIN);
        const overlay = skyOn || sunsInBake || directSuns;
        // With the Sky on, the Suns skySuns picks (every one) light the atmosphere and the clouds and
        // have the real sun's light; a Moon's share follows its phase (sunShapes.ts moonLightOf).
        const physical = new Set(skyOn ? skySuns(suns) : []);
        const lit = [...physical].map((s) => (s.shape === 'Moon' ? { ...s, rgb: [s.rgb[0] * s.phase, s.rgb[1] * s.phase, s.rgb[2] * s.phase] as V3 } : s));
        const turbidity = this.num('uSkyTurbidity', 3);
        const horizon = skyOn ? this.num('uSkyHorizon', 0) : 0;
        const clouds = cloudParamsFrom((k, d) => this.num(k, d));
        if (!skyOn) clouds.cover = 0;                      // clouds are in the Sky
        const envStrength = this.num('uEnvStrengthSlider', 1);   // Strength (materials.envIntensity)
        const ground = this.groundSpec();
        const key = JSON.stringify([pt, skyOn, skyOn ? turbidity : 0, ground.key, this.envSunsKey, pt ? envStrength : 0,
            horizon, clouds.cover > 0 ? clouds : null, groundLit]);
        if (key === this.envKey) return false;
        // The environment's programs compile in the background at their first use; the change waits
        // for them (a synchronous frame compiles them now).
        if ((overlay || suns.length) && !this.ensurePasses().ready(renderer, clouds.cover > 0 ? 'bake+clouds' : 'bake', sync)) {
            this.envDirty = true;
            return false;
        }
        this.envKey = key;
        const gen = ++this.bakeGen;
        this.envVersion++;

        if (!overlay && !suns.length) {
            // No Sky and no Sun light: a Lit ground has no light at all.
            this.baked = null;
            this.sunT = [];
            this.sunPeak = 0;
            this.passes?.clear();
            this.setGroundLight(groundLit ? [0, 0, 0] : null);
            this.setOverlayOff();
            this.onEnvChanged?.();
            return true;
        }
        const passes = this.ensurePasses();
        const albedo: V3 = skyOn ? (() => { const g = ground.spec(); const [W, H] = g.kind === 'image' ? [g.width, g.height] : [128, 64]; return groundAlbedo(groundPixels(g, W, H), W, H); })() : [0, 0, 0];
        const night = skyOn ? starVisibility(lit, horizon) : 0;
        passes.setSky(packSky({ suns: lit, turbidity, albedo, horizon }), skyOn, horizon, night);
        if (clouds.cover > 0 && !this.fieldStats) this.fieldStats = fieldStatsFrom(passes.fieldSamples(renderer));
        passes.setClouds(packClouds(clouds, horizon, turbidity,
            lit.map((s) => ({ dir: s.dir, irradiance: cloudSunlight(s.rgb, s.dir, turbidity, horizon) })), this.fieldStats));
        // Each Sun's light (a Moon's when full: its lit profile has its phase), before its clouds; a
        // Sun near the Horizon line flattened by refraction in camera.
        const bakes: SunBake[] = suns.map((s) => ({ ...s, irradiance: sunIrradiance(s.rgb, s.dir, physical.has(s), turbidity, horizon), lightDir: s.moonLight,
            squash: s.shape === 'Sun' && physical.has(s) ? refractionSquash(elevationOf(s.dir, horizon)) : 1 }));
        if (suns.some((s) => s.shape === 'Moon')) this.loadMoonMap(passes);
        passes.setSuns(packSuns(bakes, ENV_W, ENV_H));
        // A small sun is very bright (the real one: ~18000 per unit of Power): stored scaled to fit
        // half floats, scaled back by the shader.
        this.sunPeak = sunsPeak(bakes);
        if (sunsInBake || directSuns) this.setUniform('uEnvSunsScale', this.sunPeak > 30000 ? this.sunPeak / 30000 : 1);
        this.baked = { gen, pt, skyOn, groundLit, suns: suns.slice(), physical, lit, turbidity, horizon, clouds, envStrength, sunKeys: this.envSunKeys };
        const stats = passes.bake(renderer, { sky: skyOn, suns: suns.length > 0, overlay, sunsInBake: sunsInBake || directSuns,
            sunsMin: pt ? -1 : DIRECT_BAKED_SUN_MIN, sunsOct: directSuns, gen, sync });
        if (overlay) {
            this.assignTexture('uEnvOverlay', passes.overlayTexture);
            this.assignTexture('uEnvSuns', passes.sunsTexture);
            this.assignTexture('uEnvSunsOct', directSuns ? passes.sunsOctTexture : null);
            this.directSunsLive = directSuns;
            this.setUniform('uEnvOverlayMaxMip', Math.log2(ENV_W));
            // Direct reads the Sky layer only with the Sky on (its rough end would blend to the average).
            this.setUniform('uEnvOverlayOn', pt || skyOn ? 1 : 0);
            this.overlayOn = true;
            this.syncSunsOn();
            if (!pt) this.dropOverlayCDF();
            if (stats) this.applyStats(stats, this.baked);
            else this.pollSoon();
        } else {
            // Direct mode, Sun lights, no Sky: no clouds, so no dimming; the ground light is the suns'.
            this.sunT = suns.map(() => 1);
            this.setGroundLight(groundLit ? this.sunsOnGround(this.baked, this.sunT) : null);
            this.setOverlayOff();
        }
        this.onEnvChanged?.();
        return true;
    }

    /**
     * SUNS WHILE THE MAP LAGS: in path tracing a Sun light is in the environment, lit through its
     * importance map, which is built in the background ~150 ms after a change (CDF WORKER); while a
     * Sun moves every rebuild is superseded, so the map aims where it was and the Sun lit almost
     * nothing until the drag stopped (2026-12-19). True while a visible Sun is one the live map was
     * not built from: UniformManager then lights the Suns as Direct does, as directional lights, and
     * takes them out of the environment (setSunsAnalytic) until the map catches up. The owner's call
     * over a cone in the path tracer's sky sampling, which made the PT Lab's bonetower render ~35%
     * slower even when off (ADR-0147 update).
     */
    public sunsLagging(): boolean {
        const have = this.cdfSunKeys;
        return this.envSuns.length > 0 && (!have || this.envSunKeys.some((k) => !have.has(k)));
    }

    /** Path tracing lights the Sun lights as directional lights, not through the environment
     *  (sunsLagging). Set by UniformManager in the same sync as their intensities, so the shader
     *  never sees a Sun both ways, whenever the importance map lands. */
    public setSunsAnalytic(on: boolean) {
        if (on === this.sunsAnalytic) return;
        this.sunsAnalytic = on;
        this.syncSunsOn();
    }
    private sunsAnalytic = false;

    /** uEnvSunsOn: the Sun lights are in the environment the shaders read. In path tracing, the bake's
     *  unless they are lit as directional lights (setSunsAnalytic); in Direct, the large Suns'
     *  octahedral map (DIRECT_BAKED_SUN). */
    private syncSunsOn() {
        if (!this.overlayOn) return;   // setOverlayOff zeroes it
        const b = this.baked;
        const on = !!b && (b.pt ? b.suns.length > 0 && !this.sunsAnalytic : this.directSunsLive);
        this.setUniform('uEnvSunsOn', on ? 1 : 0);
    }

    /** DIRECT_BAKED_SUN: the large Sun lights' octahedral map is live (Direct), so UniformManager marks
     *  them and pbr.ts drops their own highlight. */
    public directSunsBaked(): boolean { return this.directSunsLive; }
    private directSunsLive = false;

    private setOverlayOff() {
        this.directSunsLive = false;
        if (!this.overlayOn) return;
        this.overlayOn = false;
        this.setUniform('uEnvOverlayOn', 0);
        this.setUniform('uEnvSunsOn', 0);
        this.dropOverlayCDF();
    }

    /** Give the image's own importance map back (no overlay, or not path tracing). */
    private dropOverlayCDF() {
        if (!this.overlayCDF) return;
        this.applyCDF(this.envImageCDF);
        this.disposeCDF(this.overlayCDF);
        this.overlayCDF = null;
        this.cdfSunKeys = null;
    }

    /**
     * A bake's STATS landed: each sun's cloud transmittance (Direct's lights), the Sky's light on a
     * level surface (the Lit ground's), and the solid-angle averages of the uncovered ground and of
     * the Sky (rough reflections blend to their sum, env.ts uEnvOverlayAvg). Rows of 16 RGBA: row 0
     * per sun (T, total); rows 1-3 per band of the overlay's 64 x 32 mip.
     */
    private applyStats(data: Float32Array, baked: BakedEnv) {
        this.sunT = baked.suns.map((_, k) => (k < 8 ? data[k * 4] : 1));
        const sum = (row: number): V3 => {
            const out: V3 = [0, 0, 0];
            for (let x = 0; x < 16; x++) for (let c = 0; c < 3; c++) out[c] += data[(row * 16 + x) * 4 + c];
            return out;
        };
        const skyUp = sum(1), ground = sum(2), sky = sum(3);
        let w = 0;
        for (let jj = 0; jj < 32; jj++) w += 64 * Math.sin((jj + 0.5) / 32 * Math.PI);
        const light = baked.groundLit ? this.sunsOnGround(baked, this.sunT) : null;
        if (light && baked.skyOn) for (let c = 0; c < 3; c++) light[c] += skyUp[c] / Math.PI;
        this.setGroundLight(light);
        const gl = light ?? [1, 1, 1];
        this.setUniform('uEnvOverlayAvg', new THREE.Vector3((gl[0] * ground[0] + sky[0]) / w, (gl[1] * ground[1] + sky[1]) / w, (gl[2] * ground[2] + sky[2]) / w));
        this.envVersion++;
        if (baked.pt) this.compositeWanted = true;
        this.onEnvChanged?.();
    }

    /** Collect whatever readback has landed; come back while one is pending. */
    private pollSoon() {
        if (!this.pollTimer) this.pollTimer = setTimeout(() => this.poll(), 2);
    }

    private poll() {
        this.pollTimer = null;
        const r = this.renderer, passes = this.passes;
        if (!r || !passes) return;
        let again = false;
        if (passes.statsRead.pending) {
            const tag = passes.statsRead.tag;
            const data = passes.statsRead.collect(r);
            if (!data) again = true;
            else if (this.baked && tag === this.baked.gen) this.applyStats(data, this.baked);
        }
        if (passes.compositeRead.pending) {
            const data = passes.compositeRead.collect(r);
            if (!data) again = true;
            else if (this.overlayOn && this.currentMode === 'PathTracing') this.buildCDF(data, this.compositeSunKeys);
        }
        if (again) this.pollSoon();
    }

    /** In path tracing, once a bake's stats are in: render the composite and read it back (one at a
     *  time; the importance map is built from it off this thread, or here with `sync`). */
    private stepComposite(renderer: THREE.WebGLRenderer, sync: boolean) {
        const passes = this.passes, baked = this.baked;
        if (!passes || !baked?.pt || !this.overlayOn || !this.compositeWanted) return;
        if (!sync && (this.cdfBusy || passes.compositeRead.pending)) return;
        this.compositeWanted = false;
        const gl = this.mainUniforms['uGroundLight']?.value as THREE.Vector3;
        this.compositeSunKeys = baked.sunKeys;
        const data = passes.composite(renderer, gl, baked.envStrength, baked.suns.length > 0, baked.gen, sync);
        if (data) this.applyCDFData(buildEnvCDFData({ data, width: ENV_W, height: ENV_H, channels: 4, isByteData: false }), baked.sunKeys);
        else this.pollSoon();
    }

    // CDF WORKER: the importance map's tables are built in a helper worker (features/reflections/
    // envCdfWorker.ts), so the render thread never stalls on them; the previous map keeps sampling
    // until they land (unbiased: the pdf the path tracer evaluates is always the map it samples). A
    // Sun light it was not built from is lit as a directional light meanwhile (sunsLagging).
    private buildCDF(data: Float32Array, sunKeys: string[]) {
        if (!this.cdfWorker) {
            this.cdfWorker = new Worker(new URL('../features/reflections/envCdfWorker.ts', import.meta.url), { type: 'module' });
            this.cdfWorker.onmessage = (e: MessageEvent<{ id: number; cdf: EnvCDFData }>) => {
                if (e.data.id !== this.cdfGen) return;
                this.cdfBusy = false;
                if (this.overlayOn && this.currentMode === 'PathTracing') this.applyCDFData(e.data.cdf, this.cdfJobSunKeys);
            };
        }
        this.cdfBusy = true;
        this.cdfJobSunKeys = sunKeys;
        this.cdfWorker.postMessage({ id: ++this.cdfGen, data, width: ENV_W, height: ENV_H }, [data.buffer]);
    }

    private applyCDFData(d: EnvCDFData, sunKeys: string[]) {
        const old = this.overlayCDF;
        this.overlayCDF = cdfTexturesOf(d);
        this.cdfSunKeys = new Set(sunKeys);
        this.applyCDF(this.overlayCDF);
        this.disposeCDF(old);
        this.onEnvChanged?.();
    }

    /**
     * THE MOON'S MAP (public/textures/moon, NASA SVS / LROC; credited in the About panel): its colour
     * map, an equirect with the near side at its centre, loaded once, lazily, when a Moon first
     * exists, for the backdrop's Moon (chunks/envPasses.ts moonSeen). Its rows flipped on decode so
     * v runs south to north; its mean luminance (linear) normalises it, so the Moon keeps its light.
     */
    private moonMap: 'none' | 'loading' | 'ready' = 'none';
    private loadMoonMap(passes: EnvironmentPasses) {
        if (this.moonMap !== 'none') return;
        this.moonMap = 'loading';
        const url = `${import.meta.env.BASE_URL ?? '/'}textures/moon/lroc_color_poles_1k.jpg`;
        fetch(url)
            .then((r) => { if (!r.ok) throw new Error(`${r.status}`); return r.blob(); })
            .then((b) => createImageBitmap(b, { imageOrientation: 'flipY', colorSpaceConversion: 'none' }))
            .then((bmp) => {
                const c = new OffscreenCanvas(64, 32), ctx = c.getContext('2d');
                let mean = 0;
                if (ctx) {
                    ctx.drawImage(bmp, 0, 0, 64, 32);
                    const px = ctx.getImageData(0, 0, 64, 32).data;
                    for (let k = 0; k < px.length; k += 4) mean += 0.2126 * (px[k] / 255) ** 2.2 + 0.7152 * (px[k + 1] / 255) ** 2.2 + 0.0722 * (px[k + 2] / 255) ** 2.2;
                    mean /= 64 * 32;
                }
                const tex = new THREE.Texture(bmp as unknown as HTMLImageElement);   // three types a texture's image as a DOM image; an ImageBitmap is what a worker has
                tex.flipY = false;
                tex.wrapS = THREE.RepeatWrapping;
                tex.minFilter = THREE.LinearMipmapLinearFilter;
                tex.magFilter = THREE.LinearFilter;
                tex.generateMipmaps = true;
                tex.needsUpdate = true;
                passes.setMoonTexture(tex, mean > 0 ? 1 / mean : 1);
                this.moonMap = 'ready';
                this.envVersion++;
                this.onEnvChanged?.();
            })
            .catch((e) => { console.warn('[gmt] moon map not loaded:', e); });
    }

    /**
     * GROUND LIGHT: the Sun lights' light on a level surface facing the environment's up, / pi
     * (radiance per unit reflectance): each one's light as the rest of the renderer has it
     * (sunIrradiance; with the Sky on, the real sun's light), behind its clouds (`T`, the GPU's),
     * x the sine of its height above the Horizon line; a Moon also by its phase, as Direct mode
     * lights it (UniformManager). The caller adds the Sky's.
     */
    private sunsOnGround(b: BakedEnv, T: readonly number[]): V3 {
        const out: V3 = [0, 0, 0];
        b.suns.forEach((s, k) => {
            const up = Math.sin(elevationOf(s.dir, b.horizon) * Math.PI / 180);
            if (!(up > 0)) return;
            const f = up / Math.PI * (T[k] ?? 1) * s.phase;
            const e = sunIrradiance(s.rgb, s.dir, b.physical.has(s), b.turbidity, b.horizon);
            for (let c = 0; c < 3; c++) out[c] += e[c] * f;
        });
        return out;
    }

    /** uGroundLight: a Lit ground's light, or exactly (1, 1, 1) (`light` null) while Lit is off. */
    private setGroundLight(light: ArrayLike<number> | null) {
        this.setUniform('uGroundLight', light ? new THREE.Vector3(light[0], light[1], light[2]) : new THREE.Vector3(1, 1, 1));
    }

    /** Point a sampler uniform at a texture in every uniform map, without disposing what it held. */
    private assignTexture(name: string, tex: THREE.Texture | null) {
        for (const s of [this.mainUniforms, this.histogramUniforms, this.displayMaterial.uniforms, this.exportMaterial.uniforms]) {
            if (s[name]) s[name].value = tex;
        }
    }

    /** Bind the ground's sky image with its mips and importance map (null: no image). */
    private bindEnv(tex: THREE.Texture | null) {
        if (tex) {
            this.assignTexture('uEnvMapTexture', tex);
            const img = tex.image as { width: number; height: number };
            this.setUniform('uEnvMaxMip', Math.floor(Math.log2(Math.max(img.width, img.height))));
        }
        this.rebuildEnvCDF(tex);
        this.onEnvChanged?.();
    }

    /**
     * @assumption Propagates to FOUR uniform maps (`mainUniforms`,
     *   `histogramUniforms`, `displayMaterial.uniforms`,
     *   `exportMaterial.uniforms`) and handles plain-object fallbacks for
     *   `postMessage`-stripped THREE types — Vector3 arriving as
     *   `{x,y,z}`, Matrix3/Matrix4 arriving as `{elements:[…]}`. New
     *   uniform types must add fallback paths or worker→main writes
     *   silently no-op.
     * @assumption Skips when the target uniform map lacks the key —
     *   adding a new uniform to `mainUniforms` does not automatically
     *   reach display/export materials unless they share refs.
     */
    public setUniform(key: string, value: any): boolean {
        const changed = this.setUniformInner(key, value);
        // ENV OVERLAY: only a CHANGE counts (config syncs re-send every value).
        if (changed && MaterialController.ENV_UNIFORMS.has(key)) this.scheduleEnv();
        return changed;
    }

    private setUniformInner(key: string, value: any): boolean {
        // Probe value-equality against the current MAIN uniform BEFORE we
        // overwrite it, so FractalEngine.setUniform can skip an accumulation
        // reset when a uniform is re-written with the value it already holds.
        const changed = this.uniformValueChanged(key, value);

        const mapRow = /^uMapGradient(\d+)$/.exec(key);
        if (mapRow) {
            if (value?.isGradientBuffer) this.writeMapGradient(Number(mapRow[1]) - 1, value.buffer, value.source);
            return true;
        }

        let valToAssign = value;

        // Handle boolean values - convert to float for GLSL
        if (typeof value === 'boolean') {
            valToAssign = value ? 1.0 : 0.0;
        }

        // 1. Handle Gradient Buffer Optimization or Array of Stops
        if (value && value.isGradientBuffer) {
             const existingTex = this.mainUniforms[key]?.value;
             if (existingTex instanceof THREE.DataTexture) existingTex.dispose();
             valToAssign = this._makeGradientTexture(value.buffer, key === 'uEnvGradient');
        } else if (Array.isArray(value) && value.length > 0 && typeof (value[0] as GradientStop | null)?.color === 'string') {
            // LEGACY bare `GradientStop[]` only. A `GradientConfig` of either form (ADR-0122 —
            // a ramp gradient is `{ stops: [], ramp }`) is an object, never an array, and every
            // live path bakes it through `generateGradientTextureBuffer` into the
            // `isGradientBuffer` branch above (grep `isGradientBuffer` in
            // store/createFeatureSlice.ts and syncConfigUniforms below). The string test keeps
            // any other array — `[null]`, numbers, a Vector3 / Color array — out of this branch
            // rather than throwing on `value[0].color` or baking it as stops.
            const buffer = generateGradientTextureBuffer(value);
            const existingTex = this.mainUniforms[key]?.value;
            if (existingTex instanceof THREE.DataTexture) existingTex.dispose();
            valToAssign = this._makeGradientTexture(buffer, key === 'uEnvGradient');
        }

        const targets = [
            this.mainUniforms, 
            this.histogramUniforms,
            this.displayMaterial.uniforms,
            this.exportMaterial.uniforms
        ];

        targets.forEach(s => {
            if (!s[key]) return;
            const cur = s[key].value;
            
            // Texture Management
            if (valToAssign instanceof THREE.Texture) {
                if (cur instanceof THREE.Texture && cur !== valToAssign) {
                    cur.dispose();
                }
                s[key].value = valToAssign;
                return;
            }

            // Robust update logic
            // NOTE: After postMessage, THREE types lose prototypes (plain {x,y,z} objects).
            // Always check for plain object fallback to support worker-bridged uniforms.
            if (cur instanceof THREE.Vector3) {
                if (value instanceof THREE.Vector3) cur.copy(value);
                else if (value && typeof value.x === 'number' && typeof value.y === 'number' && typeof value.z === 'number') cur.set(value.x, value.y, value.z);
                else if (typeof value === 'number') cur.setScalar(value);
            }
            else if (cur instanceof THREE.Vector2) {
                if (value instanceof THREE.Vector2) cur.copy(value);
                else if (value && typeof value.x === 'number' && typeof value.y === 'number') cur.set(value.x, value.y);
            }
            else if (cur instanceof THREE.Vector4) {
                if (value instanceof THREE.Vector4) cur.copy(value);
                else if (value && typeof value.x === 'number' && typeof value.y === 'number' && typeof value.z === 'number' && typeof value.w === 'number') cur.set(value.x, value.y, value.z, value.w);
            }
            else if (cur instanceof THREE.Color) {
                if (value instanceof THREE.Color) cur.copy(value);
                else if (value && typeof value.r === 'number') cur.setRGB(value.r, value.g, value.b);
                else cur.set(value);
            }
            // CRITICAL: Matrix Support for AnimationSystem optimization
            // After postMessage, THREE types lose prototypes — handle plain {elements} fallback.
            else if (cur instanceof THREE.Matrix3) {
                 if (value instanceof THREE.Matrix3) cur.copy(value);
                 else if (value && Array.isArray(value.elements)) cur.fromArray(value.elements);
            }
            else if (cur instanceof THREE.Matrix4) {
                 if (value instanceof THREE.Matrix4) cur.copy(value);
                 else if (value && Array.isArray(value.elements)) cur.fromArray(value.elements);
            }
            else if (Array.isArray(cur) && Array.isArray(value)) {
                for(let i=0; i<cur.length; i++) {
                    if (value[i] === undefined) continue;
                    const v = value[i];
                    if (cur[i] instanceof THREE.Vector3) {
                        if (v instanceof THREE.Vector3) cur[i].copy(v);
                        else if (v && typeof v.x === 'number') cur[i].set(v.x, v.y, v.z);
                    }
                    else if (cur[i] instanceof THREE.Color) {
                        if (v instanceof THREE.Color) cur[i].copy(v);
                        else if (v && typeof v.r === 'number') cur[i].setRGB(v.r, v.g, v.b);
                    }
                    else cur[i] = v;
                }
            } else {
                s[key].value = valToAssign;
            }
        });

        return changed;
    }

    /**
     * Cheap value-equality probe against the current MAIN-render uniform.
     * Lets FractalEngine.setUniform skip an accumulation reset when a uniform
     * is re-written with the value it already holds (a common source of
     * spurious resets — display-only re-emits, redundant param writes,
     * probe-driven no-ops).
     *
     * Conservative by design: anything it can't cheaply compare (textures,
     * gradient buffers, arrays, matrices, or a key absent from mainUniforms)
     * reports `true` (changed), so a genuinely-needed reset is never
     * suppressed. Only scalars / Vector2-4 / Color short-circuit.
     */
    private uniformValueChanged(key: string, value: any): boolean {
        const u = this.mainUniforms[key];
        if (!u) return true;
        const cur = u.value;
        let v: any = value;
        if (typeof v === 'boolean') v = v ? 1.0 : 0.0;
        if (v === null || v === undefined) return cur !== v;
        // Types we can't cheaply diff → treat as changed.
        if (v.isGradientBuffer || v instanceof THREE.Texture || Array.isArray(v)) return true;
        if (typeof v === 'number') {
            return typeof cur === 'number' ? Math.abs(cur - v) > 1e-9 : true;
        }
        if (cur instanceof THREE.Vector2) {
            return typeof v.x !== 'number' || Math.abs(cur.x - v.x) > 1e-9 || Math.abs(cur.y - v.y) > 1e-9;
        }
        if (cur instanceof THREE.Vector3) {
            return typeof v.x !== 'number' || Math.abs(cur.x - v.x) > 1e-9 || Math.abs(cur.y - v.y) > 1e-9 || Math.abs(cur.z - v.z) > 1e-9;
        }
        if (cur instanceof THREE.Vector4) {
            return typeof v.x !== 'number' || Math.abs(cur.x - v.x) > 1e-9 || Math.abs(cur.y - v.y) > 1e-9 || Math.abs(cur.z - v.z) > 1e-9 || Math.abs(cur.w - v.w) > 1e-9;
        }
        if (cur instanceof THREE.Color) {
            if (v instanceof THREE.Color || typeof v.r === 'number') {
                return Math.abs(cur.r - v.r) > 1e-9 || Math.abs(cur.g - v.g) > 1e-9 || Math.abs(cur.b - v.b) > 1e-9;
            }
            return true;
        }
        return true;
    }

    public loadTexture(type: 'color' | 'env', dataUrl: string | null) {
        if (!dataUrl) {
            if (type === 'color') this.setUniform('uUseTexture', 0.0);
            return;
        }

        const loader = new THREE.TextureLoader();
        loader.load(dataUrl, (tex) => {
            tex.minFilter = THREE.LinearFilter; 
            tex.magFilter = THREE.LinearFilter;
            tex.needsUpdate = true;

            if (type === 'color') {
                tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
                this.setUniform('uTexture', tex);
                this.setUniform('uUseTexture', 1.0);
            } else {
                tex.mapping = THREE.EquirectangularReflectionMapping;
                tex.minFilter = THREE.LinearMipmapLinearFilter;
                tex.generateMipmaps = true;
                this.setEnvImage(tex);
            }
        });
    }

    /**
     * Rebuild the sky image's luminance CDF (PT_ENV_MIS_IS) and its average. Called when the
     * image is bound (LDR loadTexture, the HDR worker handler). The map is kept: while the
     * environment overlay is on in path tracing, the overlay's map (built from the whole
     * composite) is the live one and this one comes back when it goes. No readable source gives
     * the 1×1 stub (the GLSL handles `uEnvCDFSize == (1,1)` by returning the uniform-sphere pdf).
     */
    public rebuildEnvCDF(tex: THREE.Texture | null) {
        const old = this.envImageCDF;
        this.envImageCDF = null;
        const src = tex && tex.image ? this.readEnvImage(tex) : null;
        if (src) {
            this.envImageCDF = buildEnvCDF(src);
            // Read once already: keep the ground's copy if the overlay will want it.
            if (tex && (this.num('uSkyEnabled', 0) > 0.5 || (this.currentMode === 'PathTracing' && this.envSuns.length))) {
                this.envGround = { tex, rgb: groundFromImage(src, ...MaterialController.GROUND_SIZE) };
            }
        }
        // Solid-angle average -> GetEnvMap blends rough reflections toward it instead of the
        // pole-biased box-mip top (ADR-0069 prefilter). Sentinel -1: LOD capping instead.
        const avg = this.envImageCDF?.avgColor ?? [-1, -1, -1];
        this.setUniform(Uniforms.EnvAvgColor, new THREE.Vector3(avg[0], avg[1], avg[2]));
        if (!this.overlayCDF) this.applyCDF(this.envImageCDF);
        this.disposeCDF(old);
    }

    /** The sky image's pixels for the CPU (env_cdf extractEnvImageSource), or null. */
    private readEnvImage(tex: THREE.Texture): EnvImageSource | null {
        // Lazy 2D-canvas — only allocated for image-backed textures.
        // DataTexture path doesn't need it. Picks OffscreenCanvas in the
        // worker (no `document`) and HTMLCanvasElement on the main thread.
        let canvas2D: { canvas: HTMLCanvasElement | OffscreenCanvas, ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D } | undefined;
        if (!(tex instanceof THREE.DataTexture)) {
            if (typeof document !== 'undefined') {
                const canvas = document.createElement('canvas');
                const ctx = canvas.getContext('2d', { willReadFrequently: true });
                if (!ctx) return null;
                canvas2D = { canvas, ctx };
            } else if (typeof OffscreenCanvas !== 'undefined') {
                const canvas = new OffscreenCanvas(1, 1);
                const ctx = canvas.getContext('2d', { willReadFrequently: true } as any);   // OffscreenCanvas's 2d options type lacks willReadFrequently
                if (!ctx) return null;
                canvas2D = { canvas, ctx: ctx as OffscreenCanvasRenderingContext2D };
            } else {
                return null;
            }
        }
        return extractEnvImageSource(tex, canvas2D);
    }

    /** Make an importance map the live one (null: the stub). Leaves uEnvAvgColor alone. */
    private applyCDF(cdf: EnvCDFTextures | null) {
        if (!cdf) {
            this.setUniform(Uniforms.EnvCDFSize, new THREE.Vector2(1, 1));
            this.setUniform(Uniforms.EnvCDFSubK, 1.0);
            this.setUniform(Uniforms.EnvLumIntegral, 1.0);
            return;
        }
        // Assigned, not setUniform'd: these maps are kept and swapped back (dispose is ours).
        this.assignTexture(Uniforms.EnvCDFMarginal, cdf.marginal);
        this.assignTexture(Uniforms.EnvCDFConditional, cdf.conditional);
        this.assignTexture(Uniforms.EnvCDFSubMarginal, cdf.subMarginal);
        this.assignTexture(Uniforms.EnvCDFSubConditional, cdf.subConditional);
        this.setUniform(Uniforms.EnvCDFSize, new THREE.Vector2(cdf.size.w, cdf.size.h));
        this.setUniform(Uniforms.EnvCDFSubK, cdf.subK);
        this.setUniform(Uniforms.EnvLumIntegral, cdf.lumIntegral);
    }

    private disposeCDF(cdf: EnvCDFTextures | null) {
        if (!cdf) return;
        cdf.marginal.dispose(); cdf.conditional.dispose(); cdf.subMarginal.dispose(); cdf.subConditional.dispose();
    }
    
    /**
     * Imperative gradient upload. Pass the uniform name directly so new
     * DDFS gradient layers don't need a new branch here. DDFS-registered
     * gradient params (`type: 'gradient'` + `uniform: '…'`) are routed
     * automatically by {@link syncConfigUniforms} — this helper is only
     * needed for non-DDFS imperative uploads (e.g. boot seeding).
     */
    public setGradient(stops: GradientStop[] | GradientConfig, uniformName: string) {
        const buffer = generateGradientTextureBuffer(stops);
        this.setUniform(uniformName, { isGradientBuffer: true, buffer });
    }
    
    public syncModularUniforms(pipeline: any[], edges: any[] = []) {
        const modularParams = this.mainUniforms[Uniforms.ModularParams].value as Float32Array;
        updateModularUniforms(pipeline, edges, modularParams);

        (this.histogramUniforms[Uniforms.ModularParams].value as Float32Array).set(modularParams);
    }

    /**
     * Rewrite every uniform-backed param from `config`.
     *
     * `skipUniforms` names uniforms that live modulation currently owns; they
     * are left alone because this writes the RAW BASE and the modulation tick
     * writes base+offset every frame. A config update lands per pointermove
     * during a drag, so without the skip the two alternate — the
     * modulated-slider flicker. Omit it (post-compile callers) to re-establish
     * everything from scratch; the tick corrects modulated ones next frame.
     */
    public syncConfigUniforms(
        config: ShaderConfig,
        skipModularSync: boolean = false,
        skipUniforms?: string[],
    ) {
        const features = featureRegistry.getAll();
        const skip = skipUniforms?.length ? new Set(skipUniforms) : null;

        features.forEach(feat => {
            const featureData = (config as any)[feat.id];
            if (featureData) {
                Object.entries(feat.params).forEach(([key, paramConfig]) => {
                    // Skip image types — they need dedicated texture transfer (data URLs)
                    if (paramConfig.type === 'image') return;
                    if (skip && paramConfig.uniform && skip.has(paramConfig.uniform)) return;
                    if (paramConfig.type === 'gradient' && paramConfig.uniform && featureData[key]) {
                        // Convert gradient stop array to texture buffer
                        const buffer = generateGradientTextureBuffer(featureData[key]);
                        this.setUniform(paramConfig.uniform, { isGradientBuffer: true, buffer, source: featureData[key] });
                        return;
                    }
                    // composeFrom params: recompose from individual component values
                    if (paramConfig.composeFrom && paramConfig.uniform) {
                        const values = paramConfig.composeFrom.map((k: string) => featureData[k]);
                        if (values.every((v: unknown) => v !== undefined)) {
                            if (paramConfig.type === 'vec3') {
                                this.setUniform(paramConfig.uniform, new THREE.Vector3(values[0] as number, values[1] as number, values[2] as number));
                            } else if (paramConfig.type === 'vec2') {
                                this.setUniform(paramConfig.uniform, new THREE.Vector2(values[0] as number, values[1] as number));
                            }
                        }
                        return;
                    }
                    if (paramConfig.uniform && featureData[key] !== undefined) {
                        this.setUniform(paramConfig.uniform, featureData[key]);
                    }
                });
            }
        });
        
        if (!skipModularSync && config.pipeline) {
            this.syncModularUniforms(config.pipeline, config.graph?.edges ?? []);
        }
    }
}
