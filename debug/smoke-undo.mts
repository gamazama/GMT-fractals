/**
 * Smoke test for the undo/redo system (store/slices/historySlice.ts).
 *
 * Runs against the real app-gmt page so the live feature registry, the
 * camera slice's teleporting undo wrappers, and the connected slider
 * components are all in play.
 *
 * Covers the four undo-queue bugs fixed on fix/undo-queue:
 *   (4) Zeroed-slider quick-undo restored the wrong value — the slider
 *       TRACK click fired onChange before onDragStart, so the transaction
 *       snapshot captured the post-click value. Fixed in
 *       components/inputs/ScalarInput.tsx (onDragStart now precedes onChange).
 *       Guarded here two ways: (a) the param restore contract (begin →
 *       change → end → undo → redo restores exactly), and (b) a real
 *       pointer-down on a slider track must snapshot the PRE-interaction
 *       value.
 *   (1) LFO modulation sliders were not undoable — `animations` was not in
 *       the param snapshot. Fixed in getParamSnapshot.
 *   (2) Effects via the raw Histogram drag were not undoable — the handle
 *       drag bypassed the transaction shim. Fixed in components/Histogram.tsx.
 *       The colour-grading levels it drives are snapshot-captured (verified
 *       here); the bloom/fog sliders are connected sliders fixed by (4).
 *   (3) Advanced-panel camera position/rotation was not undoable — the
 *       'camera' interaction mode routed to a PARAM transaction, which does
 *       not capture sceneOffset/cameraRot. Fixed by routing 'camera' to a
 *       new beginCameraTransaction (camera scope). Guarded here via the
 *       camera-scope capture + restore.
 *
 * And, since 2026-12-28, real camera moves (orbit drag, wheel, Fly keys, Reset Position): each is
 * ONE step, and undo and redo land on the exact pose. Until then the wheel, the Fly keys and every
 * jump made no step at all, and an orbit's undo stopped short, for months, unnoticed: the block
 * above calls the store and never moves the camera by hand.
 *
 * NOTE: page.evaluate bodies are passed as strings on purpose — tsx/esbuild
 * annotates named inner functions with a `__name` helper that does not exist
 * in the browser eval context.
 */
import { chromium } from 'playwright';

const URL = process.env.ENGINE_URL || 'http://localhost:3400/app-gmt.html';

const failures: string[] = [];
const ok = (cond: boolean, msg: string) => {
    if (cond) console.log(`  ✓ ${msg}`);
    else { console.log(`  ✗ ${msg}`); failures.push(msg); }
};
const near = (a: number, b: number, eps = 1e-6) => Math.abs(a - b) < eps;

async function main() {
    const browser = await chromium.launch();
    const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 } });
    const page = await ctx.newPage();

    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`console.error: ${m.text()}`); });

    await page.goto(URL, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => {
        const s = (window as any).__store?.getState?.();
        return s && s.materials && typeof s.setMaterials === 'function'
            && typeof s.undo === 'function' && typeof s.beginParamTransaction === 'function';
    }, { timeout: 20000 });
    await page.waitForTimeout(500);

    // ── (4a) Param restore contract: begin → change → end → undo → redo ──
    console.log('\n[param] restore + redo (guards bug 4 restore logic + value-diff):');
    const paramRes = await page.evaluate(`(function(){
        var s = window.__store; var g = function(){ return s.getState(); };
        g().clearHistory();
        g().setMaterials({ roughness: 0.5 });
        var pre = g().materials.roughness;
        g().beginParamTransaction();
        g().setMaterials({ roughness: 0.0 });
        g().endParamTransaction();
        var afterEnd = { stack: g().paramUndoStack.length, val: g().materials.roughness };
        g().undo('param');
        var afterUndo = g().materials.roughness;
        g().redo('param');
        var afterRedo = g().materials.roughness;
        return { pre: pre, stack: afterEnd.stack, changed: afterEnd.val, afterUndo: afterUndo, afterRedo: afterRedo };
    })()`) as any;
    ok(paramRes.stack === 1, `one undo entry pushed (got ${paramRes.stack})`);
    ok(near(paramRes.changed, 0.0), `value changed to 0 (got ${paramRes.changed})`);
    ok(near(paramRes.afterUndo, paramRes.pre), `undo restored pre value ${paramRes.pre} (got ${paramRes.afterUndo})`);
    ok(near(paramRes.afterRedo, 0.0), `redo re-applied 0 (got ${paramRes.afterRedo})`);

    // ── (4b) Real pointer-down on a slider track snapshots the PRE value ──
    // This exercises the actual ScalarInput.handleTrackPointerDown ordering:
    // onDragStart (→ beginParamTransaction → snapshot) must precede onChange,
    // so the snapshot holds the PRE-interaction value. coreMath is a real
    // registered feature, so its slice is captured by getParamSnapshot.
    console.log('\n[bug 4] slider TRACK pointer-down snapshots pre-interaction value:');
    await page.evaluate(`(function(){ var s = window.__store.getState(); s.setCoreMath({ paramA: 5 }); s.clearHistory(); })()`);
    await page.waitForTimeout(60);
    const sliderSel = '[data-help-id*="coreMath.paramA"]';
    const trackLoc = page.locator(`${sliderSel} .cursor-ew-resize`).first();
    await trackLoc.waitFor({ state: 'visible', timeout: 8000 });
    await trackLoc.scrollIntoViewIfNeeded();
    // hover() runs Playwright's actionability checks and parks the real mouse
    // on the track centre — more reliable than raw page.mouse coords, which
    // intermittently miss the handler.
    await trackLoc.hover();
    const box = (await trackLoc.boundingBox())!;
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    await page.mouse.down();
    await page.waitForTimeout(60);
    const onDown = await page.evaluate(`(function(){ var s = window.__store.getState(); return {
        interacting: s.isUserInteracting,
        snap: (s.interactionSnapshot && s.interactionSnapshot.coreMath) ? s.interactionSnapshot.coreMath.paramA : 'NO_SNAP'
    }; })()`) as any;
    // drag right so the value actually changes, then release for a clean end
    await page.mouse.move(cx + box.width * 0.35, cy, { steps: 6 });
    await page.waitForTimeout(40);
    const changed = await page.evaluate(`window.__store.getState().coreMath.paramA`) as any;
    await page.mouse.up();
    await page.waitForTimeout(80);
    const afterUndo = await page.evaluate(`(function(){ window.__store.getState().undo('param'); return window.__store.getState().coreMath.paramA; })()`) as any;
    if (onDown.interacting !== true) {
        failures.push(`bug4: track pointer-down did not register (isUserInteracting=${onDown.interacting}) — harness positioning miss`);
        console.log(`  ✗ track pointer-down did not register (box=${JSON.stringify(box)})`);
    } else {
        ok(onDown.interacting === true, `onDragStart fired on pointer-down (isUserInteracting)`);
        ok(onDown.snap === 5, `snapshot captured PRE value 5, not a post-click value (got ${onDown.snap})`);
        ok(!near(changed, 5), `track drag changed the value away from 5 (got ${changed})`);
        ok(near(afterUndo, 5), `undo restored pre-gesture value 5 (got ${afterUndo})`);
    }

    // ── (1) LFO modulation sliders are undoable (animations in snapshot) ──
    console.log('\n[bug 1] LFO modulation (animations) is undoable:');
    const lfoRes = await page.evaluate(`(function(){
        var s = window.__store; var g = function(){ return s.getState(); };
        var saved = g().animations.slice();
        g().setAnimations([{ id: 'smoke-lfo', enabled: true, target: '', shape: 'Sine', period: 5, amplitude: 1, baseValue: 0, min: -1, max: 1, phase: 0, smoothing: 0.5 }]);
        g().clearHistory();
        g().beginParamTransaction();
        g().setAnimations(g().animations.map(function(a){ return Object.assign({}, a, { period: 12 }); }));
        g().endParamTransaction();
        var stack = g().paramUndoStack.length;
        var changed = g().animations[0] ? g().animations[0].period : null;
        g().undo('param');
        var restored = g().animations[0] ? g().animations[0].period : null;
        g().redo('param');
        var redone = g().animations[0] ? g().animations[0].period : null;
        g().setAnimations(saved); g().clearHistory();
        return { stack: stack, changed: changed, restored: restored, redone: redone };
    })()`) as any;
    ok(lfoRes.stack === 1, `LFO edit pushed an undo entry (got ${lfoRes.stack})`);
    ok(near(lfoRes.changed, 12), `period changed to 12 (got ${lfoRes.changed})`);
    ok(near(lfoRes.restored, 5), `undo restored period 5 (got ${lfoRes.restored})`);
    ok(near(lfoRes.redone, 12), `redo re-applied period 12 (got ${lfoRes.redone})`);

    // ── (2) Colour-grading levels (Histogram target) are snapshot-captured ──
    console.log('\n[bug 2] colour-grading levels (Histogram drag target) is undoable:');
    const cgRes = await page.evaluate(`(function(){
        var s = window.__store; var g = function(){ return s.getState(); };
        if (!g().colorGrading || typeof g().setColorGrading !== 'function') return { skip: true };
        g().setColorGrading({ levelsMax: 1.0 });
        g().clearHistory();
        g().beginParamTransaction();
        g().setColorGrading({ levelsMax: 0.4 });
        g().endParamTransaction();
        var stack = g().paramUndoStack.length;
        g().undo('param');
        var restored = g().colorGrading.levelsMax;
        return { skip: false, stack: stack, restored: restored };
    })()`) as any;
    if (cgRes.skip) ok(true, 'colorGrading slice absent — skipped');
    else {
        ok(cgRes.stack === 1, `levels edit pushed an undo entry (got ${cgRes.stack})`);
        ok(near(cgRes.restored, 1.0), `undo restored levelsMax 1.0 (got ${cgRes.restored})`);
    }

    // ── (3) Advanced-panel camera edits use the CAMERA scope + restore ──
    console.log('\n[bug 3] advanced camera (handleInteractionStart("camera")) → camera scope:');
    const camRes = await page.evaluate(`(function(){
        var s = window.__store; var g = function(){ return s.getState(); };
        g().clearHistory();
        var pre = Object.assign({}, g().cameraRot);
        g().handleInteractionStart('camera');     // fixed: routes to beginCameraTransaction
        var paramAfterStart = g().paramUndoStack.length;
        var camAfterStart = g().cameraUndoStack.length;
        // simulate the teleport result of dragging the rotation input
        window.__store.setState({ cameraRot: { x: 0.11, y: 0.22, z: 0.33, w: 0.9 } });
        g().handleInteractionEnd();
        g().undoCamera();
        var restored = g().cameraRot;
        return {
            paramAfterStart: paramAfterStart, camAfterStart: camAfterStart,
            pre: pre, restored: restored
        };
    })()`) as any;
    ok(camRes.camAfterStart === 1, `camera edit pushed a CAMERA-scope entry (got ${camRes.camAfterStart})`);
    ok(camRes.paramAfterStart === 0, `camera edit did NOT pollute the param stack (got ${camRes.paramAfterStart})`);
    ok(near(camRes.restored.x, camRes.pre.x) && near(camRes.restored.w, camRes.pre.w),
        `undoCamera restored pre rotation (pre.x=${camRes.pre.x} got ${camRes.restored.x})`);

    // ── Scope isolation: a param-scope undo ignores the camera stack ──
    console.log('\n[scope] per-scope stacks stay isolated:');
    const scopeRes = await page.evaluate(`(function(){
        var s = window.__store; var g = function(){ return s.getState(); };
        g().clearHistory();
        // one param entry only
        g().beginParamTransaction();
        g().setMaterials({ roughness: g().materials.roughness === 0.3 ? 0.4 : 0.3 });
        g().endParamTransaction();
        var camUndoReturn = g().undo('camera');   // should no-op — no camera entries
        return { canUndoParam: g().canUndo('param'), canUndoCamera: g().canUndo('camera'), camUndoReturn: camUndoReturn };
    })()`) as any;
    ok(scopeRes.canUndoParam === true, 'param stack has the entry');
    ok(scopeRes.canUndoCamera === false, 'camera stack is empty');
    ok(scopeRes.camUndoReturn === false, `undo("camera") no-ops when no camera entries (got ${scopeRes.camUndoReturn})`);

    // ── Real camera moves: one step each, there and back exactly ──
    console.log('\n[camera] real moves, undone and redone to the exact pose:');
    const pose = () => page.evaluate(`(async function(){
        var C = (await import('/engine-gmt/utils/CameraUtils.ts')).CameraUtils;
        var u = C.getUnifiedFromEngine(), q = C.getRotationFromEngine();
        return { p: [u.x, u.y, u.z], q: [q.x, q.y, q.z, q.w], n: window.__store.getState().cameraUndoStack.length };
    })()`) as Promise<{ p: number[]; q: number[]; n: number }>;
    const apart = (a: { p: number[]; q: number[] }, b: { p: number[]; q: number[] }) =>
        Math.hypot(...a.p.map((v, i) => v - b.p[i])) + (1 - Math.abs(a.q.reduce((t, v, i) => t + v * b.q[i], 0)));
    const settle = () => page.waitForTimeout(1200);
    const orbitDrag = async () => {
        await page.mouse.move(520, 400); await page.mouse.down();
        await page.mouse.move(640, 440, { steps: 6 }); await page.mouse.up();
    };
    const moves: [string, () => Promise<unknown>][] = [
        ['orbit drag', orbitDrag],
        ['wheel zoom', async () => { await page.mouse.move(520, 400); for (let i = 0; i < 4; i++) { await page.mouse.wheel(0, -120); await page.waitForTimeout(40); } }],
        ['Reset Position', () => page.evaluate(`window.__store.getState().resetCamera()`)],
        ['Fly, W', async () => { await page.keyboard.down('w'); await page.waitForTimeout(500); await page.keyboard.up('w'); }],
    ];
    for (const [name, act] of moves) {
        await page.evaluate(`window.__store.getState().setCameraMode('${name.startsWith('Fly') ? 'Fly' : 'Orbit'}')`);
        if (name === 'Reset Position') await orbitDrag();
        await settle();
        await page.evaluate(`window.__store.getState().clearHistory()`);
        const before = await pose(); await act(); await settle();
        const after = await pose();
        await page.keyboard.press('Control+Shift+Z'); await settle(); const undone = await pose();
        await page.keyboard.press('Control+Shift+Y'); await settle(); const redone = await pose();
        ok(apart(before, after) > 1e-3 && after.n === 1, `${name}: moved, one step (got ${after.n})`);
        ok(apart(before, undone) < 1e-6 && apart(after, redone) < 1e-6,
            `${name}: undo and redo exact (off by ${apart(before, undone).toExponential(1)}, ${apart(after, redone).toExponential(1)})`);
    }

    // ── Shortcut resolver tiebreak + the Ctrl+Shift+Z camera contract ──
    // engine/plugins/Shortcuts.ts `resolve()` sorts matches by
    // scopeIndex*10000 + priority and returns matches[0]. The sort is stable
    // over Map insertion order, so at equal score the FIRST-registered wins.
    // That is what makes app-gmt's `priority: 10` on gmt.undoCameraMove
    // load-bearing: installUndo() registers `redo.global.shift`
    // (Mod+Shift+Z → Ctrl+Shift+Z on Win/Linux) BEFORE main.tsx registers
    // camera-undo, so without the priority bump Ctrl+Shift+Z would silently
    // become param-redo instead of camera-undo.
    console.log('\n[shortcuts] resolver tiebreak + Ctrl+Shift+Z camera contract:');
    const tieRes = await page.evaluate(`(function(){
        var sc = window.__shortcuts;
        if (!sc) return { noRegistry: true };
        var fired = [];
        var mk = function(id){ return { id: id, key: 'Ctrl+Alt+F9', handler: function(){ fired.push(id); } }; };
        var fireF9 = function(){
            document.body.dispatchEvent(new KeyboardEvent('keydown', {
                key: 'F9', code: 'F9', ctrlKey: true, altKey: true, bubbles: true, cancelable: true }));
        };
        // Same key + scope + priority, registered A then B.
        sc.register(mk('A')); sc.register(mk('B'));
        fired = []; fireF9();
        var aFirst = fired.slice();
        sc.unregister('A'); sc.unregister('B');
        // Reverse the registration order; the winner must flip with it.
        sc.register(mk('B')); sc.register(mk('A'));
        fired = []; fireF9();
        var bFirst = fired.slice();
        sc.unregister('A'); sc.unregister('B');

        // Real bindings: order of registration + which one Ctrl+Shift+Z reaches.
        var ids = sc.list().map(function(s){ return s.id; });
        var iRedo = ids.indexOf('redo.global.shift');
        var iCam  = ids.indexOf('gmt.undoCameraMove');
        var hits = [];
        var orig = sc.list().filter(function(s){
            return s.id === 'redo.global.shift' || s.id === 'gmt.undoCameraMove'; });
        var winner = 'NOT_RUN';
        if (orig.length === 2) {
            orig.forEach(function(s){
                sc.register(Object.assign({}, s, { handler: function(){ hits.push(s.id); } })); });
            document.body.dispatchEvent(new KeyboardEvent('keydown', {
                key: 'Z', code: 'KeyZ', ctrlKey: true, shiftKey: true, bubbles: true, cancelable: true }));
            winner = hits.length === 1 ? hits[0] : ('AMBIGUOUS:' + hits.join(','));
            orig.forEach(function(s){ sc.register(s); });   // restore real handlers
        }
        return { noRegistry: false, aFirst: aFirst, bFirst: bFirst,
                 iRedo: iRedo, iCam: iCam, winner: winner };
    })()`) as any;
    if (tieRes.noRegistry) {
        failures.push('shortcuts: window.__shortcuts missing — installShortcuts() did not run');
        console.log('  ✗ window.__shortcuts missing');
    } else {
        ok(tieRes.aFirst.length === 1 && tieRes.aFirst[0] === 'A',
            `A-then-B: first-registered wins the tie (fired ${JSON.stringify(tieRes.aFirst)})`);
        ok(tieRes.bFirst.length === 1 && tieRes.bFirst[0] === 'B',
            `B-then-A: winner flips with registration order (fired ${JSON.stringify(tieRes.bFirst)})`);
        ok(tieRes.iRedo >= 0 && tieRes.iCam >= 0,
            `both Ctrl+Shift+Z bindings present (redo.global.shift=${tieRes.iRedo}, gmt.undoCameraMove=${tieRes.iCam})`);
        ok(tieRes.iRedo >= 0 && tieRes.iCam > tieRes.iRedo,
            `camera-undo registers AFTER redo.global.shift, so it cannot win on order alone`);
        ok(tieRes.winner === 'gmt.undoCameraMove',
            `Ctrl+Shift+Z reaches camera-undo, not param-redo (got ${tieRes.winner})`);
    }

    // ── No page errors throughout ──
    console.log('');
    ok(errors.length === 0, `no page errors (${errors.length})`);
    if (errors.length) console.log('  errors:\n    ' + errors.join('\n    '));

    await browser.close();

    if (failures.length) {
        console.error(`\n✗ smoke:undo FAILED — ${failures.length} assertion(s):\n  - ${failures.join('\n  - ')}`);
        process.exit(1);
    }
    console.log('\n✓ smoke:undo PASSED — four undo bugs (1 LFO, 2 levels, 3 camera, 4 slider track) + shortcut tiebreak.');
}

main().catch((e) => { console.error(e); process.exit(1); });
