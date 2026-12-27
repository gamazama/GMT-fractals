/**
 * GMT UI-component registrations for componentRegistry.
 *
 * Call `registerGmtUi()` once at app boot (after the engine's
 * `registerUI()` has populated generic entries like `auto-feature-panel`).
 * This registers GMT-specific widgets that the PanelManifest's
 * `component:` / `widgets:` references expect to exist.
 *
 * Scope of this first pass:
 *   - Widget components that slot into AutoFeaturePanel via each
 *     feature's `customUI` entries (ColoringHistogram, scene widgets,
 *     JuliaRandomize).
 *   - Bespoke `panel-*` components that the manifest's panel entries
 *     reference by `component:` (ShaderCompilerPanel, CameraManagerPanel).
 *
 * Deferred:
 *   - FormulaPanel / ScenePanel / RenderPanel / ColoringPanel /
 *     QualityPanel / LightPanel — GMT's pre-extraction hand-written
 *     panels. The PanelManifest replaces them with AutoFeaturePanel
 *     stacks + widget slots. Ports only if/when the manifest can't
 *     express something GMT needed.
 *   - FlowEditor (panel-graph) — Modular formula graph editor. Needs
 *     the flow/ subsystem which isn't ported yet.
 *   - AudioPanel, DrawingPanel — deferred; AutoFeaturePanel covers
 *     their basic param surface.
 */

import React, { useEffect } from 'react';
import { componentRegistry, FeatureComponentProps } from '../../components/registry/ComponentRegistry';
import { registerTick, TICK_PHASE } from '../engine/TickRegistry';
import { useEngineStore } from '../../store/engineStore';
import { isPhone } from '../../engine/HardwareDetection';
import { lowFpsTick } from '../components/viewport/LowFpsWarning';

// --- Widget components ---
import { ColoringHistogram } from '../components/panels/gradient/ColoringHistogram';
import { MapHistogram } from '../components/panels/gradient/MapHistogram';
import { GRADIENT_PREVIEW_MAPS, GradientPreviewLayer1, GradientPreviewLayer2 } from '../components/panels/gradient/GradientPreview';
import { TexturingSourceToggle } from '../components/panels/gradient/TexturingSourceToggle';
import { HistogramLayerMarker } from '../components/panels/gradient/HistogramLayerMarker';
import { JuliaRandomize } from '../components/widgets/JuliaRandomize';
import { EnvAlignButton } from '../components/widgets/EnvAlignButton';
import { EnvironmentPad } from '../components/widgets/EnvironmentPad';
import { EnvironmentKind } from '../components/widgets/EnvironmentKind';
import { EnvironmentLooks } from '../components/widgets/EnvironmentLooks';
import { InteractionPicker } from '../../components/InteractionPicker';
import { FormulaSelect } from '../components/panels/formula/FormulaSelect';
import { QualityRenderControls } from '../components/panels/quality/QualityRenderControls';
import LightPanelControls from '../components/panels/lighting/LightPanelControls';
import { FormulaParamsWidget } from '../components/panels/formula/FormulaParamsWidget';
import { WeaveSection } from '../components/panels/formula/WeaveSection';
// LfoList lifted to engine/components/modulation. installModulationUI()
// registers `'lfo-list'` so the manifest entry below would normally be
// redundant — but app-gmt installs UI components from this single
// registerGmtUi() pass and we keep the explicit registration for
// audit-traceability. setLfoListConfig (also from the lifted module)
// configures GMT's defaults — see app-gmt/main.tsx.
import { LfoList } from '../../engine/components/modulation';
import LightGizmo, { tick as lightGizmoTick } from './lighting/LightGizmo';
import { RotationGizmoOverlay, tick as rotationGizmoTick } from './rotation_gizmo/RotationGizmoOverlay';
import { DrawingOverlay, tick as drawingOverlayTick } from './drawing/DrawingOverlay';
import { DrawingPanel } from './drawing/DrawingPanel';
import { WebcamOverlay } from '../../engine/features/webcam/WebcamOverlay';
import { DebugToolsOverlay } from '../../engine/features/debug_tools/DebugToolsOverlay';
import {
    ColorGradingHistogram,
    OpticsControls,
    OpticsDofControls,
    NavigationControls,
} from '../components/panels/scene_widgets';

// --- Bespoke panel components ---
import { ShaderCompilerPanel } from '../components/panels/ShaderCompilerPanel';
import { CameraManagerPanel } from './camera_manager/CameraManagerPanel';
import { FeedbackPanel } from '../feedback/FeedbackPanel';
import React_FlowEditor from '../components/panels/flow/FlowEditor';

// ── Connectors: widgets that need to subscribe to store-managed
// histogram probe registration (coloring + scene color grading).

const useHistogramRegistration = (
    register: (() => void) | undefined,
    unregister: (() => void) | undefined,
) => {
    useEffect(() => {
        if (!register || !unregister) return;
        register();
        return () => unregister();
    }, [register, unregister]);
};

const ConnectedColoringHistogram: React.FC<FeatureComponentProps> = (props) => {
    const histogramData = useEngineStore((s) => (s as any).histogramData);
    const histogramLoading = useEngineStore((s) => (s as any).histogramLoading);
    const autoUpdate = useEngineStore((s) => (s as any).histogramAutoUpdate);
    const setAuto = useEngineStore((s) => (s as any).setHistogramAutoUpdate);
    const refresh = useEngineStore((s) => (s as any).refreshHistogram);
    const liveModulations = useEngineStore((s) => (s as any).liveModulations);

    useHistogramRegistration(
        useEngineStore((s) => (s as any).registerHistogram),
        useEngineStore((s) => (s as any).unregisterHistogram),
    );

    const handleChange = (partial: any) => {
        const setAction = (useEngineStore.getState() as any).setColoring;
        if (setAction) setAction(partial);
    };

    return (
        <ColoringHistogram
            layer={(props as any).layer}
            state={props.sliceState as any}
            histogramData={histogramData}
            onChange={handleChange}
            onRefresh={refresh}
            autoUpdate={autoUpdate}
            onToggleAuto={() => setAuto(!autoUpdate)}
            liveModulations={liveModulations}
            isLoading={histogramLoading}
        />
    );
};

const ConnectedGradingHistogram: React.FC<FeatureComponentProps> = (props) => {
    useHistogramRegistration(
        useEngineStore((s) => (s as any).registerSceneHistogram),
        useEngineStore((s) => (s as any).unregisterSceneHistogram),
    );
    return <ColorGradingHistogram {...props as any} />;
};

// FormulaSelect wrapper — reads the current formula + setFormula from
// the store. Registered as 'formula-select' and slotted above the
// Formula panel via widgets.before (see engine-gmt/panels.ts).
const ConnectedFormulaSelect: React.FC = () => {
    const formula = useEngineStore((s) => s.formula);
    const setFormula = useEngineStore((s) => s.setFormula);
    return (
        <div className="px-2 pb-2">
            <FormulaSelect value={formula as any} onChange={(f: any) => setFormula(f)} />
        </div>
    );
};

// Formula-panel footer reminding users of the global 'H' hints toggle
// (Help plugin binds H -> store.showHints). Only shown while hints are on,
// so it reads as one of the hints it describes.
const HintsFooter: React.FC = () => {
    const showHints = useEngineStore((s) => s.showHints);
    if (!showHints || isPhone()) return null;
    return (
        <div className="text-[9px] text-fg-dim text-center mt-6 pb-2 opacity-50 font-mono">
            PRESS 'H' TO TOGGLE HINTS
        </div>
    );
};

// ── Entry point ────────────────────────────────────────────────────

export const registerGmtUi = () => {
    // Widgets — auto-slotted by AutoFeaturePanel via each feature's customUI.
    componentRegistry.register('coloring-histogram', ConnectedColoringHistogram);
    componentRegistry.register('gradient-preview-layer1', GradientPreviewLayer1);
    componentRegistry.register('gradient-preview-layer2', GradientPreviewLayer2);
    componentRegistry.register('map-histogram', MapHistogram);
    GRADIENT_PREVIEW_MAPS.forEach((Preview, i) => componentRegistry.register(`gradient-preview-map${i + 1}`, Preview));
    componentRegistry.register('texturing-source-toggle', TexturingSourceToggle);
    componentRegistry.register('coloring-histogram-layer-marker', HistogramLayerMarker);
    componentRegistry.register('julia-randomize', JuliaRandomize);
    componentRegistry.register('env-align', EnvAlignButton);
    componentRegistry.register('env-pad', EnvironmentPad);
    componentRegistry.register('env-kind', EnvironmentKind);
    componentRegistry.register('env-looks', EnvironmentLooks);
    componentRegistry.register('interaction-picker', InteractionPicker);
    componentRegistry.register('formula-select', ConnectedFormulaSelect);
    componentRegistry.register('quality-render-controls', QualityRenderControls);
    componentRegistry.register('hints-footer', HintsFooter);
    componentRegistry.register('light-panel-controls', LightPanelControls);
    componentRegistry.register('formula-params', FormulaParamsWidget);
    componentRegistry.register('weave-section', WeaveSection);

    // LfoList no longer needs a store-wrapping shim — the lifted
    // version reads the engine store itself via useEngineStore.
    componentRegistry.register('lfo-list', LfoList);
    componentRegistry.register('overlay-lighting', LightGizmo);
    registerTick('lightGizmoTick', TICK_PHASE.OVERLAY, lightGizmoTick);

    componentRegistry.register('overlay-rotation-gizmo', RotationGizmoOverlay);
    registerTick('rotationGizmoTick', TICK_PHASE.OVERLAY, rotationGizmoTick);

    componentRegistry.register('overlay-drawing', DrawingOverlay);
    registerTick('drawingOverlayTick', TICK_PHASE.OVERLAY, drawingOverlayTick);
    componentRegistry.register('panel-drawing', DrawingPanel);

    // Measures for the Low FPS warning (AppGmt mounts <LowFpsWarning/>).
    registerTick('lowFpsTick', TICK_PHASE.UI, lowFpsTick);

    componentRegistry.register('overlay-webcam', WebcamOverlay);
    componentRegistry.register('overlay-debug-tools', DebugToolsOverlay);

    // Scene widgets — slotted via optics / navigation / colorGrading customUI.
    componentRegistry.register('scene-histogram', ConnectedGradingHistogram);
    componentRegistry.register('optics-controls', OpticsControls);
    componentRegistry.register('optics-dof-controls', OpticsDofControls);
    componentRegistry.register('navigation-controls', NavigationControls);

    // Bespoke panels — manifest references these by `component:`.
    componentRegistry.register('panel-shader-compiler', ShaderCompilerPanel);
    componentRegistry.register('panel-cameramanager', CameraManagerPanel);
    componentRegistry.register('panel-feedback', FeedbackPanel);
    componentRegistry.register('panel-graph', React_FlowEditor);
};
