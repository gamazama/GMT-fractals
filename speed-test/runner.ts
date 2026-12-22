/**
 * runner — starts the real GMT inside this page and times it, one quality setting after another.
 *
 * WHY THE REAL APP: a replay of the same shader is not the app's number (ADR-0158, "How to measure
 * this"). So the page boots `app-gmt/main` as it is, on its default scene, sets it through its
 * store, and reads the render worker's own GPU timer (`framePerf`).
 *
 * WHAT IS HELD STILL, so two devices draw the same picture:
 * - the picture's shape and size: Fixed 1280 x 720 gives the camera its 16:9, and `resizeWorker`
 *   gives the render targets their pixels. The app resizes them itself when the window changes, so
 *   every reading is checked against the size that was asked for and asked again if it moved.
 * - adaptive resolution and progressive bands off (`adaptiveTarget: 0`): each frame is a whole one.
 * - no sample cap, so nothing stops when the picture has converged.
 * A phone still gets the app's own phone settings (shorter loops, no path tracing): that is what
 * GMT is on a phone.
 *
 * SLOW CARDS. A frame of about two seconds makes the system reset the graphics driver. Every
 * setting is first drawn at 480 x 270, and that reading picks the size it is timed at.
 *
 * NO TIMER (Firefox, Safari, some phones). The render worker keeps one frame in flight, so under a
 * load well over the screen's refresh the gap between frames IS the frame's cost, plus the wait for
 * the next poll. The picture is made larger until it is that heavy, and the result is scaled back by
 * pixels. On an RTX 5070 Ti: within 4% of the timer in Chrome with the timer hidden, 6 to 20% above
 * it in Firefox (most where a frame of 4K is still close to one refresh).
 *
 * @assumption Frame time follows the pixel count: per pixel, 1280 x 720 and 3840 x 2160 agree
 *   within 15% (Balanced, Full) and 2% (path tracing) there. At 480 x 270 a pixel costs 12 to 24%
 *   more, so a card slow enough to be timed at that size reads slow by as much.
 * @see docs/adr/0158-fog-and-glow-are-worked-out-before-the-shading.md
 */
import type { WorkerPerfStats } from '../engine-gmt/engine/worker/framePerf';
import { isMobileViewport } from '../engine/HardwareDetection';
import { setLayerHost } from '../components/ui/layerHost';
import { STAGES, TEST_SIZE, gpuName, type Device, type SpeedTestResult, type Stage, type StageId } from './report';

declare const __APP_VERSION__: string;

export type Activity = 'starting' | 'compiling' | 'measuring' | 'hidden';
export interface Progress { stage: StageId; activity: Activity; done: Stage[] }

/** The part of the app's store and render proxy this page uses. */
interface AppStore {
    setIsBroadcastMode(on: boolean): void;
    setAdaptiveSuppressed(on: boolean): void;
    setResolutionMode(mode: 'Fixed'): void;
    setFixedResolution(w: number, h: number): void;
    setSampleCap(n: number): void;
    setQuality(q: { adaptiveTarget: number; dynamicScaling: boolean }): void;
    setLighting(l: { renderMode: number; ptEnabled: boolean }): void;
    applyScalabilityPreset(id: string): void;
}
interface AppProxy {
    readonly isBooted: boolean;
    readonly isCompiling: boolean;
    readonly hasCompiledShader: boolean;
    readonly lastCompileFailed: string | null;
    readonly perfStats: WorkerPerfStats | null;
    readonly gpuInfo: string;
    isPaused: boolean;
    setPerfProbe(on: boolean): void;
    resizeWorker(w: number, h: number, dpr: number): void;
}
interface App {
    store: () => AppStore;
    proxy: AppProxy;
    /** Send the whole shader configuration again; the worker compiles only if it differs. */
    resend: () => void;
    compile: { from: number; to: number };
    dead: () => string | null;
}

/** The card stopped, or the app did: the test ends with what it has. */
class Stopped extends Error {}

type Size = readonly [number, number];
const pixels = ([w, h]: Size): number => w * h;
const FIRST_SIZE: Size = [480, 270];
/** Without a timer the picture grows until a frame is this many screen refreshes long. */
const HEAVY_FRAMES = 2.5;
const LADDER: readonly Size[] = [FIRST_SIZE, [960, 540], [1920, 1080], [3840, 2160]];
/** A phone's memory does not take three float targets of 4K. */
const LADDER_PHONE: readonly Size[] = [FIRST_SIZE, [960, 540], [1920, 1080], [2560, 1440]];

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const median = (v: number[]) => [...v].sort((a, b) => a - b)[v.length >> 1];

/** The screen's refresh, ms: the median of 40 animation frames. */
async function refreshMs(): Promise<number> {
    const t: number[] = [];
    await new Promise<void>((done) => {
        const step = (now: number) => { t.push(now); if (t.length > 40) done(); else requestAnimationFrame(step); };
        requestAnimationFrame(step);
    });
    return median(t.slice(1).map((v, i) => v - t[i]));
}

async function startApp(): Promise<App> {
    setLayerHost(document.getElementById('app-layers'));
    await import('../app-gmt/main');
    // Same modules the app has just loaded, so these are its own store, proxy and event bus.
    const [{ useEngineStore, getShaderConfigFromState }, { getProxy }, { FractalEvents, FRACTAL_EVENTS }] = await Promise.all([
        import('../store/engineStore'), import('../engine-gmt'), import('../engine/FractalEvents'),
    ]);
    const compile = { from: 0, to: 0 };
    let reason: string | null = null;
    FractalEvents.on(FRACTAL_EVENTS.IS_COMPILING, (status) => {
        const now = performance.now();
        if (status === false) compile.to = now;
        else if (compile.to >= compile.from) compile.from = now;
    });
    FractalEvents.on(FRACTAL_EVENTS.WORKER_BOOT_FAILED, (e) => { if (!e.recoverable) reason = `GMT did not start: ${e.reason.split('\n')[0]}`; });
    FractalEvents.on(FRACTAL_EVENTS.RENDER_CONTEXT_LOST, () => { reason = 'the graphics card stopped responding'; });
    return {
        // The feature setters (setQuality, setLighting) are added to the store at boot, so its
        // static type does not carry them.
        store: () => useEngineStore.getState() as unknown as AppStore,
        proxy: getProxy() as unknown as AppProxy,
        resend: () => FractalEvents.emit(FRACTAL_EVENTS.CONFIG, getShaderConfigFromState(useEngineStore.getState())),
        compile,
        dead: () => reason,
    };
}

function holdStill(app: App): void {
    const s = app.store();
    s.setIsBroadcastMode(true);
    s.setAdaptiveSuppressed(true);
    s.setResolutionMode('Fixed');
    s.setFixedResolution(TEST_SIZE[0], TEST_SIZE[1]);
    s.setSampleCap(1_000_000);
    s.setQuality({ adaptiveTarget: 0, dynamicScaling: false });
}

/** Wait for `ready`, but not while the tab is hidden: the browser stops it, and so does the clock. */
async function until(app: App, ready: () => boolean, limitMs: number, onHidden: (hidden: boolean) => void): Promise<boolean> {
    let waited = 0, last = performance.now(), hidden = false;
    while (!ready()) {
        const dead = app.dead();
        if (dead) throw new Stopped(dead);
        if (document.hidden !== hidden) { hidden = document.hidden; onHidden(hidden); }
        await sleep(30);
        const now = performance.now();
        if (!hidden) waited += now - last;
        last = now;
        if (waited > limitMs) return false;
    }
    if (hidden) onHidden(false);
    return true;
}

/** The setting's shader is in use and no other compile follows. Returns the wait, ms. */
async function compiled(app: App, booting: boolean, onHidden: (h: boolean) => void): Promise<number> {
    const { proxy, compile } = app;
    const before = compile.from;
    // The worker waits 200 ms for further changes before it starts; an identical shader never does.
    if (!booting) await until(app, () => proxy.isCompiling, 2000, onHidden);
    let settledAt = 0;
    const ok = await until(app, () => {
        if (proxy.isCompiling || !proxy.isBooted || !proxy.hasCompiledShader) { settledAt = 0; return false; }
        settledAt ||= performance.now();
        return performance.now() - settledAt > 500;
    }, 300_000, onHidden);
    if (!ok) throw new Stopped('a shader was still compiling after five minutes');
    if (proxy.lastCompileFailed) throw new Stopped(`a shader did not compile: ${proxy.lastCompileFailed.split('\n')[0]}`);
    return compile.from > before ? compile.to - compile.from : 0;
}

/** Whole seconds of readings at one size. `framePerf` posts one summary a second. */
async function readings(app: App, size: Size, seconds: number, frames: number, onHidden: (h: boolean) => void): Promise<WorkerPerfStats[]> {
    const { proxy } = app;
    proxy.resizeWorker(size[0], size[1], 1);
    const out: WorkerPerfStats[] = [];
    let seen = proxy.perfStats, count = 0;
    while (out.length < seconds || (count < frames && out.length < 8)) {
        if (!await until(app, () => proxy.perfStats !== seen, 15_000, onHidden)) throw new Stopped('no frames for 15 seconds');
        const s = seen = proxy.perfStats!;
        if (s.renderW !== size[0] || s.renderH !== size[1]) { proxy.resizeWorker(size[0], size[1], 1); continue; }
        // A second in which the size changed, the tab was hidden or a frame was not a whole one.
        if (document.hidden || !s.frames || Math.abs(s.meanMP - pixels(size) / 1e6) > 1e-3 || s.traceArea < 0.999 || s.untracedFrames) continue;
        out.push(s);
        count += s.frames;
    }
    return out;
}

const timerMs = (r: WorkerPerfStats[]): number => {
    const v = r.filter((s) => s.gpuTraceMs.n).map((s) => s.gpuTraceMs.p50 + s.gpuPostMs.p50);
    return v.length ? median(v) : 0;
};
const gapMs = (r: WorkerPerfStats[]): number => median(r.map((s) => s.gapMs.p50));

async function measure(app: App, refresh: number, phone: boolean, onHidden: (h: boolean) => void): Promise<Partial<Stage>> {
    const toTestSize = (ms: number, size: Size) => ms * pixels(TEST_SIZE) / pixels(size);
    const first = await readings(app, FIRST_SIZE, 1, 2, onHidden);

    if (timerMs(first) > 0) {
        const guess = toTestSize(timerMs(first), FIRST_SIZE);
        const size: Size = guess < 300 ? TEST_SIZE : guess < 900 ? [640, 360] : FIRST_SIZE;
        const r = await readings(app, size, 3, 8, onHidden);
        const ms = timerMs(r), gap = gapMs(r), fence = median(r.map((s) => s.fenceMs.p50));
        // Some phone drivers answer the timer with a fraction of the frame. If the card itself was
        // busy for much longer, the frame rate is the truth.
        const timerWrong = gap > 2 * refresh && fence > 0.8 * gap && ms < 0.6 * gap;
        return { ms: toTestSize(timerWrong ? gap : ms, size), by: timerWrong ? 'frame rate' : 'timer', measured: size };
    }

    const ladder = phone ? LADDER_PHONE : LADDER;
    let size: Size = ladder[0], gap = gapMs(first);
    for (const next of ladder.slice(1)) {
        if (gap >= HEAVY_FRAMES * refresh) break;
        size = next;
        gap = gapMs(await readings(app, size, 1, 4, onHidden));
    }
    gap = gapMs(await readings(app, size, 3, 8, onHidden));
    return { ms: toTestSize(gap, size), by: 'frame rate', measured: size, atMost: gap < 1.2 * refresh };
}

const BROWSERS: readonly [RegExp, string][] = [
    [/Edg\/(\d+)/, 'Edge'], [/OPR\/(\d+)/, 'Opera'], [/SamsungBrowser\/(\d+)/, 'Samsung Internet'],
    [/(?:Firefox|FxiOS)\/(\d+)/, 'Firefox'], [/(?:Chrome|CriOS)\/(\d+)/, 'Chrome'], [/Version\/(\d+)/, 'Safari'],
];

/** "Chrome 143 (Windows NT 10.0)", with a phone's model where the browser gives it. */
async function browserName(): Promise<string> {
    const ua = navigator.userAgent;
    const hit = BROWSERS.map(([re, name]) => ({ name, version: re.exec(ua)?.[1] })).find((b) => b.version);
    const os = (/\(([^)]*)\)/.exec(ua)?.[1] ?? '').split(';').map((s) => s.trim()).filter((s) => !['Win64', 'x64', 'K', 'Linux'].includes(s) && !s.startsWith('rv:')).join(', ');
    // Chrome on Android leaves the model out of the user agent and gives it here.
    const hints = (navigator as Navigator & { userAgentData?: { getHighEntropyValues(k: string[]): Promise<{ model?: string }> } }).userAgentData;
    const model = await hints?.getHighEntropyValues(['model']).then((v) => v.model, () => '') ?? '';
    return `${hit ? `${hit.name} ${hit.version}` : 'unknown'} (${[os, model].filter(Boolean).join(', ')})`;
}

export async function runSpeedTest(onProgress: (p: Progress) => void): Promise<SpeedTestResult> {
    const done: Stage[] = [];
    let stage: StageId = STAGES[0].id, activity: Activity = 'starting';
    const say = (a: Activity) => { activity = a; onProgress({ stage, activity: a, done: [...done] }); };
    const onHidden = (hidden: boolean) => onProgress({ stage, activity: hidden ? 'hidden' : activity, done: [...done] });
    say('starting');

    // Keeps a phone's screen from going dark mid-test. Refused on some browsers: then it may.
    const wake = await navigator.wakeLock?.request('screen').catch(() => null);
    const refresh = await refreshMs();
    const phone = isMobileViewport();
    const device: Device = {
        gpu: 'unknown', gpuRaw: '', browser: await browserName(),
        screen: `${screen.width} x ${screen.height} at ${+window.devicePixelRatio.toFixed(2)}x`,
        refreshHz: Math.round(1000 / refresh), phone, version: __APP_VERSION__,
    };
    const app = await startApp();
    let stopped: string | undefined;
    try {
        for (const [i, { id }] of STAGES.entries()) {
            stage = id;
            if (id === 'pt' && phone) { done.push({ id, note: 'GMT turns it off on phones' }); continue; }
            if (done.some((d) => (d.ms ?? 0) > 1000)) { done.push({ id, note: 'not tried: a lighter one takes over a second' }); continue; }

            say(i ? 'compiling' : 'starting');
            // The new shader's first frame must not be a large one.
            if (i) app.proxy.resizeWorker(FIRST_SIZE[0], FIRST_SIZE[1], 1);
            holdStill(app);
            app.store().applyScalabilityPreset(id === 'pt' ? 'balanced' : id);
            if (id === 'pt') app.store().setLighting({ renderMode: 1, ptEnabled: true });
            let compileMs = await compiled(app, i === 0, onHidden);
            if (!i) {
                // The app may have read its settings for the first shader before they were set above,
                // and a change between then and the end of its start-up is dropped. On a phone its
                // start-up also turns adaptive resolution on.
                holdStill(app);
                app.resend();
                // Nothing to change costs a few ms (the browser has that shader): then the first was it.
                const again = await compiled(app, false, onHidden);
                if (again > compileMs / 10) compileMs = again;
                device.gpuRaw = app.proxy.gpuInfo;
                device.gpu = gpuName(device.gpuRaw);
                app.proxy.setPerfProbe(true);
            }
            say('measuring');
            done.push({ id, compileMs, ...await measure(app, refresh, phone, onHidden) });
        }
    } catch (e) {
        if (!(e instanceof Stopped)) throw e;
        stopped = `${e.message} (${STAGES.find((s) => s.id === stage)?.name})`;
        if (!done.some((s) => s.id === stage)) done.push({ id: stage, note: 'stopped here' });
    } finally {
        app.proxy.setPerfProbe(false);
        app.proxy.isPaused = true;
        void wake?.release();
    }
    return { device, stages: done, stopped };
}

/** Post the report to the feedback inbox. Loads the app's client, so only call it after a run. */
export async function sendReport(text: string, result: SpeedTestResult): Promise<void> {
    const { configureFeedback, submitFeedback } = await import('../engine-gmt/feedback/FeedbackClient');
    configureFeedback({ attachment: null, context: () => ({ source: 'speed-test', speed_test: result }) });
    await submitFeedback({ category: 'support', message: text, includeScene: false });
}
