
import * as THREE from 'three';
import { ShaderConfig, ShaderFactory } from './ShaderFactory';
import { createUniforms } from './UniformSchema';
import { createGGXAlbedoTexture } from '../shaders/ggxAlbedoTable';
import { bakeSky, cloudSunlight, elevationOf, starVisibility, sunIrradiance, type V3 } from '../features/sunsky/sunSky';
import { bakeSun, skySuns, type EnvSun } from '../features/sunsky/sunShapes';
import { bakeClouds, cloudParamsFrom, cloudTransmittance, type CloudParams } from '../features/sunsky/clouds';
import { groundPixels, groundFromImage, groundAlbedo, averageRGB, composeEnvironment, asEnvImageSource, inverseACES, skyIrradianceUp, type GroundSpec } from '../features/sunsky/environment';
import { Uniforms, UniformName } from './UniformNames';
import { updateModularUniforms } from '../utils/GraphCompiler';
import { generateGradientTextureBuffer } from '../../utils/colorUtils';
import { GradientStop, GradientConfig } from '../types';
import { VERTEX_SHADER } from '../shaders/chunks/vertex';
import { generatePostProcessFrag } from '../shaders/chunks/post_process';
import { FractalEvents, FRACTAL_EVENTS } from './FractalEvents';
import { featureRegistry } from './FeatureSystem';
import { LightingState } from '../features/lighting';
import { createBlueNoiseTexture } from '../../data/BlueNoiseData';
import { buildEnvCDF, extractEnvImageSource, type EnvCDFTextures, type EnvImageSource } from '../features/reflections/env_cdf';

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
    
    private _makeGradientTexture(buffer: Uint8Array): THREE.DataTexture {
        const tex = new THREE.DataTexture(buffer as any, 256, 1, THREE.RGBAFormat);
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.wrapS = THREE.RepeatWrapping;
        tex.needsUpdate = true;
        return tex;
    }

    public getUniform(key: string): any {
        return this.mainUniforms[key]?.value;
    }

    // ---------------------------------------------------------------- ENV OVERLAY
    // The environment is three layers (ADR-0144). The GROUND is materials.envSource (Solid,
    // Gradient, or the loaded sky image, which stays bound to uEnvMapTexture). The SKY
    // (materials.skyEnabled: Hosek-Wilkie's atmosphere, lit by the Suns skySuns picks, with its
    // Horizon and its Clouds, features/sunsky/clouds.ts) and the SUN lights are baked here into
    // the overlay textures env.ts lays over the ground (uEnvOverlay, uEnvSuns), in the
    // environment's frame. Clouds in front of a Sun dim it (cloudTransmittance). Path tracing
    // keeps the suns there and samples them through the importance map, built from the same
    // composite the shader forms (features/sunsky/environment.ts); Direct mode lights them as
    // directional lights (UniformManager, grep SUN LIGHTS) and bakes only the sky.
    // NIGHT (Stage E): the bake also sets how visible the stars are (uEnvNight, sunSky.ts
    // starVisibility) and, while that is above 0, the clouds' opacity per texel (uEnvCloudAlpha,
    // R8, the overlay's size and frame); the shader draws the stars (env.ts envStars).
    // GROUND LIGHT: a Lit ground (materials.groundLit) is a reflectance lit by the suns and the Sky
    // on a level surface: uGroundLight = E / pi, (1, 1, 1) while Lit is off; the shader (env.ts)
    // and the composite here (composeEnvironment) both multiply the ground by it.
    //
    // envSettle: a change bakes at 256 x 128 at once (~15 ms; 1024 x 512 with the importance map
    // cost the worker ~190 ms, measured 2026-12-18, so a drag stalled the render; Clouds 0.3 to 1
    // add 4 to 7 ms small and 55 to 105 ms full), and at full size once the inputs have been still
    // for 200 ms. A drag is a run of changes; no interaction flag is needed (the worker's goes
    // stale when the render loop idles).
    private envImage: THREE.Texture | null = null;
    /** The image's own importance map, kept so the overlay's can replace it and give it back. */
    private envImageCDF: EnvCDFTextures | null = null;
    /** The image resampled to 1024 x 512 RGB (raw), for the CPU composite: read once per image. */
    private envGround: { tex: THREE.Texture; rgb: Float32Array } | null = null;
    private overlayTex: THREE.DataTexture | null = null;
    private sunsTex: THREE.DataTexture | null = null;
    private cloudAlphaTex: THREE.DataTexture | null = null;
    private overlayCDF: EnvCDFTextures | null = null;
    private overlayOn = false;
    private envKey = '';
    private envTimer: ReturnType<typeof setTimeout> | null = null;
    private envSettle: ReturnType<typeof setTimeout> | null = null;
    /** The visible Sun lights, environment frame, light order (setEnvSuns). */
    private envSuns: EnvSun[] = [];
    private envSunsKey = '';
    /** Uniforms whose CHANGE can change the overlay (config syncs re-send every value). */
    private static readonly ENV_UNIFORMS = new Set(['uEnvSource', 'uUseEnvMap', 'uEnvMapColorSpace', 'uSkyEnabled', 'uSkyTurbidity', 'uEnvStrengthSlider', 'uFogColor', 'uEnvGradient',
        'uSkyHorizon', 'uCloudCover', 'uCloudSize', 'uCloudDensity', 'uCloudDrift', 'uGroundLit']);
    private static readonly GROUND_SIZE = [1024, 512] as const;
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
        let key = '';
        for (const s of suns) key += `${s.shape} ${s.size} ${s.aspect} ${s.roll} ${s.softness} ${s.dir} ${s.up} ${s.rgb};`;
        if (key === this.envSunsKey) return;
        this.envSunsKey = key;
        this.envSuns = suns.map((s) => ({ ...s, dir: [...s.dir], up: [...s.up], rgb: [...s.rgb] }));
        this.scheduleEnv();
    }

    private scheduleEnv() {
        if (!this.envTimer) this.envTimer = setTimeout(() => this.updateEnvironment(), 0);
    }

    private settleEnv() {
        if (this.envSettle) clearTimeout(this.envSettle);
        this.envSettle = setTimeout(() => {
            this.envSettle = null;
            this.updateEnvironment(true);
        }, 200);
    }

    /**
     * Bake the environment NOW, at full size (and its importance map in path tracing), for the
     * inputs as they stand: no small bake, no 200 ms settle. For a frame rendered synchronously
     * after its state is applied (WorkerExporter renderFrame, GmtBucketHost beginRender): the
     * timed bakes are worker tasks that cannot run inside it, so without this an exported frame
     * showed the previous frame's sky from the small bake (measured 2026-12-18 with Drift
     * keyframed). A no-op when the full bake is already current.
     */
    public flushEnvironment() {
        if (this.envTimer) { clearTimeout(this.envTimer); this.envTimer = null; }
        if (this.envSettle) { clearTimeout(this.envSettle); this.envSettle = null; }
        this.updateEnvironment(true);
    }

    private num(key: string, fallback: number): number {
        const v = this.mainUniforms[key]?.value;
        return typeof v === 'number' ? v : typeof v === 'boolean' ? (v ? 1 : 0) : fallback;
    }

    /** The ground layer as the CPU composite needs it, and a key that changes when it does. */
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

    /**
     * Rebake the overlay after a burst of changes (the Sky's inputs, the ground, the suns, the
     * render mode). Acts only on a real change of what it bakes: every config update re-syncs every
     * uniform, so anything less rebuilt the importance map and reset accumulation on every bloom
     * or grading tweak.
     */
    private updateEnvironment(full = false) {
        this.envTimer = null;
        const pt = this.currentMode === 'PathTracing';
        const skyOn = this.num('uSkyEnabled', 0) > 0.5;
        const groundLit = this.num('uGroundLit', 0) > 0.5;
        const suns = pt ? this.envSuns : [];
        if (!skyOn && !suns.length) {
            // No Sky: a Lit ground has only the Sun lights' light (studio colours, no clouds).
            this.setGroundLight(groundLit ? this.sunsOnGround([], 3, 0, null) : null);
            if (this.overlayOn) {
                this.overlayOn = false;
                this.setUniform('uEnvOverlayOn', 0);
                this.setUniform('uEnvSunsOn', 0);
                this.setUniform('uEnvNight', 0);
                if (this.overlayCDF) {
                    this.applyCDF(this.envImageCDF);
                    this.disposeCDF(this.overlayCDF);
                    this.overlayCDF = null;
                }
                this.onEnvChanged?.();
            }
            this.envKey = '';
            return;
        }
        // With the Sky on, the Suns skySuns picks (every one) light the atmosphere and the clouds and
        // have the real sun's light; a Moon is lit by the first Sun of shape Sun.
        const lit = skyOn ? skySuns(this.envSuns) : [];
        const first = this.envSuns.find((s) => s.shape === 'Sun') ?? null;
        const turbidity = this.num('uSkyTurbidity', 3);
        const horizon = skyOn ? this.num('uSkyHorizon', 0) : 0;
        const clouds = cloudParamsFrom((k, d) => this.num(k, d));
        if (!skyOn) clouds.cover = 0;                      // clouds are in the Sky
        const envStrength = this.num('uEnvStrengthSlider', 1);   // Strength (materials.envIntensity)
        const ground = this.groundSpec();
        const base = JSON.stringify([pt, skyOn, skyOn ? turbidity : 0, ground.key, lit.map((s) => [s.dir, s.rgb, s.shape]),
            pt ? this.envSunsKey : '', pt ? envStrength : 0, horizon, clouds.cover > 0 ? clouds : null,
            groundLit]);
        if (!(this.overlayOn && this.envKey === base) && !full) this.settleEnv();
        const key = full || (this.overlayOn && this.envKey === base) ? base : base + ' small';
        if (this.overlayOn && key === this.envKey) return;

        const W = key === base ? 1024 : 256, H = W / 2;
        const groundRGB = groundPixels(ground.spec(), W, H);
        const overlay = skyOn
            ? bakeSky({ suns: lit, turbidity, albedo: groundAlbedo(groundRGB, W, H), horizon }, W, H)
            : new Float32Array(W * H * 4);
        // The stars' visibility, and the clouds' opacity for them while they show.
        const night = skyOn ? starVisibility(lit, horizon) : 0;
        const cloudAlpha = night > 0 ? new Uint8Array(W * H) : undefined;
        if (clouds.cover > 0) {
            bakeClouds(overlay, W, H, { clouds, horizon, turbidity, opacityOut: cloudAlpha,
                suns: lit.map((s) => ({ dir: s.dir, irradiance: cloudSunlight(s.rgb, s.dir, turbidity, horizon) })) });
        }
        let sunsImg: Float32Array | null = null;
        if (suns.length) {
            sunsImg = new Float32Array(W * H * 4);
            for (const s of suns) {
                // A Sun behind cloud loses its direct light (as Direct mode's, UniformManager).
                const e = sunIrradiance(s.rgb, s.dir, lit.includes(s), turbidity, horizon);
                const T = cloudTransmittance(s.dir, clouds, horizon);
                bakeSun(sunsImg, W, H, { ...s, irradiance: [e[0] * T, e[1] * T, e[2] * T],
                    lightDir: s.shape === 'Moon' && first ? first.dir : null });
            }
        }
        // A Lit ground's light: the suns' (behind their clouds) and the Sky's on a level surface.
        const groundLight = groundLit ? this.sunsOnGround(lit, turbidity, horizon, clouds) : null;
        if (groundLight && skyOn) {
            const e = skyIrradianceUp(overlay, W, H);
            for (let c = 0; c < 3; c++) groundLight[c] += e[c] / Math.PI;
        }
        this.setGroundLight(groundLight);
        // Rough lookups blend to the average of ground and Sky together (env.ts).
        const avg = averageRGB(composeEnvironment(groundRGB, overlay, null, W, H, 1, 0, groundLight), 4, W, H);

        this.overlayTex = this.replaceEnvTexture('uEnvOverlay', this.overlayTex, overlay, W, H, 1);
        this.setUniform('uEnvOverlayMaxMip', Math.log2(W));
        this.setUniform('uEnvOverlayAvg', new THREE.Vector3(avg[0], avg[1], avg[2]));
        if (sunsImg) {
            // A small sun is very bright (the real one: ~15000 per unit of Power): stored scaled
            // to fit half floats, scaled back by the shader.
            let peak = 0;
            for (let k = 0; k < sunsImg.length; k++) if ((k & 3) !== 3 && sunsImg[k] > peak) peak = sunsImg[k];
            const scale = peak > 60000 ? peak / 60000 : 1;
            this.sunsTex = this.replaceEnvTexture('uEnvSuns', this.sunsTex, sunsImg, W, H, 1 / scale);
            this.setUniform('uEnvSunsScale', scale);
        }
        this.setUniform('uEnvSunsOn', sunsImg ? 1 : 0);
        this.setUniform('uEnvOverlayOn', 1);
        if (cloudAlpha) {
            // Read per pixel at the base level only (no mips), laid out as the overlay (flipY).
            const tex = new THREE.DataTexture(cloudAlpha, W, H, THREE.RedFormat, THREE.UnsignedByteType);
            tex.minFilter = THREE.LinearFilter;
            tex.magFilter = THREE.LinearFilter;
            tex.wrapS = THREE.RepeatWrapping;
            tex.generateMipmaps = false;
            tex.unpackAlignment = 1;
            tex.flipY = true;
            tex.needsUpdate = true;
            this.assignTexture('uEnvCloudAlpha', tex);
            this.cloudAlphaTex?.dispose();
            this.cloudAlphaTex = tex;
        }
        this.setUniform('uEnvNight', night);
        // The importance map (path tracing only): the light the shader returns,
        // (ground · (1 - a) + sky) · Strength + suns.
        if (pt) {
            const old = this.overlayCDF;
            this.overlayCDF = buildEnvCDF(asEnvImageSource(composeEnvironment(groundRGB, overlay, sunsImg, W, H, envStrength, 1, groundLight), W, H));
            this.applyCDF(this.overlayCDF);
            this.disposeCDF(old);
        } else if (this.overlayCDF) {
            this.applyCDF(this.envImageCDF);
            this.disposeCDF(this.overlayCDF);
            this.overlayCDF = null;
        }
        this.overlayOn = true;
        this.envKey = key;
        this.onEnvChanged?.();
    }

    /**
     * GROUND LIGHT: the Sun lights' light on a level surface facing the environment's up, / pi
     * (radiance per unit reflectance): each one's light as the rest of the renderer has it
     * (sunIrradiance; `lit` = the Suns with the Sky's physical light), behind its clouds
     * (cloudTransmittance), x the sine of its height above the Horizon line; a Moon also by its
     * phase from the first Sun, as Direct mode lights it (UniformManager). The caller adds the Sky's.
     */
    private sunsOnGround(lit: EnvSun[], turbidity: number, horizon: number, clouds: CloudParams | null): V3 {
        const out: V3 = [0, 0, 0];
        const first = this.envSuns.find((s) => s.shape === 'Sun') ?? null;
        for (const s of this.envSuns) {
            const up = Math.sin(elevationOf(s.dir, horizon) * Math.PI / 180);
            if (!(up > 0)) continue;
            let k = up / Math.PI * (clouds ? cloudTransmittance(s.dir, clouds, horizon) : 1);
            if (s.shape === 'Moon' && first) {
                const a = Math.acos(Math.max(-1, Math.min(1, -(first.dir[0] * s.dir[0] + first.dir[1] * s.dir[1] + first.dir[2] * s.dir[2]))));
                k *= (Math.sin(a) + (Math.PI - a) * Math.cos(a)) / Math.PI;
            }
            const e = sunIrradiance(s.rgb, s.dir, lit.includes(s), turbidity, horizon);
            for (let c = 0; c < 3; c++) out[c] += e[c] * k;
        }
        return out;
    }

    /** uGroundLight: a Lit ground's light, or exactly (1, 1, 1) (`light` null) while Lit is off. */
    private setGroundLight(light: ArrayLike<number> | null) {
        this.setUniform('uGroundLight', light ? new THREE.Vector3(light[0], light[1], light[2]) : new THREE.Vector3(1, 1, 1));
    }

    /** Upload an RGBA float equirect (rows from +Y down) as a half-float sky texture, laid out like
     *  an .hdr upload (flipY), mipmapped, and assign it (not through setUniform: its
     *  dispose-on-replace is done here, after the swap). */
    private replaceEnvTexture(name: string, old: THREE.DataTexture | null, data: Float32Array, W: number, H: number, mul: number): THREE.DataTexture {
        const half = new Uint16Array(data.length);
        for (let i = 0; i < data.length; i++) half[i] = THREE.DataUtils.toHalfFloat(Math.min(65000, data[i] * mul));
        const tex = new THREE.DataTexture(half, W, H, THREE.RGBAFormat, THREE.HalfFloatType);
        tex.mapping = THREE.EquirectangularReflectionMapping;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.wrapS = THREE.RepeatWrapping;
        tex.generateMipmaps = true;
        tex.flipY = true;
        tex.needsUpdate = true;
        this.assignTexture(name, tex);
        old?.dispose();
        return tex;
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

        let valToAssign = value;

        // Handle boolean values - convert to float for GLSL
        if (typeof value === 'boolean') {
            valToAssign = value ? 1.0 : 0.0;
        }

        // 1. Handle Gradient Buffer Optimization or Array of Stops
        if (value && value.isGradientBuffer) {
             const existingTex = this.mainUniforms[key]?.value;
             if (existingTex instanceof THREE.DataTexture) existingTex.dispose();
             valToAssign = this._makeGradientTexture(value.buffer);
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
            valToAssign = this._makeGradientTexture(buffer);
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
                        this.setUniform(paramConfig.uniform, { isGradientBuffer: true, buffer });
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
