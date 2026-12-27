/**
 * WorkerDepthReadback.ts — the distance to one point of the picture, read back without a stall.
 *
 * Every 3rd frame the picture's centre (`lastMeasuredDistance`: fly speed, Focus Lock, light placing), or
 * at once the point Pick Focus asks for. Where the depth is, the picture or a pixel of its own under
 * camera blur, is PickingController.depthSource's. Read with an async PBO + fence, avoiding the ~40ms
 * glFinish stall of a synchronous readPixels; sync only without fenceSync.
 */

import type * as THREE from 'three';
import { HalfFloatType } from 'three';
import type { FractalEngine } from '../FractalEngine';
import type { WorkerToMainMessage } from './WorkerProtocol';

import { isSurfaceHit } from '../../../data/constants';

type PostMsgFn = (msg: WorkerToMainMessage, transfer?: Transferable[]) => void;

/** A point Pick Focus asks for, in NDC. */
interface FocusPick { id: string; x: number; y: number }

export class WorkerDepthReadback {
    // Async PBO state
    private _depthPBO: WebGLBuffer | null = null;
    private _depthFence: WebGLSync | null = null;
    private _depthPBOPending = false;
    private _depthGL: WebGL2RenderingContext | null = null;
    private _depthPBOHalfFloat = false;
    private readonly _readBuffer = new Float32Array(4);

    /** Asked for, not read yet. */
    private _queued: FocusPick | null = null;
    /** The one the readback in flight is for; null = the picture's centre. */
    private _reading: FocusPick | null = null;

    /**
     * Called once per rendered frame (after the display blit).
     * Checks the async fence from the previous readback and issues the next: a focus pick at once,
     * the centre every 3rd frame.
     *
     * @assumption Async readback reads from `pipeline.getPreviousRenderTarget()`,
     *   NOT the current one — reading the in-flight render target would
     *   race the active render.
     * @assumption PBO size and read type follow the render target's ACTUAL
     *   `texture.type` — 8 bytes for half-float (RGBA + HALF_FLOAT), 16
     *   bytes for float (RGBA + FLOAT). Do NOT derive them from
     *   `quality.bufferPrecision`: `RenderPipeline.accumFormat()` picks
     *   HalfFloatType whenever full float isn't linearly filterable, so the
     *   requested precision and the allocated type can disagree. Mismatched
     *   sizes/types silently corrupt the readback.
     * @assumption Depth is read from the alpha channel of the
     *   accumulation RT. Anything else in alpha (e.g. coverage during
     *   alpha-pass export) would clobber `engine.lastMeasuredDistance`.
     *   The export path explicitly skips the probe during alpha export;
     *   this tick path does NOT gate on `uOutputPass`.
     */
    tick(
        engine: FractalEngine,
        renderer: THREE.WebGLRenderer,
        tickCount: number,
        postMsg: PostMsgFn
    ): void {
        this._checkFence(engine, postMsg);
        if (this._depthPBOPending || (!this._queued && tickCount % 3 !== 0)) return;
        this._reading = this._queued;
        this._queued = null;
        if (!this._issueReadback(engine, renderer, postMsg)) this._deliver(engine, NaN, postMsg);
    }

    // ── Phase 1: Check fence ──────────────────────────────────────────────

    /** The depth read: a focus pick's answer (-1: nothing there), or the centre's distance. */
    private _deliver(engine: FractalEngine, d: number, postMsg: PostMsgFn): void {
        const pick = this._reading, hit = isSurfaceHit(d);
        this._reading = null;
        if (pick) { postMsg({ type: 'FOCUS_RESULT', id: pick.id, distance: hit ? d : -1 }); return; }
        if (Number.isNaN(d)) return;   // nothing was read: what is known stays
        if (hit) engine.lastMeasuredDistance = d;
        engine.centerIsSky = !hit;
    }

    private _checkFence(engine: FractalEngine, postMsg: PostMsgFn): void {
        if (!this._depthPBOPending || !this._depthFence || !this._depthGL) return;

        const gl = this._depthGL;
        const status = gl.clientWaitSync(this._depthFence, 0, 0); // non-blocking

        if (status === gl.WAIT_FAILED) {
            // Fence failed (e.g. context loss) — drop it and let the next tick
            // issue a fresh readback. Without this the `_depthPBOPending` latch
            // never clears, `_issueReadback` is gated off forever, and
            // `lastMeasuredDistance` / `centerIsSky` freeze at their last values
            // for the rest of the session. Mirrors the WAIT_FAILED branch in
            // `RenderPipeline.pollConvergenceResult`.
            gl.deleteSync(this._depthFence);
            this._depthFence = null;
            this._depthPBOPending = false;
            this._deliver(engine, NaN, postMsg);
            return;
        }

        // TIMEOUT_EXPIRED — GPU not done yet, try again next tick.
        if (status !== gl.ALREADY_SIGNALED && status !== gl.CONDITION_SATISFIED) return;

        let d: number;
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this._depthPBO);
        if (this._depthPBOHalfFloat) {
            const halfBuf = new Uint16Array(4);
            gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, halfBuf);
            const h = halfBuf[3];
            const sign = (h >> 15) & 1;
            const exp  = (h >> 10) & 0x1F;
            const mant = h & 0x3FF;
            if      (exp === 0)  d = (sign ? -1 : 1) * mant * Math.pow(2, -24);
            else if (exp === 31) d = NaN;
            else                 d = (sign ? -1 : 1) * Math.pow(2, exp - 15) * (1 + mant / 1024);
        } else {
            const floatBuf = new Float32Array(4);
            gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, floatBuf);
            d = floatBuf[3];
        }
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
        gl.deleteSync(this._depthFence);
        this._depthFence = null;
        this._depthPBOPending = false;
        this._deliver(engine, d, postMsg);
    }

    // ── Phase 2: Issue new readback ───────────────────────────────────────

    /** False: there is nothing to read from yet. */
    private _issueReadback(engine: FractalEngine, renderer: THREE.WebGLRenderer, postMsg: PostMsgFn): boolean {
        const source = engine.depthSource(this._reading?.x ?? 0, this._reading?.y ?? 0, renderer);
        if (!source) return false;
        const { target: rt, px, py } = source;

        const gl2 = renderer.getContext() as WebGL2RenderingContext;
        if (gl2.fenceSync) {
            this._depthGL = gl2;
            // The read format follows the target's ACTUAL texture type, never the
            // REQUESTED `quality.bufferPrecision`: `RenderPipeline.accumFormat()`
            // falls back to HalfFloatType whenever full float isn't linearly
            // filterable, so a device can hold a HALF_FLOAT accumulation RT while
            // `bufferPrecision` says Float32. The sync fallback below (and every
            // other readback in the app, via three.js `readRenderTargetPixels`)
            // already derives it this way — see `RenderPipeline.readPixels`.
            const useHalfFloat = rt.texture.type === HalfFloatType;
            this._depthPBOHalfFloat = useHalfFloat;

            if (!this._depthPBO) {
                this._depthPBO = gl2.createBuffer();
                gl2.bindBuffer(gl2.PIXEL_PACK_BUFFER, this._depthPBO);
                gl2.bufferData(gl2.PIXEL_PACK_BUFFER, useHalfFloat ? 8 : 16, gl2.STREAM_READ);
                gl2.bindBuffer(gl2.PIXEL_PACK_BUFFER, null);
            }

            const prevRT = renderer.getRenderTarget();
            renderer.setRenderTarget(rt);
            gl2.bindBuffer(gl2.PIXEL_PACK_BUFFER, this._depthPBO);
            gl2.bufferData(gl2.PIXEL_PACK_BUFFER, useHalfFloat ? 8 : 16, gl2.STREAM_READ);
            gl2.readPixels(px, py, 1, 1, gl2.RGBA, useHalfFloat ? gl2.HALF_FLOAT : gl2.FLOAT, 0);
            gl2.bindBuffer(gl2.PIXEL_PACK_BUFFER, null);
            this._depthFence = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
            this._depthPBOPending = true;
            renderer.setRenderTarget(prevRT);
        } else {
            // Synchronous fallback — no WebGL2 fenceSync available
            const ok = engine.pipeline.readPixels(renderer, px, py, 1, 1, this._readBuffer, rt);
            this._deliver(engine, ok ? this._readBuffer[3] : NaN, postMsg);
        }
        return true;
    }

    /** Read the depth at a point (NDC) on the next tick. A newer one takes a waiting one's place. */
    pickFocus(id: string, x: number, y: number, postMsg: PostMsgFn): void {
        if (this._queued) postMsg({ type: 'FOCUS_RESULT', id: this._queued.id, distance: -1 });
        this._queued = { id, x, y };
    }
}
