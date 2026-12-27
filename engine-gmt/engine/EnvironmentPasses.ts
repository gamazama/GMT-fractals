/**
 * EnvironmentPasses — the environment's GPU work (Stage G): the BAKE program (the 1024 x 512
 * lighting image of the Sky, its clouds and the Sun lights, and the small passes around it) and the
 * BACKDROP program (the environment along each output pixel's ray, at full detail). Their GLSL is
 * chunks/envPasses.ts; this class owns their render targets, their uniforms and their readbacks.
 * MaterialController (grep ENV OVERLAY) decides WHEN they run and packs WHAT they draw (the CPU
 * models' `pack*` functions in features/sunsky/).
 *
 * Integration seams:
 * - `bake()` renders every pass the scene needs and leaves the STATS readback pending (or reads it
 *   at once with `sync`). The lighting image is `overlayTexture` (Sky + clouds, premultiplied, alpha
 *   = cover) and `sunsTexture` (the Sun lights, path tracing); both mipmapped, rows from straight
 *   down, as env.ts reads them.
 * - `composite()` renders what the main shader returns as light (env.ts envLight) at the texel
 *   centres, for the path tracer's importance map; its readback is asynchronous.
 * - `backdrop()` renders the camera's view of the environment for a rectangle of the full output
 *   (the whole frame plus a margin, or one bucket plus a margin); the main shader samples it
 *   (main.ts backdropAt).
 * - `fieldSamples()` reads the cloud field's samples once (the clouds' threshold, clouds.ts).
 * - `irradiance()` renders Direct mode's ambient, the environment's irradiance on nine spherical
 *   harmonics, into `irradianceTexture` (9 x 1 float, no readback); the main shader reads it
 *   (shading.ts envIrradiance). Its own small program (Stage H).
 * - `picture()` renders the surroundings small, for the light pads, and starts its readback. Its own
 *   small program, compiled when a pad first opens.
 * - `ready()` compiles the programs in the background at their first use; until then the caller
 *   keeps its change pending.
 *
 * Pitfalls:
 * - Every pass draws with the renderer's state saved and restored around it (render target,
 *   scissor): it runs inside the frame, between the pipeline's own draws.
 * - The materials share the main uniforms BY REFERENCE (the ground, the camera, Strength,
 *   Visible), so they always see this frame's values; the bake's Lit-ground light is its own (1 in
 *   STATS, whose ground share the CPU lights itself).
 * - A readback's result belongs to the bake that started it: callers compare generations.
 * @see docs/adr/0145-every-sun-lights-the-sky.md
 * @see docs/adr/0147-the-sky-is-drawn-by-its-own-gpu-passes.md
 */
import * as THREE from 'three';
import { VERTEX_SHADER } from '../shaders/chunks/vertex';
import { ENV_BAKE_FRAG, ENV_BACKDROP_FRAG, ENV_CLOUD_FRAG, ENV_IRRADIANCE_FRAG, ENV_PICTURE_FRAG, ENV_PICTURE_W, ENV_PICTURE_H, ENV_IRR_GRID, ENV_AMB_COLS, ENV_AMB_ROWS, ENV_TOTAL_COLS, ENV_OCT } from '../shaders/chunks/envPasses';
import type { SkyPack } from '../features/sunsky/sunSky';
import type { CloudPack } from '../features/sunsky/clouds';
import type { SunPack } from '../features/sunsky/sunShapes';
import { FIELD_SAMPLES } from '../features/sunsky/clouds';

/** The lighting image's size (the bake's equirect). */
export const ENV_W = 1024;
export const ENV_H = 512;
const MAX_SUNS = 8;

const PASS = { AMB: 0, TOTALS: 1, REDUCE: 2, OVERLAY: 3, STATS: 4, COMPOSITE: 5, SUNS_OCT: 6 } as const;

/** A pixel-pack readback: readPixels into a buffer behind a fence, collected when the GPU is done. */
class Readback {
    private pbo: WebGLBuffer | null = null;
    private fence: WebGLSync | null = null;
    private size = 0;
    /** What the pending read belongs to (the caller's generation). */
    public tag = 0;
    get pending() { return this.fence !== null; }

    start(renderer: THREE.WebGLRenderer, target: THREE.WebGLRenderTarget, w: number, h: number, tag: number) {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        const prev = renderer.getRenderTarget();
        renderer.setRenderTarget(target);
        if (!this.pbo) this.pbo = gl.createBuffer();
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.pbo);
        const bytes = w * h * 16;
        if (bytes !== this.size) { gl.bufferData(gl.PIXEL_PACK_BUFFER, bytes, gl.STREAM_READ); this.size = bytes; }
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, 0);
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
        renderer.setRenderTarget(prev);
        if (this.fence) gl.deleteSync(this.fence);
        this.fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        this.tag = tag;
    }

    /** The data once the GPU has written it (null while it has not; `wait` blocks until it has). */
    collect(renderer: THREE.WebGLRenderer, wait = false): Float32Array | null {
        if (!this.fence || !this.pbo) return null;
        const gl = renderer.getContext() as WebGL2RenderingContext;
        // WebGL allows no blocking client wait (its max timeout is 0): waiting is a finish.
        if (wait) gl.finish();
        const status = gl.clientWaitSync(this.fence, 0, 0);
        if (status === gl.TIMEOUT_EXPIRED && !wait) return null;
        gl.deleteSync(this.fence);
        this.fence = null;
        if (status === gl.WAIT_FAILED) return null;
        const out = new Float32Array(this.size / 4);
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.pbo);
        gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, out);
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
        return out;
    }

    cancel(renderer: THREE.WebGLRenderer | null) {
        if (this.fence && renderer) (renderer.getContext() as WebGL2RenderingContext).deleteSync(this.fence);
        this.fence = null;
    }
}

const floatTarget = (w: number, h: number, type: THREE.TextureDataType = THREE.FloatType) => new THREE.WebGLRenderTarget(w, h, {
    type, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter,
    depthBuffer: false, stencilBuffer: false, generateMipmaps: false,
});

export class EnvironmentPasses {
    /** The passes' own uniforms (the sky, clouds and suns packs; the pass's plumbing). */
    private own: Record<string, THREE.IUniform>;
    private bakeMat: THREE.ShaderMaterial;
    private cloudMat: THREE.ShaderMaterial;
    private backdropMat: THREE.ShaderMaterial;
    private irradianceMat: THREE.ShaderMaterial;
    private pictureMat: THREE.ShaderMaterial;
    private scene = new THREE.Scene();
    private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    private quad: THREE.Mesh;

    private amb = floatTarget(ENV_AMB_COLS, 2);
    private totals = floatTarget(ENV_TOTAL_COLS, MAX_SUNS);
    private consts = floatTarget(MAX_SUNS, 2);
    private sunT = floatTarget(MAX_SUNS, 1);
    /** A first draw links a program compiled synchronously. */
    private scratch = floatTarget(1, 1);
    private stats = floatTarget(16, 4);
    private irradianceTarget = floatTarget(9, 1);
    private composited: THREE.WebGLRenderTarget | null = null;
    private overlay: THREE.WebGLRenderTarget;
    /** Direct's large Sun lights on an octahedral map (made at its first use). */
    private sunsOct: THREE.WebGLRenderTarget | null = null;
    private backdropTarget: THREE.WebGLRenderTarget | null = null;

    readonly statsRead = new Readback();
    readonly compositeRead = new Readback();
    readonly pictureRead = new Readback();
    private pictureTarget: THREE.WebGLRenderTarget | null = null;

    /** Each program: compiling in parallel, or compiled (and its cost logged, CompileScheduler style). */
    private programs = new Map<THREE.ShaderMaterial, 'pending' | 'done'>();
    /** Called when a program finishes compiling in the background (the caller wakes its loop). */
    public onReady: (() => void) | null = null;

    constructor(shared: Record<string, THREE.IUniform>) {
        const f32 = (n: number) => ({ value: new Float32Array(n) });
        this.own = {
            uEnvPass: { value: 0 },
            uEnvSize: { value: new THREE.Vector2(ENV_W, ENV_H) },
            uEnvAmbCols: { value: this.amb.texture },
            uEnvTotals: { value: this.totals.texture },
            uEnvSunT: { value: this.sunT.texture },
            uEnvCloudPass: { value: 0 },
            uEnvConst: { value: this.consts.texture },
            uEnvBakeOverlay: { value: null },
            uEnvBakeSuns: { value: null },
            uEnvBakeSunsOn: { value: 0 },
            uEnvBakeSunsMin: { value: -1 },
            uEnvCompositeStrength: { value: 1 },
            uEnvLoops: { value: [ENV_AMB_ROWS, ENV_AMB_COLS, ENV_TOTAL_COLS, 64] },
            uEnvNight: { value: 0 },
            // SKY
            uSkOn: { value: 0 }, uSkLine: { value: 0 }, uSkCount: { value: 0 },
            uSkDir: f32(MAX_SUNS * 3), uSkHosek: f32(MAX_SUNS * 27), uSkScale: f32(MAX_SUNS * 3),
            uSkTw0: f32(MAX_SUNS * 4), uSkTw1: f32(MAX_SUNS * 4), uSkTw2: f32(MAX_SUNS * 3),
            uSkNight: { value: new THREE.Vector3() },
            // CLOUDS
            uClK: { value: new THREE.Vector4() }, uClK2: { value: new THREE.Vector4() }, uClCount: { value: 0 },
            uClDir: f32(MAX_SUNS * 3), uClE: f32(MAX_SUNS * 3), uClSun0: f32(MAX_SUNS * 4), uClSun1: f32(MAX_SUNS * 4),
            // SUNS
            uSnCount: { value: 0 },
            uSnDir: f32(MAX_SUNS * 3), uSnUp: f32(MAX_SUNS * 3), uSnSide: f32(MAX_SUNS * 3),
            uSnShape: f32(MAX_SUNS * 4), uSnE: f32(MAX_SUNS * 3), uSnMoon: f32(MAX_SUNS * 4), uSnInfo: f32(MAX_SUNS * 4),
            // BACKDROP
            uBdRect: { value: new THREE.Vector4(0, 0, 1, 1) },
            uBdScale: { value: 1 },
            uMoonTex: { value: null },
            uMoonTexOn: { value: 0 },
            uMoonTexNorm: { value: 1 },
        };
        const mat = (frag: string, uniforms: Record<string, THREE.IUniform>) => new THREE.ShaderMaterial({
            vertexShader: VERTEX_SHADER, fragmentShader: frag, uniforms,
            depthTest: false, depthWrite: false, blending: THREE.NoBlending, glslVersion: THREE.GLSL3,
        });
        // The bake lights its own ground (STATS reads it unlit; COMPOSITE copies the main value in).
        this.bakeMat = mat(ENV_BAKE_FRAG, { ...shared, ...this.own, uGroundLight: { value: new THREE.Vector3(1, 1, 1) } });
        this.cloudMat = mat(ENV_CLOUD_FRAG, { ...shared, ...this.own });
        this.backdropMat = mat(ENV_BACKDROP_FRAG, { ...shared, ...this.own });
        // The irradiance reads the main uniforms only (the Lit ground's light as the main shader has it).
        this.irradianceMat = mat(ENV_IRRADIANCE_FRAG, { ...shared, uEnvIrrGrid: { value: [...ENV_IRR_GRID] } });
        this.pictureMat = mat(ENV_PICTURE_FRAG, { ...shared, uEnvPicture: { value: new THREE.Vector3(ENV_PICTURE_W, ENV_PICTURE_H, Math.log2(ENV_W / ENV_PICTURE_W)) } });
        this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.bakeMat);
        this.quad.frustumCulled = false;
        this.scene.add(this.quad);
        this.overlay = new THREE.WebGLRenderTarget(ENV_W, ENV_H, {
            count: 2, type: THREE.HalfFloatType, format: THREE.RGBAFormat,
            minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter,
            depthBuffer: false, stencilBuffer: false, generateMipmaps: true,
        });
        for (const t of this.overlay.textures) { t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = true; }
        this.own.uEnvBakeOverlay.value = this.overlay.textures[0];
        this.own.uEnvBakeSuns.value = this.overlay.textures[1];
    }

    /** The Sky with its clouds (rgb premultiplied, alpha = cover), mipmapped. */
    get overlayTexture(): THREE.Texture { return this.overlay.textures[0]; }
    /** The Sun lights (/ uEnvSunsScale), mipmapped; alpha = the clouds' opacity (the stars). */
    get sunsTexture(): THREE.Texture { return this.overlay.textures[1]; }
    /** Direct's large Sun lights (/ uEnvSunsScale) on an ENV_OCT octahedral map, mipmapped (envPasses.ts
     *  ENV_OCT_GLSL): drawn by a bake with `sunsOct`; null before the first. */
    get sunsOctTexture(): THREE.Texture | null { return this.sunsOct?.texture ?? null; }
    /** Direct's ambient: texel k = spherical-harmonic coefficient k of the irradiance / pi. Zeros
     *  until the first `irradiance()`. */
    get irradianceTexture(): THREE.Texture { return this.irradianceTarget.texture; }

    /** Nothing to draw: no Sky, no clouds, no Sun lights. */
    clear() {
        this.own.uSkOn.value = 0;
        this.own.uSkLine.value = 0;
        this.own.uSkCount.value = 0;
        this.own.uSnCount.value = 0;
        this.own.uClCount.value = 0;
        (this.own.uClK2.value as THREE.Vector4).w = 0;
        this.own.uEnvNight.value = 0;
    }

    setSky(p: SkyPack, on: boolean, line: number, night: number) {
        const u = this.own;
        u.uSkOn.value = on ? 1 : 0;
        u.uSkLine.value = on ? line : 0;
        u.uSkCount.value = p.count;
        (u.uSkDir.value as Float32Array).set(p.dir);
        (u.uSkHosek.value as Float32Array).set(p.hosek);
        (u.uSkScale.value as Float32Array).set(p.scale);
        (u.uSkTw0.value as Float32Array).set(p.tw0);
        (u.uSkTw1.value as Float32Array).set(p.tw1);
        (u.uSkTw2.value as Float32Array).set(p.tw2);
        (u.uSkNight.value as THREE.Vector3).set(p.night[0], p.night[1], p.night[2]);
        u.uEnvNight.value = night;
    }

    setClouds(p: CloudPack) {
        const u = this.own;
        (u.uClK.value as THREE.Vector4).fromArray(p.k);
        (u.uClK2.value as THREE.Vector4).fromArray(p.k2);
        u.uClCount.value = p.count;
        (u.uClDir.value as Float32Array).set(p.dir);
        (u.uClE.value as Float32Array).set(p.E);
        (u.uClSun0.value as Float32Array).set(p.sun0);
        (u.uClSun1.value as Float32Array).set(p.sun1);
    }

    setSuns(p: SunPack) {
        const u = this.own;
        u.uSnCount.value = p.count;
        const names = { dir: 'uSnDir', up: 'uSnUp', side: 'uSnSide', shape: 'uSnShape', E: 'uSnE', moon: 'uSnMoon', info: 'uSnInfo' } as const;
        for (const k of Object.keys(names) as (keyof typeof names)[]) (u[names[k]].value as Float32Array).set(p[k]);
    }

    /** The program's own samplers: a draw unbinds whichever reads its own target (WebGL drops a
     *  draw whose program has the target's texture on an active sampler: a feedback loop). */
    private static readonly SAMPLERS = ['uEnvAmbCols', 'uEnvTotals', 'uEnvSunT', 'uEnvConst', 'uEnvBakeOverlay', 'uEnvBakeSuns'];

    /** The Moon's colour map (sRGB) for the backdrop, and 1 / its mean luminance (linear). */
    setMoonTexture(tex: THREE.Texture | null, norm: number) {
        this.own.uMoonTex.value = tex;
        this.own.uMoonTexOn.value = tex ? 1 : 0;
        this.own.uMoonTexNorm.value = norm;
    }

    private draw(renderer: THREE.WebGLRenderer, mat: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget, pass?: number) {
        if (pass !== undefined) this.own.uEnvPass.value = pass;
        this.quad.material = mat;
        const held: [string, unknown][] = [];
        for (const k of EnvironmentPasses.SAMPLERS) {
            if (target.textures.includes(this.own[k].value)) { held.push([k, this.own[k].value]); this.own[k].value = null; }
        }
        renderer.setRenderTarget(target);
        renderer.render(this.scene, this.camera);
        for (const [k, v] of held) this.own[k].value = v;
    }

    /** Run `fn` with the renderer's target and scissor saved and restored. */
    private within(renderer: THREE.WebGLRenderer, fn: () => void) {
        const prevTarget = renderer.getRenderTarget();
        const prevScissor = renderer.getScissorTest();
        const prevClear = renderer.autoClear;
        renderer.setScissorTest(false);
        renderer.autoClear = false;
        try { fn(); } finally {
            renderer.autoClear = prevClear;
            renderer.setRenderTarget(prevTarget);
            renderer.setScissorTest(prevScissor);
        }
    }

    /**
     * Whether the programs a job needs are compiled: the bake's (with `clouds` the cloud program's
     * too), or the backdrop's. The first ask starts compiling them in the background
     * (KHR_parallel_shader_compile, renderer.compileAsync), so the frame never waits on them;
     * `onReady` fires when one is in. With `sync` they compile now (a synchronous frame: the export
     * flush). Each compiles once and never again: every input is a uniform. Its cost goes to the
     * app's own [Compile] log.
     */
    ready(renderer: THREE.WebGLRenderer, job: 'bake' | 'bake+clouds' | 'backdrop' | 'irradiance' | 'picture', sync = false): boolean {
        const want = job === 'backdrop' ? [this.backdropMat] : job === 'irradiance' ? [this.irradianceMat] : job === 'picture' ? [this.pictureMat]
            : job === 'bake+clouds' ? [this.bakeMat, this.cloudMat] : [this.bakeMat];
        let ok = true;
        for (const mat of want) {
            const state = this.programs.get(mat);
            if (state === 'done') continue;
            const name = mat === this.bakeMat ? 'bake' : mat === this.cloudMat ? 'clouds' : mat === this.irradianceMat ? 'irradiance' : mat === this.pictureMat ? 'picture' : 'backdrop';
            if (sync) {
                const t0 = performance.now();
                this.quad.material = mat;
                renderer.compile(this.scene, this.camera);
                this.within(renderer, () => this.draw(renderer, mat, this.scratch, PASS.REDUCE));   // a first draw links it
                (renderer.getContext() as WebGL2RenderingContext).finish();
                this.programs.set(mat, 'done');
                console.log(`[Compile] Environment ${name}: ${(performance.now() - t0).toFixed(0)}ms (sync)`);
                continue;
            }
            ok = false;
            if (state === 'pending') continue;
            this.programs.set(mat, 'pending');
            const t0 = performance.now();
            this.quad.material = mat;
            renderer.compileAsync(this.scene, this.camera).then(() => {
                if (this.programs.get(mat) !== 'pending') return;
                this.programs.set(mat, 'done');
                // Permanent compile timing log, as CompileScheduler's.
                console.log(`[Compile] Environment ${name}: ${(performance.now() - t0).toFixed(0)}ms`);
                if (mat !== this.pictureMat) this.onReady?.();   // the render shows nothing of the pads' picture
            });
        }
        return ok;
    }

    /**
     * The bake. `sky`: the Sky layer (AMB and the overlay's Sky); `suns`: there are Sun lights (their
     * totals, for the overlay in path tracing and the backdrop in both modes); `overlay`: the
     * lighting image is wanted (the Sky is on, or path tracing has suns, or Direct large ones);
     * `sunsInBake`: the image carries Sun lights, those whose half-size passes `sunsMin` (radians; -1,
     * the default: all, as path tracing has them; Direct: the large ones, DIRECT_BAKED_SUN_MIN);
     * `sunsOct`: copy them onto the octahedral map (`sunsOctTexture`) Direct reads.
     * Starts the STATS readback (tag `gen`) when the overlay was drawn.
     */
    bake(renderer: THREE.WebGLRenderer, o: { sky: boolean; suns: boolean; overlay: boolean; sunsInBake: boolean; sunsMin?: number; sunsOct?: boolean; gen: number; sync: boolean }): Float32Array | null {
        let stats: Float32Array | null = null;
        this.within(renderer, () => {
            if (o.sky) this.draw(renderer, this.bakeMat, this.amb, PASS.AMB);
            if (o.suns) {
                this.draw(renderer, this.bakeMat, this.totals, PASS.TOTALS);
                this.own.uEnvCloudPass.value = 1;
                this.draw(renderer, this.cloudMat, this.sunT);
            }
            this.draw(renderer, this.bakeMat, this.consts, PASS.REDUCE);
            if (!o.overlay) return;
            this.own.uEnvBakeSunsOn.value = o.sunsInBake ? 1 : 0;
            this.own.uEnvBakeSunsMin.value = o.sunsMin ?? -1;
            this.draw(renderer, this.bakeMat, this.overlay, PASS.OVERLAY);
            if (o.sunsOct) {
                this.sunsOct ??= new THREE.WebGLRenderTarget(ENV_OCT, ENV_OCT, {
                    type: THREE.HalfFloatType, format: THREE.RGBAFormat,
                    minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter,
                    depthBuffer: false, stencilBuffer: false, generateMipmaps: true,
                });
                this.draw(renderer, this.bakeMat, this.sunsOct, PASS.SUNS_OCT);
            }
            (this.bakeMat.uniforms.uGroundLight.value as THREE.Vector3).set(1, 1, 1);
            this.draw(renderer, this.bakeMat, this.stats, PASS.STATS);
            if (o.sync) {
                stats = new Float32Array(16 * 4 * 4);
                renderer.readRenderTargetPixels(this.stats, 0, 0, 16, 4, stats);
            } else {
                this.statsRead.start(renderer, this.stats, 16, 4, o.gen);
            }
        });
        return stats;
    }

    /** The importance map's source: the composite at 1024 x 512 (rows from straight down). Starts
     *  its readback (tag `gen`), or with `sync` returns it. */
    composite(renderer: THREE.WebGLRenderer, groundLight: THREE.Vector3, strength: number, sunsInBake: boolean, gen: number, sync: boolean): Float32Array | null {
        if (!this.composited) this.composited = floatTarget(ENV_W, ENV_H);
        const target = this.composited;
        let out: Float32Array | null = null;
        this.within(renderer, () => {
            (this.bakeMat.uniforms.uGroundLight.value as THREE.Vector3).copy(groundLight);
            this.own.uEnvCompositeStrength.value = strength;
            this.own.uEnvBakeSunsOn.value = sunsInBake ? 1 : 0;
            this.draw(renderer, this.bakeMat, target, PASS.COMPOSITE);
            if (sync) {
                out = new Float32Array(ENV_W * ENV_H * 4);
                renderer.readRenderTargetPixels(target, 0, 0, ENV_W, ENV_H, out);
            } else {
                this.compositeRead.start(renderer, target, ENV_W, ENV_H, gen);
            }
        });
        return out;
    }

    /** Direct's ambient for the environment as it stands (the main uniforms): `irradianceTexture`. */
    irradiance(renderer: THREE.WebGLRenderer) {
        this.within(renderer, () => this.draw(renderer, this.irradianceMat, this.irradianceTarget));
    }

    /** The light pads' picture (ENV_PICTURE_W x ENV_PICTURE_H, linear); `pictureRead` has it a little later. */
    picture(renderer: THREE.WebGLRenderer) {
        const target = this.pictureTarget ??= floatTarget(ENV_PICTURE_W, ENV_PICTURE_H);
        this.within(renderer, () => {
            this.draw(renderer, this.pictureMat, target);
            this.pictureRead.start(renderer, target, ENV_PICTURE_W, ENV_PICTURE_H, 0);
        });
    }

    /** The cloud field's FIELD_SAMPLES² samples (r: the field, g: one octave's noise), read at once. */
    fieldSamples(renderer: THREE.WebGLRenderer): Float32Array {
        const target = floatTarget(FIELD_SAMPLES, FIELD_SAMPLES);
        const out = new Float32Array(FIELD_SAMPLES * FIELD_SAMPLES * 4);
        this.within(renderer, () => {
            this.own.uEnvCloudPass.value = 0;
            this.draw(renderer, this.cloudMat, target);
            renderer.readRenderTargetPixels(target, 0, 0, FIELD_SAMPLES, FIELD_SAMPLES, out);
        });
        target.dispose();
        return out;
    }

    /**
     * The backdrop for `rect` (full-output pixels: x, y, w, h; it may reach past the frame), stored /
     * `scale`. Returns its texture and that texture's size (it is reallocated only when it must grow,
     * or shrink a lot; the pass draws into its corner).
     */
    backdrop(renderer: THREE.WebGLRenderer, rect: readonly [number, number, number, number], scale: number): { texture: THREE.Texture; size: [number, number] } {
        const w = rect[2], h = rect[3];
        let t = this.backdropTarget;
        if (!t || t.width < w || t.height < h || t.width * t.height > 4 * w * h) {
            t?.dispose();
            t = new THREE.WebGLRenderTarget(w, h, {
                type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
                depthBuffer: false, stencilBuffer: false, generateMipmaps: false,
            });
            this.backdropTarget = t;
        }
        const target = t;
        this.within(renderer, () => {
            (this.own.uBdRect.value as THREE.Vector4).set(rect[0], rect[1], rect[2], rect[3]);
            this.own.uBdScale.value = scale;
            target.viewport.set(0, 0, w, h);
            this.draw(renderer, this.backdropMat, target);
        });
        return { texture: target.texture, size: [target.width, target.height] };
    }

    dispose() {
        for (const t of [this.amb, this.totals, this.consts, this.sunT, this.scratch, this.stats, this.irradianceTarget, this.overlay, this.sunsOct, this.composited, this.backdropTarget, this.pictureTarget]) t?.dispose();
        this.bakeMat.dispose();
        this.cloudMat.dispose();
        this.backdropMat.dispose();
        this.irradianceMat.dispose();
        this.pictureMat.dispose();
        this.quad.geometry.dispose();
    }
}
