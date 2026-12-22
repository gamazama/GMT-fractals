/**
 * FavientsEditorEntrance — the Favients "saved gradients & presets" button that the
 * Stops editor (`components/AdvancedGradientEditor.tsx`) shows in its header.
 *
 * The editor is engine-core and must not import `palette/`, so this palette-side
 * component is injected through the engine `gradientEditorEntrance` seam in
 * `registerPaletteUI`, which also hands it the editor's CURRENT gradient. All three
 * palette hosts call `registerPaletteUI` and therefore get the entrance — app-gmt,
 * the Gradient Explorer and fluid-toy (grep `registerPaletteUI(` for the call sites).
 * A host that skipped it would leave the slot empty — the old `hasFavients` gating,
 * now without the cross-layer import — but no in-tree host does that today.
 *
 * Two-state button: when the shelf is CLOSED it opens it; when the shelf is already OPEN
 * it ADDS the current gradient (dedup + auto-name, the same as the menu's "Send to
 * Favients") so a second click does something useful instead of a no-op on the
 * already-visible panel.
 *
 * The shelf's Destination FOLLOWS the editor on screen: one that comes up (a layer or a Map opened in
 * the Gradient panel) points it at itself, so a favourite lands on the gradient being worked on, and
 * one that goes (a popup closed) gives it back to the editor still there. A pick in the dropdown
 * stands until then.
 */

import React from 'react';
import type { GradientConfig } from '../../types';
import { getGradientFavientsBridge } from '../../components/gradient/gradientFavients';
import { getSendTargets } from '../../store/sendTargetRegistry';
import { FavientsIcon, FAVIENTS_ACCENT } from './FavientsIcon';
import { revealFavientsPanel, useFavientsPanelShown } from '../store/favientsPanelPersist';
import { useFavientsStore } from '../store/favientsStore';

/** The targets of the editors on screen, the newest last. */
const onScreen: string[] = [];

export const FavientsEditorEntrance: React.FC<{ config: GradientConfig; featureId?: string; paramKey?: string }> = ({ config, featureId, paramKey }) => {
  const panelShown = useFavientsPanelShown();
  // THIS editor's send target, when one declares it edits this (featureId, paramKey).
  const here = featureId && paramKey ? getSendTargets().find(
    (t) => t.editsParam?.featureId === featureId && t.editsParam?.paramKey === paramKey,
  )?.id : undefined;
  React.useEffect(() => {
    if (!here) return;
    const shelf = useFavientsStore.getState;
    onScreen.push(here); shelf().setSelectedTarget(here);
    return () => {
      onScreen.splice(onScreen.lastIndexOf(here), 1);
      const left = onScreen[onScreen.length - 1];
      if (left && shelf().selectedTargetId === here) shelf().setSelectedTarget(left);
    };
  }, [here]);
  const handleClick = (): void => {
    if (here) useFavientsStore.getState().setSelectedTarget(here);
    if (panelShown) {
      // Shelf already on screen — add via the SAME bridge the menu's "Save to My Gradients"
      // uses, so dedup + auto-name + provenance stay defined in one place (registerPaletteUI).
      getGradientFavientsBridge()?.add(config);
    } else {
      // Not visible — bring it into view where it lives: a docked-but-hidden shelf is
      // revealed in its dock; only a floating/unplaced shelf comes up as a float.
      revealFavientsPanel();
    }
  };
  return (
    <button
      className={`gradient-interactive-element flex items-center px-1.5 py-0.5 rounded border border-line/10 ${FAVIENTS_ACCENT.border} hover:bg-line/10 text-[11px] leading-none transition-colors active:scale-95`}
      onClick={handleClick}
      title={panelShown ? 'Add this gradient to My Gradients' : 'My Gradients — saved gradients & presets'}
    >
      <FavientsIcon />
    </button>
  );
};

export default FavientsEditorEntrance;
