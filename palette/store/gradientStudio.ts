/**
 * gradientStudio — the state of the GRADIENT PANEL: which gradient param is being worked on, and
 * which of its four faces is open: Presets, Curves, Adjust or Paint (owner, 2026-12-27: one panel in
 * place of Choose, the My Gradients window and the Gradient Studio, whose name this file keeps).
 *
 * ONE FACE IS OPEN, ON ONE GRADIENT. Every gradient param on screen has a panel
 * (`palette/components/GradientPanel.tsx`); opening a face in one closes the other's. The same panel
 * can float as a window, and then the window is where the open face shows. `usePanelOnScreen` keeps the
 * face going when one gradient's editor is replaced by the next one's (GMT's layers), and gives the
 * face to the first panel that comes up when none has it.
 *
 * WHAT IT EDITS. A `StudioTarget` — a DDFS gradient param by `(featureId, paramKey)`. It is read from
 * the engine store and written through the feature's own setter, as any slider's is, so the texture,
 * undo and scene presets see an ordinary edit. Nothing here names an app's feature.
 *
 * CURVES, ADJUST AND PAINT ARE THE EXPLORER'S, SHARED (not ported): `palette/components/faces/CurvesFace.tsx`,
 * `faces/AdjustFace.tsx` and `palette/components/paint/`. Their state is the stores they always
 * used — the dials are the `paletteGenerator` DDFS slice, the curves are `generatorStore`, the
 * painting is `paintStore` — and both hosts share those (never on the same page).
 *
 * A FACE IS PREVIEWED, AND BAKED WHEN YOU LEAVE IT (owner, 2026-09-26: "like gradient editor, lets
 * have it bake on close/apply (undoable)" — the Explorer's paradigm, "every application bakes a new
 * state and starts from fresh"):
 *   • While Curves / Adjust / Paint are live, the PARAM IS NOT WRITTEN. The fractal shows the
 *     result through a RENDER-ONLY preview (`previewGradient`: the param's own uniform, sent the
 *     buffer the setter would send), so the store — and therefore undo, a scene save and the
 *     inline editor — keep the gradient as it was. That is what makes the source of a live face
 *     simply "the param": an undo, or an edit of a knot while a face is open, changes
 *     the source and the preview follows it.
 *   • BAKE (`bakeStudio`) writes the result and resets the dials and curves in ONE `paramGroup` —
 *     one undo entry whose Ctrl+Z gives back the gradient AND the dials that made the result, so
 *     the face (if still open) shows the same preview again. Adjust's Apply, leaving Curves or
 *     Adjust by a tab, going to another gradient and leaving the panel's tab all bake. Paint's
 *     Apply is `commitPaint`, whose sink here writes the painted ramp (installed by
 *     `palette/installGradientStudio.ts`).
 *   • CANCEL (`cancelStudioFace`, Esc) is each face's own: Adjust's `resetAdjust`, Paint's
 *     `discardPaint`, and for an edited Curves the curves dropped in one entry.
 *   • An UNTOUCHED Curves fit is the source restated — leaving it drops the fit outside undo and
 *     bakes nothing (the Explorer's "peek"). Entering Curves fits OUTSIDE undo too, so looking in
 *     costs no undo step; the first curve edit's own bracket holds the fit as its "before".
 *
 * The output FORM follows ADR-0122 through the shared pipeline (`runWorkingPipeline`): a gradient
 * with stops keeps stops (fitted at the Detail budget), a ramp stays a ramp unless a cheap fit is
 * faithful, and Paint always lands a ramp (ADR-0129; owner, same day: "stops as a ramp is fine").
 * The param's own `colorSpace` is kept — a coloring layer is 'linear', the sky 'srgb', and the
 * pipeline works in display space whatever the texture hint says.
 *
 * @see docs/adr/0130-gmt-hosts-the-explorer-faces.md
 * @see palette/components/GradientPanel.tsx · palette/components/GradientStudioPanel.tsx (the window) ·
 *   palette/installGradientStudio.ts
 * @see docs/adr/0111-working-pipeline-input-slot.md · docs/adr/0122-the-ramp-is-the-gradient.md
 * @see docs/adr/0129-the-paint-face-paints-a-ramp.md
 *
 * @assumption The render-only preview lasts until something re-sends the param's uniform — a
 *   setter call, a scene load, a shader rebuild that re-syncs every uniform. The panel re-sends the
 *   preview whenever its inputs change, but a rebuild with nothing else moving shows the stored
 *   gradient until the next change. Nothing tests this.
 */

import { useEffect } from 'react';
import { create } from 'zustand';
import { useEngineStore } from '../../store/engineStore';
import { featureRegistry } from '../../engine/FeatureSystem';
import { getSendTargets, sendTargetText, type SendTarget } from '../../store/sendTargetRegistry';
import { safeLocalGet, safeLocalSet } from '../../store/safeLocalStorage';
import { FractalEvents } from '../../engine/FractalEvents';
import { generateGradientTextureBuffer, gradientDisplayRamp } from '../../utils/colorUtils';
import type { GradientConfig, GradientStop } from '../../types';
import type { RGB } from '../core/oklab';
import { coerceGradientConfig, flatAsTwoStops } from '../core/editorConfig';
import { setGradientParamPreview } from '../../components/gradient/gradientParamPreview';
import { runWorkingPipeline, channelsOfConfig, isIdentityAdjust } from '../core/workingPipeline';
import type { Channels, GeneratorParams } from '../core/generatorPipeline';
import { DEFAULT_CURVE_SPACE } from '../core/curveSpaces';
import {
  useGeneratorStore,
  readAdjustParamsNow,
  readSampledCurvesNow,
  fitChannelsToTracks,
  setGeneratorSlice,
  MAIN_DEFAULTS,
} from './generatorStore';
import { paramEdit, paramGroup } from './paramUndoBracket';
import { commitPaint, discardPaint, hasPainting, endPaintSession } from './paintStore';

export type StudioFace = 'presets' | 'curves' | 'adjust' | 'paint';
export const STUDIO_FACES: { face: StudioFace; label: string; title: string }[] = [
  { face: 'presets', label: 'Presets', title: 'Choose a gradient: the built-in ones, your own and the recent ones' },
  { face: 'curves', label: 'Curves', title: 'Shape the lightness, chroma and hue curves' },
  { face: 'adjust', label: 'Adjust', title: 'Hue, chroma, contrast, lightness, posterize, scale, mirror, phase, noise' },
  { face: 'paint', label: 'Paint', title: 'Paint on the gradient — brushes, blend modes, smudge, soften, sharpen, clone' },
];

/** A DDFS gradient param. */
export interface StudioTarget {
  featureId: string;
  paramKey: string;
}

/** The window's manifest id (`installGradientStudio`'s `gradientStudioPanelEntry`). */
export const STUDIO_PANEL_ID = 'GradientStudio';

interface StudioState {
  target: StudioTarget | null;
  /** The open face, or null: only the gradient shows. */
  face: StudioFace | null;
}

export const useGradientStudio = create<StudioState>(() => ({ target: null, face: null }));

export const sameTarget = (a: StudioTarget | null | undefined, b: StudioTarget | null | undefined): boolean =>
  !!a && !!b && a.featureId === b.featureId && a.paramKey === b.paramKey;

// --- the param -----------------------------------------------------------------------------------

type AnyStore = Record<string, unknown>;

/** The param's raw value (a legacy stop array or a config), or undefined. */
export const readTargetRaw = (t: StudioTarget): GradientStop[] | GradientConfig | undefined =>
  ((useEngineStore.getState() as unknown as AnyStore)[t.featureId] as AnyStore | undefined)?.[t.paramKey] as GradientStop[] | GradientConfig | undefined;

/** A raw param value as a config of either form — a legacy stop array reads the way the editor
 *  reads it (sRGB, OkLCh blend), so a Studio write of it bakes the same texture. */
export const toStudioConfig = (raw: GradientStop[] | GradientConfig | undefined | null): GradientConfig | null => {
  if (!raw) return null;
  if (Array.isArray(raw)) return raw.length ? { stops: raw, colorSpace: 'srgb', blendSpace: 'oklab' } : null;
  return coerceGradientConfig(flatAsTwoStops(raw));
};

export const readTargetConfig = (t: StudioTarget): GradientConfig | null => toStudioConfig(readTargetRaw(t));

/** Write the param through its feature's setter — the inline editor's route. */
export const writeTarget = (t: StudioTarget, config: GradientConfig | GradientStop[]): void => {
  const setter = (useEngineStore.getState() as unknown as Record<string, unknown>)[`set${t.featureId.charAt(0).toUpperCase()}${t.featureId.slice(1)}`];
  if (typeof setter === 'function') (setter as (p: Record<string, unknown>) => void)({ [t.paramKey]: config });
};

/**
 * RENDER-ONLY: send `config`'s texture to the param's uniform without touching the store — what
 * the setter's own emit does (grep `isGradientBuffer` in store/createFeatureSlice.ts) — and publish
 * it for the other surfaces that draw the param (`components/gradient/gradientParamPreview.ts`).
 * `null` re-sends the stored value and clears the published preview, i.e. ends a preview.
 * A param with no `uniform` gets the publication alone: its host draws the preview itself from
 * that (Deep Zoom: `deep-zoom/GradientSync.tsx`).
 */
export const previewGradient = (t: StudioTarget, config: GradientConfig | null): void => {
  // every other surface that draws this param shows the preview too (the sidebar editor's bar, the
  // section header strip) — or it would disagree with the fractal until the bake
  setGradientParamPreview(t.featureId, t.paramKey, config);
  const def = featureRegistry.get(t.featureId)?.params?.[t.paramKey] as { uniform?: string; noAccumReset?: boolean } | undefined;
  if (!def?.uniform) return;
  const value = config ?? readTargetRaw(t);
  if (!value) return;
  FractalEvents.emit('uniform', { key: def.uniform, value: { isGradientBuffer: true, buffer: generateGradientTextureBuffer(value), source: value }, noAccumReset: !!def.noAccumReset });
};

/** What the window calls the gradient it is on: the send target that edits it ("Coloring · Layer
 *  1"), else the param's own label, else its key. */
export const targetLabel = (t: StudioTarget, sendTargets: Pick<SendTarget, 'label' | 'detail' | 'editsParam'>[]): string => {
  const st = sendTargets.find((s) => sameTarget(s.editsParam, t));
  if (st) return sendTargetText(st);
  const def = featureRegistry.get(t.featureId);
  const p = def?.params?.[t.paramKey] as { label?: string } | undefined;
  return p?.label ? `${def?.name ?? t.featureId} · ${p.label}` : t.paramKey;
};

// --- the derive ----------------------------------------------------------------------------------

export interface StudioDerived {
  base: Channels;
  final: Channels;
  /** What the gradient looks like with the live face applied. */
  ramp: RGB[];
  /** `ramp` as a RAMP config in the param's colour space — the preview's texture, exact and cheap
   *  (no stop fit), or the source itself when nothing applies. */
  preview: GradientConfig;
  /** Nothing applies: the face would bake nothing. */
  passthrough: boolean;
}

/**
 * The live result over `src`. `fit` false (a preview) skips the stop fit: the pipeline's held-fit
 * path turns a held RAMP config into the live ramp for one encode (grep `recolourHeldFit`), which is
 * exact — so the preview is never the coarser knots a fit would give. `fit` true is the bake.
 */
const runStudio = (src: GradientConfig, params: GeneratorParams, curves: Partial<Channels> | null, fit: boolean) => {
  const g = useGeneratorStore.getState();
  const held: GradientConfig | null = fit ? null : { stops: [], ramp: '', colorSpace: src.colorSpace, blendSpace: src.blendSpace };
  return runWorkingPipeline(channelsOfConfig(src), params, curves, g.noiseSeed, g.detail, src, [], held, !g.tracksEdited);
};

export const deriveStudio = (src: GradientConfig, params: GeneratorParams, curves: Partial<Channels> | null): StudioDerived => {
  const core = runStudio(src, params, curves, false);
  const same = core.passthrough || core.restated;
  return { base: core.base, final: core.final, ramp: core.ramp, preview: same ? src : core.config, passthrough: same };
};

/** The source's display ramp (what Paint paints on). */
export const displayRampOf = (c: GradientConfig): RGB[] => gradientDisplayRamp(c);

// --- the faces -----------------------------------------------------------------------------------

/** Anything a bake would write: live curves, or dials off the identity. */
const pending = (): boolean => !!readSampledCurvesNow() || !isIdentityAdjust(readAdjustParamsNow());

/** The curves axes are not sticky — back to the default once no tracks are left (the Explorer's
 *  `resetBareCurveSpace`). */
const bareCurves = { tracks: null, curvesOn: false, tracksEdited: false, curveSpace: DEFAULT_CURVE_SPACE } as const;

/**
 * BAKE: the live Curves / Adjust result becomes the param, the dials reset and the curves go — one
 * undo entry. An untouched fit with the dials at rest bakes nothing and is dropped OUTSIDE undo (it
 * was fitted outside undo — see `enterCurves`). A no-op with nothing pending.
 * `moving`: the panel is going to another gradient. The entry then holds the gradient alone, or its
 * undo would put this one's dials on that one.
 */
export const bakeStudio = (moving = false): void => {
  const t = useGradientStudio.getState().target;
  const src = t && readTargetConfig(t);
  if (!t || !src || !pending()) return;
  const core = runStudio(src, readAdjustParamsNow(), readSampledCurvesNow(), true);
  if (core.passthrough || core.restated) {
    useGeneratorStore.setState(bareCurves);
    return;
  }
  const out: GradientConfig = { ...core.config, colorSpace: src.colorSpace };
  const rest = (): void => {
    setGeneratorSlice({ ...MAIN_DEFAULTS });
    useGeneratorStore.setState(bareCurves);
  };
  paramGroup(() => {
    writeTarget(t, out);
    if (!moving) rest();
  });
  if (moving) rest();
};

/** Entering Curves: fit the param's gradient, OUTSIDE undo (no entry for looking in), or turn on
 *  curves that are already there. The face's own mount fit is the fallback and finds them. */
const enterCurves = (t: StudioTarget): void => {
  const src = readTargetConfig(t);
  const g = useGeneratorStore.getState();
  if (!g.tracks && src) useGeneratorStore.setState({ tracks: fitChannelsToTracks(channelsOfConfig(src), g.detail, g.smooth, g.curveSpace), curvesOn: true, tracksEdited: false });
  else if (g.tracks && !g.curvesOn) useGeneratorStore.setState({ curvesOn: true });
};

/** Leaving a face commits it: Paint applies, Curves / Adjust bake. */
const leaveFace = (moving: boolean): void => {
  const { face } = useGradientStudio.getState();
  if (face === 'paint') {
    commitPaint();
    endPaintSession();
  } else if (face === 'curves' || face === 'adjust') bakeStudio(moving);
};

/** Apply what is live and keep the face open: the ♥, before it keeps the gradient. */
export const applyStudioFace = (): void => {
  const { target, face } = useGradientStudio.getState();
  if (face === 'paint') commitPaint();
  else bakeStudio();
  if (face === 'curves' && target) enterCurves(target);
};

const LS_CLOSED = 'gmt.gradient.closed';

/** What a panel that comes up fresh opens with: Presets, unless the user last closed theirs or the app
 *  has it start closed. */
const freshFace = (t: StudioTarget): StudioFace | null => (safeLocalGet(LS_CLOSED) === '1' || editing(t)?.startsClosed ? null : 'presets');

const show = (target: StudioTarget, face: StudioFace | null): void => {
  const s = useGradientStudio.getState();
  const same = sameTarget(s.target, target);
  if (s.face === face && same) return;
  leaveFace(!same);
  if (face === 'curves') enterCurves(target);
  useGradientStudio.setState({ target: { featureId: target.featureId, paramKey: target.paramKey }, face });
};

/** Open `face` on the gradient `target`, or close what is open (`null`). What was open commits.
 *  `remember`: the user's own choice, which a panel that comes up fresh follows. */
export const openStudioFace = (target: StudioTarget, face: StudioFace | null, remember = true): void => {
  show(target, face);
  if (remember) safeLocalSet(LS_CLOSED, face ? '0' : '1');
};

/**
 * Esc on a face: that face's own cancel, then closed. Adjust with dials moved → `resetAdjust`
 * (Adjust's Cancel, one entry); an EDITED Curves → the curves dropped (one entry); Paint with
 * strokes → `discardPaint` (nothing was written, no entry); anything untouched leaves as a tab does.
 */
export const cancelStudioFace = (): void => {
  const { face, target } = useGradientStudio.getState();
  const g = useGeneratorStore.getState();
  if (face === 'adjust' && !isIdentityAdjust(readAdjustParamsNow())) g.resetAdjust();
  else if (face === 'curves' && g.tracks && g.tracksEdited) paramEdit(() => useGeneratorStore.setState(bareCurves));
  else if (face === 'paint' && hasPainting()) discardPaint();
  if (target) show(target, null);
};

// --- the panels on screen ------------------------------------------------------------------------

/** The gradients whose panel is on screen, the newest last. */
const onScreen: StudioTarget[] = [];
const isOnScreen = (t: StudioTarget | null): boolean => onScreen.some((o) => sameTarget(o, t));
/** The working gradient's panel has just gone; one that mounts in the same commit takes its place. */
let replaced = false;

const panelMounted = (t: StudioTarget): (() => void) => {
  const { target, face } = useGradientStudio.getState();
  if (replaced) show(t, face);
  else if (!isStudioWindowOpen() && !isOnScreen(target)) show(t, freshFace(t));
  replaced = false;
  onScreen.push(t);
  return () => {
    onScreen.splice(onScreen.lastIndexOf(t), 1);
    if (!sameTarget(useGradientStudio.getState().target, t)) return;
    replaced = true;
    queueMicrotask(() => {
      if (!replaced) return;
      replaced = false;
      if (!isStudioWindowOpen()) show(onScreen[onScreen.length - 1] ?? t, null);
    });
  };
};

/** `target`'s own panel is on screen while the component is mounted. `on` false for the window. */
export const usePanelOnScreen = (target: StudioTarget, on: boolean): void =>
  useEffect(() => (on ? panelMounted(target) : undefined), [target, on]);

const editing = (t: StudioTarget | null | undefined): SendTarget | undefined => (t ? getSendTargets().find((s) => sameTarget(s.editsParam, t)) : undefined);

/** The gradient being worked on, as a destination: what the Explorer opens on. The app's first
 *  gradient until one has been on screen. */
export const currentSendTarget = (): SendTarget | undefined =>
  editing(useGradientStudio.getState().target) ?? getSendTargets().find((s) => s.editsParam);

// --- the window ----------------------------------------------------------------------------------

/** First-open width. The height follows the panel (bare chrome, `autoHeight`). */
const FIRST_WIDTH = 640;

type Panels = Record<string, { isOpen?: boolean; floatSize?: unknown }>;
type Ui = {
  panels?: Panels;
  isDeviceMobile?: boolean;
  movePanel?: (id: string, zone: 'float' | 'left' | 'right') => void;
  togglePanel?: (id: string, open?: boolean) => void;
  setFloatPosition?: (id: string, x: number, y: number) => void;
  setFloatSize?: (id: string, w: number, h: number) => void;
};
const ui = (): Ui => useEngineStore.getState() as unknown as Ui;
const windowOpen = (s: unknown): boolean => !!(s as Ui).panels?.[STUDIO_PANEL_ID]?.isOpen;

export const isStudioWindowOpen = (): boolean => windowOpen(useEngineStore.getState());
export const useStudioWindowOpen = (): boolean => useEngineStore(windowOpen);

/** Float the panel, on `t`, with the face it had or its Presets. The first time it opens
 *  FIRST_WIDTH wide, centred, near the top: a tray grows downwards. */
export const openStudioWindow = (t: StudioTarget): void => {
  const { face, target } = useGradientStudio.getState();
  show(t, (sameTarget(target, t) && face) || 'presets');
  const st = ui();
  const placed = !!st.panels?.[STUDIO_PANEL_ID]?.floatSize;
  st.movePanel?.(STUDIO_PANEL_ID, 'float');
  if (!placed && typeof window !== 'undefined') {
    const w = Math.min(FIRST_WIDTH, window.innerWidth - 40);
    st.setFloatSize?.(STUDIO_PANEL_ID, w, 0);
    st.setFloatPosition?.(STUDIO_PANEL_ID, Math.max(20, Math.round((window.innerWidth - w) / 2)), 72);
  }
  st.togglePanel?.(STUDIO_PANEL_ID, true);
};

export const closeStudioWindow = (): void => ui().togglePanel?.(STUDIO_PANEL_ID, false);

/** The window closed: its gradient's own panel goes on with the open face, or the face commits. */
export const studioWindowClosed = (): void => {
  const { target } = useGradientStudio.getState();
  if (target && !isOnScreen(target)) show(target, null);
};

/** Bring My Gradients into view: in the panel on screen, else in the window. A phone has no room
 *  for a window, so there the app goes to its gradient. */
export const showMyGradients = (): void => {
  const { target } = useGradientStudio.getState();
  if (isStudioWindowOpen() ? target : isOnScreen(target)) { openStudioFace(target!, 'presets'); return; }
  const at = currentSendTarget();
  if (!at?.editsParam) return;
  if (!ui().isDeviceMobile) { openStudioWindow(at.editsParam); return; }
  safeLocalSet(LS_CLOSED, '0');
  at.reveal?.();
};

/** An app's My Gradients button: the window on Presets, and away again. */
export const toggleMyGradients = (): void => {
  const at = currentSendTarget()?.editsParam;
  if (isStudioWindowOpen()) closeStudioWindow();
  else if (ui().isDeviceMobile) showMyGradients();
  else if (at) { openStudioWindow(at); openStudioFace(at, 'presets'); }
};
