/**
 * deep-zoom/routeMaker.ts - routes the app works out itself, off the camera as it stands.
 *
 *   - `makeWayOut()` ("Zoom out from here" on the Route tab) and `makeWayOut(true)` ("Zoom in to
 *     here"): the route between the view on screen and the whole object. The rule is
 *     `deep-zoom/zoomOut.ts`'s; the route is laid by `layRoute` (deep-zoom/route.ts), one
 *     animation-undo step, the playhead on the keyframe the camera stands on.
 *
 * NOTHING MOVES WHILE IT WORKS. The rays are cast by `host.probeAt`, from positions the camera is not
 * at, a slice of `SLICE_MS` at a time, so the picture stays live and the camera stays the user's: a
 * second at 1e-20, about ten at 1e-76. `useRouteWork` says what is being worked out (the Route tab's
 * line, with Stop); Escape stops it. Stopped, nothing is written.
 *
 * PITFALLS
 *   - It is worked out for the formula and the renderer in force when it began. Either changing ends it.
 *     (The iteration count is not counted as the formula: the renderer raises it by itself.)
 *   - THE COUNT: with Auto iterations on, what the picture would settle on at each keyframe, from
 *     `COUNT_FLOOR` up, so it falls on the way out. Off: the count on screen, everywhere. The keyframe
 *     of the view itself always has the count on screen.
 *   - Where the object ends is asked of the renderer (`host.wholeObject`), and how far from it a ray
 *     still sees it is read off `probeAt(...).far`: 8 units on the Mandelbulb, the camera's own distance and
 *     more on the box. KaliBox with the point added has no whole (deep-zoom/locations.ts, KALI_HOME): its
 *     way out ends `KALI_REACH` from the middle of its shapes.
 */
import { create } from 'zustand';
import { useEngineStore } from '../store/engineStore';
import { showToast } from '../engine/store/toastStore';
import { getHost } from './host/current';
import type { DeepZoomHost, DzView } from './host/DeepZoomHost';
import { formatDepthCompact } from './components/depthFormat';
import { FORMULA_KALI } from './features/formula';
import { formulaWholeCentre } from './locations';
import { viewBasis } from './orbitCamera';
import type { V3 } from './orbitCamera';
import { layRoute, routeRendering } from './route';
import type { LaidKey } from './route';
import type { Fixed3 } from './trail';
import { flushHostSync } from './useHostSync';
import { movedBy, wayIn, wayOut } from './zoomOut';
import type { OutKey, OutWorld } from './zoomOut';

/** What is being worked out, in the words the Route tab shows; null when nothing is. */
export const useRouteWork = create<{ line: string | null }>(() => ({ line: null }));

const SLICE_MS = 12;
/** The iterations every count starts from: the formula's own default. */
const COUNT_FLOOR = 14;
/** How many radii out the last keyframe may stand: a ball is inside the frame's 0.9 circle from 3.8. */
const WHOLE_REACH = 4;
const KALI_REACH = 8.5;

let running = 0;
export function stopRouteWork(): void {
    if (useRouteWork.getState().line === null) return;
    running++;
    useRouteWork.setState({ line: null });
}

/** The formula as it is drawn, less the count (which the renderer raises by itself). */
function formulaNow(): string {
    const { iterations: _count, ...rest } = useEngineStore.getState().dzFormula;
    return JSON.stringify(rest);
}

/** Run `work` a slice at a time. Null: it was stopped, by the user or by the formula or the renderer changing under it. */
async function sliced<P, R>(host: DeepZoomHost, work: Generator<P, R>, line: (p: P | null) => string): Promise<R | null> {
    const mine = ++running, formula = formulaNow();
    const onKey = (e: KeyboardEvent): void => { if (e.key === 'Escape') stopRouteWork(); };
    window.addEventListener('keydown', onKey);
    useRouteWork.setState({ line: line(null) });
    try {
        for (;;) {
            await new Promise((resolve) => setTimeout(resolve, 0));
            if (running !== mine) return null;
            if (getHost() !== host || formulaNow() !== formula || routeRendering()) { showToast('Stopped: the formula or the renderer changed', 'info'); return null; }
            const until = performance.now() + SLICE_MS;
            let last: P | null = null;
            while (performance.now() < until) {
                const step = work.next();
                if (step.done) return step.value;
                last = step.value;
            }
            if (last !== null) useRouteWork.setState({ line: line(last) });
        }
    } finally {
        window.removeEventListener('keydown', onKey);
        if (running === mine) useRouteWork.setState({ line: null });
    }
}

const fixedOf = (cam: readonly string[]): Fixed3 => [BigInt(cam[0]), BigInt(cam[1]), BigInt(cam[2])];
const stringsOf = (p: Fixed3): [string, string, string] => [String(p[0]), String(p[1]), String(p[2])];

/** Where the way out ends (`OutWorld.whole`), or null: this formula draws nothing. */
function wholeNow(host: DeepZoomHost): OutWorld['whole'] | null {
    const f = useEngineStore.getState().dzFormula;
    if (f.kind === FORMULA_KALI && !f.juliaMode) return { centre: formulaWholeCentre(KALI_REACH), reach: KALI_REACH, framed: false };
    const ball = host.wholeObject();
    if (!ball) return null;
    const centre: V3 = f.juliaMode ? ball.center : [0, 0, 0], reach = WHOLE_REACH * ball.radius;
    // A ray from there to the centre has to get there: the Mandelbulb's end at 8.
    const far = host.probeAt(stringsOf(movedBy([0n, 0n, 0n], [centre[0] + 0.6 * reach, centre[1] + 0.5 * reach, centre[2] + 0.62 * reach])), { floor: COUNT_FLOOR }).far;
    return { centre, reach: Math.min(reach, 0.94 * far), framed: true };
}

/** A keyframe of the way out as the route holds it. The view's own keeps its angles to the digit. */
function laid(k: OutKey, own: DzView | null, roll: number): LaidKey {
    const view = own ? { cam: own.cam, yaw: own.yaw, pitch: own.pitch } : { cam: stringsOf(k.p), yaw: Math.atan2(k.aim[2], k.aim[0]), pitch: Math.asin(Math.max(-1, Math.min(1, k.aim[1]))) };
    return { view: { ...view, ...(roll ? { roll } : {}) }, depth: k.depth, iters: k.iters, heading: k.heading };
}

/** Make the route from the view on screen out to the whole object; `inward`: from the whole object to this view. */
export async function makeWayOut(inward = false): Promise<void> {
    const host = getHost();
    if (!host || !host.bootParams() || routeRendering() || useRouteWork.getState().line !== null) return;
    flushHostSync();                                                 // the renderer draws what the panels say before it is asked
    const view = host.getView(), auto = useEngineStore.getState().dzFormula.autoIterations !== false, whole = wholeNow(host);
    if (!whole) { showToast('These numbers draw no object: there is nothing to zoom out to', 'warning'); return; }
    const world: OutWorld = {
        stand: (at, first) => host.probeAt(stringsOf(at), first || !auto ? { iters: view.iters } : { floor: COUNT_FLOOR }),
        whole,
    };
    const look = viewBasis(host.orientation()).fwd, from = formatDepthCompact(host.freeDistance(look, { tol: 0.005, maxSteps: 512 }).t);
    const found = await sliced(host, wayOut(fixedOf(view.cam), look, world),
        (p) => (p ? `Finding the way out · ${from} to ${formatDepthCompact(p.depth)} · ${p.keys} keyframe${p.keys === 1 ? '' : 's'}` : 'Finding the way out'));
    if (!found) return;
    if (found.end === 'nothing') { showToast('Nothing is in the middle of the picture: turn to face the place', 'warning'); return; }
    if (found.end === 'inside') { showToast('The camera is inside the solid', 'warning'); return; }
    if (found.end === 'outside') { showToast(whole.framed ? 'The whole object is in view already' : 'This formula has no end to frame: the camera is as far out as the route would go', 'info'); return; }
    if (found.keys.length < 2) { showToast(`No clear way back was found from ${from}`, 'warning'); return; }

    const roll = view.roll ?? 0, own = found.keys[0], ordered = inward ? wayIn(found.keys) : found.keys;
    const seconds = layRoute(ordered.map((k) => laid(k, k.p === own.p ? view : null, roll)), inward ? 'last' : 'first');
    if (seconds === 0) return;
    const last = found.keys[found.keys.length - 1], count = found.keys.length, turned = Math.round((found.turn * 180) / Math.PI);
    if (found.end === 'blocked') {
        showToast(`No clear way back was found past ${formatDepthCompact(last.depth)}: ${count} keyframes kept.${inward ? '' : ' Fly on from the last one and press K'}`, 'warning', 9000);
        return;
    }
    showToast(`Route made: ${count} keyframes, ${Math.log10(last.depth / own.depth).toFixed(1)} decades, ${seconds.toFixed(1)} s${turned > 45 ? `. It winds: the view turns ${turned} degrees on the way` : ''}`, 'success', turned > 45 ? 7000 : undefined);
}
