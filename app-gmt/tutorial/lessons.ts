/**
 * GMT tutorial lessons — ported from stable's data/tutorialLessons.ts with
 * mechanical updates:
 *   - Anchor IDs come from ANCHOR catalog, not free strings.
 *   - `nextStepsMode: true` → `kind: 'next-steps'` (custom step renderer).
 *   - `positionTarget/Side/Align/Offset` → unified `position` config.
 *   - `action: 'resetCamera'` triggers replaced by `actionBus.fire(name)`
 *     at the call site. Lessons subscribe via `kind: 'action', name: ...`.
 *   - `lockNavigation` field dropped — it was declared but never consumed
 *     in stable.
 */

/**
 * @assumption `seedMandelbulb` reads from `registry`, which must already be
 *   populated. Two paths populate it before tutorials are reachable (eager
 *   top-level statement in engine-gmt/formulas/index + the app-gmt boot).
 *   Followup q-011.
 */
import { registry } from '../../engine-gmt/engine/FractalRegistry';
import { FractalEvents, FRACTAL_EVENTS } from '../../engine/FractalEvents';
import type { TutorialLesson } from '../../engine/plugins/Tutorial';
import { ANCHOR } from './anchors';
import { asOneEdit } from './effects';
import type { Preset, EngineStoreState, EngineActions } from '../../types';

// Side-effect import: declaration-merges GMT's DDFS feature state types
// into FeatureStateMap, so `Store` exposes typed `coreMath`, `lighting`,
// `quality`, `geometry`, etc. instead of `any`. The augmentation lives in
// engine-gmt/storeTypes.ts and is also imported by registerFeatures.ts.
import '../../engine-gmt/storeTypes';

type Store = EngineStoreState & EngineActions;

/** To the left of an open light popup (208 px wide, under its orb), so the card covers none of it. */
const BESIDE_LIGHT_POPUP = { target: ANCHOR.lightOrbs, offset: { x: -390, y: 10 } };

/** A copy of the Mandelbulb's own preset, free to edit. */
const mandelbulbPreset = (): Preset | null => {
    const def = registry.get('Mandelbulb');
    return def?.defaultPreset ? JSON.parse(JSON.stringify(def.defaultPreset)) as Preset : null;
};

const seedMandelbulb = (store: Store) => {
    const preset = mandelbulbPreset();
    if (!preset) return;
    if (store.formula !== 'Mandelbulb') {
        store.setFormula('Mandelbulb');
    } else {
        store.loadPreset(preset);
        store.resetCamera();
    }
};

const lesson1: TutorialLesson = {
    id: 1,
    title: 'The Mandelbulb',
    subtitle: 'Slider controls & quality',
    onStart: (store: Store) => asOneEdit(store, () => {
        seedMandelbulb(store);
        if (store.cameraMode !== 'Orbit') store.setCameraMode('Orbit');
        store.setActiveTab('Formula');
    }),
    steps: [
        {
            id: 'l1-intro',
            text: 'The Mandelbulb',
            subtext: 'Once thought to be the holy grail of the Mandelbrot set in 3D.',
            highlightTargets: [ANCHOR.tabFormula],
            trigger: { kind: 'manual' },
            beginButton: true,
        },
        {
            id: 'l1-iterations',
            text: 'Fractals are recursive mathematical structures. Try decreasing Iterations to see how this one forms.',
            subtext: 'Set it all the way down to 1.',
            highlightTargets: [ANCHOR.iterations],
            forceTab: 'Formula',
            trigger: { kind: 'value', path: 'coreMath.iterations', compare: 'eq', value: 1, waitForRelease: true },
        },
        {
            id: 'l1-power',
            text: 'Power is a variable in the formula that creates this shape (Zⁿ). Set it to 5.',
            subtext: 'Hold Alt or Shift while dragging for 10× or 0.1× precision.',
            highlightTargets: [ANCHOR.paramA],
            trigger: { kind: 'value', path: 'coreMath.paramA', compare: 'eq', value: 5, tolerance: 0.5, waitForRelease: true },
        },
        {
            id: 'l1-phase',
            text: 'Phase controls the position of the mathematical landscape relative to the sphere.',
            subtext: 'Try the dual-axis pad. Alt and Shift work here too.',
            highlightTargets: [ANCHOR.vec2A],
            trigger: {
                kind: 'compound',
                conditions: [
                    { kind: 'delta', path: 'coreMath.vec2A.x', waitForRelease: true },
                    { kind: 'delta', path: 'coreMath.vec2A.y', waitForRelease: true },
                ],
            },
        },
        {
            id: 'l1-twist-radiolaria',
            text: 'Sliders in GMT have no min or max — drag on the textured area to set any value.',
            subtext: 'Set some Z Twist and enable Radiolaria.',
            highlightTargets: [ANCHOR.paramD, ANCHOR.vec2B],
            trigger: {
                kind: 'compound',
                conditions: [
                    { kind: 'value', path: 'coreMath.paramD', compare: 'gte', value: 0.01, waitForRelease: true, abs: true },
                    { kind: 'value', path: 'coreMath.vec2B.x', compare: 'gte', value: 0.5, waitForRelease: true },
                ],
            },
        },
        {
            id: 'l1-artifacts',
            text: "See those slicing artifacts? Rendering fractals fast means estimating depth from the camera. When the estimate can't account for twist and radiolaria, we need the Quality tab.",
            highlightTargets: [ANCHOR.tabQuality],
            trigger: { kind: 'tab', tabId: 'Quality' },
        },
        {
            id: 'l1-step-jitter',
            text: 'Step Jitter blends those slices smoothly. Turn it off to see the raw slicing.',
            highlightTargets: [ANCHOR.stepJitter],
            forceTab: 'Quality',
            trigger: { kind: 'value', path: 'quality.stepJitter', compare: 'eq', value: 0, tolerance: 0.01, waitForRelease: true },
        },
        {
            id: 'l1-slice-opt',
            text: 'The ray is overshooting the fractal surface, causing the slicing. Reduce Step Size to take smaller steps.',
            subtext: 'Set it to around 0.05.',
            highlightTargets: [ANCHOR.fudgeFactor],
            trigger: { kind: 'value', path: 'quality.fudgeFactor', compare: 'lte', value: 0.1, waitForRelease: true },
        },
        {
            id: 'l1-max-steps',
            text: "Now there aren't enough ray steps to reach the fractal with such small slices. Increase Max Ray Steps.",
            highlightTargets: [ANCHOR.maxSteps],
            trigger: { kind: 'value', path: 'quality.maxSteps', compare: 'gte', value: 200, waitForRelease: true },
            onEnter: (store: Store) => { store.setQuality({ maxSteps: 64 }); },
        },
        {
            id: 'l1-reset',
            text: "These settings can slow things down. I've reset to reasonable defaults.",
            subtext: "Let's move on.",
            position: { target: ANCHOR.maxSteps },
            trigger: { kind: 'manual' },
            onEnter: (store: Store) => asOneEdit(store, () => {
                store.setQuality({ stepJitter: 0.15, fudgeFactor: 0.5, maxSteps: 300 });
                store.setCoreMath({ iterations: 7, paramA: 8, paramD: 0, vec2B: { x: 0, y: 0.5 } });
            }),
        },
        {
            id: 'l1-julia-toggle',
            text: 'Julia mode is available for some fractals. It uses a static coordinate in the calculation.',
            subtext: 'Toggle it on.',
            forceTab: 'Formula',
            highlightTargets: [ANCHOR.juliaMode],
            trigger: { kind: 'bool', path: 'geometry.juliaMode', value: true },
        },
        {
            id: 'l1-julia-pick',
            text: 'Now pick a coordinate.',
            subtext: 'Click this button, then drag over the fractal.',
            highlightTargets: [ANCHOR.pickJulia],
            trigger: { kind: 'delta', path: 'geometry.juliaX' },
        },
        {
            id: 'l1-julia-drag',
            text: 'Drag around to explore different Julia sets...',
            trigger: { kind: 'delay', ms: 5000 },
            autoStartLesson: 2,
        },
    ],
};

const lesson2: TutorialLesson = {
    id: 2,
    title: "It's Time to Fly",
    subtitle: 'Navigation & camera controls',
    onStart: (store: Store) => asOneEdit(store, () => {
        // @assumption Detects "chained from lesson 1" by checking
        //   `formula === 'Mandelbulb' && geometry?.juliaMode` rather than an
        //   explicit chain token. Refactoring lesson 1's terminal state could
        //   silently break the no-reseed-on-chain behaviour.
        const fromLesson1 = store.formula === 'Mandelbulb' && store.geometry?.juliaMode;
        if (!fromLesson1) seedMandelbulb(store);
        if (store.cameraMode !== 'Orbit') store.setCameraMode('Orbit');
    }),
    steps: [
        { id: 'l2-fly',  text: 'Press Tab to enter Fly mode.', showKeys: ['Tab'], trigger: { kind: 'mode', param: 'cameraMode', value: 'Fly' } },
        { id: 'l2-look', text: 'Drag the mouse to look around.', trigger: { kind: 'delta', path: 'cameraRot', waitForRelease: true }, allowManual: true },
        { id: 'l2-wasd', text: 'Use WASD to fly forward, back, and strafe. Try each key.', showKeys: ['W', 'A', 'S', 'D'], trigger: { kind: 'keypress_all', keys: ['w', 'a', 's', 'd'], waitForRelease: true } },
        { id: 'l2-boost', text: 'Hold Shift while moving to boost your speed.', showKeys: ['Shift'], trigger: { kind: 'keypress_all', keys: ['shift'], waitForRelease: true } },
        { id: 'l2-vertical', text: 'Space to move up, C to move down. Try both.', showKeys: ['Space', 'C'], trigger: { kind: 'keypress_all', keys: [' ', 'c'], waitForRelease: true } },
        { id: 'l2-roll', text: 'Q and E to roll the camera. Try both.', showKeys: ['Q', 'E'], trigger: { kind: 'keypress_all', keys: ['q', 'e'], waitForRelease: true } },
        {
            id: 'l2-speed',
            text: 'Fine-tune your movement by adjusting the speed slider. You can also use the scroll wheel.',
            highlightTargets: [ANCHOR.speedSlider],
            trigger: { kind: 'delta', path: 'navigation.flySpeed', waitForRelease: true },
            allowManual: true,
        },
        {
            id: 'l2-reset',
            text: 'The Reset Camera button appears when you get too close or too far. You can also reset from the Camera menu.',
            highlightTargets: [ANCHOR.resetCamera],
            trigger: { kind: 'manual' },
        },
        { id: 'l2-orbit', text: 'Press Tab to switch back to Orbit mode.', showKeys: ['Tab'], trigger: { kind: 'mode', param: 'cameraMode', value: 'Orbit' } },
        {
            id: 'l2-orbit-controls',
            text: 'Now perfect your shot. Left-click to orbit, right-click to pan, scroll or middle-click to zoom.',
            subtext: 'The distance to the surface is shown at the bottom.',
            position: { target: ANCHOR.rightDock },
            trigger: { kind: 'manual' },
        },
        {
            id: 'l2-next-steps',
            text: 'Next steps:',
            kind: 'next-steps',
            trigger: { kind: 'manual' },
            buttonLabel: 'Continue to Lesson 3 — The Light Studio',
            autoStartLesson: 3,
        },
    ],
};

const lesson3: TutorialLesson = {
    id: 3,
    title: 'The Light Studio',
    subtitle: 'Lights, gizmos & camera attachment',
    onStart: (store: Store) => asOneEdit(store, () => {
        seedMandelbulb(store);
        if (store.cameraMode !== 'Orbit') store.setCameraMode('Orbit');
        store.setActiveTab('Formula');
    }),
    steps: [
        {
            id: 'l3-intro',
            text: "Let’s start with an interesting shape.",
            subtext: "Click the hamburger menu ☰ next to the formula name.",
            highlightTargets: [ANCHOR.formulaHamburger],
            position: { target: ANCHOR.rightDock },
            trigger: { kind: 'bool', path: 'contextMenu.visible', value: true },
        },
        {
            id: 'l3-randomize',
            text: 'Click Parameters in the Randomize section to get a random Mandelbulb shape.',
            subtext: 'You can undo / redo this with Ctrl+Z / Ctrl+Y.\nClick Ok when you have a shape you like.',
            highlightTargets: [ANCHOR.formulaHamburger],
            position: { target: ANCHOR.rightDock },
            trigger: { kind: 'manual' },
            buttonLabel: "Ok, let's go",
        },
        {
            id: 'l3-add-light',
            text: "It’s dark in here.",
            subtext: "Drag one of the three colored circles from the top bar onto the canvas to bring in a light.",
            highlightTargets: [ANCHOR.lightOrbs],
            position: { offset: { y: 40 } },
            onEnter: (store: Store) => {
                const lights = store.lighting?.lights ?? [];
                const reset = lights.map((l, i) => ({
                    ...l,
                    visible: false,
                    type: i === 0 ? 'Point' as const : l.type,
                    fixed: false,
                    intensity: i === 0 ? l.intensity : 1.5,
                }));
                store.setLighting({ lights: reset });
                FractalEvents.emit(FRACTAL_EVENTS.RESET_ACCUM, undefined);
            },
            trigger: {
                kind: 'compound',
                conditions: [
                    { kind: 'delta', path: 'lighting.lights', settleMs: 200 },
                    { kind: 'bool', path: 'draggedLightIndex', value: null },
                ],
            },
        },
        {
            id: 'l3-gizmo',
            text: 'The gizmo! Move it around.',
            subtext: '1. Arrows — drag along one axis\n2. Squares — drag along two axes\n3. White circle — drag relative to the camera',
            position: { target: [ANCHOR.lightGizmoLabel(0), ANCHOR.lightGizmoLabel(1), ANCHOR.lightGizmoLabel(2)], side: 'below' },
            trigger: { kind: 'delta', path: 'lighting.lights', settleMs: 800, waitForRelease: true },
            allowManual: true,
        },
        {
            id: 'l3-anchor',
            text: 'The light is world-anchored.',
            subtext: 'Click the anchor icon to attach it to the camera instead.',
            highlightTargets: [ANCHOR.gizmoAnchor(0), ANCHOR.gizmoAnchor(1), ANCHOR.gizmoAnchor(2)],
            position: { target: [ANCHOR.gizmoAnchor(0), ANCHOR.gizmoAnchor(1), ANCHOR.gizmoAnchor(2)], side: 'below' },
            trigger: { kind: 'delta', path: 'lighting.lights', settleMs: 400 },
        },
        {
            id: 'l3-hide-gizmo',
            text: 'When anchored, the gizmo axis becomes relative to the camera.\nIt’s often easier to adjust light position this way.',
            subtext: 'Hide the gizmos with this button.',
            highlightTargets: [ANCHOR.lightGizmoBtn],
            onEnter: (store: Store) => { store.setShowLightGizmo(true); },
            trigger: { kind: 'bool', path: 'showLightGizmo', value: false },
        },
        {
            id: 'l3-popup',
            text: 'Hover over a lit orb to open its settings: Power, colour, Range, Size and Cast Shadows.',
            highlightTargets: [ANCHOR.lightOrbs],
            position: { offset: { y: 40 } },
            trigger: { kind: 'value', path: 'openLightPopupIndex', compare: 'gte', value: 0 },
        },
        {
            id: 'l3-size',
            text: 'Size is how large the light is. The larger it is, the softer its shadow. At 0 the shadow is crisp.',
            subtext: 'Drag Size and watch the shadows change.',
            highlightTargets: [ANCHOR.lightSize],
            position: BESIDE_LIGHT_POPUP,
            trigger: { kind: 'delta', path: 'lighting.lights', settleMs: 400, waitForRelease: true },
            allowManual: true,
        },
        {
            id: 'l3-directional',
            text: "Now a directional light: even light from one side, like the sun’s.",
            subtext: 'Open the ☰ menu in the popup and select Directional.',
            highlightTargets: [ANCHOR.lightPopupMenu],
            position: BESIDE_LIGHT_POPUP,
            trigger: {
                kind: 'or',
                conditions: [
                    { kind: 'bool', path: 'lighting.lights.0.type', value: 'Directional' },
                    { kind: 'bool', path: 'lighting.lights.1.type', value: 'Directional' },
                    { kind: 'bool', path: 'lighting.lights.2.type', value: 'Directional' },
                ],
            },
        },
        {
            id: 'l3-direction-pad',
            text: 'The round pad aims the light. The dot is where the light comes from as you look at the fractal: in the middle it shines from behind you, outside the ring from behind the fractal.',
            subtext: 'Drag the dot. If the settings have closed, hover over the orb again.',
            highlightTargets: [ANCHOR.lightOrbs],
            position: BESIDE_LIGHT_POPUP,
            trigger: { kind: 'manual' },
        },
        {
            id: 'l3-expand',
            text: 'GMT supports up to 8 lights. Add more from here.',
            highlightTargets: [ANCHOR.lightsExpand],
            position: { target: ANCHOR.lightsExpand, side: 'below', align: 'start' },
            trigger: { kind: 'manual' },
            buttonLabel: 'Continue to Lesson 4 — Shadows',
            autoStartLesson: 4,
        },
    ],
};

const lesson4: TutorialLesson = {
    id: 4,
    title: 'Shadows',
    subtitle: 'Light size, shadow steps & jitter',
    // The Mandelbulb in Direct (Jitter is Direct's: path tracing has no such button), its shadow steps
    // low enough to see the fault, and Light 1 the only one with a shadow. All in one scene load:
    // `seedMandelbulb` loads a formula's own preset a moment later, over whatever is set here.
    onStart: (store: Store) => {
        const preset = mandelbulbPreset();
        if (!preset) return;
        const f = preset.features as Record<string, Record<string, unknown>>;
        f.lighting = {
            ...f.lighting, renderMode: 0,
            shadows: true, shadowsCompile: true, shadowIntensity: 1, shadowSteps: 32, areaLights: false,
        };
        preset.lights = preset.lights?.map((l, i) => i === 0
            ? { ...l, visible: true, castShadow: true, radius: 0.12, hideSphere: true }
            : { ...l, castShadow: false, visible: i === 2 });
        if (store.cameraMode !== 'Orbit') store.setCameraMode('Orbit');
        store.setSubsystemTier?.('shadows', 2);
        store.loadScene({ preset });
    },
    steps: [
        {
            id: 'l4-open',
            text: 'Open the shadow panel to see the controls.',
            subtext: 'Click the shadow icon in the light bar above.',
            highlightTargets: [ANCHOR.shadowBtn],
            trigger: { kind: 'bool', path: 'shadowPanelOpen', value: true },
            position: { offset: { y: 40 } },
        },
        {
            id: 'l4-size-crisp',
            text: 'A light’s Size sets how soft its shadow is. Make this one crisp: drag Light 1’s Size all the way left, to 0.',
            subtext: 'Hover over the first light orb to open its settings.',
            highlightTargets: [ANCHOR.lightOrbs, ANCHOR.lightSize],
            position: BESIDE_LIGHT_POPUP,
            trigger: { kind: 'value', path: 'lighting.lights.0.radius', compare: 'lte', value: 0.0001, waitForRelease: true },
        },
        {
            id: 'l4-steps',
            text: 'The shadow is not complete yet: a crisp shadow needs more steps to find everything in its way.',
            subtext: 'Raise Quality (Steps) in the shadow panel, to 200 or more. More steps are slower, so stop when the shadow looks whole.',
            highlightTargets: [ANCHOR.shadowSteps],
            position: { target: ANCHOR.shadowPanel },
            onEnter: (store: Store) => { store.setShadowPanelOpen(true); },
            trigger: { kind: 'value', path: 'lighting.shadowSteps', compare: 'gte', value: 200, waitForRelease: true, settleMs: 300 },
            allowManual: true,
        },
        {
            id: 'l4-size-soft',
            text: 'Now make the light larger. The shadow softens, most of all far from what casts it.',
            subtext: 'Hover over the first light orb and drag Size to the right, past 0.2.',
            highlightTargets: [ANCHOR.lightOrbs, ANCHOR.lightSize],
            position: BESIDE_LIGHT_POPUP,
            trigger: { kind: 'value', path: 'lighting.lights.0.radius', compare: 'gte', value: 0.2, waitForRelease: true },
            allowManual: true,
        },
        {
            id: 'l4-jitter',
            text: 'That soft edge is a quick estimate. For the real one, turn on Jitter in the shadow panel.',
            subtext: 'Jitter is for Direct mode. Path tracing always works soft shadows out in full.',
            highlightTargets: [ANCHOR.shadowAreaBtn],
            position: { target: ANCHOR.shadowPanel, offset: { y: 50 } },
            onEnter: (store: Store) => { store.setShadowPanelOpen(true); },
            trigger: { kind: 'bool', path: 'lighting.areaLights', value: true },
            allowManual: true,
        },
        {
            id: 'l4-accumulate',
            text: 'It is grainy at first and gets smoother with every frame. Keep the camera still and watch it settle.',
            trigger: { kind: 'delay', ms: 3500 },
        },
        {
            id: 'l4-done',
            text: 'Next steps:',
            kind: 'next-steps',
            trigger: { kind: 'manual' },
        },
    ],
};

export const GMT_LESSONS: TutorialLesson[] = [lesson1, lesson2, lesson3, lesson4];
