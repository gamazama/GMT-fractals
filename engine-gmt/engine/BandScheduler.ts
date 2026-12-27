/**
 * Tiled progressive idle renderer — band scheduler (M2).
 *
 * Splits the screen into N horizontal bands and hands out ONE band per render
 * tick (center-out order), so each frame's expensive trace is confined to a
 * fraction of the screen and the compositor can interleave UI paints between
 * frames. The whole screen advances one sample at a time, uniformly
 * ("coordinated accumulation"): every band in a pass uses the same
 * blend = 1/(passIndex+1), so when the cursor wraps, every pixel has received
 * exactly its (passIndex+1)-th sample — no per-band brightness seams.
 *
 * Consumed by FractalEngine.compute(), which drives RenderPipeline via:
 *   - uRegionMin/uRegionMax → the active band (the shader confines the trace to
 *     it and copies history forward elsewhere, keeping the buffer complete).
 *   - pipeline.setTiledBlend(blend) → pass-indexed temporal blend.
 *   - pipeline.accumulationCount = sampleCount → jitter index + sample-cap gate.
 *
 * How MUCH one tick draws, a band of the picture or several whole samples of it, is BandPacer's.
 *
 * See plans/tiled-progressive-rendering.md (§4, §5).
 */
export interface BandStep {
    /** Band bounds in UV (y0 < y1, full width). */
    y0: number;
    y1: number;
    /** Temporal blend for this sample (1.0 on the first pass, else 1/(pass+1)). */
    blend: number;
    /** Samples-per-pixel once this band is drawn (= passIndex + 1). */
    sampleCount: number;
}

const MAX_BANDS = 64;

/** Center-out visiting order for `n` bands (middle first, expanding outward). */
function centerOutOrder(n: number): number[] {
    const mid = (n - 1) / 2;
    return Array.from({ length: n }, (_, i) => i)
        .sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid));
}

export class BandScheduler {
    private passIndex = 0;
    private cursor = 0;
    private order: number[];
    private pendingNBands: number;

    constructor(private nBands = 24) {
        this.order = centerOutOrder(nBands);
        this.pendingNBands = nBands;
    }

    /** Bands the screen is currently split into. */
    get bandCount(): number { return this.nBands; }

    /**
     * Request a new band count (BandPacer). Applied at a pass boundary (cursor 0:
     * now, or when this pass ends) — NEVER mid-pass, or the pass would mix two band
     * layouts and leave gaps/overlaps where the old and new band edges don't line up.
     * The running mean is unaffected: every pass still covers every pixel exactly once
     * at a constant blend, regardless of how many bands that pass used.
     */
    setBandCount(n: number) {
        this.pendingNBands = Math.max(1, Math.min(MAX_BANDS, Math.floor(n)));
        if (this.cursor === 0) this.applyPending();
    }

    /** No band of the coming pass is drawn yet: its layout may still change. */
    get atPassStart(): boolean { return this.cursor === 0; }

    /** Apply a pending band-count change. Only safe at a pass boundary. */
    private applyPending() {
        if (this.pendingNBands !== this.nBands) {
            this.nBands = this.pendingNBands;
            this.order = centerOutOrder(this.nBands);
        }
    }

    /** Restart from the first sample. Call whenever accumulation resets. */
    reset() {
        this.applyPending();
        this.passIndex = 0;
        this.cursor = 0;
    }

    /**
     * Resume tiling after a full-frame interlude (e.g. a display-only slider that
     * flipped the interaction signal off→on, standing tiling down for a few
     * frames). Those full-frame renders advanced the global sample count uniformly
     * over the WHOLE screen, so continue from there — start a fresh pass (cursor 0)
     * at that sample count instead of the frozen pre-interlude passIndex.
     *
     * This keeps the sample count MONOTONIC across the full-frame↔tiled transition,
     * which the adaptive accum-drop heuristic relies on: a backward jump in
     * accumulationCount reads as a buffer-invalidating gesture → phantom downscale →
     * resetAccumulation → full restart (the "every no-reset param restarts
     * accumulation" bug). Never moves passIndex backward.
     */
    resumeFrom(samples: number) {
        this.applyPending();
        this.passIndex = Math.max(this.passIndex, Math.floor(samples));
        this.cursor = 0;
    }

    /** Complete passes finished so far = samples every pixel already has. */
    get passCount(): number {
        return this.passIndex;
    }

    /**
     * Pick the next band and advance the cursor. All bands within a pass share
     * the same blend; passIndex only advances when the cursor wraps, so the
     * whole screen converges uniformly.
     */
    next(): BandStep {
        const band = this.order[this.cursor];
        const y0 = band / this.nBands;
        const y1 = (band + 1) / this.nBands;
        const sampleCount = this.passIndex + 1;
        const blend = 1.0 / sampleCount;

        this.cursor++;
        if (this.cursor >= this.nBands) {
            this.cursor = 0;
            this.passIndex++;
            this.applyPending(); // pass boundary — safe to re-layout the bands
        }
        return { y0, y1, blend, sampleCount };
    }
}

/** What one draw may take with UI Responsiveness off: well under the 2 s at which Windows resets the card. */
export const OFF_TICK_MS = 700;

/** At most this many whole samples in one tick. */
const MAX_SAMPLES = 16;

/**
 * BandPacer — how much of the picture one tick should draw while the view is still.
 *
 * A heavy scene draws a BAND of it, so a tick takes about the time the UI Responsiveness setting
 * allows. A light one draws several WHOLE SAMPLES, as many as fit without a tick getting longer than
 * the page's own rhythm: one a tick left a card that needs 2 ms for one idle for the other 14.
 *
 * It steers by the time between its own ticks, which is what a tick took as long as that is longer
 * than the page's rhythm. At the rhythm the real cost is hidden, so it tries more, and what turned
 * out to be too much (`tooMuch`) is not tried again for this picture. Until 2026-12-22 the loop
 * lived on the page's frame rate, up to a second old: it acted on the reading of a band count it had
 * already changed, and hunted (7, 11, 8, 5, 4, 6, 10 bands on a 200 ms scene).
 *
 * Pure: no clock, no GPU. Guard: `npm run test:band-pacer`.
 */
export class BandPacer {
    /** Pictures per tick: 1/8 is one of 8 bands, 3 is three samples; always one or the other. */
    private share = 1;
    private tooMuch = Infinity;
    /** ms between the page's frames at its fastest. */
    private rhythm = 1000 / 60;
    /** Of the ticks since the share last changed. */
    private gaps: number[] = [];

    get bands(): number { return Math.min(MAX_BANDS, Math.max(1, Math.round(1 / this.share))); }
    get samples(): number { return Math.max(1, this.share); }

    /** A new program: how many samples of the last one fitted says nothing of this one. */
    forget(): void { this.set(1); }

    /** A new picture. `fullMs`: what a whole sample is thought to take (0 = unknown). `pageFps`: the
     *  page's frame rate now; the fastest one said counts, as a busy card slows the page. */
    start(fullMs: number, goalMs: number, pageFps: number): void {
        this.rhythm = Math.min(this.rhythm, 1000 / Math.max(60, pageFps));
        this.tooMuch = Infinity;
        this.set(fullMs <= 0 ? 1 / 4 : fullMs > this.rhythm * 1.1 ? Math.min(1, goalMs / fullMs) : Math.max(1, this.share / 2));
    }

    /**
     * A tick took `gapMs`. `atPassStart`: the band layout may change now. `firstPass`: it may change
     * at any time, since the first pass over a picture replaces what is there. True when it did so in
     * mid-pass and the pass has to start again.
     */
    note(gapMs: number, goalMs: number, atPassStart: boolean, firstPass: boolean): boolean {
        this.gaps.push(gapMs);
        const goal = this.share > 1 ? this.rhythm : Math.max(goalMs, this.rhythm);
        const farOver = gapMs > goal * 2.5;
        if (!(atPassStart || (firstPass && farOver)) || !(farOver || this.gaps.length >= 3)) return false;

        // The mean, without the longest of them once there are enough: one stall is not a trend.
        const g = [...this.gaps].sort((a, b) => a - b); if (g.length > 3) g.pop();
        const gap = farOver ? gapMs : g.reduce((a, b) => a + b, 0) / g.length;

        let share = this.share;
        if (gap > goal * 1.12) {
            this.tooMuch = share;
            // Several samples go for four fifths of the rhythm: the page needs the card too.
            share = share > 1 ? Math.max(1, share * goal / gap * 0.8) : share * goal / gap;
        } else if (gap <= this.rhythm * 1.12) {
            share = share < 1 ? Math.min(1, share * 1.5) : share * 2;
        } else if (gap < goal * 0.88 && share < 1) {
            share = Math.min(1, share * Math.min(1.6, goal / gap));
        }
        const was = this.share;
        this.set(share < this.tooMuch ? share : was);
        return this.share !== was && !atPassStart;
    }

    private set(share: number): void {
        this.share = share >= 1 ? Math.min(MAX_SAMPLES, Math.floor(share)) : 1 / Math.min(MAX_BANDS, Math.ceil(1 / share - 0.1));
        this.gaps.length = 0;
    }
}
