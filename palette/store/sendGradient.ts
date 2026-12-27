/**
 * sendGradient, toggleKept — what a click on a gradient does, in every app.
 *
 * sendGradient is the one way a gradient from My Gradients reaches a destination, whoever sent it:
 * Choose in an editor, a click in the My Gradients window, a drop on a gradient. One undo step.
 *
 * The gradient it replaces is remembered under Recent when it was nowhere on the shelf, so a
 * handmade one is never lost to a click. Not the param's own default, and not one flat colour.
 */
import { featureRegistry } from '../../engine/FeatureSystem';
import type { SendTarget } from '../../store/sendTargetRegistry';
import type { GradientConfig } from '../../types';
import { configToName } from '../core/facetName';
import { isFlatGradient } from '../core/explorerHandoff';
import type { FavientDragPayload } from '../core/favientDnd';
import { favientSig, keptAs, useFavientsStore } from './favientsStore';
import { readTargetConfig, toStudioConfig } from './gradientStudio';
import { paramEdit } from './paramUndoBracket';

const rememberReplaced = ({ editsParam, label }: SendTarget<FavientDragPayload>, next: GradientConfig): void => {
  const was = editsParam && readTargetConfig(editsParam);
  if (!was || isFlatGradient(was)) return;
  const sig = favientSig(was);
  const initial = toStudioConfig(featureRegistry.get(editsParam.featureId)?.params[editsParam.paramKey]?.default);
  if (sig === favientSig(next) || (initial && sig === favientSig(initial))) return;
  const shelf = useFavientsStore.getState();
  if (!shelf.isFav(was)) shelf.collectRecent(was, configToName(was), label);
};

export const sendGradient = (target: SendTarget<FavientDragPayload>, payload: FavientDragPayload): void =>
  paramEdit(() => {
    rememberReplaced(target, payload.config);
    target.apply(payload);
  });

/** The ♥: file `config` with the user's own gradients, or take it out again. One undo step. A starter
 *  preset or a recent one keeps its name. */
export const toggleKept = (config: GradientConfig): void =>
  paramEdit(() => {
    const shelf = useFavientsStore.getState();
    const kept = keptAs(shelf.favients, config);
    if (kept) { shelf.remove(kept.id); return; }
    const sig = favientSig(config);
    const known = shelf.favients.find((f) => favientSig(f.config) === sig);
    shelf.add(config, known?.name ?? configToName(config), known?.source ?? 'Stops', known?.origin);
  });
