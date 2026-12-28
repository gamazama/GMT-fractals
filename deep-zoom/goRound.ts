/**
 * deep-zoom/goRound.ts - "GO ROUND": new keyframes that take a leg of the route round the solid it
 * passes through.
 *
 * Pure: no store, no host. It is handed the route's keyframes, the leg, and the distance estimate beside
 * one of them (`host.probeAt` in the app). `goRoundLeg` in deep-zoom/routeMaker.ts runs it.
 *
 * THE RULE. The leg is bent into an arch: for each of `DIRECTIONS` directions round the chord, the least bend
 * whose leg AS IT WILL PLAY keeps its clearance; the shortest on screen wins, and the side the two keyframes'
 * headings point to wins a near tie. Tried with three new keyframes, then five and nine, and with the clearance
 * asked for getting smaller (`SHARES`): of the depth, times the two keyframes' own estimate over their depth
 * (at depth a keyframe's estimate is 3 % to 26 % of its depth: a plain share calls both ends blocked).
 *
 * WHY NOT AN ELASTIC BAND. ROUTE-AROUND.md in plans/deep-zoom-shell pulls a band tight against the solid. Built
 * and measured 2026-12-28 it lost the way it had: covering a band at depth takes a thousand points. The arch, over
 * the same pairs of keyframes with a ridge between: 26 of 40 fixed at 1e-3 against 3, 9 of 23 at 1e-6 against 1. On
 * the owner's own case (half way round the bulb) 1.35 times the leg against 1.29. And it needs no "one depth" rule:
 * of legs from 1e-2 to 1e-4 it fixes 35 of 114, to 1e-6 12 of 110; further down none, and it says so.
 *
 * PITFALLS
 *   - WHAT PLAYS IS WHAT IS CHECKED: the engine's path through every candidate, stepped by a share of the estimate
 *     (`STEP`), and what wins once more at ten points a frame. The last look is not a luxury: beside a thin shell at
 *     1e-35 the estimate reads many times the free distance, and the steps alone passed through four of twenty.
 *   - Offsets are doubles from the leg's DEEPER keyframe. From the shallower one they lose the deep end.
 *   - A point exactly on the bulb's axis reads 0, as if inside: a keyframe that does is asked a hair aside.
 *   - IT IS A GENERATOR and yields between candidates: a leg with no way round costs up to 4 s at 1e-35.
 *
 * @invariant Round a ball, through a ring and past the owner's bulb the leg as it plays never enters the solid and
 *   keeps half the keyframes' room; behind an endless wall it is refused - proven by: npm run
 *   check:deep-zoom-ray-probe ("round: ..." lines). Falsified 2026-12-28: see there.
 */
import { buildZoomPath, zoomPathPosition } from '../engine/animation/zoomPath';
import type { V3 } from './orbitCamera';
import { FIXED_UNIT, depthCurve, evenFrames } from './trail';
import type { Fixed3, RouteTiming } from './trail';
import { between, movedBy } from './zoomOut';

export interface RoundKey { frame: number; depth: number; p: Fixed3; heading?: V3 }
/** A new keyframe, on the leg's new timing. `share`: how far along the leg, 0 at its first keyframe, 1 at its second. */
export interface RoundNew { frame: number; depth: number; p: Fixed3; heading: V3; share: number }
export type RoundAnswer =
    /** `end`: the frame the leg's second keyframe moves to. */
    | { ok: true; keys: RoundNew[]; end: number }
    /** 'inside': a keyframe is in the solid. 'clear': nothing is in the way. 'narrow': no way round was found. */
    | { ok: false; why: 'inside' | 'clear' | 'narrow' };

const DIRECTIONS = 12;
/** The clearance asked for, in this order (the first: the owner's answer, nearly what he flew by hand). */
const SHARES = [0.75, 0.25, 0.08];
const NEW_KEYS = [3, 5, 9];
/** The bends tried, from the least: at the middle of the leg, in quarters of its length. */
const BEND_FROM = 0.15, BEND_TO = 8, BEND_BY = 1.35;
/** How far one step along the leg goes, of the estimate where it starts. */
const STEP = 0.4;
/** The last look: this far apart, in frames. */
const LOOK_EVERY = 0.1;
/** No more estimates than this. */
const BUDGET = 200000;
/** How much longer the side the headings point to may be and still win. */
const NEAR_TIE = 0.05;

const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const scl = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a: V3): number => Math.hypot(a[0], a[1], a[2]);
const unit = (a: V3): V3 => { const l = len(a); return l > 0 ? scl(a, 1 / l) : [0, 0, 0]; };
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mix = (a: number, b: number, t: number): number => Math.exp(Math.log(a) * (1 - t) + Math.log(b) * t);

/**
 * The keyframes that take the leg from `keys[leg]` to `keys[leg + 1]` round the solid (THE RULE).
 * `stand(p)`: the estimate at an offset from `p`, 0 inside the solid as it is drawn on this leg.
 */
export function* goRound(keys: readonly RoundKey[], leg: number, stand: (p: Fixed3) => (offset: V3) => number, timing: RouteTiming): Generator<void, RoundAnswer> {
    const A = keys[leg], B = keys[leg + 1], origin = B.depth < A.depth ? B.p : A.p, estimate = stand(origin);
    const a = between(origin, A.p), b = between(origin, B.p);
    let asked = 0;
    const ask = (x: V3): number => { asked++; return estimate(x); };
    const ends = ([[a, A.depth], [b, B.depth]] as const).map(([x, d]) => ask(x) || ask(add(x, [1e-9 * d, 1e-9 * d, 0])));
    if (!(ends[0] > 0) || !(ends[1] > 0)) return { ok: false, why: 'inside' };
    const roomA = Math.min(1, ends[0] / A.depth), roomB = Math.min(1, ends[1] / B.depth);

    /** These keyframes as the engine plays them: where the camera is at a frame, and the depth there. */
    const played = (all: readonly RoundKey[]): { at: (f: number) => V3; depth: (f: number) => number } => {
        const curve = depthCurve(all.map((k) => k.frame), all.map((k) => k.depth));
        const path = buildZoomPath(all.map((k) => ({ time: k.frame, scale: k.depth, position: [k.p[0], k.p[1], k.p[2]], heading: k.heading })), { unit: FIXED_UNIT, scaleAt: curve.at });
        return { at: (f) => between(origin, zoomPathPosition(path, f)), depth: curve.at };
    };
    /** Does the leg from A to frame `end` keep `share` of its clearance as it plays? Its length on screen, or null. */
    const clear = (all: readonly RoundKey[], end: number, share: number): number | null => {
        const route = played(all);
        let f = A.frame, p = route.at(f), length = 0;
        for (let first = true; asked < BUDGET; first = false) {
            const depth = route.depth(f), room = first ? ends[0] : ask(p);
            if (room < share * depth * mix(roomA, roomB, (f - A.frame) / (end - A.frame))) return null;
            if (f >= end) break;
            let by = Math.min(end - f, 2), next = route.at(f + by);
            for (let k = 0; k < 40 && len(sub(next, p)) > STEP * room; k++) { by *= Math.max(0.1, Math.min(0.7, (0.9 * STEP * room) / len(sub(next, p)))); next = route.at(f + by); }
            length += len(sub(next, p)) / depth; f += by; p = next;
        }
        for (let g = A.frame + LOOK_EVERY; g < end; g += LOOK_EVERY) if (asked >= BUDGET || !(ask(route.at(g)) > 0)) return null;
        return length;
    };
    if (clear(keys, B.frame, 0.02) !== null) return { ok: false, why: 'clear' };

    const old = played(keys), chord = unit(sub(b, a));
    /** Which way the two keyframes were going, sideways: out along A's heading, back in along B's. */
    const going = sub(A.heading ?? [0, 0, 0], B.heading ?? [0, 0, 0]), lean = unit(sub(going, scl(chord, dot(going, chord))));
    const n1 = len(lean) > 0 ? lean : unit(cross(chord, Math.abs(chord[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), n2 = cross(chord, n1);
    /** The leg bent by `bend` towards `dir` over `n` new keyframes, at the even pace; the keyframes after it moved along. */
    const bent = (dir: V3, bend: number, n: number): { fresh: RoundNew[]; end: number; all: RoundKey[] } => {
        const at: V3[] = [a], depths = [A.depth], shares = [0];
        for (let i = 1; i <= n; i++) {
            const share = i / (n + 1), f = A.frame + (B.frame - A.frame) * share, was = old.at(f), toA = len(sub(was, a)), toB = len(sub(was, b));
            const on = add(a, scl(sub(b, a), toA / (toA + toB))), dA = len(sub(on, a)), dB = len(sub(on, b));
            at.push(add(on, scl(dir, (bend * dA * dB) / (dA + dB)))); depths.push(old.depth(f)); shares.push(share);
        }
        at.push(b); depths.push(B.depth); shares.push(1);
        const p = at.map((x) => movedBy(origin, x));
        const frames = evenFrames(p.map((q, i) => ({ time: 0, scale: depths[i], position: [q[0], q[1], q[2]] })), timing).map((f) => f + A.frame), end = frames[n + 1];
        const fresh = p.slice(1, -1).map((q, j): RoundNew => {
            const i = j + 1, into = sub(at[i], at[i - 1]), out = sub(at[i + 1], at[i]);
            return { frame: frames[i], depth: depths[i], p: q, share: shares[i], heading: unit(add(scl(unit(into), len(out)), scl(unit(out), len(into)))) };
        });
        return { fresh, end, all: [...keys.slice(0, leg + 1), ...fresh, ...keys.slice(leg + 1).map((k) => ({ ...k, frame: k.frame + end - B.frame }))] };
    };

    for (const share of SHARES) for (const n of NEW_KEYS) {
        let best: { fresh: RoundNew[]; end: number } | null = null, shortest = Infinity;
        for (let k = 0; k < DIRECTIONS && asked < BUDGET; k++) {
            const phi = (2 * Math.PI * k) / DIRECTIONS, dir = add(scl(n1, Math.cos(phi)), scl(n2, Math.sin(phi)));
            let under = 0;
            for (let bend = BEND_FROM; bend <= BEND_TO; bend *= BEND_BY) {
                yield;
                let way = bent(dir, bend, n), length = clear(way.all, way.end, share);
                if (length === null) { under = bend; continue; }
                // The least bend that will do: halved three times between the last that would not and this one.
                for (let j = 0, over = bend; j < 3; j++) {
                    const mid = 0.5 * (under + over), less = bent(dir, mid, n), its = clear(less.all, less.end, share);
                    if (its === null) under = mid; else { over = mid; way = less; length = its; }
                }
                const score = length * (1 - NEAR_TIE * dot(dir, lean));
                if (score < shortest) { shortest = score; best = way; }
                break;
            }
        }
        if (best) return { ok: true, keys: best.fresh, end: best.end };
    }
    return { ok: false, why: 'narrow' };
}
