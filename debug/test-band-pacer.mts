/**
 * How a still picture is paced (engine-gmt/engine/BandScheduler.ts `BandPacer`), and how a gesture finds its
 * resolution (engine/AdaptiveResolution.ts): both real, against a modelled card. No GPU, no clock.
 *
 * The card takes `full` ms for a whole picture plus 1.5 a tick; the page asks for a tick every 16.7 ms and
 * one waits in line while the card is busy, as in renderWorker. A 1.5 s gesture, a still view, a gesture.
 *
 * Falsified 2026-12-22, each alone: `samples` fixed at 1 -> [light]; no backing off -> [light], [60]; a first
 * window that counts the tick it opens with -> [move]; a band's time taken for a whole picture's -> [again].
 *
 *   npm run test:band-pacer
 */
import { createAdaptiveResolutionState, tickAdaptiveResolution } from '../engine/AdaptiveResolution';
import { BandPacer, BandScheduler } from '../engine-gmt/engine/BandScheduler';

const FRAME = 1000 / 60, OVER = 1.5, MOVE = 1500, STILL = 4000, AGAIN = MOVE + STILL;

function run(full: number, targetFps: number) {
    const adaptive = createAdaptiveResolutionState(), bands = new BandScheduler(), pacer = new BandPacer(), goal = 1000 / targetFps;
    let t = 0, accum = 0, res = 1, share = 0, lastStill = 0;
    const move: number[] = [], again: number[] = [], still: { at: number; ms: number; n: number; passes: number }[] = [];
    while (t < AGAIN + 600) {
        const held = t < MOVE + 200 || t >= AGAIN; // the session's tail
        const r = tickAdaptiveResolution(adaptive, { now: t + 1, accumCount: accum, isInteracting: held, dynamicScaling: true, adaptiveTarget: targetFps, interactionDownsample: 2, drawnShare: share, accumThreshold: held ? Infinity : undefined, graceMs: 100 });
        const want = r.needsAdaptive ? 1 / r.scale : 1;
        if (want === 1 ? res !== 1 : Math.abs(want - res) / res > 0.05) { res = want; accum = 0; adaptive.selfResized = true; }
        let work = OVER;
        if (t < MOVE + 350 || t >= AGAIN) { accum = 1; share = 1; work += full * res * res; if (t < MOVE) move.push(work); if (t >= AGAIN) again.push(work); lastStill = 0; }
        else {
            if (!lastStill) { pacer.start(adaptive.fullResFrameMs, goal, 60); bands.setBandCount(pacer.bands); bands.reset(); }
            else { const again = pacer.note(t - lastStill, goal, bands.atPassStart, bands.passCount === 0); bands.setBandCount(pacer.bands); if (again) bands.reset(); }
            lastStill = t; share = 0;
            for (let i = 0; i < pacer.samples; i++) { const b = bands.next(); accum = b.sampleCount; share += b.y1 - b.y0; }
            work += full * share; still.push({ at: t - MOVE, ms: work, n: bands.bandCount, passes: bands.passCount });
        }
        t = work >= FRAME ? t + work : Math.ceil((t + 1e-6) / FRAME) * FRAME;
    }
    const late = still.filter((s) => s.at > 2000), last = late[late.length - 1];
    return {
        movingFps: 1000 / Math.max(FRAME, [...move].sort((a, b) => a - b)[move.length >> 1]), slow: move.filter((m) => m > goal * 1.4).length, slowAgain: again.filter((m) => m > goal * 1.4).length,
        stillFps: 1000 / Math.max(FRAME, late.reduce((a, s) => a + s.ms, 0) / late.length), layouts: new Set(late.map((s) => s.n)).size,
        used: (last.passes - late[0].passes) * (full + OVER) / (last.at - late[0].at),
    };
}

let bad = 0;
const check = (what: string, ok: boolean, got: unknown) => { if (!ok) bad++; console.log(`${ok ? '✓' : '✗'} ${what}: ${JSON.stringify(got, (_, v) => (typeof v === 'number' ? +v.toFixed(2) : v))}`); };

for (const full of [2, 4]) { const r = run(full, 30); check(`[light] ${full} ms: over half the card is used, at the page's own rhythm`, r.used > 0.5 && r.stillFps > 55, r); }
for (const full of [70, 200, 500]) {
    const r = run(full, 30);
    check(`[move] ${full} ms: near 30 fps, at most three slow frames`, r.movingFps > 26 && r.slow <= 3, r);
    check(`[again] ${full} ms: the next gesture has no slow frame at all`, r.slowAgain === 0, r.slowAgain);
    check(`[bands] ${full} ms: near 30 fps, one layout, over 85% of the card`, r.stillFps > 26 && r.stillFps < 42 && r.layouts === 1 && r.used > 0.85, r);
}
const fast = run(200, 60); check('[60] 200 ms at 60: smooth, over 70% of the card', fast.stillFps > 52 && fast.used > 0.7, fast);
console.log(bad ? `\n${bad} FAILED` : '\nall right'); process.exit(bad ? 1 : 0);
