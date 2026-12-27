/**
 * gradientParamPanel — what `AutoFeaturePanel` draws for a gradient param. The palette suite fills
 * the slot with its gradient panel (`palette/components/GradientPanel.tsx`, through
 * `palette/installGradientStudio.ts`): the editor with Presets, Curves, Adjust and Paint. Engine-core
 * cannot import `palette/`, so the app registers it. An app that registers none gets the bare editor.
 *
 * Side-effect-free at import; no store.
 */
import type { ComponentType } from 'react';
import type { GradientConfig, GradientStop } from '../../types';
import { createSingleSlot } from '../../store/createSingleSlot';

export interface GradientParamPanelProps {
    featureId: string;
    paramKey: string;
    value: GradientStop[] | GradientConfig;
    onChange: (value: GradientStop[] | GradientConfig) => void;
}

const slot = createSingleSlot<ComponentType<GradientParamPanelProps>>();

export const setGradientParamPanel = slot.set;
export const getGradientParamPanel = slot.get;
export const subscribeGradientParamPanel = slot.subscribe;
