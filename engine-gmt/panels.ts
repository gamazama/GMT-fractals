/**
 * GMT panel manifest — dock layout for app-gmt.
 *
 * Mirrors pre-extraction GMT's 9-panel right dock: Formula, Graph, Scene,
 * Shader, Gradient, Quality, Light (advanced), Audio, Drawing. Panels
 * compose their content from the 26 registered DDFS features; one feature
 * can appear in multiple panels, and panels are free to group features in
 * ways the features themselves don't declare.
 *
 * Custom widgets (histograms, gizmo buttons, scene-histogram, etc.) are
 * not wired here yet — they'll slot into `widgets.before / after` as they
 * get ported (see engine-gmt/features/ui.tsx, a future mirror of GMT's
 * original `features/ui.tsx` registration file).
 */

import type { PanelManifest, PanelItem, PanelListSection } from '../engine/PanelManifest';
import { registry } from './engine/FractalRegistry';
import { MAPPING } from './features/coloring/MappingModes';

/**
 * The environment's controls: the popup of the light bar's Environment square
 * (engine-gmt/topbar/EnvironmentSlot.tsx renders them through PanelRouter's
 * `PanelItems`), formerly the Scene tab's Background & Sky collapsible.
 *
 * The picture first (the owner's plan of 2026-12-27, his words: "grab the sky", "looks are
 * pictures"): the pad with the surroundings and the Suns on it, the looks, then its two
 * levels, Strength (how bright it is: it lights the scene and is what you see) and Visible
 * (how much of it the camera sees, a share of Strength; features/envLevels.ts), then ONE
 * choice of what surrounds the fractal and only that one's rows, then the Floor. Under it
 * are still the two layers of ADR-0144: the Sky over a Ground, which without a Sky is the
 * whole environment. Fog stays in the Scene tab, its Fog Tint reaching over to the same
 * environment.
 * @see docs/adr/0144-the-environment-is-a-ground-a-sky-and-suns.md
 */
const skyOn = (s: any) => !!s.materials?.skyEnabled;
const groundIs = (lo: number, hi: number) => (s: any) => { const v = s.materials?.envSource ?? 1; return v > lo && v < hi; };
export const ENVIRONMENT_ITEMS: PanelItem[] = [
    { type: 'widget', id: 'env-pad' },
    { type: 'widget', id: 'env-looks' },
    { type: 'feature', id: 'materials', whitelistParams: ['envIntensity', 'envVisible'] },
    { type: 'widget', id: 'env-kind' },
    // The Sky's own, two to a line; its clouds' under them once there are clouds.
    { type: 'feature', id: 'materials', liftChildrenOf: 'skyEnabled', whitelistParams: ['skyTurbidity', 'skyHorizon', 'cloudCover', 'skyStars'],
        excludeParams: ['cloudSize', 'cloudDensity', 'cloudDrift'], showIf: skyOn },
    { type: 'feature', id: 'materials', liftChildrenOf: 'cloudCover', whitelistParams: ['cloudSize', 'cloudDensity', 'cloudDrift'],
        showIf: (s: any) => skyOn(s) && (s.materials?.cloudCover ?? 0) > 0 },
    // Under a Sky, what lies below its horizon: the same Color, Gradient or Image, by name. Lit shows without a
    // Sky too where a scene has it on.
    { type: 'feature', id: 'materials', liftChildrenOf: 'envSource', whitelistParams: ['envSource', 'groundLit'], labelOverrides: { envSource: 'Ground' }, showIf: skyOn },
    { type: 'feature', id: 'materials', liftChildrenOf: 'envSource', whitelistParams: ['groundLit'], showIf: (s: any) => !skyOn(s) && !!s.materials?.groundLit },
    { type: 'widget', id: 'sky-library', showIf: groundIs(-1, 0.5) },
    { type: 'feature', id: 'materials', liftChildrenOf: 'envSource', whitelistParams: ['envGradientStops'], showIf: groundIs(0.5, 1.5) },
    // Color: the shared Sky/Fog colour (atmosphere.fogColor), normally nested under Fog Tint.
    { type: 'feature', id: 'atmosphere', whitelistParams: ['fogColor'], liftChildrenOf: 'fogTint', labelOverrides: { fogColor: '' }, showIf: groundIs(1.5, 9) },
    { type: 'feature', id: 'materials', liftChildrenOf: 'envSource', whitelistParams: ['envRotationVec'], labelSuffixes: { envRotationVec: 'env-align' } },
    // The floor that takes the fractal's shadow, level with the environment (features/ground_plane.ts).
    { type: 'feature', id: 'groundPlane', groupFilter: 'main' },
];

/**
 * @assumption `order` is logical (10/20/30…) with deliberate gaps so
 *   inserts don't renumber. Dock sorts by order within a dock; ties
 *   at the same order resolve in undefined registration sequence.
 * @assumption `items: [...]` is used everywhere — GMT does not use the
 *   `features:` shorthand because every panel needs at least one of
 *   groupFilter / whitelistParams / compilable / section-list / conditional.
 *   Sibling apps (fluid-toy, fractal-toy) DO use the shorthand.
 * @assumption Camera Manager: `id: 'Camera Manager'` is the canonical
 *   PanelId used by cameraSlice; `label: 'View Camera Manager'` is the
 *   user-visible string. The two diverge intentionally — the label was
 *   renamed from 'View Manager' in 8d6d11d0 (2026-05-31, "Naming
 *   clarity") alongside the Camera menu's "Undo/Redo Camera Move";
 *   the id stayed put because it is serialized into saved scenes.
 */
/** The noise shows somewhere: mixed into the colour, in its own Bump, or read by a layer or a Map. */
const noiseInUse = (state: unknown): boolean => {
    const { coloring: c = {}, maps: m = {} } = state as { coloring?: Record<string, unknown>; maps?: Record<string, unknown> };
    const reads = (mode: unknown): boolean => Math.round(Number(mode)) === MAPPING.noise;
    return Number(c.layer3Strength) > 0 || !!Number(c.layer3Bump) || reads(c.mode) || (Number(c.blendOpacity) > 0 && reads(c.mode2))
        || [1, 2, 3, 4].some((k) => Number(m[`target${k}`]) > 0.5 && reads(m[`mode${k}`]));
};

/** One Gradient Map's section in the Gradient panel. */
const gradientMapSection = (k: number): PanelListSection => {
    const target = (map: number) => (s: unknown): boolean =>
        Number((s as { maps?: Record<string, unknown> }).maps?.[`target${map}`]) > 0.5;
    const reads = (...modes: number[]) => (s: unknown): boolean =>
        target(k)(s) && modes.includes(Math.round(Number((s as { maps: Record<string, unknown> }).maps[`mode${k}`])));
    return {
        id: `map${k}`,
        label: `Map ${k}`,
        headerWidget: `gradient-preview-map${k}`,
        activePredicate: target(k),
        offBadge: 'off',
        showIf: (s) => k === 1 || target(k)(s) || target(k - 1)(s),
        helpId: 'grad.maps',
        items: [
            { type: 'widget', id: 'coloring-histogram-layer-marker', props: { layer: k + 1 } },
            { type: 'feature', id: 'maps', groupFilter: `map${k}_top` },
            { type: 'feature', id: 'maps', groupFilter: `map${k}_grad` },
            { type: 'feature', id: 'maps', groupFilter: `map${k}_hist` },
            { type: 'feature', id: 'maps', groupFilter: `map${k}_out` },
            // The settings all layers share, where this Map's mapping reads them.
            { type: 'feature', id: 'coloring', whitelistParams: ['escape'], showIf: reads(6, 8, 9) },
            { type: 'feature', id: 'coloring', whitelistParams: ['cavitySize'], showIf: reads(19) },
        ],
    };
};

export const GmtPanels: PanelManifest = [
    // Graph (Modular-only) lives on the left dock — same pattern as the
    // Engine Config panel (revealed via system menu's togglePanel call).
    // The picker surfaces this dock + focuses Graph when Modular is picked.
    // `component` path — FlowEditor owns its layout, no feature stacking.
    {
        id: 'Graph',
        dock: 'left',
        order: 1,
        component: 'panel-graph',
        showIf: (s) => (s as { formula?: string }).formula === 'Modular',
    },

    // Formula — manifest-driven. Each formula-related capability gets its
    // own section in the user's mental order. Geometry is one DDFS feature
    // exposed as multiple panel surfaces (julia / local rotation / burning)
    // so each user-visible concept has a dedicated section header without
    // splitting the underlying feature module.
    {
        id: 'Formula',
        dock: 'right',
        order: 10,
        active: true,
        helpId: 'panel.formula',
        items: [
            { type: 'widget', id: 'formula-params' },
            { type: 'separator' },

            // Julia / Offset — pure runtime (no compile gate). Visible only
            // when the active formula (or interlace partner) declares a
            // julia type. Self-contained julia formulas honor c internally
            // (per-formula decision via juliaType), so this section shows
            // for all formulas where juliaType !== 'none'. Label resolves
            // dynamically from the formula's juliaType.
            {
                type: 'runtime-section',
                id: 'geometry',
                runtimeToggleParam: 'juliaMode',
                runtimeGroup: 'julia',
                label: 'Julia / Offset',
                helpId: 'julia.mode',
                showIf: (s: any) => registry.get(s.formula)?.juliaType !== 'none',
                labelFn: (s: any) => {
                    const primary = registry.get(s.formula);
                    if (primary?.juliaType === 'julia') return 'Julia';
                    if (primary?.juliaType === 'offset') return 'Offset';
                    return undefined;
                },
            },

            // Local Rotation — pre/post-iteration rotation matrices, compile-
            // gated (preRotMaster compiles the rotation logic), runtime toggle
            // (preRotEnabled hides the sliders without recompile).
            // Section-level reject: self-contained formulas own the full loop
            // and re-derive z each iteration, so pre/post rotation outside
            // their loop has no compounding effect. (World rotation handled
            // elsewhere remains applicable.)
            {
                type: 'compilable',
                id: 'geometry',
                compileParam: 'preRotMaster',
                runtimeToggleParam: 'preRotEnabled',
                runtimeGroup: 'transform',
                label: 'Local Rotation',
                requires: { rejects: { primary: ['shape:self-contained'] } },
            },

            // Burning Mode — compile-gated abs() line, with a runtime
            // mix slider so the effect can be faded in/out without
            // recompiling once it's been compiled in. Section toggle is
            // instant runtime on/off via `burningRuntime`; unload icon
            // removes burning from the shader entirely.
            // No reject: user-confirmed to work on self-contained
            // formulas (MandelTerrain composes the burning mix into its
            // pre-loop z), and engine injects unconditionally for non-
            // self-contained primaries including Modular.
            {
                type: 'compilable',
                id: 'geometry',
                compileParam: 'burningEnabled',
                runtimeToggleParam: 'burningRuntime',
                runtimeGroup: 'burning',
                label: 'Burning Mode',
            },

            // Weave — author an N-formula weave across the iteration loop:
            // slot structure, schedule (Sequence / Rhythm), Hybrid Box presets,
            // budget meter, Build. This ONE section replaces both the retired
            // Hybrid Box fast-path compilable section AND the "Edit weave…"
            // affordance (ADR-0089 P4.7) — the Formula panel is now the single
            // weave authoring surface. Per-formula param sliders render in
            // formula-params above (bank params route feature:'weave', grouped
            // per formula). Old interlace + Hybrid Box scenes migrate to weaves
            // at load.
            { type: 'widget', id: 'weave-section' },

            // Distance Estimator + Metric + Escape Radius — one block. Estimator
            // (compile-flagged) + Metric render as the dropdown row; runtimeGroup
            // 'metric' renders the remaining runtime metric params (Escape today,
            // plus any added later) inline directly below — no per-param entry.
            {
                type: 'compile-dropdown',
                id: 'quality',
                compileSettingsParams: ['estimator', 'distanceMetric'],
                runtimeGroup: 'metric',
                label: 'Distance Estimator',
                helpId: 'quality.estimator',
            },

            // No separator before lfo-list — every section above ends with
            // a built-in SectionDivider, so an explicit separator here would
            // double-divider.
            { type: 'widget', id: 'lfo-list' },

            // Footer reminder of the global 'H' hints toggle (shown only while
            // hints are on). Mirrors the pre-extraction FormulaPanel footer.
            { type: 'widget', id: 'hints-footer' },
        ],
    },

    // Scene — camera optics, atmosphere, water, color grading + an
    // Effects roll-up. Mirrors GMT's hand-written ScenePanel layout
    // via the manifest's `items` model (sections, group-filtered
    // feature blocks, conditional sub-blocks, collapsible). No
    // bespoke component required.
    {
        id: 'Scene',
        dock: 'right',
        order: 20,
        helpId: 'panel.scene',
        items: [
            // --- Optics: depth-of-field + projection ---
            { type: 'feature', id: 'optics', groupFilter: 'dof' },
            { type: 'feature', id: 'optics', groupFilter: 'projection' },

            // --- Navigation (advanced-only) ---
            { type: 'section', label: 'Camera & Navigation', showIf: 'advancedMode' },
            { type: 'feature', id: 'navigation', groupFilter: 'controls', showIf: 'advancedMode' },

            { type: 'separator', showIf: 'advancedMode' },

            // (The environment — Ground and Sky — lives in the light bar's
            // Environment square, not here: ENVIRONMENT_ITEMS below.)

            // --- Fog ---
            // NOT a collapsible: Distance Fog (fogIntensity) is itself a parent-slider card
            // whose children (Range / Sky Tint / Density) expand when it's on —
            // wrapping that in another section would be a redundant layer (owner).
            // (Fog Color needs no item here: it nests under Fog Tint inside the
            // card, revealed while the tint is above 0 — ADR-0097 update #4.)
            { type: 'feature', id: 'atmosphere', groupFilter: 'fog' },

            // Soft in-feature divider: Distance Fog and Physical Fog belong to the
            // same atmosphere run, so a full card end-cap between them would
            // over-separate — the fade variant just breathes.
            { type: 'separator', variant: 'fade' },

            // --- Physical Fog (compile-toggle UI; path tracing only, ADR-0152) ---
            // Renders via <CompilableFeatureSection> reading the
            // feature's panelConfig — same shape as Burning Mode. Plain
            // `type: 'feature'` showed only the runtime sliders without
            // the compile toggle, leaving the user dependent on the
            // Engine panel to compile it on.
            // Its header says so outside path tracing (labelFn; Direct compiles nothing for it).
            { type: 'compilable', id: 'volumetric',
              labelFn: (s) => ((s as { renderMode?: string }).renderMode === 'PathTracing' ? undefined : 'Physical Fog (path tracing only)') },

            // --- Water plane (only when enabled) ---
            { type: 'section', label: 'Water Plane', showIf: 'waterPlane.waterEnabled' },
            { type: 'feature', id: 'waterPlane', groupFilter: 'main',     showIf: 'waterPlane.waterEnabled' },
            { type: 'feature', id: 'waterPlane', groupFilter: 'geometry', showIf: 'waterPlane.waterEnabled' },
            { type: 'feature', id: 'waterPlane', groupFilter: 'material', showIf: 'waterPlane.waterEnabled' },
            { type: 'feature', id: 'waterPlane', groupFilter: 'waves',    showIf: 'waterPlane.waterEnabled' },

            // --- Color grading ---
            { type: 'feature', id: 'colorGrading', groupFilter: 'grading' },

            { type: 'separator' },

            // --- Effects roll-up ---
            {
                type: 'collapsible',
                label: 'Effects',
                items: [
                    { type: 'feature', id: 'postEffects', groupFilter: 'bloom' },
                    { type: 'feature', id: 'postEffects', groupFilter: 'lens' },
                    { type: 'feature', id: 'droste',      groupFilter: 'main' },
                    { type: 'feature', id: 'droste',      groupFilter: 'geometry',  showIf: 'droste.active' },
                    { type: 'feature', id: 'droste',      groupFilter: 'structure', showIf: 'droste.active' },
                    { type: 'feature', id: 'droste',      groupFilter: 'transform', showIf: 'droste.active' },
                ],
            },
        ],
    },

    // Light — advanced-only tab. The bulk of the panel (per-light tab
    // strip, active-light editor, light-gizmo toggle) lives in the
    // bespoke 'light-panel-controls' widget — that block is a tightly
    // coupled tabbed editor that doesn't decompose cleanly into
    // separate manifest items today (active-light state is shared).
    // The Shadows global section migrates out: a feature item for the
    // shadows toggle, a conditional group-filtered feature item for
    // the inner shadow params. lightSpheres feature appended at the
    // bottom via AutoFeaturePanel.
    //
    // FUTURE: the per-light tab strip could become a generic
    // <TabStrip> primitive — when a second app needs it.
    {
        id: 'Light',
        dock: 'right',
        order: 30,
        showIf: 'advancedMode',
        helpId: 'panel.light',
        items: [
            { type: 'widget', id: 'light-panel-controls' },
            { type: 'separator' },

            // Shadows — compile gate (shadowsCompile compiles the shadow
            // raymarching loop), runtime toggle (shadows hides at runtime
            // without recompile). Section renders its own divider, so no
            // explicit separator needed after it.
            {
                type: 'compilable',
                id: 'lighting',
                compileParam: 'shadowsCompile',
                runtimeToggleParam: 'shadows',
                runtimeGroup: 'shadows',
                label: 'Shadows',
                helpId: 'shadows',
            },

            // Light Spheres — single compile-flagged boolean. Compilable
            // surface so toggling goes through the CompileBar instead of
            // routing to the Engine panel.
            {
                type: 'compilable',
                id: 'lightSpheres',
                compileParam: 'lightSpheres',
                label: 'Light Spheres',
            },
        ],
    },

    // Shader — material surface + reflections + glow + emission + ambient
    // occlusion (environment moved to the Scene panel beside Fog, ADR-0097).
    // Mirrors GMT's RenderPanel layout
    // exactly: a flat sequence of group-filtered features rather than
    // the whole feature stack. The features listed here are *only*
    // used for the groups they expose to this panel — other panels
    // (Light / Scene / Quality) own the rest of each feature.
    {
        id: 'Shader',
        dock: 'right',
        order: 40,
        helpId: 'panel.render',
        items: [
            { type: 'feature', id: 'materials',   groupFilter: 'surface'   },
            // (Environment group moved to the Scene panel, beside Fog — ADR-0097 ties them.)
            { type: 'feature', id: 'atmosphere',  groupFilter: 'glow'      },
            // Color Haze: the gradient's colours in the air, beside Glow (ADR-0152).
            { type: 'compilable', id: 'colorHaze' },
            { type: 'feature', id: 'materials',   groupFilter: 'emission'  },
            // Ambient Occlusion shades Direct's environment light only (shading.ts GetAO): the path
            // tracer finds the same occlusion with its bounces and never calls it, so there it says so.
            { type: 'feature', id: 'ao',          groupFilter: 'shading',
              labelOverridesFn: (s) => ((s as { renderMode?: string }).renderMode === 'PathTracing' ? { aoIntensity: 'Ambient Occlusion (Direct only)' } : undefined) },
        ],
    },

    // Gradient — colour-map authoring: a list of the colour layers, Noise
    // and the Gradient Maps, with the picked one's settings under it. Layer 1
    // has an internal Gradient/Image-Texture switch that swaps the content.
    //
    // Rows carry a gradient strip (registered widgets) plus an "off" badge
    // when the layer does nothing. The histogram-layer marker flips the
    // histogram probe to the picked layer: there is one probe, so one
    // section at a time.
    {
        id: 'Gradient',
        dock: 'right',
        order: 50,
        helpId: 'panel.gradient',
        items: [
            {
                type: 'section-list',
                sections: [
                    {
                        id: 'layer1',
                        label: 'Layer 1',
                        headerWidget: 'gradient-preview-layer1',
                        helpId: 'panel.gradient',
                        items: [
                            { type: 'widget', id: 'coloring-histogram-layer-marker', props: { layer: 0 } },
                            { type: 'widget', id: 'texturing-source-toggle' },

                            // Gradient mode: full coloring stack.
                            { type: 'feature', id: 'coloring', groupFilter: 'layer1_top',
                              showIf: (s: any) => !s.texturing?.active },
                            { type: 'feature', id: 'coloring', groupFilter: 'layer1_grad',
                              showIf: (s: any) => !s.texturing?.active },
                            { type: 'feature', id: 'coloring', groupFilter: 'layer1_hist',
                              showIf: (s: any) => !s.texturing?.active },
                            { type: 'feature', id: 'coloring', groupFilter: 'layer1_bottom',
                              showIf: (s: any) => !s.texturing?.active },

                            // Image Texture mode: texturing groups + reduced layer1_bottom.
                            { type: 'feature', id: 'texturing', groupFilter: 'main',
                              showIf: 'texturing.active' },
                            { type: 'feature', id: 'texturing', groupFilter: 'mapping',
                              showIf: 'texturing.active' },
                            { type: 'feature', id: 'texturing', groupFilter: 'transform',
                              showIf: 'texturing.active' },
                            { type: 'feature', id: 'coloring', groupFilter: 'layer1_bottom',
                              excludeParams: ['twist', 'twistArms'],
                              showIf: 'texturing.active' },
                        ],
                    },
                    {
                        id: 'layer2',
                        label: 'Layer 2',
                        headerWidget: 'gradient-preview-layer2',
                        activePredicate: (s: any) => (s.coloring?.blendOpacity ?? 0) > 0,
                        offBadge: 'off',
                        helpId: 'panel.gradient',
                        items: [
                            { type: 'widget', id: 'coloring-histogram-layer-marker', props: { layer: 1 } },
                            { type: 'feature', id: 'coloring', groupFilter: 'layer2_top' },
                            { type: 'feature', id: 'coloring', groupFilter: 'layer2_grad' },
                            { type: 'feature', id: 'coloring', groupFilter: 'layer2_hist' },
                            // Escape radius — only relevant for layer 2 modes 6 / 8.
                            { type: 'feature', id: 'coloring', whitelistParams: ['escape'],
                              showIf: (s: any) => s.coloring?.mode2 === 6.0 || s.coloring?.mode2 === 8.0 },
                            { type: 'feature', id: 'coloring', groupFilter: 'layer2_bottom' },
                        ],
                    },
                    {
                        id: 'noise',
                        label: 'Noise',
                        activePredicate: noiseInUse,
                        offBadge: 'off',
                        helpId: 'grad.noise',
                        items: [
                            { type: 'feature', id: 'coloring', groupFilter: 'noise' },
                        ],
                    },
                    // Gradient Maps (features/gradientMaps.ts): gradient layers that drive a property of
                    // the surface. The ones in use show, and the next free one.
                    ...[1, 2, 3, 4].map(gradientMapSection),
                ],
            },

            // Geometric Orbit Trap — own compilable section so the
            // trapEnabled compile toggle goes through the CompileBar
            // instead of the Engine panel. Renamed from "Orbit Trap" so it
            // doesn't collide with the regular Orbit Trap mapping mode.
            // Pulled out of the gradient section list because its
            // sections have no compile machinery and stacking a
            // CompilableFeatureSection inside would double-header.
            {
                type: 'compilable',
                id: 'coloring',
                compileParam: 'trapEnabled',
                runtimeGroup: 'trap_geom',
                label: 'Geometric Orbit Trap',
                helpId: 'grad.orbit-trap',
            },
        ],
    },

    // Quality — render-engine selector + resolution + AA + step
    // tuning + shadow quality. The bespoke header (render-mode tabs,
    // resolution preset, internal-scale buttons) lives in the
    // 'quality-render-controls' widget; the rest is per-group / per-
    // whitelisted-param feature blocks. Mirrors GMT's QualityPanel
    // top-to-bottom order.
    {
        id: 'Quality',
        dock: 'right',
        order: 60,
        helpId: 'panel.quality',
        items: [
            // Bespoke header: render mode + PT global + resolution + AA scale
            { type: 'widget', id: 'quality-render-controls' },

            { type: 'separator' },

            // Shadows section moved to the Light panel (compilable surface).
            // The legacy `shadow_quality` groupFilter entry here matched no
            // params (group never existed in the feature def).

            // Raymarching: max steps
            { type: 'feature', id: 'quality', whitelistParams: ['maxSteps'] },

            // Step tuning. The march step is the MB3D-faithful step for every scene
            // (ADR-0092 — the legacy plain sphere step and its separate MB3D-Faithful
            // March compilable section are retired). fudgeFactor is THE step divisor;
            // mb3dDEsub is the scene-authored safety-subtraction (advanced, usually 0).
            {
                type: 'feature',
                id: 'quality',
                whitelistParams: ['fudgeFactor', 'stepJitter', 'mb3dDEsub'],
            },

            { type: 'separator' },

            // Detail + threshold. numDEeps (DE Scale) + numDESmooth (DE Smoothing) are runtime
            // params that show only when the Numerical estimator (7) is selected (their own condition).
            {
                type: 'feature',
                id: 'quality',
                whitelistParams: ['detail', 'pixelThreshold', 'overstepTolerance', 'numDEeps', 'numDESmooth'],
            },

            // Surface Refinement — compile-toggle sub-section of the quality feature
            // (override-mode CompilableFeatureSection, same shape as Burning Mode):
            // refineEnabled compiles the bisection loop in/out (recompiles); once
            // compiled, refineActive toggles it instantly and refineSteps tunes the
            // step count live (no recompile). A plain feature whitelist only shows the
            // runtime sliders without a working compile toggle. @see docs/adr/0084.
            {
                type: 'compilable',
                id: 'quality',
                compileParam: 'refineEnabled',
                runtimeToggleParam: 'refineActive',
                runtimeGroup: 'refine',
                label: 'Surface Refinement',
                helpId: 'quality.detail',
            },

            // Distance Estimator + Metric live in the Formula tab (compile-
            // dropdown section). They're algorithm/metric choices about the
            // formula, not runtime quality knobs, so the Formula tab is the
            // right home.
        ],
    },

    // Audio — the bespoke panel-audio component (AudioPanel), which contains
    // the full GMT modulation UI: dual decks with playback, spectrum canvas
    // with draggable frequency-band rules, per-rule LinkControls editor, and
    // the collapsible ModulationList of all active bindings.
    //
    // NO `showIf: 'audio.isEnabled'`. It used to hide the panel whenever audio
    // was switched off — including the toggle that switches it back on — so the
    // feature became reachable only from the menu, and switching off felt like
    // the panel had crashed. The panel carries its own engine toggle in its
    // header and reads fine while idle.
    {
        id: 'Audio',
        dock: 'left',
        order: 30,
        component: 'panel-audio',
        helpId: 'panel.audio',
    },

    // Drawing — visible only while drawing mode is on.
    {
        id: 'Drawing',
        dock: 'left',
        order: 40,
        component: 'panel-drawing',
        showIf: 'drawing.enabled',
        helpId: 'panel.drawing',
    },

    // Shader Compiler — dev-only tab, hidden unless explicitly enabled. Gated by
    // shaderCompiler.showEngineTab. Custom bespoke component (ShaderCompilerPanel)
    // instead of AutoFeaturePanel stacking — the panel has its own layout
    // (per-feature rows with ON/OFF toggles + compile-estimate row). Lives on the
    // LEFT dock (keeps the right dock tidy; it's a dev surface). The serialized
    // panel id stays short ('ShaderCompiler'); `label` is the user-facing string.
    {
        id: 'ShaderCompiler',
        label: 'Shader Compiler',
        dock: 'left',
        order: 10,
        component: 'panel-shader-compiler',
        showIf: 'shaderCompiler.showEngineTab',
        helpId: 'panel.engine',
    },

    // Feedback — opened on demand from the Help menu (openFeedback). Defaults
    // to floating so it doesn't occupy a dock tab until the user drags it into
    // a dock; isCore:false gives it a close button. No showIf — visibility is
    // driven by isOpen (floating) / explicit docking.
    {
        id: 'Feedback',
        dock: 'float',
        order: 100,
        component: 'panel-feedback',
        isCore: false,
    },

    // View Manager — saved-view library + cardinal/preset toolbar +
    // composition guides. Lives in the (hidden-by-default) left dock
    // so the right dock stays focused on authoring tabs. Opens via
    // the topbar Camera menu's "View Manager" entry; the dock surfaces
    // when activated (see Dock.tsx).
    {
        id: 'Camera Manager',
        label: 'View Camera Manager',
        dock: 'left',
        order: 20,
        component: 'panel-cameramanager',
    },
];
