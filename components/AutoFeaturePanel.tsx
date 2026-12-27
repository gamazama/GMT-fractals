/**
 * DDFS panel renderer. Walks `feature.params` and emits the right
 * input primitive per type. The connecting layer between the feature
 * registry and the actual store-bound UI.
 *
 * @assumption Composed-vec decomposition (`config.composeFrom`) MUST
 *   run BEFORE the `onChangeOverride` fork (lines 114-122). Moving
 *   decomposition below the override fork breaks "Local Rotation"
 *   vec3 sliders inside `CompilableFeatureSection` (regression noted
 *   in the inline bug-fix comment).
 * @assumption `onUpdate: 'compile'` default route is HARDCODED to the
 *   GMT app — calls `movePanel('Engine', 'left')` and emits
 *   `'engine_queue'` on FractalEvents (lines 147-153). Non-GMT
 *   hosts (fluid-toy, fractal-toy, demo) silently break their layout
 *   if a feature surfaces compile-mode params here. Followup q-089.
 * @assumption `forcedState` flows through props only; child panels
 *   inside `CompilableFeatureSection` still read live store for
 *   condition evaluation (lines 96-98) — compile-settings params
 *   that depend on each other can mismatch.
 * @assumption `data-help-id` is set on every rendered control
 *   (line 492). `collectHelpIds` walks this attribute; do not
 *   strip it.
 *
 * A user's edit runs the app's handlers for that param right after the
 * setter (store/userEditRegistry.ts, grep runUserEditHandlers), inside the
 * control's interaction bracket so their changes share the edit's undo
 * entry. Not on the `onChangeOverride` / compile routes (pending state);
 * a compile param marked `compilesAtOnce` takes the ordinary route.
 *
 * `hints` and `keyframes` (added for the GE v2 unified shell, plans/ge-v2-unified-shell-plan.md
 * §4 Phase A) are ADDITIVE: omitting them reproduces today's behaviour exactly (Hint boxes
 * gated by the store's `showHints`, diamonds always rendered for animatable params).
 *   - `hints`: 'inline' (default) = today's <Hint> box under a param/group; 'tooltip' puts the
 *     same description text on the control's wrapping `title` attribute instead (and on the
 *     group header); 'none' drops descriptions entirely. Only takes effect when explicitly
 *     passed — omitting it still respects the store's `showHints` toggle exactly as before.
 *   - `keyframes` (default true): when false, KeyframeButton diamonds are suppressed by
 *     withholding the trackId/trackKeys a leaf control would otherwise derive — RangePairPad,
 *     the scalar Slider path and the vec2/3/4 paths all gate this way. Does not reach the
 *     `palette-quality-pad` customUI widget (QualityRangePadConnected) via this prop directly;
 *     that widget reads its own forwarded `keyframes`/`hints` props (see this file's
 *     `buildCustomItem`/`renderNode` customUI Component call sites).
 */

import React, { useMemo, useState, Suspense } from 'react';
import { featureRegistry, ParamConfig, CustomUIConfig } from '../engine/FeatureSystem';
import { useEngineStore } from '../store/engineStore';
import Slider from './Slider';
import { mappingForParam } from '../engine/features/modulation/paramMapping';
import ToggleSwitch from './ToggleSwitch';
import EmbeddedColorPicker from './EmbeddedColorPicker';
import { QualityRangePad, combineKeyStatus } from './QualityRangePad';
import { KeyframeButton } from './KeyframeButton';
import { useStoreCallbacks } from './contexts/StoreCallbacksContext';
import { useInteractionGesture } from '../engine/hooks/useInteractionDrag';
import { INTERACTION_SOURCES } from '../engine-gmt/interaction/interactionSources';
import { useTrackAnimation } from '../hooks/useTrackAnimation';
import Dropdown from './Dropdown';
import { Vector2Input, Vector3Input, Vector4Input } from './vector-input';
import type { BaseVectorInputProps } from './vector-input/types';
import { Knob } from './Knob';
import { collectHelpIds } from '../utils/helpUtils';
import { componentRegistry } from './registry/ComponentRegistry';
import type { LabelSuffixProps } from '../engine/PanelManifest';
import { useInputSkin } from './inputs';
import { AlertIcon } from './Icons';
import { Hint } from './Hint';
import { lazyWithFallback } from './ui/lazyWithFallback';
import { getGradientParamPanel, subscribeGradientParamPanel, type GradientParamPanelProps } from './gradient/gradientParamPanel';

// Code-split: gradient editor only renders for gradient params. A failed
// fetch (stale deploy, dev server gone) shows a notice in place of the editor
// instead of crashing the app — see lazyWithFallback.
const AdvancedGradientEditor = lazyWithFallback(() => import('./AdvancedGradientEditor'), 'The gradient editor');

/** A gradient param: the app's gradient panel, or the bare editor in an app without one.
 *  @see components/gradient/gradientParamPanel.ts */
const GradientParam: React.FC<GradientParamPanelProps> = (props) => {
    const Panel = React.useSyncExternalStore(subscribeGradientParamPanel, getGradientParamPanel);
    return Panel ? <Panel {...props} /> : <AdvancedGradientEditor {...props} layout="panel" />;
};
import { FractalEvents } from '../engine/FractalEvents';
import { runUserEditHandlers } from '../store/userEditRegistry';
import { tutorAnchors } from '../engine/plugins/Tutorial';
import { SectionLabel, SectionDivider } from './SectionLabel';
import { CollapsibleSection } from './CollapsibleSection';
import { StatusDot } from './StatusDot';
import { EngineFeatureRow, EngineStatus } from './panels/engine/EngineFeatureRow';
import { checkParamActive } from '../utils/paramConditions';
import { deriveTrackBinding, readLiveVec } from '../engine/animation/trackBinding';
import * as THREE from 'three';

interface AutoFeaturePanelProps {
    featureId: string;
    groupFilter?: string;
    className?: string;
    isDisabled?: boolean;
    disabledParams?: string[];
    excludeParams?: string[];
    whitelistParams?: string[]; // New: Render ONLY these params, ignore group
    labelOverrides?: Record<string, string>; // Override labels for specific params by key
    /** Param key → componentRegistry widget drawn after that row's label (PanelItem `labelSuffixes`). The widget is
     *  given `featureId` and `paramKey` (LabelSuffixProps), so one widget can serve several rows. */
    labelSuffixes?: Record<string, string>;
    variant?: 'default' | 'dense';
    // New Props for Engine Panel Interception
    forcedState?: any;
    onChangeOverride?: (key: string, value: any) => void;
    pendingChanges?: Record<string, any>;
    /** Lift params whose `parentId` equals this id to root-level rendering,
     *  as if they were declared without a parentId. Used by section
     *  components that render the parent toggle in their own header
     *  (e.g. CompilableFeatureSection rendering preRotEnabled in the
     *  section header) — the parent's children need to appear in the
     *  body instead of being filtered out as "not roots". Also lifts
     *  customUI entries whose parentId matches. */
    liftChildrenOf?: string;
    /** How param/group descriptions render. 'inline' (default) = today's behaviour
     *  (the <Hint> box, gated by the store's showHints toggle when this prop is
     *  omitted). 'tooltip' = description on the control/group's `title` attribute
     *  instead of a Hint box. 'none' = drop descriptions entirely. See top-of-file JSDoc. */
    hints?: 'inline' | 'tooltip' | 'none';
    /** Render KeyframeButton diamonds (default true). false suppresses them by
     *  withholding trackId/trackKeys from leaf controls — the v2 shell has no
     *  timeline (plans/ge-v2-unified-shell-plan.md §7 "Keyframe diamonds"). */
    keyframes?: boolean;
    /** Skip the DDFS `dynamicVisible` gate for this mount only — the param definition
     *  (shared with every other host) is untouched. Added for the v2 Gradient Explorer
     *  hero (plans/ge-v2-design.md §5.1/§12): `paletteGenerator`'s Modify/Noise groups
     *  carry `dynamicVisible: isMixed` (a Generator-era assumption — those dials hid
     *  whenever the recipe wasn't the two-source mix), but v2's Adjust expander mounts
     *  them on WORKING, which must stay visible under every Build recipe (and every
     *  other source). `checkParamActive` (the `condition` gate, just above) is NOT
     *  affected — only the two `dynamicVisible` checks are. */
    ignoreDynamicVisible?: boolean;
}

/**
 * Resolve the ValueMapping for a param's `scale`, using the canonical factories
 * in FormatUtils (one impl per family — log/pow/pi). Returns undefined for
 * linear params (ScalarInput then runs identity).
 */
// Curve resolution lives in engine/features/modulation/paramMapping.ts — the
// same module the modulation compose path reads, so a slider's feel and its
// modulation feel are one decision. (This used to be a local switch that knew
// only pi/square/log, silently dropping 'root'.)
const getMapping = mappingForParam;

/** DDFS adapter binding TWO scalar params (`rangePairWith`) to the shared
 *  QualityRangePad master — the scalar-pair twin of the palette's
 *  QualityRangePadConnected (which binds one vec2 param). One diamond keys both
 *  params together (combineKeyStatus, the Vector2Input convention); the drag
 *  wraps in the standard slider interaction session so undo/accumulation-reset
 *  transactions match single-slider behaviour. */
const RangePairPad: React.FC<{
    label: string;
    minLabel: string;
    maxLabel: string;
    valueMin: number;
    valueMax: number;
    onMinChange: (v: number) => void;
    onMaxChange: (v: number) => void;
    min: number;
    max: number;
    step?: number;
    format?: (v: number) => string;
    disabled?: boolean;
    trackIdMin?: string;
    trackIdMax?: string;
}> = ({ label, minLabel, maxLabel, valueMin, valueMax, onMinChange, onMaxChange, min, max, step, format, disabled, trackIdMin, trackIdMax }) => {
    const { handleInteractionStart, handleInteractionEnd } = useStoreCallbacks();
    const gesture = useInteractionGesture(INTERACTION_SOURCES.slider);
    const kLo = useTrackAnimation(trackIdMin, valueMin, minLabel);
    const kHi = useTrackAnimation(trackIdMax, valueMax, maxLabel);
    const onSetKey = () => { kLo.setKey(); kHi.setKey(); };
    const onDeleteKey = () => { kLo.deleteKey(); kHi.deleteKey(); };
    const onDeleteTrack = () => { kLo.deleteTrack(); kHi.deleteTrack(); };
    const dragStart = () => {
        handleInteractionStart('param');
        gesture.begin();
        kLo.autoKeyOnDragStart();
        kHi.autoKeyOnDragStart();
    };
    const dragEnd = () => {
        gesture.end();
        handleInteractionEnd();
    };
    return (
        <div className={disabled ? 'opacity-30 pointer-events-none' : ''}>
            <QualityRangePad
                value={[valueMin, valueMax]}
                onChange={([lo, hi]) => {
                    if (lo !== valueMin) { onMinChange(lo); kLo.autoKeyOnChange(lo); }
                    if (hi !== valueMax) { onMaxChange(hi); kHi.autoKeyOnChange(hi); }
                }}
                // DDFS range pairs treat min/max as a soft/suggested span (like
                // every scalar slider) — the numeric fields accept out-of-range
                // values (e.g. a Fog End well past the visible 10-unit track).
                softRange
                min={min} max={max} step={step} format={format}
                label={label} loLabel={minLabel} hiLabel={maxLabel}
                headerRight={(trackIdMin || trackIdMax) && !disabled
                    ? <KeyframeButton
                        status={combineKeyStatus(kLo.status, kHi.status)}
                        label={label}
                        onClick={onSetKey}
                        onDeleteKey={onDeleteKey}
                        onDeleteTrack={onDeleteTrack}
                      />
                    : undefined}
                onDragStart={dragStart}
                onDragEnd={dragEnd}
            />
        </div>
    );
};

export const AutoFeaturePanel: React.FC<AutoFeaturePanelProps> = ({
    featureId, groupFilter, className, isDisabled = false, disabledParams = [], excludeParams = [], whitelistParams = [], labelOverrides = {}, labelSuffixes, variant = 'default',
    forcedState, onChangeOverride, pendingChanges, liftChildrenOf, ignoreDynamicVisible = false, hints, keyframes = true
}) => {
    const feature = featureRegistry.get(featureId);
    // Use forcedState if provided (for Engine Panel pending changes), otherwise fallback to Store
    const storeSliceState = useEngineStore(state => (state as any)[featureId]);
    const sliceState = forcedState || storeSliceState;
    
    // Access Live Modulations
    const liveModulations = useEngineStore(state => state.liveModulations);

    // Read full store imperatively for condition evaluation (avoids full-store subscription re-renders)
    const globalStateRef = React.useRef(useEngineStore.getState());
    globalStateRef.current = useEngineStore.getState();
    const globalState = globalStateRef.current;
    const actions = globalState;
    // The host's dialect (@see components/inputs/skin.tsx). Sliders already read it through
    // ScalarInput; the panel itself reads it for the NESTING chrome around a parent param's
    // children, which is studio-dock furniture the v2 tray does not want.
    const softSkin = useInputSkin() === 'soft';
    const advancedMode = useEngineStore(s => s.advancedMode);
    const openGlobalMenu = useEngineStore(s => s.openContextMenu);
    const showHints = useEngineStore(s => s.showHints);
    // `hints` omitted (undefined) reproduces today's showHints-gated behaviour exactly;
    // an explicit value overrides it (opt-in per host — see top-of-file JSDoc).
    const effectiveHints: 'inline' | 'tooltip' | 'none' = hints ?? (showHints ? 'inline' : 'none');

    const [confirming, setConfirming] = useState<{key: string, value: any, message: string} | null>(null);
    const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set());

    const setterName = useMemo(() => `set${featureId.charAt(0).toUpperCase() + featureId.slice(1)}`, [featureId]);

    const handleUpdate = (key: string, value: any) => {
        if (isDisabled || disabledParams.includes(key)) return;

        const config = feature!.params[key];

        // Decompose composed vec4/vec3/vec2 into the underlying scalar
        // backers up front. Composed params are a pure UI aggregate over
        // their `composeFrom` scalars; downstream consumers (override
        // handlers, the feature setter, the Engine queue) should always
        // see the scalar form so the store and shader uniforms stay
        // consistent. Doing this before the route fork — instead of only
        // on the direct setter path — was the bug behind "Local Rotation
        // sliders don't move anything" when running inside a
        // CompilableFeatureSection.
        let updates: Record<string, any>;
        if (config?.composeFrom && value && typeof value === 'object') {
            const c = config.composeFrom;
            updates = { [c[0]]: value.x, [c[1]]: value.y };
            if ('z' in value && c[2]) updates[c[2]] = value.z;
            if ('w' in value && c[3]) updates[c[3]] = value.w;
        } else {
            updates = { [key]: value };
        }

        // Intercept for Engine Panel / compilable section pending state.
        // For composed params each scalar fires as its own override call;
        // override implementations buffer/commit per key uniformly.
        if (onChangeOverride) {
            for (const [k, v] of Object.entries(updates)) {
                onChangeOverride(k, v);
            }
            return;
        }

        // Route compile-time params to the Shader Compiler panel instead of
        // updating store directly. Composed params don't carry `onUpdate:
        // 'compile'` today, but the per-scalar dispatch handles it if they ever do.
        if (config?.onUpdate === 'compile' && !config.compilesAtOnce) {
            useEngineStore.getState().movePanel('ShaderCompiler', 'left');
            setTimeout(() => {
                for (const [k, v] of Object.entries(updates)) {
                    FractalEvents.emit('engine_queue', { featureId, param: k, value: v });
                }
            }, 50);
            return;
        }

        if (config?.confirmation && value === true && sliceState[key] === false) {
             setConfirming({ key, value, message: config.confirmation });
             return;
        }
        const setter = (actions as any)[setterName];
        if (setter) {
            // Single batched setter call — keeps composed updates atomic and
            // avoids three back-to-back store re-renders for one slider drag.
            setter(updates);
            runUserEditHandlers(featureId, updates, sliceState);
        }
    };

    const handleConfirmedUpdate = () => {
        if (!confirming) return;
        
        if (onChangeOverride) {
            onChangeOverride(confirming.key, confirming.value);
            setConfirming(null);
            return;
        }

        const setter = (actions as any)[setterName];
        if (setter) {
            // is_compiling is emitted by CompileScheduler when the
            // resulting config change triggers a rebuild — no optimistic
            // UI emit needed.
            setter({ [confirming.key]: confirming.value });
            runUserEditHandlers(featureId, { [confirming.key]: confirming.value }, sliceState);
            setConfirming(null);
        }
    };

    const handleContextMenu = (e: React.MouseEvent) => {
        if (isDisabled) return;
        const ids = collectHelpIds(e.currentTarget);
        if (ids.length > 0) { e.preventDefault(); e.stopPropagation(); openGlobalMenu(e.clientX, e.clientY, [], ids); }
    };
    
    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>, key: string) => {
        if (isDisabled || disabledParams.includes(key)) return;
        if (e.target.files && e.target.files[0]) {
            const reader = new FileReader();
            reader.onload = (ev) => { if (ev.target?.result) handleUpdate(key, ev.target.result as string); };
            reader.readAsDataURL(e.target.files[0]);
        }
    };

    if (!feature || !sliceState) return null;
    
    const renderControl = (key: string, config_raw: ParamConfig) => {
        // Apply dynamic config overrides from DDFS (computed from slice state)
        let config = config_raw;
        if (config_raw.dynamicConfig) {
            const overrides = config_raw.dynamicConfig(sliceState);
            if (overrides) config = { ...config_raw, ...overrides };
        }
        // Static label overrides take final precedence ('' = no label, for a row whose place says what it is)
        if (labelOverrides[key] !== undefined) {
            config = config === config_raw ? { ...config_raw, label: labelOverrides[key] } : { ...config, label: labelOverrides[key] };
        }
        // For composed vec3/vec2, always assemble from individual scalar fields
        let val: any;
        if (config.composeFrom) {
            const c = config.composeFrom;
            if (c.length === 3) val = new THREE.Vector3(sliceState[c[0]] ?? 0, sliceState[c[1]] ?? 0, sliceState[c[2]] ?? 0);
            else if (c.length === 2) val = new THREE.Vector2(sliceState[c[0]] ?? 0, sliceState[c[1]] ?? 0);
        } else {
            val = sliceState[key] ?? config.default;
        }
        const isParamDisabled = isDisabled || disabledParams.includes(key);
        // A live reading after the label (PanelItem `labelSuffixes`), joined to whatever suffix the row has of its own.
        const Reading = labelSuffixes?.[key] ? componentRegistry.get(labelSuffixes[key]) as React.FC<LabelSuffixProps> | undefined : undefined;
        const withReading = (own: React.ReactNode): React.ReactNode => (Reading ? <>{own}<Reading featureId={featureId} paramKey={key} /></> : own);
        
        // Engine Panel Dense Rendering Logic
        if (variant === 'dense') {
            let status: EngineStatus = 'runtime';
            
            if (config.onUpdate === 'compile') {
                const isPending = pendingChanges && pendingChanges[`${featureId}.${key}`] !== undefined;
                status = isPending ? 'pending' : 'synced';
            }

            if (config.type === 'boolean') {
                return (
                    <EngineFeatureRow 
                        label={config.label}
                        description={config.description} // Pass description
                        isActive={!!val}
                        onToggle={(v) => handleUpdate(key, v)}
                        status={status}
                        disabled={isParamDisabled}
                    />
                );
            }
            if (config.type === 'float' || config.type === 'int') {
                return (
                    <EngineFeatureRow 
                        label={config.label}
                        description={config.description} // Pass description
                        isActive={true} 
                        onToggle={() => {}} 
                        numericValue={val}
                        onNumericChange={(v) => handleUpdate(key, v)}
                        options={config.options}
                        onOptionChange={config.options ? (v) => handleUpdate(key, v) : undefined}
                        status={status}
                        disabled={isParamDisabled}
                        hideCheckbox={true}
                        // Pass range/step for sensitivity calculation
                        step={config.step}
                        min={config.min}
                        max={config.max}
                    />
                );
            }
        }
        
        if (config.type === 'color') {
            let hex = val;
            if (typeof val === 'object' && val.getHexString) hex = '#' + val.getHexString();
            // ONE picker for every colour param (the SmallColorPicker swatch +
            // body-portal popup is retired — the embedded picker's compact MINI
            // default covers the dense-dock case). `parentId` pickers sit under
            // their parent's header and stay label-less; standalone params
            // (incl. the former `layout: 'embedded'` case) carry their label
            // above the inline picker. A param LIFTED to root via liftChildrenOf
            // has no parent header in this context, so it carries its label too.
            return (
                <div className={`pr-1 ${isParamDisabled ? 'opacity-30 pointer-events-none' : ''}`}>
                    {(!config.parentId || config.parentId === liftChildrenOf) && config.label && <SectionLabel>{config.label}</SectionLabel>}
                    <EmbeddedColorPicker color={hex} onColorChange={(c) => handleUpdate(key, c)} />
                </div>
            );
        }

        if (config.type === 'boolean') {
            const boolCompileIndicator = config.onUpdate === 'compile' ? (
                <span className="ml-1.5" title={val ? 'Compiled & Active' : 'Compiled Off — toggle to queue change'}>
                    <StatusDot status={val ? 'active' : 'off'} />
                </span>
            ) : null;

            // UI: CHECKBOX (Fallback for explicit ui='checkbox' in Default mode)
            if (config.ui === 'checkbox') {
                 return (
                     <div className={isParamDisabled ? 'opacity-30 pointer-events-none' : ''}>
                        <ToggleSwitch label={config.label} value={val} onChange={(v) => handleUpdate(key, v)} disabled={isParamDisabled} variant="dense" labelSuffix={withReading(boolCompileIndicator)} />
                     </div>
                 );
            }

            // UI: TOGGLE SWITCH (Default)
            return (
                <div>
                    <ToggleSwitch label={config.label} value={val} onChange={(v) => handleUpdate(key, v)} options={config.options} disabled={isParamDisabled} labelSuffix={withReading(boolCompileIndicator)} />
                </div>
            );
        }
        
        if (config.type === 'float' || config.type === 'int') {
            // Compile indicator for options dropdowns with onUpdate: 'compile'
            const compileIndicator = config.onUpdate === 'compile' && !config.compilesAtOnce ? (
                <span className="ml-1.5" title="Compile-time setting — changes queue to Engine Panel">
                    <StatusDot status="active" />
                </span>
            ) : null;
            
            if (config.options) {
                // Find the current option to surface its per-option hint.
                // Falls back to undefined when no hint authored on the
                // current option — keeps the layout tight for compact
                // enums (boolean toggles, etc).
                const currentOpt = config.options.find((o) => o.value === (val as unknown));
                const currentHint = (currentOpt as { hint?: string } | undefined)?.hint;
                // Evaluate per-option disabledIf predicates against current store state.
                // Used to gray out options that need formula capabilities the current
                // formula doesn't declare (e.g. Cutting Plane estimator on non-CP formulas).
                const renderedOptions = config.options.map((o) =>
                    o.disabledIf?.(globalState) === true ? { ...o, disabled: true } : o
                );
                return (
                    <div className={`${isParamDisabled ? 'opacity-30 pointer-events-none' : ''}`}>
                        <Dropdown
                            label={config.label}
                            value={val}
                            onChange={(v) => handleUpdate(key, v)}
                            options={renderedOptions}
                            fullWidth
                            labelSuffix={withReading(compileIndicator)}
                        />
                        {/* Per-option hint uses the shared <Hint> chip so enum
                            captions match every other panel hint (and self-gate
                            on showHints) instead of a bespoke italic caption.
                            Unconditional pre-existing behaviour — not gated by
                            `hints` (kept byte-identical when the prop is omitted;
                            not part of this phase's scope to change). */}
                        {currentHint && <Hint text={currentHint} />}
                    </div>
                );
            }
            
            if (config.ui === 'knob') return <div className={config.layout === 'half' ? "flex flex-col items-center justify-center py-2" : "flex justify-center p-2"}><Knob label={config.label} value={val} min={config.min ?? 0} max={config.max ?? 1} step={config.step} onChange={(v) => handleUpdate(key, v)} color={val > (config.min ?? 0) ? "rgb(var(--accent-400))" : "#444"} size={40} /></div>;
            
            // Range pair (rangePairWith): this param + its partner render as ONE
            // dual-range row via the shared QualityRangePad master (the GX picker
            // pads' control — reuse the master, don't fork). The partner's own
            // row is suppressed in renderNode; both keys write through
            // handleUpdate so animation / undo / presets behave exactly like two
            // separate sliders.
            if (config.rangePairWith && feature.params[config.rangePairWith]) {
                const partnerKey = config.rangePairWith;
                const partner = feature.params[partnerKey];
                const partnerVal = sliceState[partnerKey] ?? partner.default;
                const bindMin = deriveTrackBinding({ featureId, paramKey: key, label: config.label, axes: [] });
                const bindMax = deriveTrackBinding({ featureId, paramKey: partnerKey, label: partner.label, axes: [] });
                return <div><RangePairPad
                    label={config.rangeLabel ?? config.label}
                    minLabel={config.label}
                    maxLabel={partner.label}
                    valueMin={val}
                    valueMax={partnerVal}
                    onMinChange={(v) => handleUpdate(key, v)}
                    onMaxChange={(v) => handleUpdate(partnerKey, v)}
                    min={config.min ?? 0}
                    max={Math.max(config.max ?? 1, partner.max ?? 1)}
                    step={config.step ?? 0.01}
                    format={config.format}
                    disabled={isParamDisabled}
                    trackIdMin={keyframes ? bindMin.trackKeys[0] : undefined}
                    trackIdMax={keyframes ? bindMax.trackKeys[0] : undefined}
                /></div>;
            }

            const mapping = getMapping(config);
            let overrideText = config.format ? config.format(val) : undefined;
            if (config.scale === 'pi') { overrideText = `${(val / Math.PI).toFixed(2)}π`; }
            
            // Dynamic max support - read max from another parameter's value
            let effectiveMax = config.max ?? 1;
            if (config.dynamicMaxRef && sliceState[config.dynamicMaxRef] !== undefined) {
                effectiveMax = sliceState[config.dynamicMaxRef];
            }
            
            // DDFS animation hookup — scalar. `deriveTrackBinding` with
            // empty `axes` returns a single track ID matching AnimationEngine
            // case 4's scalar branch (F12 convention).
            const scalarBinding = deriveTrackBinding({ featureId, paramKey: key, label: config.label, axes: [] });
            const trackId = keyframes ? scalarBinding.trackKeys[0] : undefined;
            const liveValue = trackId ? liveModulations[trackId] : undefined;

            // Highlight if value differs from default, or if this param has a visibility condition (it's contextually relevant when shown)
            const isHighlighted = val !== config.default || !!config.condition;
            // Conditional params: skip entry animation to prevent grey-box on re-mount (CSS animation restart issue)
            const conditionalClass = config.condition ? '!animate-none !overflow-visible' : '';
            return <div><Slider label={config.label} value={val} min={config.min ?? 0} max={effectiveMax} step={config.step ?? 0.01} onChange={(v) => handleUpdate(key, v)} highlight={isHighlighted} trackId={trackId} trackLabel={config.trackLabel} liveValue={liveValue} defaultValue={config.default} mapping={mapping} overrideInputText={overrideText} mapTextInput={config.scale === 'pi'} disabled={isParamDisabled} labelSuffix={withReading(compileIndicator)} className={conditionalClass} /></div>;
        }

        // Vec2/3/4 all share the same binding derivation + live-value
        // plumbing; only the THREE.Vector class + default/min/max differ.
        // `deriveTrackBinding` yields UNDERSCORE-form trackKeys by default
        // and falls back to scalar composeFrom when the feature bundles
        // multiple scalar params into one widget.
        if (config.type === 'vec2') {
            const x = val?.x ?? config.default?.x ?? 0;
            const y = val?.y ?? config.default?.y ?? 0;
            const binding = deriveTrackBinding({ featureId, paramKey: key, label: config.label, axes: ['x', 'y'], composeFrom: config.composeFrom });
            const liveVec2 = readLiveVec(liveModulations, binding, { x, y }) as THREE.Vector2 | undefined;
            return <div className={`${isParamDisabled ? 'opacity-30 pointer-events-none' : ''}`}><Vector2Input label={config.label} value={new THREE.Vector2(x, y)} min={config.min ?? -1} max={config.max ?? 1} step={config.step} onChange={(v) => handleUpdate(key, { x: v.x, y: v.y })} mode={config.mode as BaseVectorInputProps['mode']} scale={config.scale as BaseVectorInputProps['scale']} linkable={config.linkable} trackKeys={keyframes ? binding.trackKeys : undefined} trackLabels={binding.trackLabels} liveValue={liveVec2} showLiveIndicator={true} labelSuffix={withReading(null)} /></div>;
        }
        if (config.type === 'vec3') {
            const x = val?.x ?? config.default?.x ?? 0;
            const y = val?.y ?? config.default?.y ?? 0;
            const z = val?.z ?? config.default?.z ?? 0;
            const v3 = new THREE.Vector3(x, y, z);
            const binding = deriveTrackBinding({ featureId, paramKey: key, label: config.label, axes: ['x', 'y', 'z'], composeFrom: config.composeFrom });
            const liveVec3 = readLiveVec(liveModulations, binding, { x, y, z }) as THREE.Vector3 | undefined;
            return <div className={`${isParamDisabled ? 'opacity-30 pointer-events-none' : ''}`}><Vector3Input label={config.label} value={v3} min={config.min ?? -10} max={config.max ?? 10} step={config.step} onChange={(v) => handleUpdate(key, v)} disabled={isParamDisabled} trackKeys={keyframes ? binding.trackKeys : undefined} trackLabels={binding.trackLabels} mode={config.mode as BaseVectorInputProps['mode']} scale={config.scale as BaseVectorInputProps['scale']} linkable={config.linkable} liveValue={liveVec3} showLiveIndicator={true} labelSuffix={withReading(null)} /></div>;
        }
        if (config.type === 'vec4') {
            const x = val?.x ?? config.default?.x ?? 0;
            const y = val?.y ?? config.default?.y ?? 0;
            const z = val?.z ?? config.default?.z ?? 0;
            const w = val?.w ?? config.default?.w ?? 0;
            const v4 = new THREE.Vector4(x, y, z, w);
            const binding = deriveTrackBinding({ featureId, paramKey: key, label: config.label, axes: ['x', 'y', 'z', 'w'], composeFrom: config.composeFrom });
            const liveVec4 = readLiveVec(liveModulations, binding, { x, y, z, w }) as THREE.Vector4 | undefined;
            return <div className={`${isParamDisabled ? 'opacity-30 pointer-events-none' : ''}`}><Vector4Input label={config.label} value={v4} min={config.min ?? -10} max={config.max ?? 10} step={config.step} onChange={(v) => handleUpdate(key, v)} disabled={isParamDisabled} trackKeys={keyframes ? binding.trackKeys : undefined} trackLabels={binding.trackLabels} mode={config.mode as BaseVectorInputProps['mode']} scale={config.scale as BaseVectorInputProps['scale']} linkable={config.linkable} liveValue={liveVec4} showLiveIndicator={true} /></div>;
        }

        if (config.type === 'image') {
            // Check for linked colorSpace param or default to 'colorSpace'
            const colorSpaceKey = config.linkedParams?.colorSpace || 'colorSpace';
            const colorSpaceParam = feature.params[colorSpaceKey];
            const colorSpaceVal = sliceState[colorSpaceKey];
            
            const cycleColorSpace = () => {
                 if (colorSpaceParam && typeof colorSpaceVal === 'number') {
                     const next = (colorSpaceVal + 1) % 3;
                     handleUpdate(colorSpaceKey, next);
                 }
            };
            
            const profileLabel = colorSpaceVal === 1 ? 'LIN' : colorSpaceVal === 2 ? 'ACES' : 'sRGB';

            return (
                <div className={`${isParamDisabled ? 'opacity-30 pointer-events-none' : ''}`}>
                     <div className="bg-surface-header border border-line/5 text-center overflow-hidden relative group">
                        <input type="file" accept="image/*,.hdr,.exr" onChange={(e) => handleFileChange(e, key)} className="hidden" id={`file-input-${key}`} />
                        <label htmlFor={`file-input-${key}`} className="block bg-accent-900/40 hover:bg-accent-800/60 text-accent-300 w-full py-2 text-xs font-bold transition-colors cursor-pointer">{val ? "Replace Texture" : config.label}</label>
                        
                        {/* Overlay for Color Space */}
                        {colorSpaceParam && (
                            <div 
                                className="absolute right-1 top-1/2 -translate-y-1/2 text-[8px] font-bold text-fg-dim bg-surface/50 px-1.5 py-0.5 rounded cursor-pointer hover:text-fg hover:bg-accent-900/80 transition-colors select-none"
                                onClick={(e) => { e.preventDefault(); cycleColorSpace(); }}
                                title="Input Color Profile: sRGB / Linear / ACES"
                            >
                                {profileLabel}
                            </div>
                        )}
                    </div>
                </div>
            );
        }
        if (config.type === 'gradient') {
             return (
                 <div className={`pr-1 ${isParamDisabled ? 'opacity-30 pointer-events-none' : ''}`}>
                     <Suspense fallback={null}>
                         <GradientParam
                            value={val}
                            onChange={(s) => handleUpdate(key, s)}
                            featureId={featureId}
                            paramKey={key}
                         />
                     </Suspense>
                 </div>
             );
        }
        return null;
    };

    // Params consumed as the MAX side of a rangePairWith pair render inside their
    // partner's RangeSlider row — never as their own row (root or nested).
    const rangePartnerKeys = React.useMemo(() => new Set(
        Object.values(feature.params).map(p => p.rangePairWith).filter(Boolean) as string[]
    ), [feature.params]);

    const renderNode = (id: string, isHalfWidth: boolean = false, isNested: boolean = false) => {
        const config = feature.params[id];
        // EXCLUSION CHECK
        if (!config || config.hidden || excludeParams.includes(id) || rangePartnerKeys.has(id) || !checkParamActive(config.condition, sliceState, globalState, config.parentId)) return null;
        // Dynamic visibility (DDFS) — checked after condition. `ignoreDynamicVisible`
        // skips ONLY this per-mount gate; the param definition is untouched.
        if (!ignoreDynamicVisible && config.dynamicVisible && !config.dynamicVisible(sliceState)) return null;
        if (config.isAdvanced && !advancedMode) return null;
        const control = renderControl(id, config);
        // Children lifted to rows of their own (liftChildrenOf) are not nested here as well.
        const childIds = id === liftChildrenOf ? [] : Object.keys(feature.params).filter(k => feature.params[k].parentId === id);
        // Children render nested inside this node's bracket — their own closing
        // divider uses the flat rail-tone variant, not the card end-cap.
        // Two in a row marked `layout: 'half'` share a line, as at the root (buildFlatItems).
        const shown = (cid: string | undefined) => !!cid && !feature.params[cid].hidden && !excludeParams.includes(cid) && checkParamActive(feature.params[cid].condition, sliceState, globalState, id);
        const renderedChildren: React.ReactNode[] = [];
        for (let i = 0; i < childIds.length; i++) {
            const a = childIds[i], b = childIds[i + 1];
            const paired = variant !== 'dense' && feature.params[a].layout === 'half' && shown(a) && shown(b) && feature.params[b].layout === 'half';
            const node = paired ? <div key={`${a}-${b}`} className="flex gap-0.5">{renderNode(a, true, true)}{renderNode(b, true, true)}</div> : renderNode(a, false, true);
            if (paired) i++;
            if (node) renderedChildren.push(node);
        }
        // Include customUI entries that declare this param as their parent.
        // `placement: 'top'` renders BEFORE the param's child rows (e.g. the
        // sky-library loader above Rotation); default 'bottom' appends after.
        feature.customUI?.forEach((c, idx) => {
            if (c.parentId !== id) return;
            if (groupFilter && c.group !== groupFilter) return;
            if (!checkParamActive(c.condition, sliceState, globalState, c.parentId)) return;
            const Component = componentRegistry.get(c.componentId);
            if (!Component) return;
            const node = <div key={`custom-${c.componentId}-${c.group != null ? c.group + '-' + idx : idx}`}><Component featureId={featureId} sliceState={sliceState} actions={actions} hints={effectiveHints} keyframes={keyframes} {...c.props} /></div>;
            if (c.placement === 'top') renderedChildren.unshift(node);
            else renderedChildren.push(node);
        });
        const containerClass = isHalfWidth ? "flex-1 min-w-0 [--slider-value:42%]" : "flex flex-col";
        const hasCustomUIChildren = feature.customUI?.some(c => c.parentId === id) ?? false;
        const isParentSlider = childIds.length > 0 || hasCustomUIChildren;

        // For parent params, inject description as first indented child.
        // The `?` help-link button comes free when config.helpId is set.
        const descriptionEligible = !!config.description && !isDisabled && variant !== 'dense'
            && (config.type !== 'boolean' || sliceState?.[id]);
        const showDescription = effectiveHints === 'inline' && descriptionEligible;
        // 'tooltip' mode: same description text, on the node's wrapping `title` instead of a Hint box.
        const tooltipTitle = effectiveHints === 'tooltip' && descriptionEligible ? config.description : undefined;
        if (showDescription && isParentSlider) {
            renderedChildren.unshift(<Hint key={`desc-${id}`} text={config.description!} helpId={config.helpId} />);
        }

        const hasChildren = renderedChildren.length > 0;
        return (
            <div
                key={id}
                ref={(el) => { if (el) tutorAnchors.register(`param:${id}`, el); }}
                data-help-id={config.helpId}
                title={tooltipTitle}
                className={`w-full ${containerClass} ${isParentSlider ? 'rounded-t-sm relative' : ''}`}
            >
                {isParentSlider && !softSkin && <div className={`absolute inset-0 bg-line/[0.06] rounded-t-sm pointer-events-none transition-opacity ${hasChildren ? 'opacity-100' : 'opacity-0'}`} />}
                {control}
                {showDescription && !isParentSlider && <Hint key={`leaf-desc-${id}`} text={config.description!} helpId={config.helpId} />}
                {renderedChildren.length > 0 && (
                    <>
                        {/* Bracketed-children layout: same primitive
                         * (ParentSection-style markup) the standalone
                         * ParentSection component renders. Inlined here
                         * because the parent label was already rendered
                         * above by `control` — only the indented
                         * children portion is needed. */}
                        {/* SOFT skin (GE v2): no bracket at all. The rail, the raised ground
                            and the scrim over each child are the studio dock's way of saying
                            "these belong to the row above", and in the v2 tray — where a face
                            is already one flat bin per group — they read as the old dialect
                            sitting inside the new one (owner, 2026-09-12, of the Adjust face's
                            noise targets). Nesting there is carried by the child's own indent
                            and by standing directly under its parent. */}
                        {softSkin ? (
                            <div className="flex flex-col">{renderedChildren.map((child, i) => <div key={i}>{child}</div>)}</div>
                        ) : (
                        <div className="flex flex-col bg-surface-raised">
                            {renderedChildren.map((child, i) => {
                                const isLast = i === renderedChildren.length - 1;
                                return (
                                    <div key={i} className="flex">
                                        <div className={`w-2 shrink-0 self-stretch border-l border-line/20 bg-line/[0.12] ${isLast ? 'border-b border-b-white/20 rounded-bl-lg' : ''}`} />
                                        <div className={`flex-1 min-w-0 relative ${isLast ? 'border-b border-b-white/20' : ''}`}>
                                            <div className="absolute inset-0 bg-black/20 pointer-events-none z-10" />
                                            {child}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                        )}
                        {!softSkin && <SectionDivider nested={isNested} />}
                    </>
                )}
            </div>
        );
    };

    const paramRoots = Object.keys(feature.params).filter(k => {
        const p = feature.params[k];
        // Children with a parentId are usually rendered nested by their
        // parent's renderNode. `liftChildrenOf` opts them in as roots —
        // used when the parent toggle is rendered elsewhere (e.g. as the
        // section header) and its children need to surface in the body
        // instead of being filtered away.
        if (p.parentId && p.parentId !== liftChildrenOf) return false;

        // 1. Whitelist Check
        if (whitelistParams && whitelistParams.length > 0) {
            return whitelistParams.includes(k);
        }

        // 2. Group Check
        if (groupFilter) {
            return p.group === groupFilter;
        }

        return true;
    });

    // Build flat render list from paramRoots
    const buildFlatItems = (roots: string[]) => {
        const items: React.ReactNode[] = [];
        for (let i = 0; i < roots.length; i++) {
            const id = roots[i];
            const config = feature.params[id];
            if (config.hidden || excludeParams.includes(id) || !checkParamActive(config.condition, sliceState, globalState)) continue;
            if (!ignoreDynamicVisible && config.dynamicVisible && !config.dynamicVisible(sliceState)) continue;
            if (config.layout === 'half' && variant !== 'dense') {
                let nextId = roots[i + 1];
                let nextConfig = nextId ? feature.params[nextId] : null;
                if (nextConfig && nextConfig.layout === 'half' && !nextConfig.hidden && !excludeParams.includes(nextId!) && checkParamActive(nextConfig.condition, sliceState, globalState)) {
                    items.push(<div key={`${id}-${nextId}`} className="flex gap-0.5">{renderNode(id, true)}{renderNode(nextId, true)}</div>);
                    i++; continue;
                }
            }
            items.push(renderNode(id));
        }
        return items;
    };

    const toggleGroup = (groupId: string) => {
        setCollapsedGroups(prev => {
            const next = new Set(prev);
            if (next.has(groupId)) next.delete(groupId);
            else next.add(groupId);
            return next;
        });
    };

    // Determine if we should render collapsible groups
    const groupConfigs = feature.groups;
    const hasCollapsibleGroups = groupConfigs && !groupFilter && !whitelistParams?.length &&
        Object.values(groupConfigs).some(g => g.collapsible);

    const renderItems: React.ReactNode[] = [];

    // Build a single customUI entry into a node (or null if filtered out).
    // Shared by the top-placement pass below and the bottom pass that
    // follows the params, so both honour the same visibility rules.
    const buildCustomItem = (c: CustomUIConfig, idx: number): React.ReactNode | null => {
        // Prevent CustomUI leakage when using whitelist params (e.g. inserting single slider)
        if (whitelistParams && whitelistParams.length > 0) return null;
        // Skip entries handled by renderNode tree-nesting — UNLESS the parent
        // is being lifted (its toggle lives in the section header, so its
        // customUI children also need to surface here at root).
        if (c.parentId && c.parentId !== liftChildrenOf) return null;
        if (groupFilter && c.group !== groupFilter) return null;
        if (!checkParamActive(c.condition, sliceState, globalState)) return null;
        const Component = componentRegistry.get(c.componentId);
        if (!Component) return null;
        return (
            <div key={`custom-${c.componentId}-${c.group != null ? c.group + '-' + idx : idx}`} className={`flex flex-col ${isDisabled ? 'grayscale opacity-30 pointer-events-none' : ''}`}>
                <Component featureId={featureId} sliceState={sliceState} actions={actions} hints={effectiveHints} keyframes={keyframes} {...c.props} />
            </div>
        );
    };

    // Top-placed customUI renders ABOVE the params.
    feature.customUI?.forEach((c, idx) => {
        if (c.placement !== 'top') return;
        const node = buildCustomItem(c, idx);
        if (node) renderItems.push(node);
    });

    if (hasCollapsibleGroups && groupConfigs) {
        // Group paramRoots by their group property, preserving order
        const groupOrder: string[] = [];
        const groupedParams: Record<string, string[]> = {};
        const ungrouped: string[] = [];

        for (const id of paramRoots) {
            const group = feature.params[id].group;
            if (group && groupConfigs[group]) {
                if (!groupedParams[group]) {
                    groupedParams[group] = [];
                    groupOrder.push(group);
                }
                groupedParams[group].push(id);
            } else {
                ungrouped.push(id);
            }
        }

        // Render ungrouped params first (e.g. engine_settings, hidden)
        renderItems.push(...buildFlatItems(ungrouped));

        // Render each collapsible group
        for (const groupId of groupOrder) {
            const gc = groupConfigs[groupId];
            const groupParams = groupedParams[groupId];

            // Check if any param in this group is visible
            const visibleItems = buildFlatItems(groupParams);
            if (visibleItems.every(item => item === null)) continue;

            const groupTooltipTitle = effectiveHints === 'tooltip' && gc.description ? gc.description : undefined;
            if (gc.collapsible) {
                const filtered = visibleItems.filter(Boolean);
                renderItems.push(
                    <div key={`group-${groupId}`} data-help-id={gc.helpId} title={groupTooltipTitle}>
                        <CollapsibleSection
                            label={gc.label}
                            open={!collapsedGroups.has(groupId)}
                            onToggle={() => toggleGroup(groupId)}
                            defaultOpen={true}
                            variant="panel"
                        >
                            <div className="flex flex-col">
                                {effectiveHints === 'inline' && gc.description &&
                                    <Hint key={`group-desc-${groupId}`} text={gc.description} helpId={gc.helpId} />}
                                {filtered.map((item, idx) => (
                                    <div key={idx}>{item}</div>
                                ))}
                                <div className="ml-[9px] border-b border-line/10 rounded-bl mb-0.5" />
                            </div>
                        </CollapsibleSection>
                    </div>
                );
            } else {
                renderItems.push(
                    <div key={`group-${groupId}`} data-help-id={gc.helpId} title={groupTooltipTitle} className="flex flex-col">
                        {effectiveHints === 'inline' && gc.description &&
                            <Hint key={`group-desc-${groupId}`} text={gc.description} helpId={gc.helpId} />}
                        {visibleItems}
                    </div>
                );
            }
        }
    } else {
        renderItems.push(...buildFlatItems(paramRoots));
    }

    // Bottom-placed customUI (the default) renders AFTER the params.
    feature.customUI?.forEach((c, idx) => {
        if (c.placement === 'top') return; // already rendered above
        const node = buildCustomItem(c, idx);
        if (node) renderItems.push(node);
    });

    // When the panel is rendering a single group via groupFilter, surface
    // that group's helpId on the outer wrapper so right-click context
    // menus and a header-level hint can pick it up.
    const filteredGroupConfig = groupFilter ? groupConfigs?.[groupFilter] : undefined;
    const outerHelpId = filteredGroupConfig?.helpId;
    const outerHint = effectiveHints === 'inline' && filteredGroupConfig?.description &&
        <Hint key={`group-desc-${groupFilter}`} text={filteredGroupConfig.description} helpId={filteredGroupConfig.helpId} />;
    const outerTooltipTitle = effectiveHints === 'tooltip' && filteredGroupConfig?.description ? filteredGroupConfig.description : undefined;

    return (
        <div
            className={`flex flex-col relative ${className || ''}`}
            data-help-id={outerHelpId}
            title={outerTooltipTitle}
            onContextMenu={handleContextMenu}
        >
            {outerHint}
            {renderItems}
            {confirming && (
                <div className="absolute inset-0 z-50">
                    <div className="bg-surface border border-line/20 rounded shadow-2xl overflow-hidden h-full flex flex-col">
                        <div className="flex items-center gap-2 p-2 border-b border-line/10 bg-line/5">
                            <AlertIcon />
                            <SectionLabel color="text-fg-tertiary">Warning</SectionLabel>
                        </div>
                        <div className="p-3 flex-1 flex flex-col justify-between">
                            <p className="text-[10px] text-fg-muted leading-relaxed whitespace-pre-wrap">{confirming.message}</p>
                            <div className="flex gap-1 mt-4">
                                <button onClick={() => setConfirming(null)} className="flex-1 py-1.5 bg-surface-header text-fg-tertiary text-[9px] font-bold rounded border border-line/10 hover:bg-fg-ghost transition-colors">Cancel</button>
                                <button onClick={handleConfirmedUpdate} className="flex-1 py-1.5 bg-accent-900/50 text-accent-300 text-[9px] font-bold rounded border border-accent-500/30 hover:bg-accent-900 transition-colors">Confirm</button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
