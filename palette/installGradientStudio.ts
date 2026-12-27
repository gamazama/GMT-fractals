/**
 * installGradientStudio — the gradient panel in an app: what every gradient param is drawn as
 * (`components/GradientPanel.tsx`), the window it can float in, and Paint's sink. app-gmt, Deep Zoom
 * and Fluid Toy call it; the Explorer never does (it IS the panel's first host). An app whose picture
 * is not driven by uniform events shows a live face by reading the published preview: grep
 * `useGradientParamPreview` in `deep-zoom/GradientSync.tsx`.
 *
 *   • `gradientStudioPanelEntry()` — spread into the app's `applyPanelManifest` list. The window: a
 *     float panel with BARE chrome (`PanelDefinition.chrome`), closed at boot.
 *   • `installGradientStudio()` — registrations; call before the first render.
 *   • `mountGradientStudio()` — the close watcher; call AFTER `applyPanelManifest`.
 *
 * @see palette/store/gradientStudio.ts
 */

import React from 'react';
import type { PanelDefinition } from '../engine/PanelManifest';
import { componentRegistry } from '../components/registry/ComponentRegistry';
import { setGradientParamPanel, type GradientParamPanelProps } from '../components/gradient/gradientParamPanel';
import { useEngineStore } from '../store/engineStore';
import { makeRampGradient } from '../utils/gradientRamp';
import { setPaintSink } from './store/paintStore';
import { STUDIO_PANEL_ID, isStudioWindowOpen, readTargetConfig, studioWindowClosed, useGradientStudio, writeTarget } from './store/gradientStudio';
import { lazyWithFallback } from '../components/ui/lazyWithFallback';

// They carry the stops editor, the curve editor and the paint face, so they load when the first
// gradient is shown. A failed chunk shows the reload notice in place, not a dead app.
const LazyPanel = lazyWithFallback(() => import('./components/GradientPanel'), 'The gradient editor');
const LazyWindow = lazyWithFallback(() => import('./components/GradientStudioPanel'), 'The gradient window');
const ParamPanel: React.FC<GradientParamPanelProps> = (props) => React.createElement(LazyPanel, props);
const WindowHost: React.FC = () => React.createElement(React.Suspense, { fallback: null }, React.createElement(LazyWindow));

export const gradientStudioPanelEntry = (opts: { order?: number } = {}): PanelDefinition => ({
  id: STUDIO_PANEL_ID,
  label: 'Gradient',
  dock: 'float',
  order: opts.order ?? 95,
  component: 'panel-gradient-studio',
  isCore: false,
  // its card IS the window (its name row drags it, its sides resize it) and it never docks
  chrome: 'bare',
});

export const installGradientStudio = (): void => {
  componentRegistry.register('panel-gradient-studio', WindowHost);
  setGradientParamPanel(ParamPanel);
  // Paint's Apply lands on the param being worked on, as a ramp in that param's colour space
  // (inside commitPaint's undo group).
  setPaintSink({
    write: (ramp) => {
      const t = useGradientStudio.getState().target;
      if (!t) return;
      const src = readTargetConfig(t);
      writeTarget(t, makeRampGradient(ramp, src?.colorSpace ?? 'srgb', src?.blendSpace ?? 'oklab'));
    },
  });
};

export const mountGradientStudio = (): void => {
  let wasOpen = isStudioWindowOpen();
  useEngineStore.subscribe(() => {
    const open = isStudioWindowOpen();
    if (open === wasOpen) return;
    wasOpen = open;
    // after the close's own `set` has finished — committing a face writes the store too
    if (!open) queueMicrotask(studioWindowClosed);
  });
};
