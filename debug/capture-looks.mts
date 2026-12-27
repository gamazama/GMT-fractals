/**
 * The pictures of the Environment's looks: public/looks/<id>.jpg, the boot scene in each look with its own
 * lights off, and sky.jpg for the Sky button. Run it after changing features/sunsky/looks.ts, with the dev
 * server up:  npx tsx debug/capture-looks.mts [id ...]
 */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';

const URL = process.env.ENGINE_URL || 'http://localhost:3400/app-gmt.html';
const SAMPLES = 64;
const only = process.argv.slice(2);
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11'] });
const page = await (await browser.newContext({ viewport: { width: 1300, height: 800 } })).newPage();
page.on('console', (m) => { if (m.text().includes('[Compile] Environment')) console.log(m.text()); });
await page.addInitScript(() => { localStorage.setItem('gmt-firstrun-dismissed', '1'); localStorage.setItem('gmt.showHints', 'false'); });
await page.goto(URL);
/** No compile for `ms`, then every sample in. */
const settle = async (ms: number, samples = 0) => page.evaluate(`(async () => {
    const nap = () => new Promise((r) => setTimeout(r, 40)), t0 = performance.now(); let since = -1, full = 0;
    while (performance.now() - t0 < 60000) { const g = window.__gmtProxy; if (!g || !g.hasCompiledShader || g.isCompiling) since = -1; else if (since < 0) since = performance.now(); else if (performance.now() - since > ${ms}) break; await nap(); }
    while (${samples} && performance.now() - t0 < 60000 && full < 4) { full = window.__gmtProxy.accumulationCount >= ${samples} ? full + 1 : 0; await nap(); }
})()`);
await settle(1500);
const looks = await page.evaluate(`(async () => {
    const s = window.__store.getState(); s.setAdaptiveSuppressed(true); s.setResolutionMode('Fixed'); s.setFixedResolution(528, 352); s.setSampleCap(${SAMPLES});
    window.__looks = await import('/engine-gmt/features/sunsky/looks.ts');
    window.__off = s.lighting.lights.map((l) => ({ ...l, visible: false }));
    window.__looks.applyLook(window.__looks.ENVIRONMENT_LOOKS.find((l) => l.id === 'overcast'));   // every program compiled first
    return window.__looks.ENVIRONMENT_LOOKS.map((l) => ({ id: l.id, photo: !!l.env.envMapData }));
})()`) as { id: string; photo: boolean }[];
await page.waitForTimeout(5000);
mkdirSync('public/looks', { recursive: true });
/** The render, or the environment's own picture, as a small JPEG. */
const jpeg = (from: string, w: number, h: number, crop: string) => page.evaluate(`(async () => {
    const image = ${from}, c = new OffscreenCanvas(${w}, ${h}), g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
    g.drawImage(image, ${crop}, 0, 0, ${w}, ${h});
    const bytes = new Uint8Array(await (await c.convertToBlob({ type: 'image/jpeg', quality: 0.85 })).arrayBuffer());
    return btoa(String.fromCharCode(...bytes));
})()`) as Promise<string>;
for (const { id, photo } of looks) {
    if (only.length && !only.includes(id)) continue;
    await page.evaluate(`window.__store.getState().setLighting({ lights: structuredClone(window.__off) }); window.__looks.applyLook(window.__looks.ENVIRONMENT_LOOKS.find((l) => l.id === '${id}'))`);
    await page.waitForTimeout(photo ? 1500 : 400);
    await settle(250, SAMPLES);
    writeFileSync(`public/looks/${id}.jpg`, Buffer.from(await jpeg(`await createImageBitmap(await window.__gmtProxy.captureSnapshot())`, 132, 88, '66, 44, 396, 264'), 'base64'));
    if (id === 'golden') writeFileSync('public/looks/sky.jpg', Buffer.from(await jpeg(`await (async () => {
        const e = await window.__gmtProxy.captureEnvironment(), im = new ImageData(e.width, e.height);
        for (let y = 0; y < e.height; y++) for (let x = 0; x < e.width; x++) for (let k = 0; k < 4; k++) {
            const v = k === 3 ? 1 : Math.min(1, Math.max(0, e.data[((e.height - 1 - y) * e.width + x) * 4 + k] * 0.9)) ** (1 / 2.2);
            im.data[(y * e.width + x) * 4 + k] = 255 * v;
        }
        return createImageBitmap(im);
    })()`, 160, 64, '200, 110, 500, 200'), 'base64'));
}
await browser.close();
process.exit(0);
