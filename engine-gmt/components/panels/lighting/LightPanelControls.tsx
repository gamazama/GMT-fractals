import React, { useState, useEffect } from 'react';
import type { EngineStoreState as FractalState, EngineActions as FractalActions } from '../../../../types';
import ToggleSwitch from '../../../../components/ToggleSwitch';
import { useEngineStore } from '../../../../store/engineStore';
import { getLightFromSlice } from '../../../features/lighting';
import { TrashIcon } from '../../../../components/Icons';
import { TabStrip } from '../../../../components/TabStrip';
import { MAX_LIGHTS } from '../../../../data/constants';
import { LightSettingsContent } from '../../../features/lighting/components/LightControls';
import { newLightSizePatch } from '../../../features/lighting/utils/lightMenuUtils';

/**
 * The Light tab (Advanced mode): the lights as tabs, and the chosen light's settings.
 *
 * The settings ARE the Light Studio popup's (`LightSettingsContent`, the light bar in CenterHUD.tsx).
 * This panel had a copy of its own until 2026-12-22, which had fallen behind: no Size, no Sun, no
 * Temperature. Anything a light gains goes in there. The global shadow settings are the panel's own
 * section below this widget (engine-gmt/panels.ts, 'Light').
 */
const LightPanel = ({ state, actions }: { state: FractalState, actions: FractalActions }) => {
    const [activeLight, setActiveLight] = useState(0);
    const lighting = state.lighting;
    const count = lighting.lights.length;

    useEffect(() => {
        if (activeLight >= count && count > 0) setActiveLight(count - 1);
    }, [count, activeLight]);

    const currentLight = getLightFromSlice(lighting, activeLight);

    // add/remove mutate the lighting slice directly, so wrap each in a param
    // transaction to make it undoable (snapshot → diff → push). Same pattern as
    // LightControls' Duplicate/Delete menu actions; addLight snapshots BEFORE the
    // mutation so undo removes the new light rather than reverting its position.
    const handleAddLight = () => {
        actions.handleInteractionStart('param');
        actions.addLight();
        // Its Size: the one the old default Hardness gave a light there (ADR-0154).
        const added = (useEngineStore.getState() as FractalState).lighting?.lights ?? [];
        if (added.length > count) {
            actions.updateLight({ index: added.length - 1, params: newLightSizePatch(added[added.length - 1]) });
        }
        actions.handleInteractionEnd();
        setActiveLight(count);
    };

    const handleRemoveLight = (e: React.MouseEvent) => {
        e.stopPropagation();
        actions.handleInteractionStart('param');
        actions.removeLight(activeLight);
        actions.handleInteractionEnd();
        setActiveLight(Math.max(0, activeLight - 1));
    };

    if (!currentLight) return null;

    return (
        <div data-help-id="panel.light">
            <div className="mb-3">
                <TabStrip
                    items={lighting.lights.map((l, i) => ({ id: i, label: `Light ${i + 1}`, indicator: !!l.visible }))}
                    activeId={activeLight}
                    onSelect={(id) => setActiveLight(id)}
                    onAdd={count < MAX_LIGHTS ? handleAddLight : undefined}
                    addTitle="Add Light"
                />
            </div>

            <div className="flex items-center justify-between mb-3 p-3 bg-surface-header rounded-lg border border-line/5">
                <ToggleSwitch
                    label="Enabled"
                    value={currentLight.visible}
                    onChange={() => actions.updateLight({ index: activeLight, params: { visible: !currentLight.visible } })}
                    color="bg-ok-strong"
                />
                {count > 1 && (
                    <button
                        onClick={handleRemoveLight}
                        className="p-1.5 text-danger hover:text-danger hover:bg-danger/10 rounded ml-2 transition-colors"
                        title="Delete Light"
                    >
                        <TrashIcon />
                    </button>
                )}
            </div>

            {/* `detached`: the form with the position fields. Keyed, as it holds the light's Color / Temperature choice. */}
            <div className={`rounded-lg border border-line/5 transition-opacity duration-200 ${currentLight.visible ? 'opacity-100' : 'opacity-40 pointer-events-none'}`}>
                <LightSettingsContent key={currentLight.id ?? activeLight} index={activeLight} detached />
            </div>

            <div className="mt-3 p-3 bg-surface-header rounded-lg">
                <ToggleSwitch
                    label="Show 3D helpers"
                    value={state.showLightGizmo}
                    onChange={actions.setShowLightGizmo}
                    color="bg-accent-600"
                />
            </div>
        </div>
    );
};

export default LightPanel;
