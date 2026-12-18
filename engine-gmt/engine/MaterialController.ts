
import * as THREE from 'three';
import { ShaderConfig, ShaderFactory } from './ShaderFactory';
import { createUniforms } from './UniformSchema';
import { createGGXAlbedoTexture } from '../shaders/ggxAlbedoTable';
import { bakeSunSky } from '../features/sunsky/sunSky';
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
import { buildEnvCDF, extractEnvImageSource } from '../features/reflections/env_cdf';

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

/** Solid-angle average of a baked equirect sky (RGBA rows, sin-theta weighted). */
function skyAverage(data: Float32Array, W: number, H: number): [number, number, number] {
    let r = 0, g = 0, b = 0, sa = 0;
    for (let j = 0; j < H; j++) {
        const s = Math.sin(((j + 0.5) / H) * Math.PI);
        for (let i = 0; i < W; i++) {
            const k = (j * W + i) * 4;
            r += data[k] * s; g += data[k + 1] * s; b += data[k + 2] * s; sa += s;
        }
    }
    return sa > 0 ? [r / sa, g / sa, b / sa] : [0, 0, 0];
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
    // ---------------------------------------------------------------- SUN & SKY
    // Two sources share uEnvMapTexture: a loaded sky image (TEXTURE / TEXTURE_HDR in
    // renderWorker) and the generated Sun & Sky (materials.envSource -1, baked here from its
    // params). Both are kept, so switching the source back and forth reloads nothing. While Sun &
    // Sky is the source it also holds the image path's two switches (uUseEnvMap on, linear
    // profile) — the scene's own values are remembered and come back when it is not.
    private envImage: THREE.Texture | null = null;
    private sunSkyTex: THREE.DataTexture | null = null;
    private sunSkyKey = '';
    private sunSkyTimer: ReturnType<typeof setTimeout> | null = null;
    private sunSkySettle: ReturnType<typeof setTimeout> | null = null;
    /** The baked sky's solid-angle average (Direct mode's rough reflections; see bindEnv). */
    private sunSkyAvg: [number, number, number] = [0, 0, 0];
    private envUseMapParam = 0;
    private envColorSpaceParam = 0;
    private static readonly SUN_SKY_UNIFORMS = new Set(['uEnvSource', 'uSunElevation', 'uSunAzimuth', 'uSkyTurbidity', 'uSkyGround', 'uSunSize']);
    /** Set by FractalEngine: a new sky invalidates the accumulated image. */
    public onEnvChanged: (() => void) | null = null;

    /** Which source uEnvMapTexture holds now. */
    private envBound: 'image' | 'sunsky' = 'image';

    /** A sky image arrived (renderWorker). Bound now, or kept for when Sun & Sky is switched off. */
    public setEnvImage(tex: THREE.Texture) {
        if (this.envImage && this.envImage !== tex) this.envImage.dispose();
        this.envImage = tex;
        if (this.envBound === 'image') this.bindEnv(tex);
    }

    /** The render mode changed: Sun & Sky's sky is baked per mode (see updateSunSky). */
    private setMode(mode: 'Direct' | 'PathTracing') {
        if (mode === this.currentMode) return;
        this.currentMode = mode;
        if (this.sunSkyOn() && !this.sunSkyTimer) this.sunSkyTimer = setTimeout(() => this.updateSunSky(), 0);
    }

    private sunSkyOn(): boolean {
        const v = this.mainUniforms['uEnvSource']?.value;
        return typeof v === 'number' && v < -0.5;
    }

    /** Bind a sky texture with its mips and importance map (null: no image, uniform sampling).
     *  `avg` given: no importance map (only the path tracer reads it), just the sky's average,
     *  which Direct mode's rough reflections blend to (ADR-0069). */
    private bindEnv(tex: THREE.Texture | null, avg?: [number, number, number]) {
        if (tex) {
            // Not through setUniform: its dispose-on-replace would throw away the other source.
            for (const s of [this.mainUniforms, this.histogramUniforms, this.displayMaterial.uniforms, this.exportMaterial.uniforms]) {
                if (s['uEnvMapTexture']) s['uEnvMapTexture'].value = tex;
            }
            const img = tex.image as { width: number; height: number };
            this.setUniform('uEnvMaxMip', Math.floor(Math.log2(Math.max(img.width, img.height))));
            if (avg) {
                this.setEnvCDFStub();
                this.setUniform(Uniforms.EnvAvgColor, new THREE.Vector3(avg[0], avg[1], avg[2]));
            } else {
                this.rebuildEnvCDF(tex);
            }
        } else {
            this.rebuildEnvCDF(null);
        }
        this.onEnvChanged?.();
    }

    /**
     * Runs once after a burst of Sun & Sky uniform CHANGES (a slider drag, a scene load). Acts only
     * on a real change: the source switching to or from Sun & Sky, or a Sun & Sky value while it is
     * the source. Every config update re-syncs every uniform (syncConfigUniforms), so anything less
     * rebuilt the importance map and reset accumulation on every bloom or grading tweak.
     */
    private updateSunSky(full = false) {
        this.sunSkyTimer = null;
        const on = this.sunSkyOn();
        if (!on) {
            if (this.envBound === 'sunsky') {
                this.envBound = 'image';
                this.setUniformInner('uUseEnvMap', this.envUseMapParam);       // the scene's own values back
                this.setUniformInner('uEnvMapColorSpace', this.envColorSpaceParam);
                this.bindEnv(this.envImage);
            }
            return;
        }
        const u = (k: string, d: number) => { const v = this.mainUniforms[k]?.value; return typeof v === 'number' ? v : d; };
        const p = { elevation: u('uSunElevation', 35), azimuth: u('uSunAzimuth', 220), turbidity: u('uSkyTurbidity', 3), albedo: u('uSkyGround', 0.3), sunSize: u('uSunSize', 0.5358) };
        // Direct mode lights the sun as a directional light (UniformManager, grep SUN & SKY), so
        // its sky leaves the disc out; the path tracer keeps it in the sky.
        const disc = this.currentMode === 'PathTracing';
        const base = JSON.stringify(p) + (disc ? '' : ' no disc');
        // sunSkySettle: a change bakes the sky at 256x128 at once (~15 ms; 1024x512 cost the
        // worker ~190 ms, measured 2026-12-18, so a drag stalled the render), and at full size
        // once the values have been still for 200 ms. A drag is a run of changes; no
        // interaction flag is needed (the worker's goes stale when the render loop idles).
        if (!(this.sunSkyTex && this.sunSkyKey === base) && !full) this.settleSunSky();
        const key = full || (this.sunSkyTex && this.sunSkyKey === base) ? base : base + ' small';
        if (key === this.sunSkyKey && this.sunSkyTex && this.envBound === 'sunsky') return;
        if (key !== this.sunSkyKey || !this.sunSkyTex) {
            const small = key !== base;
            const { data, width, height } = bakeSunSky(p, small ? 256 : 1024, small ? 128 : 512, disc);
            this.sunSkyAvg = skyAverage(data, width, height);
            const half = new Uint16Array(data.length);
            for (let i = 0; i < data.length; i++) half[i] = THREE.DataUtils.toHalfFloat(data[i]);
            // Laid out like an .hdr upload (rows from the zenith, flipY), so the importance
            // map's row order (env_cdf extractEnvImageSource) is the same.
            const tex = new THREE.DataTexture(half, width, height, THREE.RGBAFormat, THREE.HalfFloatType);
            tex.mapping = THREE.EquirectangularReflectionMapping;
            tex.minFilter = THREE.LinearMipmapLinearFilter;
            tex.magFilter = THREE.LinearFilter;
            tex.wrapS = THREE.RepeatWrapping;
            tex.generateMipmaps = true;
            tex.flipY = true;
            tex.needsUpdate = true;
            this.sunSkyTex?.dispose();
            this.sunSkyTex = tex;
            this.sunSkyKey = key;
        }
        this.envBound = 'sunsky';
        this.setUniformInner('uUseEnvMap', 1);         // held while Sun & Sky is the source
        this.setUniformInner('uEnvMapColorSpace', 1);
        // Only the path tracer reads the importance map; Direct mode needs just the average.
        this.bindEnv(this.sunSkyTex, disc ? undefined : this.sunSkyAvg);
    }

    /** sunSkySettle: (re)start the 200 ms quiet window after which the sky bakes at full size. */
    private settleSunSky() {
        if (this.sunSkySettle) clearTimeout(this.sunSkySettle);
        this.sunSkySettle = setTimeout(() => {
            this.sunSkySettle = null;
            this.updateSunSky(true);
        }, 200);
    }

    public setUniform(key: string, value: any): boolean {
        // SUN & SKY holds the image path's switches while it is the source (see above).
        // The scene's values are remembered; the hold itself is written through setUniformInner.
        if (key === 'uUseEnvMap') { this.envUseMapParam = Number(value) || 0; if (this.sunSkyOn()) value = 1; }
        else if (key === 'uEnvMapColorSpace') { this.envColorSpaceParam = Number(value) || 0; if (this.sunSkyOn()) value = 1; }
        // Only a CHANGE counts: config syncs re-send every value (see updateSunSky).
        const watched = MaterialController.SUN_SKY_UNIFORMS.has(key) && this.mainUniforms[key]?.value !== value;
        const result = this.setUniformInner(key, value);
        if (watched && !this.sunSkyTimer) this.sunSkyTimer = setTimeout(() => this.updateSunSky(), 0);
        return result;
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
                this.setEnvImage(tex);   // binds it, unless Sun & Sky is the source
            }
        });
    }

    /**
     * Rebuild the env-map luminance CDF used by PT_ENV_MIS_IS. Called from
     * the env-map upload paths (LDR loadTexture, HDR worker handler). Falls
     * back to a 1×1 stub if the source can't be read (caller should never
     * see broken sampling — the GLSL already handles `uEnvCDFSize == (1,1)`
     * by returning uniform-sphere PDF).
     */
    public rebuildEnvCDF(tex: THREE.Texture | null) {
        if (!tex || !tex.image) {
            this.setEnvCDFStub();
            return;
        }
        // Lazy 2D-canvas — only allocated for image-backed textures.
        // DataTexture path doesn't need it. Picks OffscreenCanvas in the
        // worker (no `document`) and HTMLCanvasElement on the main thread.
        let canvas2D: { canvas: HTMLCanvasElement | OffscreenCanvas, ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D } | undefined;
        if (!(tex instanceof THREE.DataTexture)) {
            if (typeof document !== 'undefined') {
                const canvas = document.createElement('canvas');
                const ctx = canvas.getContext('2d', { willReadFrequently: true });
                if (!ctx) { this.setEnvCDFStub(); return; }
                canvas2D = { canvas, ctx };
            } else if (typeof OffscreenCanvas !== 'undefined') {
                const canvas = new OffscreenCanvas(1, 1);
                const ctx = canvas.getContext('2d', { willReadFrequently: true } as any);
                if (!ctx) { this.setEnvCDFStub(); return; }
                canvas2D = { canvas, ctx: ctx as OffscreenCanvasRenderingContext2D };
            } else {
                this.setEnvCDFStub();
                return;
            }
        }
        const src = extractEnvImageSource(tex, canvas2D);
        if (!src) { this.setEnvCDFStub(); return; }

        const cdf = buildEnvCDF(src);
        this.setUniform(Uniforms.EnvCDFMarginal, cdf.marginal);
        this.setUniform(Uniforms.EnvCDFConditional, cdf.conditional);
        this.setUniform(Uniforms.EnvCDFSize, new THREE.Vector2(cdf.size.w, cdf.size.h));
        this.setUniform(Uniforms.EnvCDFSubMarginal, cdf.subMarginal);
        this.setUniform(Uniforms.EnvCDFSubConditional, cdf.subConditional);
        this.setUniform(Uniforms.EnvCDFSubK, cdf.subK);
        this.setUniform(Uniforms.EnvLumIntegral, cdf.lumIntegral);
        // Solid-angle average → GetEnvMap blends rough reflections toward it
        // instead of the pole-biased box-mip top (ADR-0069 prefilter).
        this.setUniform(Uniforms.EnvAvgColor, new THREE.Vector3(cdf.avgColor[0], cdf.avgColor[1], cdf.avgColor[2]));
    }

    private setEnvCDFStub() {
        this.setUniform(Uniforms.EnvCDFSize, new THREE.Vector2(1, 1));
        this.setUniform(Uniforms.EnvCDFSubK, 1.0);
        this.setUniform(Uniforms.EnvLumIntegral, 1.0);
        // Sentinel: extraction failed → GetEnvMap falls back to LOD capping.
        this.setUniform(Uniforms.EnvAvgColor, new THREE.Vector3(-1, -1, -1));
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
