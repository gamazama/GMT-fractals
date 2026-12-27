/**
 * DDFS — Data-Driven Feature System core.
 *
 * Features declare identity + params + UI + optional shader injection
 * as a plain `FeatureDefinition` literal; the engine derives state
 * slices, setters, uniform definitions, and CONFIG events.
 *
 * @assumption `featureRegistry` is a module singleton — every importer
 *   sees the same instance.
 * @assumption `register()` is HMR-safe for same-object re-register;
 *   different object with same id is dev-warn / prod-throw.
 * @assumption After `freeze()` new registrations throw in dev, warn-
 *   and-no-op in prod. Dev freeze captures the stack so a later
 *   `FeatureRegistryFrozenError` points at the import that prematurely
 *   triggered store construction.
 * @assumption Dependency cycles do NOT throw — `getAll()` logs
 *   `console.error` and falls back to registration order.
 * @assumption `validateComponentRefs` is opt-in (not called from
 *   `freeze()` — component registry is populated later). Soft-warns;
 *   never throws.
 */

import { RenderVariant } from './ShaderBuilder';
import type { ShaderConfig } from './ShaderConfig';
import * as THREE from 'three';
// `import type` is load-bearing, not style: UniformSchema imports
// `featureRegistry` from this module and calls `registerFeatures()` at its top
// level. A value-syntax import would make that cycle live and hit
// `featureRegistry` in TDZ. See the import-side-effect @invariant on
// engine/UniformSchema.ts.
import type { UniformDefinition } from './UniformSchema';
import type { RotationDescriptor } from './rotationDescriptor';

export type ParamType = 'float' | 'int' | 'vec2' | 'vec3' | 'vec4' | 'color' | 'boolean' | 'gradient' | 'image' | 'complex';
/**
 * Slider display curve for a numeric param.
 *
 * Load-bearing beyond the widget: modulation composes its offset in DISPLAY
 * space for any non-linear scale, so that a fixed Gain moves the param by a
 * fixed fraction of its slider travel no matter where the base sits. A param
 * that declares the wrong scale here will modulate with the wrong feel.
 * @see engine/features/modulation/paramMapping.ts
 *
 * - `linear` — no curve (also the default when omitted).
 * - `log`    — decades across the track; each drag is a RATIO. For ranges
 *              spanning orders of magnitude whose min is a real value.
 * - `log1p`  — log-feel over `[0, max]` that reaches an exact 0 with no
 *              reserved band (intensities, ranges/falloffs).
 * - `square` — pow-2 display: fine control near min.
 * - `cube`   — pow-3: stronger version of the same (Iterations).
 * - `root`   — pow-0.5: the inverse feel, fine control near max.
 * - `pi`     — a UNIT relabel (value / π), not a curve. Linear, so it needs
 *              no modulation compensation.
 */
export type ScaleType = 'linear' | 'log' | 'log1p' | 'square' | 'cube' | 'root' | 'pi';

export interface ParamCondition {
    param?: string;
    gt?: number;
    lt?: number;
    eq?: string | number | boolean;
    neq?: string | number | boolean;
    bool?: boolean;
    or?: ParamCondition[];
    and?: ParamCondition[];
}

export interface ParamOption {
    label: string;
    value: string | number | boolean;
    estCompileMs?: number; // Estimated compile time contribution when this option is selected
    /** Per-option hint shown below the dropdown when this option is the
     *  current selection. Lets dropdowns swap hint text contextually
     *  rather than carrying one all-encompassing description on the
     *  param. AutoFeaturePanel renders a small caption row off this. */
    hint?: string;
    /** Optional predicate evaluated against the global engine store. When
     *  it returns true, AutoFeaturePanel renders this option as `<option disabled>`
     *  in the dropdown — selectable in the list but visibly grayed out and
     *  rejected by the browser. Used to gate options on formula capabilities
     *  (e.g. estimator=Cutting Plane requires the formula to declare the
     *  'estimator:cutting-plane' capability token). */
    disabledIf?: (state: any) => boolean;
}

export interface TextureConfig {
    mapping?: THREE.Mapping;
    wrapS?: THREE.Wrapping;
    wrapT?: THREE.Wrapping;
    minFilter?: THREE.MinificationTextureFilter;
    magFilter?: THREE.MagnificationTextureFilter;
    generateMipmaps?: boolean;
}

export interface CustomUIConfig {
    componentId: string;
    group?: string;
    props?: Record<string, any>;
    condition?: ParamCondition | ParamCondition[];
    parentId?: string;
    /** Where the item renders relative to the feature's params. Default
     *  'bottom' (after all param widgets — the historical behaviour).
     *  'top' lifts it above the params, for controls that read as the
     *  panel's primary input (e.g. the Picker's Source toggles). */
    placement?: 'top' | 'bottom';
}

export interface ParamConfig {
    type: ParamType;
    default: any;
    label: string;
    shortId?: string;
    uniform?: string;
    /** The uniform's GLSL declaration is left to the feature's `inject()` (`builder.addUniform`),
     *  so only the programs that read it declare it; its backing and value flow as for any
     *  `uniform` param. For a uniform read only behind a compile gate, whose gate-off programs
     *  must stay byte-identical (`UniformDefinition.backingOnly`). */
    uniformBackingOnly?: boolean;
    min?: number;
    max?: number;
    step?: number;
    group?: string;
    /** One-line hint copy. Rendered under the param row when the
     *  global `showHints` toggle is on (engine reads from store). Keep
     *  this short — for depth, point at a help topic via `helpId`. */
    description?: string;
    /** Help topic id this param links to. Emitted on the row as
     *  `data-help-id` so the right-click contextual menu can pick it
     *  up via the DOM walk; also drives the `?` button rendered
     *  alongside the description (clicking it calls `openHelp`). */
    helpId?: string;
    hidden?: boolean;
    /** Changing this param at runtime must NOT clear the path-trace accumulation
     *  buffer. Set for params that don't alter the converged image: post-process
     *  / compositing (bloom, colour-grade, droste UV-remap), pure UI/editor state
     *  that never renders, device perf prefs, and compile-gated switches (whose
     *  recompile already resets, so a second reset would be redundant). Flows to
     *  `FractalEngine.setUniform` via the UNIFORM event so the buffer survives.
     *  NOTE: this is the *accumulation* axis only — whether a bulk apply/reset may
     *  overwrite the param is the separate `preserveOnApply` axis (see
     *  applyPartialPreset). @see docs/adr/0078-noreset-axis-split.md */
    noAccumReset?: boolean;
    /** User/device-local preference, NOT scene content. Persisted live state
     *  (e.g. via localStorage / device prefs) — a loaded scene or formula
     *  switch must NEVER overwrite it. `applyPresetState` keeps the live value
     *  for these params instead of taking the file's value (or the default).
     *  Use for things like adaptive resolution and hardware precision that
     *  belong to the machine the user is on, not the artwork. */
    userScoped?: boolean;
    /** Bulk slice-apply operations (per-feature Reset button, New-Scene shading
     *  copy, look-only Load) must NOT overwrite this param — it holds authored
     *  *content* (the light rig, drawn shapes, modulation rules) or session/UI
     *  state (open panels, webcam overlay layout, audio-engine config), not a
     *  "look" setting. `applyPartialPreset` skips a param when
     *  `userScoped || preserveOnApply`. This is the bulk-copy axis, orthogonal to
     *  `noAccumReset` (accumulation) — many params carry both for unrelated
     *  reasons. @see docs/adr/0078-noreset-axis-split.md */
    preserveOnApply?: boolean;
    confirmation?: string;      
    isAdvanced?: boolean;       
    isCollapsible?: boolean;    
    ui?: 'slider' | 'knob' | 'numeric' | 'checkbox'; 
    scale?: ScaleType;
    format?: (value: number) => string;
    options?: ParamOption[];
    layout?: 'full' | 'half' | 'embedded';
    parentId?: string;
    condition?: ParamCondition | ParamCondition[];
    composeFrom?: string[];
    textureSettings?: TextureConfig;
    /** Vector input interaction mode (e.g. 'angle') */
    mode?: string;
    /** Whether vector components can be linked */
    linkable?: boolean;
    /** Explicit rotation semantics (kind / units / Euler order) for rotation-
     *  valued params. Absent → derived from `mode` via resolveRotation()
     *  (legacy modes store radians). Drives the vector widgets' unit handling
     *  and the canvas rotation gizmo. @see engine/rotationDescriptor.ts */
    rotation?: RotationDescriptor;
    
    // Links to other parameters (e.g., an image param linking to its color profile param)
    linkedParams?: {
        colorSpace?: string;
    };

    // Reference to another parameter whose value should be used as this param's max
    dynamicMaxRef?: string;

    /** Render this float param and the named partner param as ONE dual-thumb
     *  RangeSlider row (this param = the range MIN, the partner = the MAX).
     *  The partner's own row is suppressed; the row's visibility follows THIS
     *  param's parentId/condition. Both params keep their identity — animation,
     *  undo, presets and uniforms are untouched (the row writes each key
     *  through the normal setter). Float params only. */
    rangePairWith?: string;
    /** Header label for the combined RangeSlider row (defaults to this param's
     *  label). The individual param labels still name the two thumbs/inputs. */
    rangeLabel?: string;

    /** Dynamic config overrides computed from slice state. Returned fields merge over static config.
     *  Use for params whose label, range, mode, etc. change based on other state (e.g. interlace
     *  params that mirror the selected secondary formula's parameter definitions). */
    dynamicConfig?: (sliceState: any) => Partial<Pick<ParamConfig,
        'label' | 'min' | 'max' | 'step' | 'mode' | 'scale' | 'linkable' | 'options' | 'description'
    >> | undefined;

    /** The param's name where it stands without its panel section: the modulation target list and its timeline
     *  track. For labels a feature repeats ('Phase' in every layer). Default: `label`. */
    trackLabel?: string;

    /** Dynamic visibility computed from slice state. Return false to hide. Checked after `condition`. */
    dynamicVisible?: (sliceState: any) => boolean;

    /**
     * Called inside the standard setter when this param's value changes.
     * Returns additional state updates to merge alongside the primary change.
     * Runs before CONFIG event emission, so extra updates are included in the same compile trigger.
     */
    onSet?: (newValue: any, currentSliceState: any) => Record<string, any>;

    // 'uniform' (Default): Updates a GLSL uniform (Instant)
    // 'compile': Triggers a shader rebuild (Slow)
    onUpdate?: 'uniform' | 'compile';

    /** With `onUpdate: 'compile'`: a panel applies the user's pick at once, and the program rebuilds behind
     *  the picture. Without it AutoFeaturePanel queues the change in the Shader Compiler panel instead, for
     *  switches worth collecting before one long compile. For a choice whose values mostly compile nothing. */
    compilesAtOnce?: boolean;

    // Estimated compile time contribution in ms when this param is enabled/active.
    // For boolean params: cost when true. For dropdowns: use ParamOption.estCompileMs instead.
    estCompileMs?: number;
}

/**
 * Feature-level tab metadata. Panels themselves — dock placement, order,
 * default-active state, composition, visibility — are declared by the
 * app's PanelManifest (see engine/PanelManifest.ts). This struct remains
 * only for feature-internal introspection: the display label and icon
 * that a panel might show above the feature's params. Dock / ordering /
 * grouping fields from the pre-manifest era have been removed.
 */
export interface FeatureTabConfig {
    label: string;
    iconId?: string;
    /** Optional UI-guard predicate gating whether the feature's
     *  AutoFeaturePanel should render at all (e.g. hide a whole feature
     *  behind a toggle param). Per-param visibility stays on param
     *  entries; this is for feature-wide hiding. */
    condition?: ParamCondition | ParamCondition[];
}

export interface FeatureViewportConfig {
    componentId: string;
    renderOrder?: number;
    type?: 'scene' | 'dom'; 
}

export interface FeatureMenuConfig {
    label: string;
    toggleParam: string; 
    condition?: ParamCondition | ParamCondition[];
    advancedOnly?: boolean; 
}

export interface FeatureMenuItem {
    label: string;
    toggleParam: string; 
    icon?: string; 
    advancedOnly?: boolean;
}

export interface FeatureInteractionConfig {
    blockCamera?: boolean; 
    activeParam?: string;  
}

export interface FeatureEngineConfig {
    toggleParam: string;      
    mode: 'compile' | 'runtime'; 
    label: string;            
    description?: string;     
    groupFilter?: string;     
}


export interface GroupConfig {
    label: string;
    collapsible?: boolean;
    /** Optional one-line hint shown above the group's params when
     *  `showHints` is on. */
    description?: string;
    /** Help topic id for the group as a whole. Emitted as
     *  `data-help-id` on the group's wrapper div so right-clicking
     *  anywhere in the group surfaces it. */
    helpId?: string;
}

export interface FeatureDefinition {
    // --- Identity ---
    id: string;
    shortId?: string;  // Compact alias used in URL state encoding
    name: string;
    category: string;

    // --- State & Parameters ---
    // params: auto-generates Zustand state slice, UI controls, and GLSL uniforms
    params: Record<string, ParamConfig>;
    // groups: optional metadata for UI groups (collapsible sections, labels)
    groups?: Record<string, GroupConfig>;
    state?: any;       // Extra state not covered by params (e.g. arrays, complex objects)
    actions?: Record<string, (state: any, payload: any) => Partial<any>>;
    /**
     * Params removed from `params` whose share-link aliases still DECODE: old key -> the shortId
     * it had. A link made before the removal carries the value under that alias; `getDictionary`
     * maps it back to the old key, so a load migration (engine/migrations.ts) can read and convert
     * it (an unknown alias would pass through as itself and be dropped unseen). The alias stays
     * claimed in the collision check, so no later param can reuse it and change what an old link
     * means. Never encoded: no live slice holds the old key.
     */
    retiredParams?: Record<string, string>;

    /**
     * Opt-in seam for features whose slice can hold LIVE SESSION state —
     * performance equipment rather than scene content (the audio-modulation
     * rig is the motivating case: input source, links, envelopes).
     *
     * Return `true` when the slice currently holds such state. While it does,
     * `applyPresetState` leaves the whole slice ALONE on a scene load / formula
     * switch instead of overwriting it from the file (or resetting it to
     * `ParamConfig.default` when the file omits the feature entirely).
     *
     * @assumption Must be FALSE when the rig is idle. That is what keeps a boot
     *   / share-link load working: on a fresh session the slice is at its
     *   defaults, the predicate reads false, and the file's saved rig hydrates
     *   normally. An unconditional `() => true` would make scene-borne session
     *   state permanently unloadable.
     *
     * Distinct from the two existing axes: `userScoped` is per-PARAM and
     * unconditional (device prefs), `preserveOnApply` is the bulk-copy axis
     * read only by `applyPartialPreset`. This one is per-FEATURE, conditional,
     * and read only by full preset application. @see docs/adr/0078-noreset-axis-split.md
     */
    holdsLiveSession?: (
        live: Record<string, any>,
        store: Record<string, any>,
    ) => boolean;

    /**
     * Return `true` when the slice says nothing a scene needs: it is then left out of saves and share
     * links, which carry every other slice in full. It must be what a load of a scene without it gives
     * (every param at its default counts for nothing), as `applyPresetState` resets an absent slice.
     */
    omitFromPreset?: (slice: Record<string, any>) => boolean;

    // --- UI Configuration ---
    tabConfig?: FeatureTabConfig;           // Registers a panel tab for this feature
    viewportConfig?: FeatureViewportConfig; // Registers a viewport overlay component
    menuConfig?: FeatureMenuConfig;         // Adds a top-level on/off toggle in the system menu
    menuItems?: FeatureMenuItem[];          // Adds sub-items to the system menu
    interactionConfig?: FeatureInteractionConfig;
    customUI?: CustomUIConfig[];            // Inserts a named React component into the auto-generated panel

    // --- Compilable Section UI ---
    // panelConfig: describes how to render this feature as a compilable section with compile/runtime split.
    // Used by CompilableFeatureSection component. If absent, feature uses default AutoFeaturePanel rendering.
    panelConfig?: CompilablePanelConfig;

    // --- Engine Integration ---
    // engineConfig: declares a master enable/disable toggle for ShaderFactory to conditionally skip injection.
    // mode 'compile' = toggling triggers a full shader rebuild; 'runtime' = handled in-shader via uniforms.
    engineConfig?: FeatureEngineConfig;

    // extraUniforms: complex uniforms (arrays, structs) that aren't 1:1 with a param entry
    extraUniforms?: UniformDefinition[];

    // --- Dependencies ---
    // dependsOn: feature IDs that must be registered (and injected) before this feature.
    // Used for satellite features that rely on uniforms/functions from another feature.
    // The registry enforces this order via topological sort in getAll().
    dependsOn?: string[];

    // --- Compatibility requirements (capability protocol) ---
    // Read by `evaluateCompat()` to decide if this feature is enabled given the
    // current primary/secondary formula. Token strings are app-defined; GMT uses
    // the closed `Capability` union in engine-gmt/types/capabilities.ts. Apps
    // declaring requires here should use `[...] satisfies Capability[]` for
    // type safety at the declaration site.
    //   - primary:   ALL tokens must be in primary.capabilities
    //   - secondary: ALL tokens must be in secondary.capabilities (when secondary set)
    //   - pair:      each token must be in primary OR secondary capabilities
    //   - rejects:   feature is disabled if any matching token IS present
    requires?: {
        primary?: string[];
        secondary?: string[];
        pair?: string[];
        rejects?: { primary?: string[]; secondary?: string[] };
    };

    // --- Shader Injection ---
    // inject(): injects GLSL into the RAYMARCHING shader (main render pass).
    // Consumed by engine/ShaderFactory.ts. Use for SDFs, lighting, material effects.
    //
    // The `builder` parameter is typed as `any` because different renderers
    // subclass ShaderBuilder with additional methods (GMT's version has
    // addPostDEFunction/setFormula/setRotation/…; fractal-toy uses the base
    // primitives only). Typing this as the base `ShaderBuilder` would make
    // GMT's feature definitions contravariant-incompatible with the shared
    // registry. Tool-specific features type the parameter themselves.
    inject?: (builder: any, config: ShaderConfig, variant: RenderVariant) => void;

    // postShader: injects GLSL into the POST-PROCESS shader (screen-space pass after raymarching).
    // Consumed by shaders/chunks/post_process.ts. Use for UV warps, color corrections, overlays.
    // `main` and `mainUV` run in the host's main() and see `map`, `uResolution`, `sampleUV`, `col` and
    // `pictureAt(uv, from, count)`: the picture at a point, smoothed as the host smooths it.
    postShader?: {
        uniforms?: string;
        functions?: string;
        main?: string;    // Color-space modification (runs before tone mapping)
        mainUV?: string;  // UV modification (runs before texture sample)
    };


}

/** Configuration for rendering a feature as a <CompilableFeatureSection>.
 *  Mirrored across three sites: FeatureDefinition.panelConfig (canonical
 *  per-feature config), PanelItem 'compilable' variant override fields
 *  (lets one feature appear as multiple compilable sections), and
 *  CompilableFeatureSection props (final resolved values).
 *
 *  Pattern: boolean compile gate + optional compile-settings expand + optional
 *  runtime body. Use when there is a meaningful "off / on" compile flag the
 *  user toggles, with or without further sub-params. Examples: Hybrid Box,
 *  Burning Mode, Local Rotation, Formula Interlace, Volumetric, Shadows. */
export interface CompilablePanelConfig {
    compileParam: string;
    runtimeToggleParam?: string;
    compileSettingsParams?: string[];
    runtimeGroup?: string;
    runtimeExcludeParams?: string[];
    label?: string;
    /** Spinner message. Defaults to `Compiling ${label}...` when label is set,
     *  otherwise "Compiling Shader...". */
    compileMessage?: string;
    helpId?: string;
    /** Section-level capability requirements, overrides feature-level `requires`.
     *  Use when one feature exposes multiple sections with independent compat —
     *  e.g. Geometry has Hybrid Box (rejects self-contained) AND Local Rotation
     *  (compatible everywhere). Feature-level requires would gray everything;
     *  section-level lets each compilable surface declare its own reject set.
     *  Same schema as FeatureDefinition.requires. */
    requires?: {
        primary?: string[];
        secondary?: string[];
        pair?: string[];
        rejects?: { primary?: string[]; secondary?: string[] };
    };
}

/** Configuration for rendering a feature as a <CompileDropdownSection>.
 *  Pattern: one or more compile-flagged dropdowns/options with NO boolean
 *  gate — the feature is "always on" in compile terms, the user picks an
 *  algorithm or variant. Apply via an explicit Compile button when the
 *  user changes a setting. Example: Distance Estimator (estimator + metric).
 *
 *  Distinct from CompilablePanelConfig because there is no on/off gate;
 *  the section is always present. */
export interface CompileDropdownPanelConfig {
    /** Compile-flagged params displayed in the section body. Each one
     *  generates a row; a single param renders compactly. */
    compileSettingsParams: string[];
    /** Optional runtime params shown alongside the dropdown(s). */
    runtimeGroup?: string;
    runtimeExcludeParams?: string[];
    label?: string;
    compileMessage?: string;
    helpId?: string;
}

/** Configuration for rendering a feature as a <RuntimeSection>.
 *  Pattern: pure runtime collapsible — toggle hides the body, no compile
 *  mechanics whatsoever. Used for features whose effect is gated by a
 *  runtime uniform (not a shader rebuild). Example: Julia / Offset. */
export interface RuntimePanelConfig {
    /** Boolean runtime param controlling the section's on/off state.
     *  When off, the body is hidden. When omitted, the section is
     *  always open (no toggle in the header). */
    runtimeToggleParam?: string;
    /** Restrict body params to this DDFS group. */
    runtimeGroup?: string;
    runtimeExcludeParams?: string[];
    label?: string;
    helpId?: string;
}

/**
 * Thrown when `featureRegistry.register()` is called after the registry was
 * frozen (i.e. after `createEngineStore` ran). See
 * docs/history/engine/02_Feature_Registry.md.
 * Thrown in dev; downgraded to a console warning in prod to avoid crashing
 * shipped apps on a late-arriving plugin.
 *
 * In dev the message also includes the stack from the first `freeze()` call
 * — that's the code path that triggered the premature store construction,
 * which is usually the real bug (the late-registering feature is innocent).
 */
export class FeatureRegistryFrozenError extends Error {
    constructor(featureId: string, freezeStack?: string) {
        const diagnosis = freezeStack
            ? `\n\nThe registry was frozen by this call chain (first import that touched useEngineStore):\n${freezeStack}\n\n` +
              `Fix: move the offending import AFTER all feature registrations in your app entry, ` +
              `or change the offending module to defer the store reference to call time ` +
              `(read globalThis.__store inside a handler instead of importing at module scope).`
            : '';
        super(
            `Feature "${featureId}" registered after featureRegistry was frozen. ` +
            `All features must register BEFORE createEngineStore runs (i.e. before any ` +
            `module that touches useEngineStore / useEngineStore is imported). See ` +
            `docs/history/engine/03_Plugin_Contract.md § boot-timeline.` +
            diagnosis
        );
        this.name = 'FeatureRegistryFrozenError';
    }
}

/**
 * Thrown when two different feature definitions share an id. Always thrown
 * in prod (data-loss risk — silent overwrite would lose the first feature's
 * state). In dev, HMR re-registration of the SAME def object is a no-op,
 * and re-registration with a DIFFERENT def object is allowed with a warning
 * (Vite HMR creates new def objects across reloads).
 */
export class DuplicateFeatureError extends Error {
    constructor(featureId: string) {
        super(
            `Duplicate feature id: "${featureId}". Feature ids must be unique — ` +
            `second registration rejected to prevent silent overwrite of the first ` +
            `feature's state slice.`
        );
        this.name = 'DuplicateFeatureError';
    }
}

class FeatureRegistry {
    private features = new Map<string, FeatureDefinition>();
    private sortedCache: FeatureDefinition[] | null = null;
    /** Memoised `getDictionary()` result; invalidated wherever `features`
     *  is mutated (both `features.set` sites in `register()`). */
    private dictCache: any = null;
    private frozen = false;
    /** Captured at freeze() time in dev so FeatureRegistryFrozenError can
     *  point at the module that prematurely triggered store construction
     *  (usually a stray `import { useEngineStore }` in a plugin's
     *  top-level import graph). Stays null in prod — capturing the stack
     *  would cost a throw on every boot. */
    private freezeStack: string | null = null;

    public register(def: FeatureDefinition) {
        const existing = this.features.get(def.id);

        if (existing) {
            // Same def object — HMR or accidental double-import. No-op.
            if (existing === def) return;

            // Different def with same id.
            if (import.meta.env.DEV) {
                // Dev: assume HMR; replace with a loud warning so real conflicts
                // are still obvious in the console.
                console.warn(
                    `[FeatureRegistry] Replacing definition for "${def.id}". ` +
                    `If this is not HMR, it is a duplicate-id bug — see ` +
                    `docs/history/engine/02_Feature_Registry.md.`
                );
                this.features.set(def.id, def);
                this.sortedCache = null;
                this.dictCache = null;
                return;
            }
            // Prod: hard fail. Production has no HMR, so this is always a real conflict.
            throw new DuplicateFeatureError(def.id);
        }

        // New feature. Reject if registry was frozen.
        if (this.frozen) {
            const err = new FeatureRegistryFrozenError(def.id, this.freezeStack ?? undefined);
            if (import.meta.env.DEV) throw err;
            console.warn(`[FeatureRegistry] ${err.message}`);
            return;
        }

        // Validate dependencies exist (if any registered so far are referenced)
        if (def.dependsOn) {
            for (const dep of def.dependsOn) {
                if (!this.features.has(dep)) {
                    console.warn(`[FeatureRegistry] "${def.id}" depends on "${dep}" which is not yet registered. Ensure registration order is correct.`);
                }
            }
        }
        this.features.set(def.id, def);
        this.sortedCache = null; // Invalidate cache
        this.dictCache = null;
    }

    /** Freeze the registry. Subsequent `register()` calls for NEW ids throw
     *  in dev and no-op (with warning) in prod. Called by the store during
     *  construction to lock the feature set before state slices are built.
     *
     *  In dev we capture the call stack so a later `FeatureRegistryFrozenError`
     *  can show "who froze the registry" — usually a plugin that top-level-
     *  imported `useEngineStore`, which is the actual bug. */
    public freeze() {
        if (this.frozen) return;
        this.frozen = true;
        if (typeof import.meta !== 'undefined' && import.meta.env?.DEV) {
            const stack = new Error('freeze trace').stack ?? '';
            // Drop the first line ("Error: freeze trace") and keep ~10 frames.
            this.freezeStack = stack.split('\n').slice(1, 11).join('\n');
        }
    }

    public isFrozen() {
        return this.frozen;
    }

    public get(id: string) { return this.features.get(id); }

    /** Returns all features in dependency-safe order (topological sort).
     *  Features without dependencies maintain their registration order.
     *  On dependency cycle: logs `[FeatureRegistry] Dependency cycle detected...` to console.error
     *  and falls back to registration order to avoid breaking the app. Does NOT throw. */
    public getAll() {
        if (this.sortedCache) return this.sortedCache;
        this.sortedCache = this.topologicalSort();
        return this.sortedCache;
    }
    
    public getViewportOverlays() {
        return Array.from(this.features.values())
            .filter(f => f.viewportConfig)
            .map(f => ({ id: f.id, ...f.viewportConfig! }));
    }
    
    public getMenuFeatures() {
        return Array.from(this.features.values())
            .filter(f => f.menuConfig)
            .map(f => ({ id: f.id, ...f.menuConfig! }));
    }

    public getExtraMenuItems() {
        const items: (FeatureMenuItem & { featureId: string })[] = [];
        this.features.forEach(f => {
            if (f.menuItems) {
                f.menuItems.forEach(item => items.push({ ...item, featureId: f.id }));
            }
        });
        return items;
    }
    
    public getEngineFeatures() {
        return Array.from(this.features.values())
            .filter(f => !!f.engineConfig);
    }

    /**
     * @assumption Per-feature dictionary entries are keyed by `shortId` ONLY.
     *   Params without `shortId` are absent from preset aliases and travel
     *   under their own name.
     * @invariant Wire keys must be UNIQUE — feature aliases (`shortId || id`)
     *   globally, and within one feature every param's wire key
     *   (`shortId || name`). `UrlStateEncoder.applyDictionary` writes
     *   `result[alias] = value` on encode and builds a single
     *   `alias -> longKey` reverse map on decode, so a collision silently
     *   drops one side's entire state from every share link. ENFORCED here:
     *   throw in DEV, `console.warn` once in prod (a prod throw would take
     *   every share link down; the warn keeps the pre-detector behaviour plus
     *   a signal — `utils/Sharing.ts` catches and returns '' on a throw, so
     *   nothing else would be lost, but nothing would be shared either).
     *   Checked against the WIRE key, not the shortId alone: a shortId equal
     *   to the name of an un-aliased sibling collides just the same, because
     *   un-aliased params pass through the encoder verbatim.
     *   — proven by: npm run test:share-dictionary ("dictionary has no alias
     *   collisions" and "every root key and every feature slice round-tripped
     *   value-for-value"). Until 2026-09-02 this cited a droste parity check
     *   in `smoke:share-link` that never existed — that smoke samples three
     *   params, none of them droste.
     * @invariant The result is MEMOISED and deep-frozen. The cache is
     *   invalidated wherever `register()` mutates `features` (same sites as
     *   `sortedCache`), not on `freeze()`: node harnesses never construct a
     *   store, and dev HMR replaces a def after freeze. `utils/Sharing.ts`
     *   calls this on every share encode/decode, so without the cache the
     *   collision walk would run per share. Frozen so a caller cannot poison
     *   the shared object (`UrlStateEncoder` keys its own reverse-map cache on
     *   its identity).
     *   — proven by: npm run test:share-dictionary ("getDictionary() is
     *   memoised" and "the memoised dictionary is frozen").
     *
     *   History, because the failure mode is worth remembering: two collisions
     *   shipped undetected. `drawing` and `droste` both claimed feature
     *   `shortId: 'dr'`, so ALL droste state was dropped from every share link;
     *   and inside `materials`, `emissionMode` and `envMapColorSpace` both
     *   claimed param `shortId: 'ec'`, dropping the latter. Neither produced any
     *   error — they were found on 2026-07-27 by round-tripping a live preset
     *   and noticing droste came back `{}`. The losing side was renamed in each
     *   case ('ds' and 'ev'), so links generated before the fix still decode
     *   exactly as they did and merely gain the missing values.
     */
    public getDictionary() {
        if (this.dictCache) return this.dictCache;

        const dict: any = {
            'formula': 'f',
            'cameraPos': 'cp', // Preset-format-only; absorbed into sceneOffset on load
            'cameraRot': 'cr',
            'sceneOffset': 'so',
            'targetDistance': 'td',
            'animations': 'an',
            'sequence': 'sq',
            'features': {
                _alias: 'p',
                children: {}
            }
        };

        // Collision detection. Aliases are a wire format: two features sharing a
        // shortId, or two params sharing one wire key inside the same feature,
        // silently collapse onto a single dictionary entry and the loser's state
        // vanishes from every share link — a failure that surfaces as a user
        // reporting a lost scene, months later, with no error anywhere. Both
        // cases had actually shipped (droste/drawing on 'dr'; materials
        // emissionMode and envMapColorSpace on 'ec'). All problems are gathered
        // first so one report names every clash, not just the first.
        const problems: string[] = [];
        const seenFeatureAliases = new Map<string, string>();

        this.features.forEach(feat => {
            const featAlias = feat.shortId || feat.id;
            const clash = seenFeatureAliases.get(featAlias);
            if (clash) {
                problems.push(
                    `duplicate share-link alias '${featAlias}': features '${clash}' and '${feat.id}' ` +
                    `both claim it. Feature shortIds are global keys in the share-link dictionary, ` +
                    `so one silently overwrites the other and its state is dropped from every ` +
                    `generated link. Give one of them a free shortId.`,
                );
            }
            seenFeatureAliases.set(featAlias, feat.id);

            const paramMap: any = {};
            // Keyed by the key a param actually occupies on the wire: its shortId
            // when it has one, its own name otherwise (un-aliased params are not
            // in the dictionary and pass through verbatim). Comparing shortIds
            // against shortIds alone misses a shortId equal to an un-aliased
            // sibling's name, which collides just the same.
            const seenWireKeys = new Map<string, string>();

            Object.entries(feat.params).forEach(([key, config]) => {
                const wireKey = config.shortId || key;
                const pClash = seenWireKeys.get(wireKey);
                if (pClash) {
                    problems.push(
                        `duplicate share-link wire key '${wireKey}' within feature '${feat.id}': ` +
                        `params '${pClash}' and '${key}' both occupy it, so one is dropped from ` +
                        `every share link. Param shortIds need only be unique within their own ` +
                        `feature (and must not equal a sibling's name) — pick another free one.`,
                    );
                }
                seenWireKeys.set(wireKey, key);
                if (config.shortId) paramMap[key] = config.shortId;
            });
            // Retired params decode under their old alias (FeatureDefinition.retiredParams).
            Object.entries(feat.retiredParams ?? {}).forEach(([key, alias]) => {
                const pClash = seenWireKeys.get(alias) ?? (key in feat.params ? key : undefined);
                if (pClash) {
                    problems.push(
                        `retired param '${key}' of feature '${feat.id}' keeps share-link alias '${alias}', ` +
                        `which '${pClash}' also occupies (or '${key}' is a live param again): old links ` +
                        `would decode into the wrong param. Give the live param another shortId.`,
                    );
                }
                seenWireKeys.set(alias, key);
                paramMap[key] = alias;
            });

            dict.features.children[feat.id] = {
                _alias: featAlias,
                children: paramMap
            };
        });

        if (problems.length) {
            const message = `[FeatureSystem] share-link dictionary is not collision-free:\n  - ${problems.join('\n  - ')}`;
            if (typeof import.meta !== 'undefined' && import.meta.env?.DEV) throw new Error(message);
            // Prod: once — the result is memoised below, so this block does not
            // run again until a registration invalidates the cache.
            console.warn(message);
        }

        const deepFreeze = (o: any): any => {
            if (o && typeof o === 'object' && !Object.isFrozen(o)) {
                Object.freeze(o);
                Object.values(o).forEach(deepFreeze);
            }
            return o;
        };
        this.dictCache = deepFreeze(dict);
        return this.dictCache;
    }

    /**
     * @assumption GLSL type normalisation: `color` → `vec3`, `boolean` →
     *   `float` (1.0/0.0), `image`/`gradient` → `sampler2D` with null
     *   default. `extraUniforms` are appended unchanged.
     */
    public getUniformDefinitions() {
        const defs: UniformDefinition[] = [];
        this.features.forEach(feat => {
            // 1. Param-linked Uniforms
            Object.values(feat.params).forEach(param => {
                if (param.uniform) {
                    let type: any = param.type;
                    let val = param.default;
                    if (type === 'color') type = 'vec3';
                    if (type === 'boolean') {
                        type = 'float';
                        val = val ? 1.0 : 0.0; // Convert boolean default to float
                    }
                    if (type === 'image' || type === 'gradient') {
                        type = 'sampler2D';
                        val = null; 
                    }
                    defs.push({ name: param.uniform, type: type, default: val, ...(param.uniformBackingOnly ? { backingOnly: true } : {}) });
                }
            });

            // 2. Extra Uniforms
            if (feat.extraUniforms) {
                defs.push(...feat.extraUniforms);
            }
        });
        return defs;
    }

    /** Stable topological sort — respects registration order except where
     *  dependsOn requires reordering. Features without dependencies keep
     *  their relative registration position. */
    private topologicalSort(): FeatureDefinition[] {
        const all = Array.from(this.features.values());
        const idToIndex = new Map<string, number>();
        all.forEach((f, i) => idToIndex.set(f.id, i));

        // Build adjacency: for each feature, which features must come before it
        const inDegree = new Map<string, number>();
        const dependents = new Map<string, string[]>(); // dep -> features that depend on it

        for (const f of all) {
            inDegree.set(f.id, 0);
            if (!dependents.has(f.id)) dependents.set(f.id, []);
        }

        for (const f of all) {
            if (f.dependsOn) {
                for (const dep of f.dependsOn) {
                    if (!this.features.has(dep)) continue; // Skip unknown deps (warned at register)
                    inDegree.set(f.id, (inDegree.get(f.id) || 0) + 1);
                    dependents.get(dep)!.push(f.id);
                }
            }
        }

        // Kahn's algorithm with stable ordering (prefer registration order)
        const queue: string[] = [];
        for (const f of all) {
            if (inDegree.get(f.id) === 0) queue.push(f.id);
        }

        const sorted: FeatureDefinition[] = [];
        while (queue.length > 0) {
            // Pick the feature with the lowest registration index (stable sort)
            queue.sort((a, b) => (idToIndex.get(a) || 0) - (idToIndex.get(b) || 0));
            const id = queue.shift()!;
            sorted.push(this.features.get(id)!);

            for (const depId of (dependents.get(id) || [])) {
                const deg = (inDegree.get(depId) || 1) - 1;
                inDegree.set(depId, deg);
                if (deg === 0) queue.push(depId);
            }
        }

        if (sorted.length !== all.length) {
            const missing = all.filter(f => !sorted.includes(f)).map(f => f.id);
            console.error(`[FeatureRegistry] Dependency cycle detected involving: ${missing.join(', ')}`);
            // Fallback: return registration order to avoid breaking the app
            return all;
        }

        return sorted;
    }
}

export const featureRegistry = new FeatureRegistry();

/**
 * Dev-mode validator: walks every registered feature and checks that
 * every `componentId` it references resolves in the supplied component
 * registry. Catches typos and missing registrations at boot instead of
 * "blank panel + silent fallback" at first render.
 *
 * NOT called from `freeze()` because the feature registry is frozen
 * during store construction, before app-side `registerUI()` /
 * `registerGmtUi()` have populated the component registry. Apps call
 * this after their UI registration phase finishes (see app-gmt/main.tsx).
 *
 * Returns the list of missing ids (empty when all resolve). In dev,
 * also logs each miss with the feature id that referenced it. Apps
 * may choose to throw on a non-empty result for a hard failure.
 */
export const validateComponentRefs = (
    componentRegistry: { has(id: string): boolean },
): { featureId: string; componentId: string; site: string }[] => {
    const missing: { featureId: string; componentId: string; site: string }[] = [];
    for (const f of featureRegistry.getAll()) {
        if (f.viewportConfig?.componentId && !componentRegistry.has(f.viewportConfig.componentId)) {
            missing.push({ featureId: f.id, componentId: f.viewportConfig.componentId, site: 'viewportConfig' });
        }
        if (f.customUI) {
            for (let i = 0; i < f.customUI.length; i++) {
                const ref = f.customUI[i].componentId;
                if (ref && !componentRegistry.has(ref)) {
                    missing.push({ featureId: f.id, componentId: ref, site: `customUI[${i}]` });
                }
            }
        }
    }
    if (missing.length && typeof import.meta !== 'undefined' && import.meta.env?.DEV) {
        for (const m of missing) {
            // console.warn (not error) because some customUI references
            // are legitimately app-conditional — e.g. ColorGrading's
            // 'scene-histogram' lives in engine-gmt's UI registration
            // and is absent in the bare engine demo. AutoFeaturePanel
            // already silently skips unresolved customUI at render
            // time. The message still points at the exact feature +
            // site + id so genuine typos are easy to spot in the
            // console without making smokes fail on `console.error`.
            console.warn(
                `[FeatureRegistry] feature '${m.featureId}'.${m.site} references componentId '${m.componentId}' which is not in the componentRegistry. ` +
                `Either register the component, fix the typo, or accept the silent skip if this is an app-optional reference.`,
            );
        }
    }
    return missing;
};
