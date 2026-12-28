/**
 * deep-zoom/zoomOut.ts - THE WAY OUT: from a view, a route back until the whole object is in frame.
 *
 * Pure: no store, no host, no screen. It asks a WORLD to stand at exact positions and cast rays
 * there (`OutWorld`; in the app `host.probeAt`, in the check the renderer's CPU code lifted as
 * text), and hands back keyframes. Called by `deep-zoom/routeMaker.ts` ("Zoom out from here" and,
 * mirrored, "Zoom in to here" on the Route tab). The study with every number: ZOOM-OUTS.md in
 * plans/deep-zoom-shell.
 *
 * WORDS. THE PLACE is the point in the middle of the picture. STRAIGHT BACK is the direction from the
 * place to the camera. A ray's WIDTH is its `tol`: it ends where the distance estimate is under that
 * share of its length. A ray REACHES THE SKY when it ends open past the world's far limit.
 *
 * THE RULE, from each keyframe:
 *   1. THE LINE IT IS ON (at the place: straight back). One ray along it, at three widths, the widest
 *      first. It reaches the sky: the next keyframe is a decade farther along the same line.
 *   2. Else THE SEARCH: `RAYS` thin rays over the sphere but a 30 degree cone towards the place. Of
 *      those that reach the sky the `KEEP` least turned are asked again at the wider widths; the one
 *      that gets there at the widest is the new line.
 *   3. No ray reaches the sky: the longest is the way, for a decade or half its length; look again.
 *   THE AIM is at the place while a thin ray reaches it, else down the line just travelled; the last
 *   keyframe looks at the object's centre. THE DEPTH keyed is what that middle ray reads, and no more than
 *   the distance to the place (keyed as read, a ray that slipped past it put a leg of 0.03 s among 2 s ones).
 *   THE END: the nearest point of the sky line from which, aimed at the centre, 24 thin rays through a
 *   circle at `RIM` of the frame's half-height all reach the sky.
 *
 * PITFALLS
 *   - THIN RAYS, NOT `host.sense`. The navigation's 0.05 is right for flying and wrong here: from the
 *     owner's e20 place 0 of 400 rays reach the sky at 0.05 and 67 at 0.005.
 *   - Every ray from a keyframe is cast with THAT keyframe's count: with fewer iterations the drawn
 *     solid is fatter, and a line open at 95 is shut at 88.
 *   - IT IS A GENERATOR, and yields between rays: a search is 0.6 s at 1e-20 and 3.5 s at 1e-76. Whoever
 *     runs it does so a slice at a time (`routeMaker.ts`), or to the end with `finish`.
 *   - Positions are 256-bit integers; only the difference of two is ever a double.
 *
 * @invariant From three of the owner's deep views the rule ends with the whole object in frame, turns
 *   no more than the study did, and none of its legs as the engine plays them is in the solid - proven
 *   by: npm run check:deep-zoom-ray-probe ("way out: ..." lines). Falsified 2026-12-28: see the
 *   check's header.
 * @assumption The Mandelbox and KaliBox: tried in the app, no standing line.
 */
import { DZ_FOV_SCALE } from './orbitCamera';
import type { V3 } from './orbitCamera';
import { FIXED_UNIT } from './trail';
import type { Fixed3 } from './trail';

/** What the rule asks of a position. `far`: a ray this long that has met nothing never will. */
export interface OutStand {
    readonly iters: number;
    readonly far: number;
    ray(dir: V3, opt: { tol: number; maxSteps: number }): { t: number; kind: 'hit' | 'open' | 'inside' };
}

export interface OutWorld {
    /** Stand there. `first`: the view itself, whose count is the one on screen. */
    stand(at: Fixed3, first: boolean): OutStand;
    /** What the route ends on: where the last keyframe looks, and the farthest from there it may stand.
     *  `framed` false: the object has no end to frame (KaliBox's octant), and it stands at `reach`. */
    whole: { centre: V3; reach: number; framed: boolean };
}

export interface OutKey {
    p: Fixed3;
    /** Where the camera looks, a unit vector. */
    aim: V3;
    iters: number;
    depth: number;
    /** The way the camera is going when it passes here. */
    heading: V3;
}

/** How the way out ended. 'whole': the whole object is in frame (or as far as a ray can see it).
 *  'blocked': no clear way back past the last keyframe. 'nothing': the view looks at open sky.
 *  'inside': the camera is in the solid. 'outside': it is past the end already. */
export interface OutRoute {
    keys: OutKey[];
    end: 'whole' | 'blocked' | 'nothing' | 'inside' | 'outside';
    /** Radians the view turns by, in all. */
    turn: number;
}

/** What the rule reports between two rays. */
export interface OutProgress { keys: number; depth: number }

const WIDTHS = [0.05, 0.02, 0.005] as const;
const THIN = WIDTHS[2];
const RAYS = 400, KEEP = 8, SHARE = 0.5, LEAST = 0.05, RIM = 0.9;
/** One ray's steps at the most: 82 on average at 1e-20, 176 at 1e-76. */
const RAY_STEPS = 6400;
const MAX_KEYS = 300;
/** The size the study's own distances are in: a bulb is framed from inside 7.5 of its centre. */
const STUDY_REACH = 7.5;

const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a: V3): number => Math.hypot(a[0], a[1], a[2]);
const scl = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const unit = (a: V3): V3 => scl(a, 1 / (len(a) || 1));
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const angle = (a: V3, b: V3): number => Math.acos(Math.max(-1, Math.min(1, dot(a, b))));
const fixedOf = (x: number): bigint => BigInt(Math.round(x * FIXED_UNIT));
/** `p` moved by `d` world units. */
export const movedBy = (p: Fixed3, d: V3): Fixed3 => [p[0] + fixedOf(d[0]), p[1] + fixedOf(d[1]), p[2] + fixedOf(d[2])];
/** b - a in world units. */
export const between = (a: Fixed3, b: Fixed3): V3 => [Number(b[0] - a[0]) / FIXED_UNIT, Number(b[1] - a[1]) / FIXED_UNIT, Number(b[2] - a[2]) / FIXED_UNIT];

/** `n` directions, evenly over the sphere. */
function sphere(n: number): V3[] {
    const out: V3[] = [], golden = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < n; i++) {
        const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), a = i * golden;
        out.push([r * Math.cos(a), y, r * Math.sin(a)]);
    }
    return out;
}

/** 24 directions through a circle at `RIM` of the frame's half-height, about a camera that looks along `aim`. */
function rim(aim: V3): V3[] {
    const e1 = unit(Math.abs(aim[1]) < 0.99 ? [aim[2], 0, -aim[0]] : [1, 0, 0]), e2 = unit(cross(aim, e1)), tan = RIM * 0.5 * DZ_FOV_SCALE;
    return [...Array(24).keys()].map((a) => {
        const c = Math.cos((a * Math.PI) / 12) * tan, d = Math.sin((a * Math.PI) / 12) * tan;
        return unit([aim[0] + c * e1[0] + d * e2[0], aim[1] + c * e1[1] + d * e2[1], aim[2] + c * e1[2] + d * e2[2]]);
    });
}

/**
 * How far from `centre`, out along the unit vector `dir`, a camera that looks at it has the whole object in
 * frame: the nearest such distance between `near` and `far` (found by halving), or `far` when it does not fit
 * even there. About 200 short rays.
 */
export function framedFrom(stand: (at: Fixed3) => OutStand, centre: V3, dir: V3, near: number, far: number): number {
    const fits = (d: number): boolean => {
        const s = stand(movedBy([0n, 0n, 0n], [centre[0] + d * dir[0], centre[1] + d * dir[1], centre[2] + d * dir[2]]));
        return rim(scl(dir, -1)).every((ray) => { const r = s.ray(ray, { tol: THIN, maxSteps: RAY_STEPS }); return r.kind === 'open' && r.t > s.far; });
    };
    if (!fits(far)) return far;
    let lo = near, hi = far;
    for (let i = 0; i < 7; i++) { const mid = 0.5 * (lo + hi); if (fits(mid)) hi = mid; else lo = mid; }
    return hi;
}

/** Run it to the end in one go. */
export function finish(work: Generator<OutProgress, OutRoute>): OutRoute {
    for (;;) { const r = work.next(); if (r.done) return r.value; }
}

/** The way out from the camera at `from`, looking along `look` (THE RULE in the header). */
export function* wayOut(from: Fixed3, look: V3, world: OutWorld): Generator<OutProgress, OutRoute> {
    const { centre, reach, framed } = world.whole, size = reach / STUDY_REACH;
    const keys: OutKey[] = [];
    let turn = 0, here = world.stand(from, true);
    const cast = (s: OutStand, dir: V3, tol: number): { sky: boolean; hit: boolean; t: number } => {
        const r = s.ray(dir, { tol, maxSteps: RAY_STEPS });
        return { sky: r.kind === 'open' && r.t > s.far, hit: r.kind === 'hit', t: r.t };
    };
    /** The widest width at which a ray reaches the sky; 0: at none (`t`: its length as a thin ray). */
    const reaches = (s: OutStand, dir: V3): { width: number; t: number } => {
        let t = 0;
        for (const tol of WIDTHS) { const r = cast(s, dir, tol); if (r.sky) return { width: tol, t: Infinity }; t = r.t; }
        return { width: 0, t };
    };
    const progress = (): OutProgress => ({ keys: keys.length, depth: keys[keys.length - 1].depth });
    const done = (end: OutRoute['end']): OutRoute => ({ keys, end, turn });
    const add = (k: OutKey): void => { if (keys.length > 0) turn += angle(k.aim, keys[keys.length - 1].aim); keys.push(k); };
    const outFrom = (p: Fixed3): V3 => sub(between([0n, 0n, 0n], p), centre);

    const f0 = unit(look), first = here.ray(f0, { tol: THIN, maxSteps: RAY_STEPS });
    if (first.kind === 'inside') return done('inside');
    if (first.kind !== 'hit') return done('nothing');
    if (len(outFrom(from)) >= reach) return done('outside');
    const place = movedBy(from, scl(f0, first.t));
    let p = from, line = scl(f0, -1);
    add({ p, aim: f0, iters: here.iters, depth: first.t, heading: line });

    while (keys.length < MAX_KEYS) {
        yield progress();
        const toPlace = between(p, place), D = len(toPlace), back = scl(unit(toPlace), -1), want = 9 * D;
        // 1. the line it is on
        let ways: Array<{ dir: V3; width: number; t: number }> = [{ dir: line, ...reaches(here, line) }];
        if (ways[0].width === 0) {
            // 2. the search
            const all: Array<{ dir: V3; sky: boolean; t: number; off: number }> = [];
            for (const dir of sphere(RAYS)) {
                const off = angle(dir, back);
                if (off >= (150 * Math.PI) / 180) continue;
                const r = cast(here, dir, THIN);
                all.push({ dir, sky: r.sky, t: r.t, off });
                yield progress();
            }
            const sky = all.filter((c) => c.sky).sort((a, b) => a.off - b.off).slice(0, KEEP);
            if (sky.length > 0) {
                const asked: Array<{ dir: V3; width: number; t: number; off: number }> = [];
                for (const c of sky) { asked.push({ dir: c.dir, off: c.off, ...reaches(here, c.dir) }); yield progress(); }
                ways = asked.sort((a, b) => b.width - a.width || a.off - b.off);
            } else {
                // 3. the longest, and three more at least 20 degrees apart
                ways = [];
                for (const c of all.sort((a, b) => b.t - a.t)) {
                    if (ways.length >= 4) break;
                    if (!ways.some((w) => angle(w.dir, c.dir) < (20 * Math.PI) / 180)) ways.push({ dir: c.dir, width: 0, t: c.t });
                }
            }
        }

        // THE END, on a line that reaches the sky
        const best = ways[0], out = outFrom(p);
        if (best && best.width > 0 && D + want > 0.1 * size) {
            const along = dot(out, best.dir), most = -along + Math.sqrt(Math.max(0, along * along - (dot(out, out) - reach * reach)));
            if (want >= most || D + want > size) {
                /** From `x` along the line, aimed at the centre: does the object lie inside the circle? */
                const fits = function* (x: number): Generator<OutProgress, boolean> {
                    const q = movedBy(p, scl(best.dir, x)), s = world.stand(q, false), aim = unit(scl(outFrom(q), -1));
                    for (const ray of rim(aim)) { if (!cast(s, ray, THIN).sky) return false; yield progress(); }
                    return true;
                };
                let x = most;
                if (framed && (yield* fits(most))) {
                    let lo = 0;
                    for (let i = 0; i < 7; i++) { const mid = 0.5 * (lo + x); if (yield* fits(mid)) x = mid; else lo = mid; }
                }
                const q = movedBy(p, scl(best.dir, x)), s = world.stand(q, false), aim = unit(scl(outFrom(q), -1)), mid = cast(s, aim, THIN);
                keys[keys.length - 1].heading = best.dir;
                add({ p: q, aim, iters: s.iters, depth: mid.hit && mid.t > 0 ? mid.t : len(outFrom(q)), heading: best.dir });
                return done('whole');
            }
        }

        // THE STEP
        let took: { dir: V3; dist: number } | null = null;
        for (const w of ways) {
            const dist = w.width > 0 ? want : Math.min(want, w.t * SHARE);
            if (dist >= LEAST * D && len(between(movedBy(p, scl(w.dir, dist)), place)) >= 1.1 * D) { took = { dir: w.dir, dist }; break; }
        }
        if (!took) return done('blocked');
        const next = movedBy(p, scl(took.dir, took.dist)), s = world.stand(next, false);
        const Dn = len(between(next, place));
        let aim = unit(between(next, place)), mid = cast(s, aim, THIN);
        if (mid.sky || !(mid.t > 0.9 * Dn)) { aim = scl(took.dir, -1); mid = cast(s, aim, THIN); }   // the place is hidden: look down the line just travelled
        if (!(mid.t > 0)) return done('blocked');                    // the step landed in the solid as drawn there
        keys[keys.length - 1].heading = took.dir;
        p = next; here = s; line = took.dir;
        // A middle ray that slips past the place reads decades beyond it: the place is the scale the route goes by.
        add({ p, aim, iters: s.iters, depth: Math.min(mid.t, Dn), heading: line });
    }
    return done('blocked');
}

/** The same keyframes the other way: a way in. Every heading is turned round, or each would be entered backwards. */
export const wayIn = (keys: readonly OutKey[]): OutKey[] => keys.slice().reverse().map((k) => ({ ...k, heading: scl(k.heading, -1) }));
