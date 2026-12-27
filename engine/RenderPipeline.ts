import * as THREE from 'three';
import { Uniforms } from './UniformNames';
import { VERTEX_SHADER } from '../shaders/chunks/vertex';
// Quality state was a fractal-feature type; treat as a structural shape
// here — only fields RenderPipeline actually reads. Apps with a richer
// quality plugin (engine-gmt/features/quality) supply types that satisfy
// this shape; declaration merging not required.
type QualityState = {
    bufferPrecision?: number;
    precisionMode?: number;
    compilerHardCap?: number;
};
import { createFullscreenPass, type FullscreenPass } from './utils/FullscreenQuad';

const CONVERGENCE_FRAG = `
precision mediump float;
varying vec2 vUv;
uniform sampler2D tA;
uniform sampler2D tB;
uniform vec2 uBoundsMin;
uniform vec2 uBoundsMax;

void main() {
    // Remap UV to the specific region we are measuring
    vec2 uv = mix(uBoundsMin, uBoundsMax, vUv);
    
    vec3 a = texture2D(tA, uv).rgb;
    vec3 b = texture2D(tB, uv).rgb;
    
    // Calculate max component difference (L-inf norm) for brightness change
    vec3 diff = abs(a - b);
    float maxDiff = max(diff.r, max(diff.g, diff.b));
    
    gl_FragColor = vec4(maxDiff, 0.0, 0.0, 1.0);
}
`;

/**
 * @assumption `writeIndex` semantics are inverted — the field points to the
 *   NEXT target to write, so "previous frame" is the target OPPOSITE
 *   `writeIndex`. `getPrevious*` helpers and `getOutputTexture()` invert
 *   this; new callers must NOT assume `writeIndex == the just-written slot`.
 */
export class RenderPipeline {
    // Double-buffered for temporal accumulation and async depth readback
    //
    // @deprecated-name "MRT" naming is historical — these are
    //   single-attachment color-only targets. An older architecture wrote
    //   color to texture[0] and depth to texture[1]; it no longer exists.
    private mrtTargetA: THREE.WebGLRenderTarget | null = null;
    private mrtTargetB: THREE.WebGLRenderTarget | null = null;
    
    // The NEXT target to write (0 = A, 1 = B) — flipped at the END of
    // render(), so at rest it is the OPPOSITE of the just-written target.
    // See the class @invariant above; getOutputTexture() / getPrevious*()
    // all invert it.
    private writeIndex: number = 0;
    
    public frameCount: number = 0;
    public accumulationCount: number = 0; // Public for UI monitoring
    private sampleCap: number = 0; // 0 = Infinite

    // Cached half-float-alpha capability probe. Some mobile GPUs report
    // HALF_FLOAT support but fail framebuffer-completeness when alpha is
    // attached. NOTE: nothing in this class consults it — initTargets() /
    // resize() take the target type from accumFormat(), which reads glCaps()
    // + _qualityState.bufferPrecision only. Its sole reader is
    // checkHalfFloatAlphaSupport(); the worker publishes that result in the
    // BOOTED payload (engine-gmt/engine/worker/renderWorker.ts) for
    // WorkerProxy to mirror. Gating accumFormat() on it is still an open gap.
    private _halfFloatAlphaSupport: boolean | null = null;
    
    public lastCompleteDuration: number = 0;
    private startTime: number = 0;
    
    // ── Convergence Measurement ────────────────────────────────────────
    // Shared by both bucket rendering and viewport accumulation.
    // Renders a diff pass between ping-pong targets, then reads back the
    // max delta. Async path uses a GPU fence to avoid stalling the pipeline.
    private convergenceTarget: THREE.WebGLRenderTarget | null = null;
    private convergenceMaterial: THREE.ShaderMaterial | null = null;
    private convergenceBuffer: Float32Array | null = null;
    private convergenceScene: THREE.Scene | null = null;
    private convergenceCamera: THREE.Camera | null = null;

    // Async convergence readback (fence-based, avoids GPU stall)
    private convergenceFence: WebGLSync | null = null;
    private convergencePending: boolean = false;
    private lastConvergenceResult: number = 1.0;

    // Viewport convergence: periodic measurement during normal accumulation.
    // Skipped during bucket rendering (BucketRenderer manages its own).
    private static readonly VIEWPORT_CONVERGENCE_INTERVAL = 8;
    private _isBucketRendering: boolean = false;
    // Per-GPU-bucket scissor rect (target-local pixels). When set, the main
    // MRT render is clipped to this rect so the fragment shader only runs on
    // bucket pixels — without this, the shader runs at full MRT size and
    // discards everything outside the bucket, which is ~64× wasted work for a
    // 512px bucket in a 4K image tile. Set/cleared by GmtBucketHost.
    private _bucketScissor: { x: number; y: number; w: number; h: number } | null = null;
    // Tiled/progressive live rendering: when non-null, render() uses this as the
    // temporal blend factor instead of 1/accumulationCount, and does NOT
    // auto-increment accumulationCount (the band scheduler owns the per-pixel
    // sample count = pass index). Null = normal full-frame accumulation (unchanged).
    // See plans/tiled-progressive-rendering.md §4.
    private _blendOverride: number | null = null;
    // Fullscreen copy pass — used by resize() to blit the previous frame into the
    // freshly-allocated targets so the accumulation buffer is never black across a
    // resize (see resize()). Lazily created on first use.
    private _copyMaterial: THREE.ShaderMaterial | null = null;
    private _copyPass: FullscreenPass | null = null;
    // Gate the viewport convergence pass behind an explicit consumer flag.
    // The only consumer is RegionOverlay (engine-gmt/components/viewport/
    // RegionOverlay.tsx) which polls `convergenceValue` while a render-region
    // is active. When no consumer is mounted, the measurement (1 render +
    // 2 setRenderTarget swaps + 1 sync readPixels every 8 samples) is pure
    // waste — the result is computed and never read. Default off; toggled
    // from main thread via SET_CONVERGENCE_NEEDED worker message.
    private _convergenceNeeded: boolean = false;
    public setConvergenceNeeded(v: boolean) { this._convergenceNeeded = v; }
    /** True while a render-region overlay is mounted (owns uRegionMin/Max + polls
     *  convergence). Tiling stands down for it. */
    public get convergenceNeeded() { return this._convergenceNeeded; }

    public isHolding: boolean = false;

    /** How many times accumulation has started over. Whoever keeps a sample count of their own (GMT's
     *  BandScheduler) starts over when this has moved: the count itself may be past 0 again by then. */
    public runs = 0;

    // Local State (Decoupled from Store)
    private _qualityState: QualityState | null = null;
    private _accumulationEnabled: boolean = true;
    
    // Reusable buffer for HalfFloat readback (avoid per-frame allocation)
    private _halfFloatBuffer: Uint16Array | null = null;
    
    public updateQuality(q: QualityState) {
        // Check if buffer precision changed
        const oldPrec = this._qualityState?.bufferPrecision;
        const newPrec = q.bufferPrecision;
        this._qualityState = q;
        
        if (this.mrtTargetA && oldPrec !== newPrec) {
            this.resize(this.mrtTargetA.width, this.mrtTargetA.height);
        }
    }

    public setAccumulationEnabled(enabled: boolean) {
        this._accumulationEnabled = enabled;
        if (!enabled) this.resetAccumulation();
    }
    
    /**
     * Get the color texture from the PREVIOUS frame (for history/accumulation)
     * Note: writeIndex is swapped AFTER render(), so it points to the NEXT target to write.
     * The "previous" frame is the one that was just written, which is the OPPOSITE target.
     */
    public getPreviousColorTexture(): THREE.Texture | null {
        // Inverted logic: when writeIndex=0, the last written target is B (not A)
        const target = this.writeIndex === 0 ? this.mrtTargetB : this.mrtTargetA;
        return target?.texture || null;
    }
    
    /**
     * Get the render target from the PREVIOUS frame (for physics probe readback)
     * This is safe to read without stalling the GPU
     * Note: writeIndex is swapped AFTER render(), so it points to the NEXT target to write.
     * The "previous" frame is the one that was just written, which is the OPPOSITE target.
     */
    public getPreviousRenderTarget(): THREE.WebGLRenderTarget | null {
        // Inverted logic: when writeIndex=0, the last written target is B (not A)
        return this.writeIndex === 0 ? this.mrtTargetB : this.mrtTargetA;
    }

    // Tiny 1x1 render target for compile-time program hash matching.
    // Shares the same float type / format as the real MRT targets so Three.js
    // generates identical program params, but is a separate FBO so compileAsync
    // doesn't interfere with the live render loop.
    private _compileTarget: THREE.WebGLRenderTarget | null = null;

    /**
     * Get a render target for compile-time context (so the pre-warmed program
     * matches the one the live render will use).
     *
     * @assumption The compile target MUST mirror MRT float type — and is now
     *   rebuilt when it does not, because `updateQuality` → `resize` →
     *   `initTargets` re-allocates the MRT at a new type whenever
     *   `bufferPrecision` crosses 0.5, while this 1x1 FBO used to be created
     *   once and never invalidated. Reachable from the shipping Settings →
     *   Hardware → "Buffer Precision" dropdown; measured on desktop
     *   (ANGLE/D3D11, cbf + floatLinear both true) the two settings really do
     *   yield FloatType vs HalfFloatType. Lazy-created after `mrtTargetA`
     *   exists — do not call before `initTargets()`.
     *
     *   The rebuild is done HERE rather than in `initTargets()`/`resize()` on
     *   purpose: `CompileScheduler` captures this target in a local, binds it,
     *   and holds it across `await renderer.compileAsync(...)`. A CONFIG
     *   message carrying a precision change is processed on the same worker
     *   event loop and can land inside that await, so disposing from the
     *   resize path could free a currently-bound FBO mid-compile. By the time
     *   `getCompileTarget()` is called again the previous compile has resolved
     *   and restored `setRenderTarget(null)`.
     *
     *   NOTE on the rationale: the original text claimed "Three.js program
     *   param hashes diverge". That is not the mechanism — three.js's
     *   `WebGLPrograms.getParameters()` reads the bound target only for
     *   `toneMapping`/`outputColorSpace` (both gated on `=== null`), never its
     *   `texture.type`. Any real cost is at the ANGLE/D3D11 level, where pixel
     *   shaders are compiled per framebuffer output signature. RGBA32F and
     *   RGBA16F may well share a variant, in which case the divergence costs
     *   nothing — that has NOT been measured on d3d11. This is kept as a
     *   correctness fix (the code now honours its documented contract), not as
     *   a proven perf win.
     */
    public getCompileTarget(): THREE.WebGLRenderTarget | null {
        // Drop a stale target whose type no longer matches the live MRT.
        if (this._compileTarget && this.mrtTargetA
            && this._compileTarget.texture.type !== this.mrtTargetA.texture.type) {
            this._compileTarget.dispose();
            this._compileTarget = null;
        }
        if (!this._compileTarget && this.mrtTargetA) {
            this._compileTarget = new THREE.WebGLRenderTarget(1, 1, {
                minFilter: THREE.NearestFilter,
                magFilter: THREE.NearestFilter,
                stencilBuffer: false,
                depthBuffer: false,
                generateMipmaps: false,
                format: THREE.RGBAFormat,
                type: this.mrtTargetA.texture.type
            });
        }
        return this._compileTarget;
    }
    
    /**
     * Convert a 16-bit half-float to a 32-bit float
     */
    private halfToFloat(h: number): number {
        const sign = (h & 0x8000) >> 15;
        const exponent = (h & 0x7C00) >> 10;
        const mantissa = h & 0x03FF;
        
        if (exponent === 0) {
            if (mantissa === 0) return sign ? -0 : 0;
            // Subnormal - denormalize
            const e = Math.clz32(mantissa) - 21;
            return (sign ? -1 : 1) * (mantissa << e) * Math.pow(2, -24);
        }
        
        if (exponent === 31) {
            return mantissa ? NaN : (sign ? -Infinity : Infinity);
        }
        
        return (sign ? -1 : 1) * Math.pow(2, exponent - 15) * (1 + mantissa / 1024);
    }
    
    /**
     * Read pixels from the previous frame's color buffer
     * This reads from the bottom right corner where depth info is encoded
     */
    public readPixels(
        renderer: THREE.WebGLRenderer,
        x: number, y: number, 
        width: number, height: number,
        buffer: Float32Array,
        from?: THREE.WebGLRenderTarget   // another target of the same kind, in place of the previous frame's
    ): boolean {
        // Don't attempt readback before targets are initialized or shader is compiled
        if (!this.mrtTargetA || !this.mrtTargetB) return false;
        
        const target = from ?? this.getPreviousRenderTarget();
        if (!target) return false;
        
        // Clear buffer before reading to detect failures
        buffer.fill(0);

        // Match the actual target type, not the requested precision —
        // accumFormat() can pick a type that differs from bufferPrecision
        // (e.g. HalfFloat when full float isn't linearly filterable).
        const useHalfFloat = target.texture.type === THREE.HalfFloatType;
        
        try {
            if (useHalfFloat) {
                // For HalfFloat16 targets, use Uint16Array and convert to floats
                const pixelCount = width * height;
                
                // Reuse buffer to avoid per-frame allocation
                if (!this._halfFloatBuffer || this._halfFloatBuffer.length !== pixelCount * 4) {
                    this._halfFloatBuffer = new Uint16Array(pixelCount * 4);
                }
                
                renderer.readRenderTargetPixels(target, x, y, width, height, this._halfFloatBuffer);
                
                // Convert half-floats to floats
                for (let i = 0; i < pixelCount * 4; i++) {
                    buffer[i] = this.halfToFloat(this._halfFloatBuffer[i]);
                }
            } else {
                // For Float32 targets, read directly
                renderer.readRenderTargetPixels(target, x, y, width, height, buffer);
            }
            return true;
        } catch (e) {
            console.warn('Pixel readback failed:', e);
            return false;
        }
    }
    
    /**
     * Probe HALF_FLOAT alpha framebuffer completeness on a throwaway GL
     * context. Cached after first call. Worker-side: pipeline lives in the
     * render worker, so this runs in the worker's GL realm.
     *
     * Informational only — see the `_halfFloatAlphaSupport` field comment for
     * what does (and does not) read it. No ADR covers this probe; the original
     * investigation is docs/history/doc-audit-state/survey/_followups/q-094.md.
     */
    public checkHalfFloatAlphaSupport(): boolean {
        if (this._halfFloatAlphaSupport !== null) return this._halfFloatAlphaSupport;
        try {
            const testCanvas = (typeof document !== 'undefined')
                ? document.createElement('canvas')
                : new OffscreenCanvas(1, 1);
            testCanvas.width = 1;
            testCanvas.height = 1;
            let gl = testCanvas.getContext('webgl2') as WebGL2RenderingContext | null;
            let halfFloatType: number;
            if (gl) {
                halfFloatType = gl.HALF_FLOAT;
            } else {
                const gl1 = testCanvas.getContext('webgl') as WebGLRenderingContext | null;
                gl = gl1 as any;
                if (!gl) { this._halfFloatAlphaSupport = false; return false; }
                const ext = gl.getExtension('OES_texture_half_float');
                if (!ext) { this._halfFloatAlphaSupport = false; return false; }
                halfFloatType = ext.HALF_FLOAT_OES;
            }
            const tex = gl.createTexture();
            gl.bindTexture(gl.TEXTURE_2D, tex);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, halfFloatType, null);
            const fbo = gl.createFramebuffer();
            gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
            gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
            const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
            gl.deleteFramebuffer(fbo);
            gl.deleteTexture(tex);
            this._halfFloatAlphaSupport = ok;
            return ok;
        } catch {
            this._halfFloatAlphaSupport = false;
            return false;
        }
    }

    /**
     * Real GPU capability flags for HDR render targets (cached, extension-based).
     *  - cbf  (EXT_color_buffer_float)       → RGBA16F + RGBA32F color-renderable
     *  - cbhf (EXT_color_buffer_half_float)  → RGBA16F color-renderable
     *  - floatLinear (OES_texture_float_linear) → RGBA32F LINEAR-filterable
     * RGBA16F is ALWAYS linearly filterable in WebGL2 core (no extension).
     */
    private _glCaps: { cbf: boolean; cbhf: boolean; floatLinear: boolean } | null = null;
    private glCaps() {
        if (this._glCaps) return this._glCaps;
        let cbf = false, cbhf = false, floatLinear = false;
        try {
            const cv = (typeof document !== 'undefined') ? document.createElement('canvas') : new OffscreenCanvas(1, 1);
            const gl = cv.getContext('webgl2') as WebGL2RenderingContext | null;
            if (gl) {
                cbf = !!gl.getExtension('EXT_color_buffer_float');
                cbhf = !!gl.getExtension('EXT_color_buffer_half_float');
                floatLinear = !!gl.getExtension('OES_texture_float_linear');
                gl.getExtension('WEBGL_lose_context')?.loseContext();
            }
        } catch { /* leave defaults (no HDR) */ }
        this._glCaps = { cbf, cbhf, floatLinear };
        return this._glCaps;
    }

    /**
     * Pick the accumulation-buffer texture TYPE and FILTER from real GPU caps.
     *
     * The trap that black-screened mobile (Mali): a FloatType (RGBA32F) target
     * sampled with LinearFilter returns BLACK on GPUs lacking
     * OES_texture_float_linear — the shader runs (GPU lag) but every read of
     * the accumulation buffer is black. RGBA16F (half) is renderable here (via
     * EXT_color_buffer_float) AND linearly filterable in WebGL2 core, so it's
     * the right choice whenever full float can't be linear-filtered. Full float
     * is kept only when explicitly wanted AND it filters (desktop) — its 32-bit
     * precision matters for high sample-count accumulation there.
     */
    private accumFormat(): { type: THREE.TextureDataType; filter: THREE.MagnificationTextureFilter } {
        const { cbf, cbhf, floatLinear } = this.glCaps();
        const half16Renderable = cbf || cbhf;
        const float32Renderable = cbf;
        const wantsHalfFloat = (this._qualityState?.bufferPrecision ?? 0) > 0.5;

        if (float32Renderable && floatLinear && !wantsHalfFloat) {
            return { type: THREE.FloatType, filter: THREE.LinearFilter };
        }
        if (half16Renderable) {
            return { type: THREE.HalfFloatType, filter: THREE.LinearFilter };
        }
        if (float32Renderable) {
            // Float renderable but not linearly filterable — Nearest avoids black.
            return { type: THREE.FloatType, filter: floatLinear ? THREE.LinearFilter : THREE.NearestFilter };
        }
        // No HDR-renderable format at all (very rare) — keep prior behaviour.
        return { type: THREE.FloatType, filter: floatLinear ? THREE.LinearFilter : THREE.NearestFilter };
    }

    private initTargets(width: number, height: number) {
        const { type: floatType, filter } = this.accumFormat();

        // Single render target (color only) - no MRT needed
        const rtOpts = {
            minFilter: filter,
            magFilter: filter,
            stencilBuffer: false,
            depthBuffer: false,
            generateMipmaps: false,
            format: THREE.RGBAFormat,
            type: floatType
        };
        
        // Create single render targets
        this.mrtTargetA = new THREE.WebGLRenderTarget(width, height, rtOpts);
        this.mrtTargetB = new THREE.WebGLRenderTarget(width, height, rtOpts);
        
        // Initialize convergence measurement tools
        this.initConvergenceTools(floatType);
        
        this.resetAccumulation();
    }
    

    
    // Current convergence target dimensions (resized to match measured area)
    private convergenceW: number = 0;
    private convergenceH: number = 0;
    private static readonly CONVERGENCE_MAX_DIM = 256; // Cap readback size for CPU scan performance

    private initConvergenceTools(floatType: THREE.TextureDataType) {
        if (!this.convergenceTarget) {
            // Initial size — will be resized by ensureConvergenceSize() before each measurement
            this.convergenceTarget = new THREE.WebGLRenderTarget(64, 64, {
                minFilter: THREE.NearestFilter,
                magFilter: THREE.NearestFilter,
                format: THREE.RGBAFormat,
                type: floatType,
                depthBuffer: false,
                stencilBuffer: false,
                generateMipmaps: false
            });
            this.convergenceW = 64;
            this.convergenceH = 64;
            this.convergenceBuffer = new Float32Array(64 * 64 * 4);
            
            this.convergenceMaterial = new THREE.ShaderMaterial({
                vertexShader: VERTEX_SHADER,
                fragmentShader: CONVERGENCE_FRAG,
                uniforms: {
                    tA: { value: null },
                    tB: { value: null },
                    uBoundsMin: { value: new THREE.Vector2(0, 0) },
                    uBoundsMax: { value: new THREE.Vector2(1, 1) }
                },
                depthTest: false,
                depthWrite: false
            });
            
            const convPass = createFullscreenPass(this.convergenceMaterial);
            this.convergenceScene = convPass.scene;
            this.convergenceCamera = convPass.camera;
        }
        
        this.resetAccumulation();
    }
    
    /**
     * Resize the accumulation targets. When `renderer` is supplied AND there is
     * existing content, the previous frame is blitted (upscaled via the targets'
     * linear filter) into the new targets BEFORE the old ones are disposed, so the
     * accumulation buffer is NEVER black across a resize. A tiling pass-0 (or a
     * full-frame render) then refines over the actual last-displayed frame
     * band-by-band — this is what kills both the black-flash and stale-flash
     * classes, and replaces the old capture/seed machinery entirely.
     *
     * Callers that deliberately want fresh (black) targets — bucket / export /
     * compile / quality-precision change — omit `renderer` and keep the old
     * no-blit behaviour (they clear/redraw their targets immediately anyway).
     */
    public resize(width: number, height: number, renderer?: THREE.WebGLRenderer) {
        const currentType = this.mrtTargetA?.texture.type;
        const desiredType = this.accumFormat().type;

        if (!this.mrtTargetA || this.mrtTargetA.width !== width || this.mrtTargetA.height !== height || currentType !== desiredType) {
            const oldA = this.mrtTargetA;
            const oldB = this.mrtTargetB;
            // Capture the last-written (displayed) texture BEFORE initTargets
            // reassigns mrtTargetA/B to the fresh black targets.
            const oldOutput = (oldA && renderer) ? this.getOutputTexture() : null;

            this.initTargets(width, height);

            // Preserve content across the resize: draw the previous frame into BOTH
            // new targets so neither the display nor the next history-read is black.
            if (oldOutput && renderer && this.mrtTargetA && this.mrtTargetB) {
                this.ensureCopyPass();
                this._copyMaterial!.uniforms.tSrc.value = oldOutput;
                const prev = renderer.getRenderTarget();
                renderer.setRenderTarget(this.mrtTargetA);
                renderer.render(this._copyPass!.scene, this._copyPass!.camera);
                renderer.setRenderTarget(this.mrtTargetB);
                renderer.render(this._copyPass!.scene, this._copyPass!.camera);
                renderer.setRenderTarget(prev);
            }

            oldA?.dispose();
            oldB?.dispose();
        }
    }
    
    /** Set the sample budget. Does NOT reset accumulation, deliberately.
     *
     *  Lowering the cap below the current count used to call resetAccumulation(),
     *  which threw away a converged buffer once per step while dragging Auto-Stop
     *  downward. It also contradicted the documented contract at the other end of
     *  the wire — grep setPreviewSampleCap in installAccumulationBindings.ts:
     *  "changing the cap mid-render does NOT reset accumulation; if the new cap
     *  is below the current count, the controller stops adding samples but keeps
     *  the existing buffer." render() already no-ops once accumulationCount >=
     *  sampleCap, so the image simply freezes, which is what that comment
     *  describes and what a user dragging the slider expects. */
    public setSampleCap(cap: number) {
        this.sampleCap = cap;
    }

    public getSampleCap(): number {
        return this.sampleCap;
    }
    
    /**
     * @assumption MUST clear `convergencePending`. Convergence is measured
     *   per-accumulation-run but the fence/target are pipeline-global; not
     *   clearing here lets a previous run's pending measurement block + feed a
     *   stale result to the next run (see test:bucket-convergence).
     */
    public resetAccumulation() {
        this.accumulationCount = 0;
        this.runs++;
        this.lastCompleteDuration = 0;
        this.lastConvergenceResult = 1.0;
        this.isHolding = false;
        // Abandon any in-flight async convergence measurement. The fence/target
        // are pipeline-global but convergence is measured per-accumulation-run.
        // The only live measurer today is the viewport path in render() (gated
        // on `_convergenceNeeded`, and skipped while `_isBucketRendering`);
        // bucket render stopped measuring convergence in ADR-0067. The bucket
        // scenario below is the original bug this clear still guards against —
        // test:bucket-convergence drives it directly.
        // Without this, a measurement started for the PREVIOUS run (e.g. a bucket
        // that hit its sample cap before its fence resolved) stays pending: the
        // next run can't start its own measurement (startAsyncConvergence early-
        // returns on `convergencePending`) and then polls a STALE delta computed
        // over the previous region — declaring the new run "converged" at a near-
        // minimum sample count regardless of content. During a bucket export that
        // under-samples scattered buckets, producing CA-amplified boundary seams.
        // The dangling fence is freed on the next startAsyncConvergence (which
        // deletes the previous fence before creating a new one).
        this.convergencePending = false;
    }
    
    /**
     * Clear both render targets to prevent bucket bleeding.
     * Called by BucketRenderer when switching between buckets.
     */
    public clearTargets(renderer: THREE.WebGLRenderer) {
        const currentTarget = renderer.getRenderTarget();

        if (this.mrtTargetA) {
            renderer.setRenderTarget(this.mrtTargetA);
            renderer.clear();
        }
        if (this.mrtTargetB) {
            renderer.setRenderTarget(this.mrtTargetB);
            renderer.clear();
        }

        renderer.setRenderTarget(currentTarget);
    }
    
    public setHold(hold: boolean) {
        this.isHolding = hold;
    }

    public getCurrentFrameDuration(): number {
        if (this.accumulationCount === 0) return 0;
        
        if (this.sampleCap > 0 && this.accumulationCount >= this.sampleCap && this.lastCompleteDuration > 0) {
            return this.lastCompleteDuration;
        }
        
        return performance.now() - this.startTime;
    }
    
    public getOutputTexture(): THREE.Texture | null {
        if (!this.mrtTargetA) return null;
        // Return color texture from the target we just wrote to
        const target = this.writeIndex === 0 ? this.mrtTargetB : this.mrtTargetA;
        return target?.texture || null;
    }
    
    /**
     * Resize convergence target to match the pixel dimensions of the region being measured.
     * Capped at CONVERGENCE_MAX_DIM to keep CPU readback scan fast.
     */
    private ensureConvergenceSize(regionPixelW: number, regionPixelH: number) {
        const max = RenderPipeline.CONVERGENCE_MAX_DIM;
        const w = Math.min(max, Math.max(1, regionPixelW));
        const h = Math.min(max, Math.max(1, regionPixelH));
        if (w === this.convergenceW && h === this.convergenceH) return;
        if (this.convergenceTarget) {
            this.convergenceTarget.setSize(w, h);
        }
        this.convergenceW = w;
        this.convergenceH = h;
        this.convergenceBuffer = new Float32Array(w * h * 4);
    }

    /**
     * Synchronous convergence measurement (legacy — used by non-bucket paths).
     * Causes a GPU stall due to immediate readRenderTargetPixels.
     */
    public measureConvergence(
        renderer: THREE.WebGLRenderer,
        boundsMin: THREE.Vector2 = new THREE.Vector2(0,0),
        boundsMax: THREE.Vector2 = new THREE.Vector2(1,1)
    ): number {
        if (!this.mrtTargetA || !this.mrtTargetB || !this.convergenceTarget || !this.convergenceMaterial || !this.convergenceScene || !this.convergenceCamera || !this.convergenceBuffer) return 1.0;

        if (this.accumulationCount <= 1) return 1.0;

        // Resize convergence target to match measured region pixel dimensions
        const regionW = Math.round((boundsMax.x - boundsMin.x) * this.mrtTargetA.width);
        const regionH = Math.round((boundsMax.y - boundsMin.y) * this.mrtTargetA.height);
        this.ensureConvergenceSize(regionW, regionH);

        // Bind color textures from both render targets
        this.convergenceMaterial.uniforms.tA.value = this.mrtTargetA.texture;
        this.convergenceMaterial.uniforms.tB.value = this.mrtTargetB.texture;
        this.convergenceMaterial.uniforms.uBoundsMin.value.copy(boundsMin);
        this.convergenceMaterial.uniforms.uBoundsMax.value.copy(boundsMax);

        const currentTarget = renderer.getRenderTarget();
        renderer.setRenderTarget(this.convergenceTarget);
        renderer.render(this.convergenceScene, this.convergenceCamera);

        renderer.readRenderTargetPixels(this.convergenceTarget, 0, 0, this.convergenceW, this.convergenceH, this.convergenceBuffer);
        renderer.setRenderTarget(currentTarget);

        let maxDelta = 0;
        for(let i = 0; i < this.convergenceBuffer.length; i += 4) {
            const val = this.convergenceBuffer[i];
            if (val > maxDelta) maxDelta = val;
        }

        return maxDelta;
    }

    /**
     * Start an async convergence measurement. Renders the diff pass and inserts
     * a GPU fence. Call pollConvergenceResult() on subsequent frames to check
     * if readback data is available without stalling the GPU.
     */
    public startAsyncConvergence(
        renderer: THREE.WebGLRenderer,
        boundsMin: THREE.Vector2,
        boundsMax: THREE.Vector2
    ): void {
        if (!this.mrtTargetA || !this.mrtTargetB || !this.convergenceTarget ||
            !this.convergenceMaterial || !this.convergenceScene || !this.convergenceCamera) return;
        if (this.convergencePending) return; // Already waiting for a result
        if (this.accumulationCount <= 1) { this.lastConvergenceResult = 1.0; return; }

        // Resize convergence target to match measured region pixel dimensions
        const regionW = Math.round((boundsMax.x - boundsMin.x) * this.mrtTargetA.width);
        const regionH = Math.round((boundsMax.y - boundsMin.y) * this.mrtTargetA.height);
        this.ensureConvergenceSize(regionW, regionH);

        this.convergenceMaterial.uniforms.tA.value = this.mrtTargetA.texture;
        this.convergenceMaterial.uniforms.tB.value = this.mrtTargetB.texture;
        this.convergenceMaterial.uniforms.uBoundsMin.value.copy(boundsMin);
        this.convergenceMaterial.uniforms.uBoundsMax.value.copy(boundsMax);

        const currentTarget = renderer.getRenderTarget();
        renderer.setRenderTarget(this.convergenceTarget);
        renderer.render(this.convergenceScene, this.convergenceCamera);
        renderer.setRenderTarget(currentTarget);

        // Insert GPU fence after the convergence render
        const gl2 = renderer.getContext() as WebGL2RenderingContext;
        if (gl2.fenceSync) {
            // Delete previous fence if it exists
            if (this.convergenceFence) gl2.deleteSync(this.convergenceFence);
            this.convergenceFence = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
            gl2.flush(); // Ensure fence is submitted to the GPU command queue
            this.convergencePending = true;
        } else {
            // Fallback: no fence support, do synchronous readback
            this.lastConvergenceResult = this.measureConvergence(renderer, boundsMin, boundsMax);
        }
    }

    /**
     * Poll for async convergence result. Returns the result if ready,
     * or null if the GPU hasn't finished yet (no stall).
     */
    public pollConvergenceResult(renderer: THREE.WebGLRenderer): number | null {
        if (!this.convergencePending || !this.convergenceFence || !this.convergenceBuffer) return null;

        const gl2 = renderer.getContext() as WebGL2RenderingContext;
        const status = gl2.clientWaitSync(this.convergenceFence, 0, 0); // Non-blocking (timeout = 0)

        if (status === gl2.ALREADY_SIGNALED || status === gl2.CONDITION_SATISFIED) {
            // GPU is done — readback is fast now (data already in driver buffer)
            renderer.readRenderTargetPixels(this.convergenceTarget!, 0, 0, this.convergenceW, this.convergenceH, this.convergenceBuffer);

            let maxDelta = 0;
            for (let i = 0; i < this.convergenceBuffer.length; i += 4) {
                const val = this.convergenceBuffer[i];
                if (val > maxDelta) maxDelta = val;
            }

            gl2.deleteSync(this.convergenceFence);
            this.convergenceFence = null;
            this.convergencePending = false;
            this.lastConvergenceResult = maxDelta;
            return maxDelta;
        }

        if (status === gl2.WAIT_FAILED) {
            // Fence failed — clean up and return last known result
            gl2.deleteSync(this.convergenceFence);
            this.convergenceFence = null;
            this.convergencePending = false;
            return this.lastConvergenceResult;
        }

        // TIMEOUT_EXPIRED — GPU not done yet, try again next frame
        return null;
    }

    /** Get the last convergence result (useful when polling returns null) */
    public getLastConvergenceResult(): number {
        return this.lastConvergenceResult;
    }

    /** Tell pipeline whether bucket rendering is active (disables viewport convergence) */
    public setBucketRendering(active: boolean) {
        this._isBucketRendering = active;
    }

    public setBucketScissor(rect: { x: number; y: number; w: number; h: number } | null) {
        this._bucketScissor = rect;
    }

    /** Tiled progressive mode: drive the temporal blend from the band scheduler's
     *  pass index instead of the global frame counter. Pass null to restore normal
     *  full-frame accumulation. When set, render() does NOT auto-increment
     *  accumulationCount — the caller sets it (= samples-per-pixel) for the
     *  sampleCap / convergence gates. */
    public setTiledBlend(blend: number | null) {
        this._blendOverride = blend;
    }

    /** Whether temporal accumulation is currently enabled (tiling requires it). */
    public get accumulationEnabled() { return this._accumulationEnabled; }

    private ensureCopyPass() {
        if (this._copyMaterial) return;
        this._copyMaterial = new THREE.ShaderMaterial({
            vertexShader: VERTEX_SHADER,
            fragmentShader: `precision highp float;
varying vec2 vUv;
uniform sampler2D tSrc;
void main() { gl_FragColor = texture2D(tSrc, vUv); }`,
            uniforms: { tSrc: { value: null } },
            depthTest: false,
            depthWrite: false,
        });
        this._copyPass = createFullscreenPass(this._copyMaterial);
    }


    /**
     * @assumption Bucket scissor must be set AFTER `setRenderTarget`. three.js
     *   `setRenderTarget` overwrites GL scissor with the target's stored
     *   values; any refactor that hoists `setScissor` will silently break
     *   bucket rendering.
     * @assumption `render()` is a no-op when `isHolding=true` OR `sampleCap`
     *   is reached. `clearTargets` / `resetAccumulation` / `resize` still
     *   function — the gate is only on the draw call.
     * @assumption The `sampleCap` gate is the LIVE-VIEWPORT auto-stop only
     *   (topbar "Auto-Stop (Samples)"). It must NOT apply during a bucket /
     *   high-res render: there the BucketRunner is the sole authority on
     *   per-bucket sample count (`samplesPerBucket` alone — per-bucket
     *   convergence was removed, see ADR-0067), so a low viewport cap would
     *   otherwise stop each bucket early and starve the render of its target
     *   samples.
     * @see docs/adr/0067-bucket-render-equal-spp-no-convergence.md
     */
    public render(renderer: THREE.WebGLRenderer, uniforms?: { [key: string]: THREE.IUniform }, scene?: THREE.Scene, camera?: THREE.Camera) {
        if (!this.mrtTargetA || !this.mrtTargetB) return;
        if (this.isHolding) return;

        // Viewport sample-cap auto-stop. Skipped in tiled mode (_blendOverride set):
        // there accumulationCount is the band scheduler's pass count and the
        // scheduler owns the stop, so applying this gate here would no-op the
        // final pass (off-by-one) and freeze the image one sample short.
        if (!this._isBucketRendering && this._blendOverride === null
            && this.sampleCap > 0 && this.accumulationCount >= this.sampleCap) {
            return;
        }

        if (this.accumulationCount === 0) {
            this.startTime = performance.now();
        }

        const accumEnabled = this._accumulationEnabled;

        // Normal full-frame accumulation owns the sample counter. In tiled/
        // progressive mode (_blendOverride set) the band scheduler owns it
        // (= pass index) and sets accumulationCount itself, so skip the increment.
        if (this._blendOverride === null) {
            if (!accumEnabled) {
                this.accumulationCount = 1;
            } else if (this.accumulationCount === 0) {
                this.accumulationCount = 1;
            } else {
                this.accumulationCount++;
            }
        }

        const blend = this._blendOverride ?? (1.0 / this.accumulationCount);

        // Determine write/read targets (double-buffering)
        const writeTarget = this.writeIndex === 0 ? this.mrtTargetA : this.mrtTargetB;
        const readTarget = this.writeIndex === 0 ? this.mrtTargetB : this.mrtTargetA;

        // Set uniforms for temporal blending
        if (uniforms) {
            uniforms[Uniforms.BlendFactor].value = blend;
            uniforms[Uniforms.HistoryTexture].value = readTarget.texture;
        }

        const currentTarget = renderer.getRenderTarget();

        // SINGLE render into the write target — one color attachment (see the
        // note on `mrtTargetA`; there is no MRT any more).
        renderer.setRenderTarget(writeTarget);

        // Bucket scissor: clip fragment-shader execution to the active GPU
        // bucket. Must be set AFTER setRenderTarget — three.js's setRenderTarget
        // overwrites the GL scissor state with the target's stored values.
        const scissor = this._bucketScissor;
        const prevScissorTest = scissor ? renderer.getScissorTest() : false;
        if (scissor) {
            renderer.setScissor(scissor.x, scissor.y, scissor.w, scissor.h);
            renderer.setScissorTest(true);
        }

        if (scene && camera) {
            renderer.render(scene, camera);
        }

        if (scissor) {
            renderer.setScissorTest(prevScissorTest);
        }

        renderer.setRenderTarget(currentTarget);

        // Swap buffers for next frame
        this.writeIndex = 1 - this.writeIndex;

        this.frameCount++;

        if (this.sampleCap > 0 && this.accumulationCount === this.sampleCap) {
            this.lastCompleteDuration = performance.now() - this.startTime;
        }

        // Viewport convergence: periodic async measurement during normal accumulation.
        // Same startAsyncConvergence/pollConvergenceResult as bucket rendering uses.
        // Skipped during bucket rendering (BucketRenderer manages its own measurements).
        // Measures the active render region (or full viewport if no region set).
        // Cost: one convergence diff pass every 8 frames + non-blocking fence poll.
        if (accumEnabled && !this._isBucketRendering && this.accumulationCount > 2 && this._convergenceNeeded) {
            // Poll any pending result first
            if (this.convergencePending) {
                this.pollConvergenceResult(renderer);
            }
            // Start new measurement every N frames (if none pending)
            if (!this.convergencePending && this.accumulationCount % RenderPipeline.VIEWPORT_CONVERGENCE_INTERVAL === 0) {
                // Read active render region from uniforms (defaults to full viewport)
                const regionMin = uniforms?.[Uniforms.RegionMin]?.value as THREE.Vector2 | undefined;
                const regionMax = uniforms?.[Uniforms.RegionMax]?.value as THREE.Vector2 | undefined;
                const min = regionMin ?? new THREE.Vector2(0, 0);
                const max = regionMax ?? new THREE.Vector2(1, 1);
                this.startAsyncConvergence(renderer, min, max);
            }
        }
    }
}
