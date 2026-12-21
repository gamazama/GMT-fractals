/**
 * Smoke test: the per-frame stall watchdog on `renderExportFrame`
 * (engine-gmt/engine/worker/WorkerProxy.ts) and the EXPORT_HEARTBEAT it keys
 * on (engine-gmt/engine/worker/WorkerExporter.ts `renderOnePass`).
 *
 * Part A drives the REAL WorkerProxy class on a fresh instance with no worker
 * (`post()` queues into the outbox, so the live render worker is never
 * touched), feeding synthetic worker messages through `_handleWorkerMessage`
 * with a 400 ms window instead of the 60 s default:
 *   A1  silent frame → rejects within the window, names frame + window,
 *       drops isExporting, and queues EXPORT_CANCEL for the worker
 *   A2  a frame that keeps beating outlives the window; once the beats stop
 *       it rejects
 *   A3  EXPORT_FRAME_DONE resolves, disarms, and no late cancel follows
 *   A4  stallMs: 0 disables the watchdog (the documented escape hatch)
 *   A5  a worker crash mid-frame rejects AND clears the watchdog
 *   A6  no opts → the EXPORT_FRAME_STALL_MS default is what gets armed
 *   A7  an EXPORT_ERROR that arrives while nothing is waiting (a paused
 *       render) is kept: the next frame / finish request rejects with it at
 *       once and is not posted; startExport clears it
 *   A8  a picked file that refuses a write fails the next frame or the finish, even
 *       when the worker reports the export complete; a finish waits for the file to
 *       close
 *
 * Part B renders one real export frame on the live worker (`window.__gmtProxy`,
 * headless SwiftShader): PNG sequence into an OPFS directory, 64×64, 8
 * samples. The exporter must post ≥1 EXPORT_HEARTBEAT for any frame with ≥2
 * samples (the first beat is the cost-measuring one after sample 0) and the
 * frame must resolve. This does NOT prove a beat tracks real GPU progress —
 * SwiftShader has no meaningful asynchronous queue; see the @assumption on
 * `renderOnePass`.
 *
 * Part C fails one video export on the live worker and starts the next. The
 * render worker's next `VideoEncoder.configure` is handed the bare codec name
 * 'vp9' — what production handed over for H.265, AV1 and WebM until
 * 2026-10-11 — and Chrome answers with an encoder error ("Unsupported codec
 * type"). The frame must reject (C1), the export after it must START (C2: the
 * worker ends its session on every error it reports, WorkerExporter `fail`),
 * and that export, a two-frame 64×64 WebM into RAM, must come back as a WebM
 * (C3). C3 is the only standing check on the codec strings (`codecString`,
 * engine/export/videoEncoder.ts) and it reaches VP9 alone: the bundled
 * Chromium has no H.264 or H.265 encoder, so those two and AV1 are measured
 * by hand in real Chrome.
 *
 * Falsified 2026-09-02: removing the arm in `renderExportFrame` left A1 and
 * A2 PENDING (red); removing the postMsg in `renderOnePass` gave B 0 beats
 * (red).
 * Falsified 2026-10-11, one at a time: `fail()` posting its error without the
 * cancel gave C2 "Export already in progress" (red); the worker handing the
 * encoder the bare codec name gave C3 "Unsupported codec type" (red); the
 * proxy not keeping an unawaited error left A7's frame posted and PENDING
 * (red).
 *
 * Run:  npx tsx debug/smoke-export-watchdog.mts     (dev server on :3400)
 *
 * NOTE: page.evaluate bodies are strings on purpose — tsx/esbuild annotates
 * named inner functions with a `__name` helper that does not exist in the
 * browser eval context.
 */
import { chromium } from 'playwright';

const URL = process.env.ENGINE_URL || 'http://localhost:3400/app-gmt.html';

const failures: string[] = [];
const ok = (cond: boolean, msg: string) => {
    if (cond) console.log(`  ✓ ${msg}`);
    else { console.log(`  ✗ ${msg}`); failures.push(msg); }
};

const browser = await chromium.launch({ args: ['--disable-gpu-sandbox'] });
const context = await browser.newContext({ viewport: { width: 1200, height: 800 } });
const page = await context.newPage();

const errors: string[] = [];
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));

await page.goto(URL, { waitUntil: 'domcontentloaded' });
// Part A only needs the module; Part B needs the booted worker. Wait once.
await page.waitForFunction(() => {
    const p = (window as any).__gmtProxy;
    return !!(p && p.isBooted && p.hasCompiledShader && p.frameCount > 0);
}, { timeout: 40000 });

// ─── Part A: fresh proxy, synthetic messages ─────────────────────────────
console.log('Part A — WorkerProxy stall watchdog (fresh instance, no worker)');
const A = await page.evaluate(`(async function () {
    const mod = await import('/engine-gmt/engine/worker/WorkerProxy.ts');
    const WorkerProxy = mod.WorkerProxy;
    if (!WorkerProxy) return { fatal: 'WorkerProxy not exported' };

    const sleep = (ms) => new Promise(r => setTimeout(r, ms));
    const race = (p, ms) => Promise.race([
        p.then(v => ({ state: 'resolved', value: v }), e => ({ state: 'rejected', message: e.message })),
        sleep(ms).then(() => ({ state: 'pending' })),
    ]);
    // Pretend the worker had booted so a synthetic crash does not emit
    // WORKER_BOOT_FAILED onto the live app bus.
    const mkProxy = () => { const p = new WorkerProxy(); p._shadow.isBooted = true; return p; };
    const outboxTypes = (p) => p._outbox.map(m => m.msg.type);
    const CAM = { position: [0, 0, 0], quaternion: [0, 0, 0, 1], fov: 60, aspect: 1 };
    const OFF = { x: 0, y: 0, z: 0, xL: 0, yL: 0, zL: 0 };
    const beat = (p) => p._handleWorkerMessage({ type: 'EXPORT_HEARTBEAT', frameIndex: 0, sample: 1, samples: 2 });
    const out = {};

    // A1 — silent frame
    {
        const p = mkProxy();
        p._isExporting = true;
        const t0 = performance.now();
        const fp = p.renderExportFrame(3, 0, CAM, OFF, {}, {}, { stallMs: 400 });
        fp.catch(() => {});
        out.A1_armed = p._exportFrameWatch !== null;
        out.A1 = await race(fp, 1500);
        out.A1_ms = Math.round(performance.now() - t0);
        out.A1_isExporting = p.isExporting;
        out.A1_outbox = outboxTypes(p);
        out.A1_watchCleared = p._exportFrameWatch === null;
    }
    // A2 — beating frame, then silence
    {
        const p = mkProxy();
        const fp = p.renderExportFrame(0, 0, CAM, OFF, {}, {}, { stallMs: 400 });
        fp.catch(() => {});
        const iv = setInterval(() => beat(p), 100);
        out.A2_whileBeating = await race(fp, 1200);
        clearInterval(iv);
        const t0 = performance.now();
        out.A2_afterSilence = await race(fp, 1500);
        out.A2_ms = Math.round(performance.now() - t0);
    }
    // A3 — FRAME_DONE settles + disarms, no late cancel
    {
        const p = mkProxy();
        const fp = p.renderExportFrame(0, 0, CAM, OFF, {}, {}, { stallMs: 400 });
        fp.catch(() => {});
        p._handleWorkerMessage({ type: 'EXPORT_FRAME_DONE', frameIndex: 0, progress: 50, measuredDistance: 1 });
        out.A3 = await race(fp, 500);
        out.A3_watchCleared = p._exportFrameWatch === null;
        await sleep(700);
        out.A3_outbox = outboxTypes(p);
    }
    // A4 — stallMs 0 disables
    {
        const p = mkProxy();
        const fp = p.renderExportFrame(0, 0, CAM, OFF, {}, {}, { stallMs: 0 });
        fp.catch(() => {});
        out.A4_armed = p._exportFrameWatch !== null;
        out.A4 = await race(fp, 800);
    }
    // A5 — crash mid-frame
    {
        const p = mkProxy();
        const fp = p.renderExportFrame(0, 0, CAM, OFF, {}, {}, { stallMs: 400 });
        fp.catch(() => {});
        p.terminateWorker();
        out.A5 = await race(fp, 500);
        out.A5_watchCleared = p._exportFrameWatch === null;
    }
    // A6 — default window
    {
        const p = mkProxy();
        const fp = p.renderExportFrame(0, 0, CAM, OFF, {}, {});
        fp.catch(() => {});
        out.A6_armedMs = p._exportFrameWatch ? p._exportFrameWatch.stallMs : null;
        out.A6_const = mod.EXPORT_FRAME_STALL_MS;
        p._handleWorkerMessage({ type: 'EXPORT_FRAME_DONE', frameIndex: 0, progress: 100, measuredDistance: 1 });
        await fp;
    }
    // A7 — an error nobody was waiting for is kept for the next request
    {
        const p = mkProxy();
        p._handleWorkerMessage({ type: 'EXPORT_ERROR', message: 'encoder died' });
        const fp = p.renderExportFrame(0, 0, CAM, OFF, {}, {}, { stallMs: 400 });
        fp.catch(() => {});
        out.A7_frame = await race(fp, 200);
        out.A7_outbox = outboxTypes(p);
        p._handleWorkerMessage({ type: 'EXPORT_ERROR', message: 'encoder died again' });
        const ff = p.finishExport();
        ff.catch(() => {});
        out.A7_finish = await race(ff, 200);
        p._handleWorkerMessage({ type: 'EXPORT_ERROR', message: 'left over' });
        const sp = p.startExport({}, null);
        p._handleWorkerMessage({ type: 'EXPORT_READY' });
        await sp;
        const fp2 = p.renderExportFrame(0, 0, CAM, OFF, {}, {}, { stallMs: 0 });
        fp2.catch(() => {});
        out.A7_afterStart = await race(fp2, 200);
    }
    // A8 — the picked file: its refusals and its close are heard on this side
    {
        const start = async (file) => {
            const p = mkProxy();
            const sp = p.startExport({}, file);
            const stream = p._outbox.find(m => m.msg.type === 'EXPORT_START').msg.stream;
            p._handleWorkerMessage({ type: 'EXPORT_READY' });
            await sp;
            return { p, w: stream.getWriter() };   // the worker's end
        };
        const full = { write: () => Promise.reject(new Error('disk full')), close: async () => {}, abort: async () => {} };
        {
            const { p, w } = await start(full);
            const fin = p.finishExport(); fin.catch(() => {});
            w.closed.catch(() => {}); w.write(new Uint8Array(1)).catch(() => {});
            p._handleWorkerMessage({ type: 'EXPORT_COMPLETE', blob: null });
            out.A8_finish = await race(fin, 300);
            out.A8_outbox = outboxTypes(p);
        }
        {
            const { p, w } = await start(full);
            w.closed.catch(() => {}); w.write(new Uint8Array(1)).catch(() => {});
            await sleep(20);
            const fp = p.renderExportFrame(0, 0, CAM, OFF, {}, {}, { stallMs: 0 }); fp.catch(() => {});
            out.A8_frame = await race(fp, 200);
        }
        {
            const { p, w } = await start({ write: async () => {}, close: () => sleep(300), abort: async () => {} });
            const fin = p.finishExport(); fin.catch(() => {});
            w.close().catch(() => {});
            p._handleWorkerMessage({ type: 'EXPORT_COMPLETE', blob: null });
            out.A8_closing = await race(fin, 100);
            out.A8_closed = await race(fin, 1000);
        }
    }
    return out;
})()`) as any;

if (A.fatal) {
    ok(false, `Part A: ${A.fatal}`);
} else {
    ok(A.A1_armed === true, 'A1 watchdog armed on renderExportFrame');
    ok(A.A1?.state === 'rejected', `A1 silent frame rejects within the window (${A.A1?.state} after ${A.A1_ms} ms)`);
    ok(/frame 3/.test(A.A1?.message ?? '') && /0\.4 s/.test(A.A1?.message ?? ''),
        `A1 message names frame + window: "${A.A1?.message}"`);
    ok(A.A1_isExporting === false, 'A1 trip drops isExporting');
    ok(Array.isArray(A.A1_outbox) && A.A1_outbox.includes('EXPORT_CANCEL'),
        `A1 trip queues EXPORT_CANCEL for the worker (outbox: ${JSON.stringify(A.A1_outbox)})`);
    ok(A.A1_watchCleared === true, 'A1 watchdog cleared after trip');

    ok(A.A2_whileBeating?.state === 'pending', `A2 stays pending while beating (3× the window): ${A.A2_whileBeating?.state}`);
    ok(A.A2_afterSilence?.state === 'rejected', `A2 rejects once beats stop (${A.A2_afterSilence?.state} after ${A.A2_ms} ms)`);

    ok(A.A3?.state === 'resolved', `A3 FRAME_DONE resolves: ${A.A3?.state}`);
    ok(A.A3_watchCleared === true, 'A3 watchdog disarmed on FRAME_DONE');
    ok(Array.isArray(A.A3_outbox) && !A.A3_outbox.includes('EXPORT_CANCEL'),
        `A3 no late EXPORT_CANCEL after the window (outbox: ${JSON.stringify(A.A3_outbox)})`);

    ok(A.A4_armed === false, 'A4 stallMs 0 leaves the watchdog unarmed');
    ok(A.A4?.state === 'pending', `A4 disabled watchdog never trips: ${A.A4?.state}`);

    ok(A.A5?.state === 'rejected' && /crash/i.test(A.A5?.message ?? ''), `A5 crash mid-frame rejects: "${A.A5?.message}"`);
    ok(A.A5_watchCleared === true, 'A5 crash clears the watchdog');

    ok(typeof A.A6_const === 'number' && A.A6_armedMs === A.A6_const && A.A6_const >= 30000,
        `A6 default window is EXPORT_FRAME_STALL_MS (${A.A6_const} ms)`);

    ok(A.A7_frame?.state === 'rejected' && A.A7_frame?.message === 'encoder died',
        `A7 an error nobody was waiting for rejects the next frame at once: ${A.A7_frame?.state} "${A.A7_frame?.message ?? ''}"`);
    ok(Array.isArray(A.A7_outbox) && !A.A7_outbox.includes('EXPORT_RENDER_FRAME'),
        `A7 that frame is not posted to the worker (outbox: ${JSON.stringify(A.A7_outbox)})`);
    ok(A.A7_finish?.state === 'rejected' && A.A7_finish?.message === 'encoder died again',
        `A7 and the next finish: ${A.A7_finish?.state} "${A.A7_finish?.message ?? ''}"`);
    ok(A.A7_afterStart?.state === 'pending', `A7 startExport clears it (the frame after it: ${A.A7_afterStart?.state})`);

    ok(A.A8_finish?.state === 'rejected' && /disk full/.test(A.A8_finish?.message ?? ''),
        `A8 a file that refuses its writes fails the finish, whatever the worker says: ${A.A8_finish?.state} "${A.A8_finish?.message ?? ''}"`);
    ok(Array.isArray(A.A8_outbox) && A.A8_outbox.includes('EXPORT_CANCEL'), `A8 and ends the worker's session (outbox: ${JSON.stringify(A.A8_outbox)})`);
    ok(A.A8_frame?.state === 'rejected' && /disk full/.test(A.A8_frame?.message ?? ''), `A8 or the next frame: ${A.A8_frame?.state} "${A.A8_frame?.message ?? ''}"`);
    ok(A.A8_closing?.state === 'pending' && A.A8_closed?.state === 'resolved', `A8 a finish waits for the file to close: ${A.A8_closing?.state}, then ${A.A8_closed?.state}`);
}

// ─── Part B: one real export frame on the live worker ────────────────────
console.log('Part B — live worker posts EXPORT_HEARTBEAT during a frame');
const B = await page.evaluate(`(async function () {
    const p = window.__gmtProxy;
    const { VIDEO_FORMATS } = await import('/data/constants.ts');
    const formatIndex = VIDEO_FORMATS.findIndex(f => f.container === 'png');
    if (formatIndex < 0) return { error: 'no PNG sequence format' };

    const root = await navigator.storage.getDirectory();
    const DIR = 'smoke-export-watchdog';
    try { await root.removeEntry(DIR, { recursive: true }); } catch {}
    const dir = await root.getDirectoryHandle(DIR, { create: true });

    const beats = [];
    const orig = p._handleWorkerMessage;
    p._handleWorkerMessage = function (msg) {
        if (msg && msg.type === 'EXPORT_HEARTBEAT') beats.push({ frameIndex: msg.frameIndex, sample: msg.sample, samples: msg.samples });
        return orig.call(this, msg);
    };

    const out = {};
    const cfg = {
        width: 64, height: 64, fps: 24, bitrate: 1, samples: 8,
        startFrame: 0, endFrame: 0, frameStep: 1, formatIndex, internalScale: 1,
        passes: ['beauty'], imageSequenceBaseName: 'smoke',
    };
    const CAM = { position: [0, 0, 3], quaternion: [0, 0, 0, 1], fov: 60, aspect: 1 };
    const OFF = { x: 0, y: 0, z: 0, xL: 0, yL: 0, zL: 0 };
    try {
        await p.startExport(cfg, null, dir);
        out.started = true;
        const t0 = performance.now();
        out.frame = await p.renderExportFrame(0, 0, CAM, OFF, {}, {});
        out.frameMs = Math.round(performance.now() - t0);
        await p.finishExport();
        out.finished = true;
        const names = [];
        for await (const [name] of dir.entries()) names.push(name);
        out.files = names;
    } catch (e) {
        out.error = e && e.message ? e.message : String(e);
        try { p.cancelExport(); } catch {}
    } finally {
        p._handleWorkerMessage = orig;
        try { await root.removeEntry(DIR, { recursive: true }); } catch {}
    }
    out.beats = beats;
    out.isExporting = p.isExporting;
    return out;
})()`) as any;

ok(B.started === true && !B.error, `B export session started + frame ran${B.error ? ` — error: ${B.error}` : ''}`);
ok(B.frame?.frameIndex === 0, `B frame resolved (frameIndex ${B.frame?.frameIndex}, ${B.frameMs} ms)`);
ok(Array.isArray(B.beats) && B.beats.length >= 1,
    `B live worker posted ≥1 EXPORT_HEARTBEAT (${B.beats?.length ?? 0}: ${JSON.stringify(B.beats)})`);
ok(B.beats?.[0]?.frameIndex === 0 && B.beats?.[0]?.sample === 1 && B.beats?.[0]?.samples === 8,
    'B first beat is the sample-0 measurement beat for frame 0 of 8 samples');
ok(B.finished === true && Array.isArray(B.files) && B.files.length >= 1,
    `B finishExport completed and wrote ${B.files?.length ?? 0} file(s)`);
ok(B.isExporting === false, 'B isExporting dropped after finish');

// ─── Part C: a failed export ends its session on the live worker ─────────
console.log('Part C — a failed export frees the worker for the next one');
const renderWorker = page.workers().find((w) => /renderWorker/.test(w.url()));
if (!renderWorker) {
    ok(false, `Part C: no render worker among ${JSON.stringify(page.workers().map((w) => w.url()))}`);
} else {
    // One shot: the next configure gets the bare name, then the real method is back.
    await renderWorker.evaluate(`(function () {
        const proto = self.VideoEncoder.prototype;
        const original = proto.configure;
        proto.configure = function (cfg) {
            proto.configure = original;
            return original.call(this, Object.assign({}, cfg, { codec: 'vp9' }));
        };
    })()`);
    const C = await page.evaluate(`(async function () {
        const p = window.__gmtProxy;
        const { VIDEO_FORMATS } = await import('/data/constants.ts');
        const formatIndex = VIDEO_FORMATS.findIndex(f => f.container === 'webm');
        if (formatIndex < 0) return { error: 'no WebM format' };
        const sleep = (ms) => new Promise(r => setTimeout(r, ms));
        const race = (pr, ms) => Promise.race([
            pr.then(v => ({ state: 'resolved', value: v }), e => ({ state: 'rejected', message: e.message })),
            sleep(ms).then(() => ({ state: 'pending' })),
        ]);
        const cfg = {
            width: 64, height: 64, fps: 24, bitrate: 1, samples: 1,
            startFrame: 0, endFrame: 1, frameStep: 1, formatIndex, internalScale: 1, pass: 'beauty',
        };
        const CAM = { position: [0, 0, 3], quaternion: [0, 0, 0, 1], fov: 60, aspect: 1 };
        const OFF = { x: 0, y: 0, z: 0, xL: 0, yL: 0, zL: 0 };
        const out = {};
        try {
            await p.startExport(cfg, null);
            out.C1 = await race(p.renderExportFrame(0, 0, CAM, OFF, {}, {}), 15000);
            await sleep(500);
            out.C1_isExporting = p.isExporting;
            out.C2 = await race(p.startExport(cfg, null), 15000);
            if (out.C2.state === 'resolved') {
                await p.renderExportFrame(0, 0, CAM, OFF, {}, {});
                await p.renderExportFrame(1, 1 / 24, CAM, OFF, {}, {});
                const buf = await p.finishExport();
                out.C3_bytes = buf ? buf.byteLength : 0;
                out.C3_magic = buf ? Array.from(new Uint8Array(buf, 0, 4)).map(b => b.toString(16).padStart(2, '0')).join('') : '';
            }
        } catch (e) {
            out.error = e && e.message ? e.message : String(e);
        } finally {
            try { p.cancelExport(); } catch {}
        }
        out.isExporting = p.isExporting;
        return out;
    })()`) as any;

    ok(C.C1?.state === 'rejected', `C1 a frame of an export whose encoder fails rejects: ${C.C1?.state} "${C.C1?.message ?? ''}"`);
    ok(C.C1_isExporting === false, 'C1 isExporting dropped after the failure');
    ok(C.C2?.state === 'resolved', `C2 the export after a failed one starts: ${C.C2?.state}${C.C2?.message ? ` "${C.C2.message}"` : ''}`);
    ok(C.C3_bytes > 0 && C.C3_magic === '1a45dfa3',
        `C3 and comes back as a WebM (${C.C3_bytes ?? 0} bytes, first four ${C.C3_magic || '—'})${C.error ? ` — error: ${C.error}` : ''}`);
    ok(C.isExporting === false, 'C isExporting dropped at the end');
}

console.log('\n── Page errors ──');
console.log(errors.length ? errors.join('\n') : '(none)');
await browser.close();

if (failures.length || errors.length) {
    console.log(`\nFAIL — ${failures.length} assertion(s), ${errors.length} page error(s)`);
    process.exit(1);
}
console.log('\nOK — export stall watchdog + heartbeat + a failed export frees the worker');
process.exit(0);
