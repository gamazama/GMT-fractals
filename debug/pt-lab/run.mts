/**
 * PT Lab — renders the lab and hero scenes (scenes.mts) in GMT on the real GPU, renders
 * the lab scenes' references in Mitsuba 3 (mitsuba.py), measures, and writes a report.
 *
 *   npm run lab:pt                      all scenes (dev server on 3400; ~5-10 min)
 *   npm run lab:pt -- --only=grey-ball,chrome-ball
 *   npm run lab:pt -- --quick           16x fewer samples, for checking the harness
 *   npm run lab:pt -- --scenes-only     just write each lab scene as a .gmf to open in GMT
 *   npm run lab:pt -- --only=grey-ball --set='{"lighting":{"ptNEEAllLights":true}}'   A/B one setting
 *   npm run lab:pt -- --only=bonetower --gradients=linear                  gradient Output Mode for every scene
 *
 * Output: debug/scratch/pt-lab/out/ — open http://localhost:3400/debug/scratch/pt-lab/out/index.html
 * (float images as PFM, report.json, the viewer). Each full run appends one line to
 * debug/pt-lab/history.jsonl, so drift between commits shows.
 *
 * What it reads from GMT: the accumulation buffer itself (proxy.captureLinear), i.e.
 * scene-linear radiance before exposure, tone mapping and grading — not a screenshot.
 *
 * Measures, per lab scene (interior of the ball, edges excluded):
 *   bias     mean brightness vs the reference (and vs the exact answer, where one exists)
 *   relMSE   mean of (gmt - ref)^2 / (ref^2 + 0.01) at each checkpoint: error that
 *            should fall as 1/samples; a plateau means bias
 *   sky      the same over the background, which checks the sky's orientation and strength
 * Per hero scene: noise (relMSE between two independent runs, halved) and mean brightness.
 * Per run: the main shader's COLD compile (`gpu=` of the app's [Compile] log), the boot scene in
 * Direct and then the same scene in path tracing, printed against the previous history line with
 * every scene's ms/spp. Cold as docs/policy/shader-compile-optimization.md §5.1 measures it: a fresh
 * browser process on a temporary profile with --disable-gpu-shader-disk-cache, and each of the two
 * programs compiled exactly once in it (they differ, so neither can hit the in-process cache).
 *
 * Needs: python with mitsuba + numpy (pip install mitsuba numpy), headed Chrome.
 */
import { chromium, type Page } from 'playwright';
import { execFileSync, execSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import * as THREE from 'three';
import { SCENES, SUN_DIR, CHART_SRGB, SPHERE_LIGHT_K, type LabScene, type HeroScene, type Scene, type V3, type SunSky } from './scenes.mts';
import { inverseACES } from '../../engine-gmt/features/sunsky/environment';

const ROOT = path.resolve(import.meta.dirname, '../..');
const LAB = path.join(ROOT, 'debug/pt-lab');
const SCRATCH = path.join(ROOT, 'debug/scratch/pt-lab');
const CACHE = path.join(SCRATCH, 'cache');
const OUT = path.join(SCRATCH, 'out');
const BASE_URL = (process.env.ENGINE_URL ?? 'http://localhost:3400/').replace(/\/$/, '');
const URL_ROOT = '/debug/scratch/pt-lab';

const arg = (k: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
/** --set='{"lighting":{"ptNEEAllLights":true}}' merges into every scene's features (lab and hero): A/B one setting. */
const SET = arg('set') ? JSON.parse(arg('set')!) : null;
/** --gradients=linear (or srgb / aces_inverse): every scene's gradient Output Mode, layers 1 and 2 —
 *  e.g. the gallery scenes with physical (linear) albedo. Old stop-list gradients are wrapped. */
const GRADIENTS = arg('gradients') ?? null;
const QUICK = process.argv.includes('--quick');
const ONLY = arg('only')?.split(',');
const scenes = SCENES.filter((s) => !ONLY || ONLY.includes(s.id));
const sppOf = (s: Scene) => (QUICK ? Math.max(16, s.spp / 16) : s.spp);
const checkpointsOf = (s: Scene) => [16, 64, 256, 1024, 4096].filter((n) => n < sppOf(s)).concat(sppOf(s));

// ── colour: the gradient texture GMT bakes is floor(sRGB->linear(hex) * 255) / 255 ──
const srgbToLinear01 = (c: number) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
const effective = (byte: number) => Math.floor(srgbToLinear01(byte / 255) * 255 + 1e-9) / 255;
/** The sRGB hex byte whose baked linear value is closest to `target`, and that value. */
function bakeChannel(target: number): { byte: number; value: number } {
    let best = { byte: 0, value: 0 };
    for (let b = 0; b < 256; b++) if (Math.abs(effective(b) - target) < Math.abs(best.value - target)) best = { byte: b, value: effective(b) };
    return best;
}
const hex = (bytes: number[]) => '#' + bytes.map((b) => b.toString(16).padStart(2, '0')).join('');

// ── GMT's own sky (ADR-0144): a Sky layer, Sun lights and a Solid ground ──
/** GMT aims a light along (0,0,-1) turned by Euler YXZ(x = pitch, y = yaw); `dir` points TOWARD it. */
function aimAt(dir: V3) {
    const f = dir.map((v) => -v) as V3;
    const rot = { x: Math.asin(f[1]), y: Math.atan2(-f[0], -f[2]), z: 0 };
    const check = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(rot.x, rot.y, 0, 'YXZ'));
    if (check.distanceTo(new THREE.Vector3(...f)) > 1e-6) throw new Error('lab: sun rotation does not reproduce its direction');
    return rot;
}
const sunSkyDir = (p: SunSky): V3 => {
    const el = p.elevation * Math.PI / 180, az = p.azimuth * Math.PI / 180;
    return [Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)];
};
/** The Sky/Fog colour (sRGB hex) whose Solid ground comes closest to a linear albedo, and the exact
 *  value the worker makes of it (THREE.Color's sRGB decode, then uFogColorLinear's inverse ACES). */
function solidGround(albedo: number): { hex: string; value: number } {
    let best = { hex: '#000000', value: 0 };
    for (let b = 0; b < 256; b++) {
        const v = inverseACES(new THREE.Color(hex([b, b, b])).r);
        if (Math.abs(v - albedo) < Math.abs(best.value - albedo)) best = { hex: hex([b, b, b]), value: v };
    }
    return best;
}

/** The grey sRGB hex whose THREE.Color (linear) value is closest to `target`, and that value: a plain colour param. */
function plainColor(target: number): { hex: string; value: number } {
    let best = { hex: '#000000', value: 0 };
    for (let b = 0; b < 256; b++) {
        const v = new THREE.Color(hex([b, b, b])).r;
        if (Math.abs(v - target) < Math.abs(best.value - target)) best = { hex: hex([b, b, b]), value: v };
    }
    return best;
}

// ── the GMT preset for a lab scene ──
// The firefly clamp is a deliberate bias (ADR-0071); truth tests measure the integrator without
// it. Its slider stops at 200, far below a real sun's ~60000, so the lab sets it past the range.
const LAB_CLAMP = 1e9;
const LAB_BOUNCES = 8;
const gmfFor = (s: LabScene) => fs.readFileSync(path.join(LAB, `lab-${s.shape ?? 'sphere'}.gmf`), 'utf8');
/** The oven's exact answer: emission a, then a·a after one bounce, … over LAB_BOUNCES surface hits. */
const ovenValue = (a: number) => a * (1 - a ** LAB_BOUNCES) / (1 - a);
function labPreset(s: LabScene) {
    const bake = s.material.albedo.map(bakeChannel);
    const color = hex(bake.map((c) => c.byte));
    const eye = new THREE.Vector3(...s.camera.pos), target = new THREE.Vector3(...s.camera.target);
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(eye, target, new THREE.Vector3(0, 1, 0)));
    const off = (v: number) => ({ hi: Math.fround(v), lo: v - Math.fround(v) });
    const [ox, oy, oz] = s.camera.pos.map(off);

    const noLight = { type: 'Point', position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0 }, color: '#ffffff', intensity: 0,
        falloff: 0, falloffType: 'Quadratic', fixed: false, visible: false, castShadow: true, radius: 0, softness: 0, useTemperature: false };
    const lights = [0, 1, 2].map((i) => ({ ...noLight, id: `lab${i}` }));
    if (s.sun) lights[0] = { ...lights[0], type: 'Directional', rotation: aimAt(s.sun.dir), intensity: s.sun.irradiance, visible: true };
    const sunLight = (dir: V3, power: number, size: number) => ({ ...lights[0], type: 'Sun', shape: 'Sun', size, aspect: 1, roll: 0, softness: 0,
        rotation: aimAt(dir), intensity: power, visible: true });
    if (s.sunLight) lights[0] = sunLight(s.sunLight.dir, s.sunLight.irradiance, s.sunLight.size);
    // A sized Point (ADR-0153): see LabScene.sphereLight for the falloff and Power that match Mitsuba's sphere.
    if (s.sphereLight) {
        const { pos, radius, radiance } = s.sphereLight;
        lights[0] = { ...lights[0], type: 'Point', position: { x: pos[0], y: pos[1], z: pos[2] }, radius, hideSphere: true,
            falloff: SPHERE_LIGHT_K, falloffType: 'Quadratic', range: 0, intensity: radiance * Math.PI * radius * radius * SPHERE_LIGHT_K, visible: true } as typeof lights[0];
    }
    let fogColor = '#000000';
    // The environment's levels (engine-gmt/features/envLevels.ts): a sky at `strength` is Strength
    // strength, Visible 1 (you see what lights you); no sky is Strength 0, Visible 0 (lights nothing,
    // shows black, and hides a Sun light's disc, as the old Sky Visibility 0 did).
    const sky = !s.sky ? { envSource: 2, useEnvMap: false, envIntensity: 0, envVisible: 0, skyEnabled: false }
        : 'sunsky' in s.sky
        ? (() => {
            const p = s.sky.sunsky;
            lights[0] = sunLight(sunSkyDir(p), p.sunPower, p.sunSize);
            fogColor = solidGround(p.ground).hex;
            return { envSource: 2, useEnvMap: false, envRotation: 0, envRotationX: 0, envRotationZ: 0, skyEnabled: true, skyTurbidity: p.turbidity,
                envIntensity: s.sky.strength, envVisible: 1 };
        })()
        : { envSource: 0, useEnvMap: true, envMapColorSpace: 1, envRotation: 0, envIntensity: s.sky.strength, envVisible: 1, skyEnabled: false };
    const oven = s.shape === 'oven', chart = s.shape === 'chart';
    const fog = s.medium ? { ...s.medium, tint: plainColor(s.medium.albedo) } : null;
    // The chart's colours are its own: CHART_SRGB as 24 step stops, physical (linear) by default.
    const gradient = chart
        ? { stops: CHART_SRGB.map((c, k) => ({ id: `c${k}`, position: k / 24, color: c, bias: 0.5, interpolation: 'step' })), colorSpace: 'linear', blendSpace: 'rgb' }
        : { stops: [
            { id: 'l0', position: 0, color, bias: 0.5, interpolation: 'linear' },
            { id: 'l1', position: 1, color, bias: 0.5, interpolation: 'linear' } ], colorSpace: 'linear', blendSpace: 'rgb' };
    const preset = {
        _migrationVersion: 9999,          // written for today's engine: no migrations
        formula: oven ? 'LabOven' : chart ? 'LabChart' : 'LabSphere',
        cameraPos: { x: 0, y: 0, z: 0 },
        cameraRot: { x: q.x, y: q.y, z: q.z, w: q.w },
        sceneOffset: { x: ox.hi, y: oy.hi, z: oz.hi, xL: ox.lo, yL: oy.lo, zL: oz.lo },
        targetDistance: eye.distanceTo(target),
        features: {
            coreMath: oven || chart ? { iterations: 1 } : { iterations: 1, paramC: s.sphere.radius },
            optics: { camType: 0, camFov: s.camera.fovY, dofStrength: 0 },
            lighting: { renderMode: 1, ptEnabled: true, ptBounces: LAB_BOUNCES, ptGIStrength: 1, ptMaxLuminance: LAB_CLAMP, shadows: true, lights },
            // Oven: Self-illumination 1 on Full Surface = emission equal to the albedo.
            materials: { diffuse: 1, reflection: s.material.metal, specular: s.material.specular, roughness: s.material.roughness,
                emission: oven ? 1 : 0, emissionMode: 0, rim: 0, ...sky },
            atmosphere: { fogColor, fogIntensity: 0, fogDensity: 0, glowIntensity: 0 },
            coloring: { gradient, mode: 0, scale: 1, offset: 0, bias: 1, twist: 0, blendOpacity: 0, layer3Strength: 0 },
            // Fog (ADR-0151): Volume Scatter compiled and on; the Scatter Tint picked as the sRGB hex
            // whose linear value is closest to the albedo (THREE.Color's decode, as the worker reads it).
            ...(fog ? { volumetric: { ptVolumetric: true, volEnabled: true, volDensity: fog.density, volReach: fog.reach,
                volAnisotropy: fog.g, volScatterTint: fog.tint.hex, volHeightFalloff: 0 } } : {}),
        },
    };
    if (SET) for (const [k, v] of Object.entries(SET)) Object.assign((preset.features as any)[k] ??= {}, v);   // feature slices are plain objects
    return { preset, albedoEff: bake.map((c) => c.value) as V3, mediumAlbedoEff: fog?.tint.value ?? null,
        skyUrl: s.sky && 'file' in s.sky ? `${URL_ROOT}/cache/${s.sky.file}` : null };
}

// ── PFM ──
type Img = { w: number; h: number; px: Float32Array };   // RGB, bottom row first
function writePfm(file: string, im: Img) {
    const head = Buffer.from(`PF\n${im.w} ${im.h}\n-1.0\n`, 'ascii');
    fs.writeFileSync(file, Buffer.concat([head, Buffer.from(im.px.buffer, im.px.byteOffset, im.px.byteLength)]));
}
function readPfm(file: string): Img {
    const buf = fs.readFileSync(file);
    let pos = 0; const line = () => { const e = buf.indexOf(10, pos); const s = buf.toString('ascii', pos, e); pos = e + 1; return s.trim(); };
    const kind = line(); const [w, h] = line().split(/\s+/).map(Number); const scale = Number(line());
    if (scale > 0) throw new Error(`${file}: big-endian PFM`);
    const ch = kind === 'PF' ? 3 : 1;
    const src = new Float32Array(buf.buffer.slice(buf.byteOffset + pos, buf.byteOffset + pos + w * h * ch * 4));
    if (ch === 3) return { w, h, px: src };
    const px = new Float32Array(w * h * 3); for (let i = 0; i < w * h; i++) px[i * 3] = px[i * 3 + 1] = px[i * 3 + 2] = src[i];
    return { w, h, px };
}

// ── metrics ──
const lum = (p: Float32Array, i: number) => 0.2126 * p[i * 3] + 0.7152 * p[i * 3 + 1] + 0.0722 * p[i * 3 + 2];
/** Pixels whose whole (2r+1)^2 neighbourhood has mask == want: the interior, away from the silhouette. */
function erode(mask: Img, want: 0 | 1, r = 2): Uint8Array {
    const { w, h } = mask, out = new Uint8Array(w * h);
    for (let y = r; y < h - r; y++) for (let x = r; x < w - r; x++) {
        let ok = 1;
        for (let dy = -r; dy <= r && ok; dy++) for (let dx = -r; dx <= r; dx++) if ((mask.px[((y + dy) * w + x + dx) * 3] > 0.5 ? 1 : 0) !== want) { ok = 0; break; }
        out[y * w + x] = ok;
    }
    return out;
}
function regionStats(a: Img, b: Img, sel: Uint8Array) {
    let sa = 0, sb = 0, n = 0, rel = 0;
    for (let i = 0; i < sel.length; i++) {
        if (!sel[i]) continue;
        sa += lum(a.px, i); sb += lum(b.px, i); n++;
        for (let c = 0; c < 3; c++) { const d = a.px[i * 3 + c] - b.px[i * 3 + c]; rel += d * d / (b.px[i * 3 + c] ** 2 + 0.01); }
    }
    return { n, meanA: sa / n, meanB: sb / n, bias: sb > 1e-6 * n ? sa / sb - 1 : null, relMSE: rel / (3 * n) };
}

/** The largest brightness error of any 16x16 block whose pixels are all selected: a local bias
 *  (a leak, a dark corner, a bright rim) that the whole-image mean would average away. */
function worstBlock(a: Img, b: Img, sel: Uint8Array, n = 16): number | null {
    let worst: number | null = null;
    for (let by = 0; by + n <= a.h; by += n) for (let bx = 0; bx + n <= a.w; bx += n) {
        let sa = 0, sb = 0, ok = true;
        for (let y = by; y < by + n && ok; y++) for (let x = bx; x < bx + n; x++) {
            const i = y * a.w + x; if (!sel[i]) { ok = false; break; }
            sa += lum(a.px, i); sb += lum(b.px, i);
        }
        if (ok && sb > 1e-6) { const e = sa / sb - 1; if (worst === null || Math.abs(e) > Math.abs(worst)) worst = e; }
    }
    return worst;
}

// ── caches: skies, hero scenes ──
/** The gallery's Supabase project, from the same variables the app builds with (engine-gmt/supabase.ts):
 *  the environment, else the git-ignored .env.local. Only needed to fetch a hero scene not yet cached. */
function galleryEnv(): { url: string; key: string } {
    const local = fs.existsSync(path.join(ROOT, '.env.local')) ? fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8') : '';
    const read = (k: string) => process.env[k] ?? local.match(new RegExp(`^${k}=(.*)$`, 'm'))?.[1]?.trim().replace(/^["']|["']$/g, '');
    const url = read('VITE_SUPABASE_URL'), key = read('VITE_SUPABASE_ANON_KEY');
    if (!url || !key) throw new Error('lab: hero scenes need VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY (env or .env.local)');
    return { url, key };
}
async function ensureCaches() {
    fs.mkdirSync(CACHE, { recursive: true });
    if (!fs.existsSync(path.join(CACHE, 'sunsky.hdr')) || !fs.existsSync(path.join(CACHE, 'uniform.hdr'))) {
        execFileSync('python', ['-I', path.join(LAB, 'mitsuba.py'), 'skies', CACHE, JSON.stringify(SUN_DIR)], { stdio: 'inherit' });
    }
    for (const s of scenes) {
        if (s.kind !== 'hero') continue;
        const gmfFile = path.join(CACHE, `${s.gallery}.gmf`);
        if (fs.existsSync(gmfFile)) continue;
        const { url, key } = galleryEnv();
        const res = await fetch(`${url}/rest/v1/gallery_items?select=gmf_data,sky_url&status=eq.approved&visibility=eq.public&slug=eq.${s.gallery}`, { headers: { apikey: key } });
        const [row] = await res.json() as Array<{ gmf_data: string; sky_url: string | null }>;
        if (!row?.gmf_data) throw new Error(`lab: gallery scene ${s.gallery} not found`);
        if (row.sky_url) {
            const sky = await fetch(row.sky_url, { headers: { 'User-Agent': 'gmt-lab/1.0' } });   // the CDN refuses default library agents
            fs.writeFileSync(path.join(CACHE, `${s.gallery}${path.extname(new URL(row.sky_url).pathname)}`), Buffer.from(await sky.arrayBuffer()));
        }
        fs.writeFileSync(gmfFile, row.gmf_data);
        fs.writeFileSync(path.join(CACHE, `${s.gallery}.json`), JSON.stringify({ sky: row.sky_url ? path.extname(new URL(row.sky_url).pathname) : null }));
    }
}

// ── the browser ──
const IN_PAGE = `(() => {
  const merge = (a, b) => { for (const k of Object.keys(b)) { const v = b[k];
    if (v && typeof v === 'object' && !Array.isArray(v) && a[k] && typeof a[k] === 'object' && !Array.isArray(a[k])) merge(a[k], v); else a[k] = v; } return a; };
  window.__lab = {
    // Mirrors engine-gmt/gallery/loadGalleryScene: parse, register the embedded formula, load.
    async load(gmf, overrides, skyUrl, gradientSpace) {
      const FF = await import('/engine-gmt/utils/FormulaFormat.ts');
      const { def, preset } = FF.loadGMFScene(gmf);
      if (def && !window.__fractalRegistry.get(def.id)) {
        window.__fractalRegistry.register(def);
        window.__fractalEvents.emit(window.__fractalEventNames.REGISTER_FORMULA, { id: def.id, shader: def.shader });
      }
      if (overrides) merge(preset, overrides);
      const col = preset.features && preset.features.coloring;
      if (gradientSpace && col) for (const k of ['gradient', 'gradient2']) {
        const g = col[k];
        if (g) col[k] = Array.isArray(g) ? { stops: g, colorSpace: gradientSpace } : { ...g, colorSpace: gradientSpace };
      }
      if (skyUrl) { preset.features = preset.features || {}; preset.features.materials = preset.features.materials || {};
        preset.features.materials.envMapData = skyUrl; }
      window.__store.getState().loadScene({ preset });
      // What the live program must contain once this scene's FULL shader is in: its formula
      // function, and for a path-traced scene the path tracer's call (the lighting-off preview
      // the two-stage compile shows first has neither the call nor the scene's lighting).
      const fn = def && (def.shader.function.match(/void\\s+(formula_\\w+)\\s*\\(/) || [])[1];
      const pt = (preset.features && preset.features.lighting && preset.features.lighting.renderMode) === 1;
      return [fn, pt ? 'calculatePathTracedColor(' : null].filter(Boolean);
    },
    async ready(markers) {
      const t0 = performance.now();
      while (performance.now() - t0 < 180000) {
        const src = window.__gmtProxy.isCompiling ? null : await window.__gmtProxy.getCompiledFragmentShader();
        if (src && markers.every(m => src.includes(m))) return true;
        await new Promise(r => setTimeout(r, 250));
      } throw new Error('the scene shader never went live: ' + markers.join(', '));
    },
    pin(w, h) {
      const st = window.__store.getState();
      st.setAdaptiveSuppressed(true); st.setResolutionMode('Fixed'); st.setFixedResolution(w, h);
      st.setQuality({ adaptiveTarget: 0, dynamicScaling: false });
    },
    async settle(quietMs) {
      const p = window.__gmtProxy; const t0 = performance.now(); let q = -1;
      while (performance.now() - t0 < 300000) {
        if (p.isCompiling) q = -1; else if (q < 0) q = performance.now(); else if (performance.now() - q > quietMs) return true;
        await new Promise(r => setTimeout(r, 50));
      } return false;
    },
    // Accumulate to n samples; resolves with the wall time it took.
    async accumulate(n, fresh) {
      const p = window.__gmtProxy, st = window.__store.getState();
      st.setSampleCap(n); if (fresh) p.resetAccumulation();
      const t0 = performance.now(); let stable = 0, last = -1, moved = t0;
      p.setPerfProbe(false); p.setPerfProbe(true);   // the worker's GPU timer (framePerf.ts), history cleared
      while (true) {
        const c = p.accumulationCount;
        if (c !== last) moved = performance.now();
        if (c >= n) { if (c === last) { if (++stable >= 3) return performance.now() - t0; } else stable = 0; }
        // Fail fast instead of waiting out a long timeout: no new sample for 90 s is a stall.
        if (performance.now() - moved > 90000) throw new Error('render stalled at ' + c + '/' + n + ' samples (compiling: ' + p.isCompiling + ')');
        last = c; await new Promise(r => setTimeout(r, 20));
      }
    },
    // GPU ms a sample of the last accumulate(), or null if it ended inside the probe's first second. The time
    // it took on the clock is rounded up to the screen's refresh: 16.7 and 33.3 ms, whatever the shader cost.
    gpuMs() {
      const v = window.__gmtProxy.perfHistory.filter(s => s.gpuTraceMs.n && s.traceArea > 0).map(s => s.gpuTraceMs.p50 / s.traceArea).sort((a, b) => a - b);
      return v.length ? v[v.length >> 1] : null;
    },
    async capture() {
      const r = await window.__gmtProxy.captureLinear();
      if (!r) return null;
      const n = r.width * r.height, rgb = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { rgb[i*3] = r.data[i*4]; rgb[i*3+1] = r.data[i*4+1]; rgb[i*3+2] = r.data[i*4+2]; }
      const u8 = new Uint8Array(rgb.buffer); let s = '';
      for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
      return { w: r.width, h: r.height, b64: btoa(s) };
    },
  };
})()`;

async function capture(page: Page): Promise<Img> {
    const r = await page.evaluate('window.__lab.capture()') as { w: number; h: number; b64: string } | null;
    if (!r) throw new Error('lab: captureLinear returned nothing');
    const buf = Buffer.from(r.b64, 'base64');
    return { w: r.w, h: r.h, px: new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength / 4) };
}

/** Mip count GMT gives an .hdr sky (log2 of its larger side): when the worker reports it, that sky is bound. */
function hdrMaxMip(file: string): number {
    const head = fs.readFileSync(file).subarray(0, 512).toString('latin1');
    const m = head.match(/-Y (\d+) \+X (\d+)/);
    if (!m) throw new Error(`lab: ${file} has no RGBE size line`);
    return Math.floor(Math.log2(Math.max(+m[1], +m[2])));
}

async function loadScene(page: Page, gmf: string, overrides: unknown, skyUrl: string | null, size: [number, number]) {
    await page.evaluate(`window.__lab.pin(${size[0]}, ${size[1]})`);
    const markers = await page.evaluate(`window.__lab.load(${JSON.stringify(gmf)}, ${JSON.stringify(overrides)}, ${JSON.stringify(skyUrl)}, ${JSON.stringify(GRADIENTS)})`) as string[];
    await new Promise((r) => setTimeout(r, 1500));
    await page.evaluate('window.__lab.settle(3000)');
    // Settling alone has been fooled (a first scene captured the two-stage compile's preview):
    // wait until the live program is this scene's full shader.
    await page.evaluate(`window.__lab.ready(${JSON.stringify(markers)})`);
    await page.evaluate(`window.__lab.pin(${size[0]}, ${size[1]})`);
    await page.evaluate('window.__lab.settle(2000)');
    // The sky arrives on its own (fetch, parse, importance map) and can land after the compile
    // settles; samples taken before it are of a black sky. Wait until the worker has it bound.
    if (skyUrl?.endsWith('.hdr')) {
        const want = hdrMaxMip(path.join(ROOT, skyUrl!));
        await page.waitForFunction(`window.__gmtProxy.getUniformsSnapshot().then(u => u && u.uEnvMaxMip === ${want})`, null, { timeout: 60_000, polling: 250 });
    }
    // GMT's own Sky and Sun lights: the worker bakes the environment overlay small at once and at
    // 1024 x 512 (max mip 10) once the scene is still.
    const lights = ((overrides as any)?.features?.lighting?.lights ?? []) as Array<{ type: string; visible: boolean }>;
    if ((overrides as any)?.features?.materials?.skyEnabled || lights.some((l) => l.type === 'Sun' && l.visible)) {
        await page.waitForFunction(`window.__gmtProxy.getUniformsSnapshot().then(u => u && u.uEnvOverlayOn === 1 && u.uEnvOverlayMaxMip === 10)`, null, { timeout: 60_000, polling: 250 });
    }
}

// ── main ──
function gitInfo() {
    try { return { commit: execSync('git rev-parse --short HEAD', { cwd: ROOT }).toString().trim(), dirty: execSync('git status --porcelain', { cwd: ROOT }).toString().trim().length > 0 }; }
    catch { return { commit: '?', dirty: false }; }
}

await ensureCaches();
fs.mkdirSync(OUT, { recursive: true });

const labScenes = scenes.filter((s): s is LabScene => s.kind === 'lab');
const prepared = new Map(labScenes.map((s) => [s.id, labPreset(s)]));
// Each lab scene as a GMT scene file, to open in the app (File > Open, or drop it on the canvas).
for (const s of labScenes) {
    const labGmf = gmfFor(s);
    const { preset, skyUrl } = prepared.get(s.id)!;
    const withSky = skyUrl ? { ...preset, features: { ...preset.features, materials: { ...preset.features.materials, envMapData: BASE_URL + skyUrl } } } : preset;
    fs.writeFileSync(path.join(OUT, `${s.id}.gmf`), `${labGmf}\n<Scene>\n${JSON.stringify(withSky, null, 1)}\n</Scene>\n`);
}
if (process.argv.includes('--scenes-only')) process.exit(0);
const browser = await chromium.launch({
    channel: 'chrome', headless: false,
    args: ['--use-angle=d3d11', '--disable-gpu-vsync', '--disable-frame-rate-limit', '--disable-gpu-shader-disk-cache',
        '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'],
});
const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 })).newPage();
const pageErrors: string[] = [];
page.on('pageerror', (e) => { pageErrors.push(e.message); console.error('[lab] PAGEERROR:', e.message); });
// The app's own compile log (CompileScheduler): the full shader's line carries gpu=<ms>.
const compileLog: Array<{ formula: string; gpuMs: number }> = [];
page.on('console', (m) => {
    const c = /\[Compile\] Two-stage: \d+ms \((\w+), gen=\d+ms, gpu=(\d+)ms/.exec(m.text());
    if (c) compileLog.push({ formula: c[1], gpuMs: +c[2] });
});
await page.goto(BASE_URL + '/', { waitUntil: 'domcontentloaded', timeout: 90_000 });
await page.waitForFunction('window.__gmtProxy && window.__gmtProxy.hasCompiledShader && !window.__gmtProxy.isCompiling', undefined, { timeout: 120_000, polling: 100 });
await page.evaluate(IN_PAGE);
const gpu = await page.evaluate('window.__gmtProxy.gpuInfo') as string;
// COLD COMPILE: the boot scene's Direct shader (just compiled), then the same scene in path tracing.
const compileLine = async (after: number, timeoutMs = 10_000) => {
    const t0 = Date.now();
    while (compileLog.length <= after && Date.now() - t0 < timeoutMs) await page.waitForTimeout(100);
    return compileLog[after] ?? null;
};
const compile: { direct: { formula: string; gpuMs: number } | null; pt: { formula: string; gpuMs: number } | null } = { direct: null, pt: null };
compile.direct = await compileLine(Math.max(0, compileLog.length - 1));
const nBefore = compileLog.length;
await page.evaluate(`window.__store.getState().setLighting({ renderMode: 1, ptEnabled: true })`);
compile.pt = await compileLine(nBefore, 300_000);   // the full path-traced shader's line
await page.waitForFunction('!window.__gmtProxy.isCompiling', undefined, { timeout: 300_000, polling: 100 });
const prevLine = (() => {
    try {
        const lines = fs.readFileSync(path.join(LAB, 'history.jsonl'), 'utf8').trim().split('\n');
        return JSON.parse(lines[lines.length - 1]);
    } catch { return null; }
})();
const secs = (v?: { gpuMs: number } | null) => (v ? `${(v.gpuMs / 1000).toFixed(1)} s` : '—');
const prevOf = (cur: { formula: string } | null, prev?: { formula: string; gpuMs: number } | null) =>
    prev && cur && prev.formula === cur.formula ? ` (prev ${secs(prev)})` : ' (prev —)';
console.log(`[lab] compile, cold (${compile.direct?.formula ?? '?'}): Direct ${secs(compile.direct)}${prevOf(compile.direct, prevLine?.compile?.direct)}`
    + `  PT ${secs(compile.pt)}${prevOf(compile.pt, prevLine?.compile?.pt)}`);
const prevMs = (id: string) => { const v = prevLine?.scenes?.[id]?.msPerSample; return typeof v === 'number' ? ` (prev ${v.toFixed(1)})` : ''; };

const mitsubaScenes = labScenes.filter((s) => !s.shape || s.shape === 'sphere');
if (mitsubaScenes.length) {
    // GMT's own sky reaches Mitsuba as an environment map of the very picture GMT lights with:
    // the scene loaded in GMT, its environment read back from the GPU (proxy.captureEnvironment:
    // the Solid ground, the Sky over it, the Sun light in it, 1024 x 512, the environment's frame =
    // the world's at Rotation 0), cached by the sky's parameters.
    const skyFiles = new Map<string, string>();
    for (const s of mitsubaScenes) {
        if (!s.sky || !('sunsky' in s.sky)) continue;
        const p = s.sky.sunsky;
        const name = `gmt-sky-gpu-${[p.elevation, p.azimuth, p.turbidity, p.ground, p.sunSize, p.sunPower].join('_')}.pfm`;
        skyFiles.set(s.id, name);
        const file = path.join(CACHE, name);
        if (fs.existsSync(file)) continue;
        const prep = prepared.get(s.id)!;
        await loadScene(page, gmfFor(s), prep.preset, prep.skyUrl, s.size);
        const env = await page.evaluate(`window.__gmtProxy.captureEnvironment().then(r => { if (!r) return null; const u8 = new Uint8Array(r.data.buffer); let t = ''; for (let i = 0; i < u8.length; i += 0x8000) t += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return { w: r.width, h: r.height, b64: btoa(t) }; })`) as { w: number; h: number; b64: string } | null;
        if (!env) throw new Error(`lab: ${s.id}: GMT returned no environment`);
        const buf = Buffer.from(env.b64, 'base64');
        const data = new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength / 4);
        const rgb = new Float32Array(env.w * env.h * 3);   // PFM: bottom row first; GMT's rows run from straight down too
        for (let k = 0; k < env.w * env.h; k++) for (let c = 0; c < 3; c++) rgb[k * 3 + c] = data[k * 4 + c];
        writePfm(file, { w: env.w, h: env.h, px: rgb });
    }
    const specs = mitsubaScenes.map((s) => {
        if (s.sky && 'sunsky' in s.sky && s.sky.strength !== 1) throw new Error(`lab: ${s.id}: GMT's own sky needs strength 1 (Strength scales the sky but not its suns)`);
        return { ...s, material: { ...s.material, albedoEff: prepared.get(s.id)!.albedoEff },
            ...(s.medium ? { medium: { ...s.medium, albedoEff: prepared.get(s.id)!.mediumAlbedoEff } } : {}),
            ...(s.sky && 'sunsky' in s.sky ? { sky: { file: skyFiles.get(s.id)!, strength: s.sky.strength } } : {}),
            // A Sun light's reference: the directional emitter of the same irradiance (a 0.54° disc
            // and a direction differ by far less than the noise).
            ...(s.sunLight ? { sun: { dir: s.sunLight.dir, irradiance: s.sunLight.irradiance } } : {}) };
    });
    fs.writeFileSync(path.join(CACHE, 'scenes.json'), JSON.stringify(specs, null, 1));
    execFileSync('python', ['-I', path.join(LAB, 'mitsuba.py'), 'refs', path.join(CACHE, 'scenes.json'), path.join(OUT, 'refs')], { stdio: 'inherit' });
}

const results: any[] = [];
for (const s of scenes) {
    const t0 = Date.now();
    const spp = sppOf(s);
    if (s.kind === 'lab' && s.shape !== 'chart') {
        const prep = prepared.get(s.id)!;
        await loadScene(page, gmfFor(s), prep.preset, prep.skyUrl, s.size);
        const oven = s.shape === 'oven';
        const exact = oven ? ovenValue(prep.albedoEff[1]) : s.analytic;
        // The oven's reference is the exact answer everywhere (one albedo per channel).
        const constant = (v: number[]) => { const px = new Float32Array(s.size[0] * s.size[1] * 3); for (let i = 0; i < px.length; i++) px[i] = v[i % 3]; return { w: s.size[0], h: s.size[1], px }; };
        const ref = oven ? constant(prep.albedoEff.map(ovenValue)) : readPfm(path.join(OUT, 'refs', `${s.id}.ref.pfm`));
        const mask = oven ? constant([1, 1, 1]) : readPfm(path.join(OUT, 'refs', `${s.id}.mask.pfm`));
        if (oven) { writePfm(path.join(OUT, 'refs', `${s.id}.ref.pfm`), ref); writePfm(path.join(OUT, 'refs', `${s.id}.mask.pfm`), mask); }
        const inside = erode(mask, 1), outside = erode(mask, 0);
        const convergence: Array<{ spp: number; ms: number; relMSE: number }> = [];
        let ms = 0, img: Img | null = null;
        for (const [i, n] of checkpointsOf(s).entries()) {
            ms += await page.evaluate(`window.__lab.accumulate(${n}, ${i === 0})`) as number;
            img = await capture(page);
            if (img.w !== ref.w || img.h !== ref.h) throw new Error(`lab: ${s.id} rendered ${img.w}x${img.h}, reference is ${ref.w}x${ref.h}`);
            convergence.push({ spp: n, ms: Math.round(ms), relMSE: regionStats(img, ref, inside).relMSE });
        }
        writePfm(path.join(OUT, `${s.id}.gmt.pfm`), img!);
        const obj = regionStats(img!, ref, inside), sky = regionStats(img!, ref, outside);
        ms = (await page.evaluate('window.__lab.gpuMs()') as number | null ?? ms / spp) * spp;
        const r = {
            ...s, spp, albedoEff: prep.albedoEff, convergence, msPerSample: ms / spp,
            files: { gmt: `${s.id}.gmt.pfm`, ref: `refs/${s.id}.ref.pfm`, mask: `refs/${s.id}.mask.pfm` },
            metrics: { objectBias: obj.bias, objectMean: obj.meanA, refMean: obj.meanB, relMSE: obj.relMSE,
                analyticBias: exact ? obj.meanA / exact - 1 : null, refAnalyticBias: exact && !oven ? obj.meanB / exact - 1 : null,
                worstBlock: worstBlock(img!, ref, inside),
                skyBias: sky.n ? sky.bias : null, skyRelMSE: sky.n ? sky.relMSE : null },
        };
        results.push(r);
        const pct = (v: number | null) => (v == null ? '   —  ' : `${v >= 0 ? '+' : ''}${(v * 100).toFixed(2)}%`);
        console.log(`[lab] ${s.id.padEnd(18)} ${oven ? `room ${pct(r.metrics.analyticBias)} vs exact ${exact!.toFixed(4)}, worst 16px block ${pct(r.metrics.worstBlock)}` : `ball ${pct(obj.bias)} vs Mitsuba${s.analytic ? `, ${pct(r.metrics.analyticBias)} vs exact` : ''}`}  sky ${pct(r.metrics.skyBias)}  relMSE ${obj.relMSE.toExponential(2)}  ${(ms / spp).toFixed(1)} ms/spp${prevMs(s.id)}  (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
    } else {
        // Hero scenes, and the chart: no reference — two independent runs measure the noise.
        if (s.kind === 'lab') {
            const prep = prepared.get(s.id)!;
            await loadScene(page, gmfFor(s), prep.preset, prep.skyUrl, s.size);
        } else {
            const meta = JSON.parse(fs.readFileSync(path.join(CACHE, `${s.gallery}.json`), 'utf8'));
            const gmf = fs.readFileSync(path.join(CACHE, `${s.gallery}.gmf`), 'utf8');
            await loadScene(page, gmf, SET ? { features: SET } : null, meta.sky ? `${URL_ROOT}/cache/${s.gallery}${meta.sky}` : null, s.size);
        }
        const wallA = await page.evaluate(`window.__lab.accumulate(${spp}, true)`) as number;
        const msA = (await page.evaluate('window.__lab.gpuMs()') as number | null ?? wallA / spp) * spp;
        const a = await capture(page);
        await page.evaluate(`window.__lab.accumulate(${spp}, true)`);
        const b = await capture(page);
        const all = new Uint8Array(a.w * a.h).fill(1);
        const st = regionStats(a, b, all);
        writePfm(path.join(OUT, `${s.id}.gmt.pfm`), a);
        writePfm(path.join(OUT, `${s.id}.gmtB.pfm`), b);
        const r = { ...s, spp, msPerSample: msA / spp, files: { gmt: `${s.id}.gmt.pfm`, gmtB: `${s.id}.gmtB.pfm` },
            ...(s.kind === 'lab' && s.shape === 'chart' ? { chartSrgb: CHART_SRGB } : {}),
            metrics: { mean: (st.meanA + st.meanB) / 2, noiseRelMSE: st.relMSE / 2 } };
        results.push(r);
        console.log(`[lab] ${s.id.padEnd(18)} mean ${r.metrics.mean.toFixed(4)}  noise relMSE ${r.metrics.noiseRelMSE.toExponential(2)} at ${spp} spp  ${(msA / spp).toFixed(1)} ms/spp${prevMs(s.id)}  (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
    }
}
await browser.close();

const git = gitInfo();
const report = { date: new Date().toISOString(), ...git, gpu, quick: QUICK, mitsubaRefSpp: 8192, pageErrors, compile, scenes: results };
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1));
fs.copyFileSync(path.join(LAB, 'report.html'), path.join(OUT, 'index.html'));
if (!QUICK && !ONLY && !SET && !GRADIENTS) {
    const line = { date: report.date, commit: git.commit, dirty: git.dirty, gpu, compile,
        scenes: Object.fromEntries(results.map((r) => [r.id, { ...r.metrics, msPerSample: +r.msPerSample.toFixed(2) }])) };
    fs.appendFileSync(path.join(LAB, 'history.jsonl'), JSON.stringify(line) + '\n');
}
console.log(`[lab] report: ${BASE_URL}${URL_ROOT}/out/index.html`);
process.exit(pageErrors.length ? 1 : 0);
