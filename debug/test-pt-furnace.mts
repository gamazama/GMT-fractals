/**
 * test-pt-furnace — the path tracer's white-furnace test (real GPU, headed Chrome).
 *
 * A white, non-absorbing object inside a uniform white sky must come out exactly as
 * bright as the sky: every path that leaves it carries the sky's radiance, and nothing
 * along the way may add or lose light. Anything else is a bias in the integrator or an
 * energy leak in the material model.
 *
 * Scene: Octahedron at 1 iteration (a solid convex polyhedron, so every bounce ray
 * escapes and no bounce cap interferes), a Solid sky dimmed to about half of white (so
 * a result above 1 is not clipped by the display), lights off, tone mapping None, firefly clamp
 * out of reach. The object's mean brightness divided by the sky's is the reading.
 *
 * Cases:
 *   lambert   — Reflectivity 0: a pure white diffuse surface. MUST read 1.000 (the
 *               integrator itself: lobe choice, Russian roulette, env MIS).
 *   metal     — white metal at three roughnesses. MUST read 1.000 too: the GGX lobe's sample
 *               weight (chunks/vndf.ts) plus its multiple-scattering compensation
 *               (ggxLobeEnergy, ggxAlbedoTable.ts) return all the light. Before 2026-12-17
 *               they read 0.970 / 0.829 / 0.506.
 *   dielectric — white plastic (Specular 1). MUST read 1.000: the matte base gets exactly what
 *               the glossy reflection leaves (ggxLobeEnergy's specAlbedo). Before 2026-12-17 it
 *               read 1.038 at roughness 0.2 and 0.986 at 0.6.
 *   coat      — the Coat (materials.coat) over a white base, at several weights, roughnesses and
 *               IORs. MUST read 1.000: the surface under it gets exactly what the coat leaves.
 *   fog       — the fog as a medium (Volume Scatter, ADR-0151), white, around the white lambert
 *               object: homogeneous and isotropic, then forward-scattering with Height Falloff. A
 *               medium that only scatters cannot change a uniform sky, so the object AND the sky
 *               MUST read the sky without fog (1.000 both). Then a black fog, which only absorbs:
 *               the camera is at the centre of its ball, so the sky MUST read exp(-Density·Reach)
 *               of the clear sky (the proof the white rows had fog to pass through).
 *   sized light — a Point with a Size (a sphere light, ADR-0153) in a black sky, lighting the white
 *               lambert object: MUST read as its Size-0 self (1.000). Light sampling and the bounce
 *               ray that hits the sphere share its light (MIS); counting either half twice, or
 *               losing one, reads far off. (A cone of half-angle a dims a flat face by (1 + cos a)/2:
 *               0.1% here.) Seen red 2026-12-21 with the bounce hit given full weight: 1.68.
 *
 * Seen red 2026-12-17: the sampler before the QMC rewrite read 0.986 on lambert (its
 * lobe choice and Russian roulette drew non-uniform numbers); the QMC sampler reads 0.999.
 *
 * Run (dev server on 3400):  npm run test:pt-furnace     (FURNACE_SHOT=x.png saves the mask frame)
 */
import { chromium } from 'playwright';

const BASE_URL = (process.env.ENGINE_URL ?? 'http://localhost:3400/').replace(/\/$/, '');
const W = 384, H = 384, SAMPLES = Number(process.env.FURNACE_SPP ?? 512);
// Sky colour white reaches the shader as ~5.55 (the Sky Color picker is display-referred:
// UniformManager inverts ACES on it), so 0.1 puts the sky near 0.55, inside the display range.
const SKY = 0.1;
const GATE = 0.01;

const CASES: Array<{ name: string; mat: Record<string, number>; gate?: boolean; vol?: Record<string, number | string>; skyExpect?: number }> = [
    { name: 'lambert',               mat: { specular: 0, reflection: 0, roughness: 0.5 }, gate: true },
    { name: 'dielectric rough 0.2',  mat: { specular: 1, reflection: 0, roughness: 0.2 }, gate: true },
    { name: 'dielectric rough 0.6',  mat: { specular: 1, reflection: 0, roughness: 0.6 }, gate: true },
    { name: 'metal rough 0.2',       mat: { specular: 1, reflection: 1, roughness: 0.2 }, gate: true },
    { name: 'metal rough 0.6',       mat: { specular: 1, reflection: 1, roughness: 0.6 }, gate: true },
    { name: 'metal rough 1.0',       mat: { specular: 1, reflection: 1, roughness: 1.0 }, gate: true },
    // The Coat over each base (materials.coat): the coat reflects its albedo and passes the rest.
    // Last, so the cases above run with Coat 0.
    { name: 'coat 1 r0 / lambert',   mat: { specular: 0, reflection: 0, roughness: 0.5, coat: 1, coatRoughness: 0, coatIor: 1.5 }, gate: true },
    { name: 'coat .5 r.1 / lambert', mat: { specular: 0, reflection: 0, roughness: 0.5, coat: 0.5, coatRoughness: 0.1, coatIor: 1.5 }, gate: true },
    { name: 'coat 1 r.3 ior2 / plas', mat: { specular: 1, reflection: 0, roughness: 0.2, coat: 1, coatRoughness: 0.3, coatIor: 2.0 }, gate: true },
    { name: 'coat 1 r.5 / metal .6', mat: { specular: 1, reflection: 1, roughness: 0.6, coat: 1, coatRoughness: 0.5, coatIor: 1.5 }, gate: true },
    // A Thin Film over a white base: what the film's colour does not reflect, the base returns.
    { name: 'film 400 / lambert',    mat: { specular: 0, reflection: 0, roughness: 0.3, coat: 0, film: 1, filmThickness: 400, filmIor: 1.8 }, gate: true },
    { name: 'film 700, coat / plas', mat: { specular: 1, reflection: 0, roughness: 0.2, coat: 1, coatRoughness: 0, coatIor: 1.5, film: 1, filmThickness: 700, filmIor: 2.2 }, gate: true },
    // The fog as a medium (Volume Scatter, ADR-0151), white (albedo 1) around a white lambert object:
    // everything, object and sky, must read the sky WITHOUT fog. Last: they compile Volume Scatter in.
    // Thin enough (the sky through it alone: ~0.55, ~0.7) that paths needing more than the 8 bounces
    // are rare: a cut path is light lost, which the test would read as a fault.
    { name: 'fog g0 / lambert',      mat: { specular: 0, reflection: 0, roughness: 0.5, coat: 0, film: 0 }, gate: true,
      vol: { volDensity: 0.15, volReach: 4, volAnisotropy: 0, volHeightFalloff: 0 } },
    { name: 'fog g.7 height / lamb', mat: { specular: 0, reflection: 0, roughness: 0.5, coat: 0, film: 0 }, gate: true,
      vol: { volDensity: 0.25, volReach: 4, volAnisotropy: 0.7, volHeightFalloff: 0.5, volHeightOrigin: -0.3 } },
    // The proof the fog rows above had fog: a black fog only absorbs, and the camera sits at the centre
    // of its ball, so the sky reads exp(-Density · Reach) exactly (the object: not gated).
    { name: 'fog black (absorbs)',   mat: { specular: 0, reflection: 0, roughness: 0.5, coat: 0, film: 0 }, gate: true,
      vol: { volDensity: 0.15, volReach: 4, volAnisotropy: 0, volHeightFalloff: 0, volScatterTint: '#000000' }, skyExpect: Math.exp(-0.15 * 4) },
];

const browser = await chromium.launch({
    channel: 'chrome', headless: false,
    args: ['--use-angle=d3d11', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'],
});
const page = await (await browser.newContext({ viewport: { width: 1200, height: 900 }, deviceScaleFactor: 1 })).newPage();
page.on('pageerror', (e) => console.error('[furnace] PAGEERROR:', e.message));
await page.goto(BASE_URL + '/', { waitUntil: 'domcontentloaded', timeout: 90_000 });
await page.waitForFunction('window.__gmtProxy && window.__gmtProxy.hasCompiledShader && !window.__gmtProxy.isCompiling', undefined, { timeout: 120_000, polling: 100 });

const settle = (quietMs = 4000) => page.evaluate(`(async () => {
  const p = window.__gmtProxy; const t0 = performance.now(); let q = -1;
  while (performance.now() - t0 < 240000) {
    if (p.isCompiling) q = -1; else if (q < 0) q = performance.now();
    else if (performance.now() - q > ${quietMs}) return true;
    await new Promise(r => setTimeout(r, 50));
  } return false;
})()`);
const pin = () => page.evaluate(`(() => {
  const st = window.__store.getState();
  st.setAdaptiveSuppressed(true);
  st.setResolutionMode('Fixed');
  st.setFixedResolution(${W}, ${H});
  st.setQuality({ adaptiveTarget: 0, dynamicScaling: false });
})()`);

await pin();
await page.evaluate(`(async () => {
  const st = window.__store.getState();
  await st.setFormula('Octahedron');
})()`);
await new Promise(r => setTimeout(r, 1500));
await settle();
await page.evaluate(`(async () => {
  const st = window.__store.getState();
  st.setCoreMath({ iterations: 1, paramB: 0.3 });
  st.setRenderMode('PathTracing');
  st.setLighting({
    lights: st.lighting.lights.map(l => ({ ...l, intensity: 0 })),
    ptBounces: 8, ptGIStrength: 1, ptMaxLuminance: 200,
  });
  st.setAtmosphere({ fogColor: '#ffffff', fogIntensity: 0, fogDensity: 0, glowIntensity: 0 });
  st.setMaterials({ envSource: 2, envIntensity: ${SKY}, envVisible: 1, diffuse: 1, emission: 0, rim: 0 });
  st.setColoring({ gradient: { stops: [
      { id: 'w0', position: 0, color: '#ffffff', bias: 0.5, interpolation: 'linear' },
      { id: 'w1', position: 1, color: '#ffffff', bias: 0.5, interpolation: 'linear' } ], colorSpace: 'linear' },
    blendOpacity: 0, layer3Strength: 0 });
  st.setColorGrading({ toneMapping: 4, active: false });
  st.setOptics({ dofStrength: 0 });
})()`);
await new Promise(r => setTimeout(r, 1500));
await settle();
await pin();
await settle(2000);

await page.evaluate(`(() => {
  // display (sRGB, tone mapping None) -> linear; object = pixels the depth says are a hit is
  // not readable here, so the object is found as the pixels that differ from the corner sky
  // at 1 sample and the reading is taken over them at the full count.
  const lin = (v) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); };
  window.__lum = async () => {
    const blob = await window.__gmtProxy.captureSnapshot();
    const bmp = await createImageBitmap(blob);
    const c = new OffscreenCanvas(bmp.width, bmp.height); const g = c.getContext('2d'); g.drawImage(bmp, 0, 0);
    const d = g.getImageData(0, 0, bmp.width, bmp.height).data;
    const out = new Float32Array(bmp.width * bmp.height);
    for (let i = 0; i < out.length; i++) out[i] = 0.2126 * lin(d[i*4]) + 0.7152 * lin(d[i*4+1]) + 0.0722 * lin(d[i*4+2]);
    return { w: bmp.width, h: bmp.height, px: Array.from(out) };
  };
})()`);

const waitFor = (n: number) => page.evaluate(`(async () => {
  const p = window.__gmtProxy; const t0 = performance.now(); let stable = 0, last = -1;
  while (performance.now() - t0 < 300000) {
    const c = p.accumulationCount;
    if (c >= ${n}) { if (c === last) { if (++stable >= 4) return true; } else stable = 0; }
    last = c; await new Promise(r => setTimeout(r, 40));
  } return false;
})()`);

// Object mask: render once with the object black (diffuse 0, specular 0) — every pixel below
// the sky is the object.
await page.evaluate(`(() => { const st = window.__store.getState(); st.setMaterials({ diffuse: 0, specular: 0, reflection: 0 }); st.setSampleCap(4); window.__gmtProxy.resetAccumulation(); })()`);
await new Promise(r => setTimeout(r, 600));
await waitFor(4);
const m = await page.evaluate('window.__lum()') as { w: number; h: number; px: number[] };
if (process.env.FURNACE_SHOT) {
    const b64 = await page.evaluate(`(async () => { const u = new Uint8Array(await (await window.__gmtProxy.captureSnapshot()).arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); })()`) as string;
    (await import('fs')).writeFileSync(process.env.FURNACE_SHOT, Buffer.from(b64, 'base64'));
}
const skyRef = m.px[0];   // top-left corner is sky
const mask = m.px.map((v) => v < skyRef * 0.5);
const objPx = mask.filter(Boolean).length;
if (objPx < 2000) throw new Error(`furnace: object covers only ${objPx} pixels — framing failed`);

let failed = false;
console.log(`[furnace] ${W}x${H}, ${SAMPLES} samples, object ${objPx} px, sky ${skyRef.toFixed(3)}`);

// A sized light against its Size-0 self (see the header): black sky (Strength 0), one headlamp
// light behind the camera (out of frame, its ball hidden), the white lambert object.
const LIGHT = { type: 'Point', position: { x: 1, y: 1, z: 0.5 }, fixed: true, intensity: 2, falloff: 0, falloffType: 'Quadratic',
    range: 0, visible: true, castShadow: true, hideSphere: true };
const objectMean = async (radius: number) => {
    await page.evaluate(`(() => { const st = window.__store.getState();
      st.setMaterials({ diffuse: 1, specular: 0, reflection: 0, roughness: 0.5, envIntensity: 0 });
      st.setLighting({ lights: st.lighting.lights.map((l, i) => i === 0 ? { ...l, ...${JSON.stringify(LIGHT)}, radius: ${radius} } : { ...l, intensity: 0 }) });
      st.setSampleCap(${SAMPLES}); window.__gmtProxy.resetAccumulation(); })()`);
    await new Promise(r => setTimeout(r, 600));
    await page.evaluate('window.__gmtProxy.resetAccumulation()');
    if (!(await waitFor(SAMPLES))) throw new Error(`furnace: sized light ${radius} timed out`);
    const r = await page.evaluate('window.__lum()') as { px: number[] };
    let s = 0; r.px.forEach((v, i) => { if (mask[i]) s += v; });
    return s / objPx;
};
{
    const point = await objectMean(0), sized = await objectMean(0.15);
    const ratio = sized / point;
    const bad = !(point > 0.01) || Math.abs(ratio - 1) > GATE;
    if (bad) failed = true;
    console.log(`[furnace] ${'sized light r.15 / r0'.padEnd(22)} ${ratio.toFixed(3)}  (object ${point.toFixed(3)} lit by the point)${bad ? '   FAIL (gate ±' + GATE + ')' : '   ok'}`);
    await page.evaluate(`(() => { const st = window.__store.getState();
      st.setMaterials({ envIntensity: ${SKY} });
      st.setLighting({ lights: st.lighting.lights.map(l => ({ ...l, intensity: 0, radius: 0 })) }); })()`);
}
let skyClear = 0;   // the sky's mean with no fog (the first case's), the fog rows' reference
for (const cs of CASES) {
    if (cs.vol) {
        // Volume Scatter compiled in (a recompile), on, white (Scatter Tint's default).
        await page.evaluate(`(() => { const st = window.__store.getState(); st.setVolumetric({ ptVolumetric: true, volEnabled: true, ...${JSON.stringify(cs.vol)} }); })()`);
        await new Promise(r => setTimeout(r, 1500));
        await settle(2000);
    }
    await page.evaluate(`(() => { const st = window.__store.getState(); st.setMaterials({ diffuse: 1, ...${JSON.stringify(cs.mat)} }); st.setSampleCap(${SAMPLES}); window.__gmtProxy.resetAccumulation(); })()`);
    await new Promise(r => setTimeout(r, 600));
    await page.evaluate('window.__gmtProxy.resetAccumulation()');
    if (!(await waitFor(SAMPLES))) throw new Error(`furnace: ${cs.name} timed out`);
    const r = await page.evaluate('window.__lum()') as { px: number[] };
    let sObj = 0, sSky = 0, nSky = 0;
    r.px.forEach((v, i) => { if (mask[i]) sObj += v; else { sSky += v; nSky++; } });
    if (!skyClear) skyClear = sSky / nSky;
    // A fog row reads object and sky against the clear sky: a white fog in a white sky changes nothing.
    const ratio = cs.vol ? (sObj / objPx) / skyClear : (sObj / objPx) / (sSky / nSky);
    const skyRatio = (sSky / nSky) / skyClear / (cs.skyExpect ?? 1);
    const bad = cs.gate && ((cs.skyExpect === undefined && Math.abs(ratio - 1) > GATE) || (!!cs.vol && Math.abs(skyRatio - 1) > GATE));
    if (bad) failed = true;
    console.log(`[furnace] ${cs.name.padEnd(22)} ${ratio.toFixed(3)}${cs.vol ? `  sky ${skyRatio.toFixed(3)}${cs.skyExpect ? ` of exp(-Density·Reach) ${cs.skyExpect.toFixed(3)}` : ''}` : ''}${cs.gate ? (bad ? '   FAIL (gate ±' + GATE + ')' : '   ok') : ''}`);
}
await browser.close();
process.exit(failed ? 1 : 0);
