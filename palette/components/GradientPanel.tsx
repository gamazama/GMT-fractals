/**
 * GradientPanel — everything there is to do to one gradient, in one place (owner, 2026-12-27):
 *
 *   Presets · Curves · Adjust · Paint            ♥  window  ☰
 *   the gradient and its knots
 *   the tray: the open tab, or the colour of the knot that is selected
 *
 * One thing is open at a time, under the knots. A knot selected takes the tray, and gives it back to
 * the tab that was open when it is let go of. Which tab is open, and on which gradient, is one state
 * for the whole app (`palette/store/gradientStudio.ts`).
 *
 * Every gradient param gets this panel (`components/gradient/gradientParamPanel.ts`), and the window
 * (`GradientStudioPanel.tsx`) is the same component with more room: it floats the gradient's open
 * tab, and the panel it came from then shows the gradient alone.
 *
 * It is built from the Explorer's pieces, not lookalikes: the shared editor, the Curves / Adjust /
 * Paint faces in the `soft` input skin (`PHONE_W`: their phone arrangement, which fits a side panel).
 *
 * THE PREVIEW is sent from here (`useLiveFace`), not from the store: while a face has a result the
 * picture is sent that result (`previewGradient`), and when there is none — or the panel unmounts, or
 * the face moves to another gradient — the stored gradient is sent back.
 *
 * Esc cancels the open face (`cancelStudioFace`) through a shortcut SCOPE pushed only while Curves,
 * Adjust or Paint is open (a scope, not a `when`: grep `resolve` in engine/plugins/Shortcuts.ts for
 * why a `when`-gated key swallows the app's own).
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import AdvancedGradientEditor, { type AdvancedGradientEditorHandle } from '../../components/AdvancedGradientEditor';
import { InputSkinProvider } from '../../components/inputs';
import { Icon } from '../../components/ui/Icon';
import { useGradientParamPreview } from '../../components/gradient/gradientParamPreview';
import type { GradientParamPanelProps } from '../../components/gradient/gradientParamPanel';
import { useShortcut, useShortcutScope } from '../../engine/plugins/Shortcuts';
import { useEngineStore } from '../../store/engineStore';
import { getSendTargets } from '../../store/sendTargetRegistry';
import type { GradientConfig } from '../../types';
import { rgbToHex } from '../../utils/colorUtils';
import { makeRampGradient } from '../../utils/gradientRamp';
import { keptAs, useFavientsStore } from '../store/favientsStore';
import { useAdjustParams, useGeneratorStore, useSampledCurves } from '../store/generatorStore';
import {
  STUDIO_FACES,
  applyStudioFace,
  bakeStudio,
  cancelStudioFace,
  closeStudioWindow,
  deriveStudio,
  displayRampOf,
  openStudioFace,
  openStudioWindow,
  previewGradient,
  readTargetConfig,
  sameTarget,
  toStudioConfig,
  useGradientStudio,
  usePanelOnScreen,
  useStudioWindowOpen,
  type StudioFace,
  type StudioTarget,
} from '../store/gradientStudio';
import { endPaintSession, syncPaintBase, usePaintStore } from '../store/paintStore';
import { toggleKept } from '../store/sendGradient';
import { AdjustFace } from './faces/AdjustFace';
import { CurvesFace } from './faces/CurvesFace';
import { PresetsFace } from './faces/PresetsFace';
import { PaintFace } from './paint/PaintFace';
import { PaintBeforeLine, PaintSurface } from './paint/PaintSurface';

/** Narrower than this, the faces use their phone arrangement. */
const PHONE_W = 480;
/** Paint holds the bar and the knot track while it is open (the editor's `stripTakeover`). */
const PAINT_TAKEOVER = { bar: <PaintSurface />, track: <PaintBeforeLine /> };
/** How many colours a knot's picker offers from a ramp gradient (a stop gradient offers its stops). */
const RAMP_SWATCHES = 8;

const iconButton = 'gradient-interactive-element flex items-center justify-center w-7 h-7 rounded-md transition-colors hover:bg-line/10';

/** A window with an arrow leaving its corner. */
const WindowIcon: React.FC = () => (
  <svg width="13" height="13" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M5 2.5H3a1 1 0 0 0-1 1V9a1 1 0 0 0 1 1h5.5a1 1 0 0 0 1-1V7" />
    <path d="M7 2h3v3" />
    <path d="M10 2 5.5 6.5" />
  </svg>
);

/** What the open face makes of `src`, previewed on the picture. `face` null: nothing, at no cost. */
const useLiveFace = (target: StudioTarget, src: GradientConfig | null, face: StudioFace | null) => {
  const params = useAdjustParams();
  const curves = useSampledCurves();
  // read by the derive through the store; listed so it re-runs when they move
  const noiseSeed = useGeneratorStore((s) => s.noiseSeed);
  const detail = useGeneratorStore((s) => s.detail);
  const tracksEdited = useGeneratorStore((s) => s.tracksEdited);
  const shaping = face === 'curves' || face === 'adjust';
  const derived = useMemo(
    () => (src && shaping ? deriveStudio(src, params, curves) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [src, shaping, params, curves, noiseSeed, detail, tracksEdited],
  );

  // Paint: a session over the param's ramp while the face is open.
  const paintRev = usePaintStore((s) => s.rev);
  const painting = face === 'paint';
  useEffect(() => { if (painting && src) syncPaintBase(displayRampOf(src)); }, [painting, src]);
  useEffect(() => (painting ? () => { if (usePaintStore.getState().session) endPaintSession(); } : undefined), [painting]);
  const painted = useMemo((): GradientConfig | null => {
    const session = painting && src ? usePaintStore.getState().session : null;
    return session?.changed ? makeRampGradient(session.toRamp(), src!.colorSpace, src!.blendSpace) : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [painting, src, paintRev]);

  const preview = painted ?? (derived && !derived.passthrough ? derived.preview : null);
  const { featureId, paramKey } = target;
  const previewing = !!preview;
  useEffect(() => { if (preview) previewGradient({ featureId, paramKey }, preview); }, [featureId, paramKey, preview]);
  // no result any more (baked, cancelled, another face, another gradient, unmounted)
  useEffect(() => (previewing ? () => previewGradient({ featureId, paramKey }, null) : undefined), [featureId, paramKey, previewing]);
  return derived;
};

/** `config` is on show; `read` gives the one to keep, once an open face has been applied. */
const KeepButton: React.FC<{ config: GradientConfig; read: () => GradientConfig }> = ({ config, read }) => {
  const kept = useFavientsStore((s) => !!keptAs(s.favients, config));
  return (
    <button
      type="button"
      aria-pressed={kept}
      onClick={() => toggleKept(kept ? config : read())}
      title={kept ? 'Kept in My Gradients. Click to remove it' : 'Keep in My Gradients'}
      className={`${iconButton} ${kept ? 'text-kept' : 'text-fg-dim hover:text-fg'}`}
    >
      <Icon name="heart" size={14} />
    </button>
  );
};

export const GradientPanel: React.FC<GradientParamPanelProps & { inWindow?: boolean }> = ({ featureId, paramKey, value, onChange, inWindow = false }) => {
  const target = useMemo((): StudioTarget => ({ featureId, paramKey }), [featureId, paramKey]);
  const open = useGradientStudio((s) => (sameTarget(s.target, target) ? s.face : null));
  const mine = useGradientStudio((s) => sameTarget(s.target, target));
  const windowOpen = useStudioWindowOpen();
  const phone = useEngineStore((s) => s.isDeviceMobile);
  /** This gradient is in the window, and this is the panel it came from. */
  const lent = !inWindow && windowOpen && mine;
  const face = lent ? null : open;

  usePanelOnScreen(target, !inWindow);

  const src = useMemo(() => toStudioConfig(value), [value]);
  const derived = useLiveFace(target, src, face);
  const shaped = derived && !derived.passthrough ? derived.ramp : undefined;
  // Another surface has this gradient's face open (the window): show what the picture shows.
  const elsewhere = useGradientParamPreview(featureId, paramKey);
  const sendTarget = getSendTargets().find((t) => sameTarget(t.editsParam, target));

  useShortcutScope('gradient-studio-face', !!face && face !== 'presets');
  useShortcut({ id: 'gradientStudio.cancelFace', key: 'Escape', scope: 'gradient-studio-face', handler: cancelStudioFace, description: 'Cancel the open gradient tool', category: 'Gradient' });

  // ── the knot in the tray ─────────────────────────────────────────────────────────────────────
  const editor = useRef<AdvancedGradientEditorHandle>(null);
  const [selected, setSelected] = useState(0);
  const [inspectorEl, setInspectorEl] = useState<HTMLDivElement | null>(null);
  // Curves hold the whole gradient, so a knot moved under them would change nothing: they are left
  // first, and picked up again, on the new gradient, when the knot is let go of.
  const backToCurves = useRef(false);
  const onSelection = useCallback((n: number) => {
    setSelected(n);
    if (n > 0 && useGradientStudio.getState().face === 'curves') { backToCurves.current = true; openStudioFace(target, null, false); }
    else if (n === 0 && backToCurves.current) { backToCurves.current = false; openStudioFace(target, 'curves', false); }
  }, [target]);
  const onTab = (f: StudioFace) => {
    const same = face === f && selected === 0;
    backToCurves.current = false;
    editor.current?.clearSelection();
    openStudioFace(target, same ? null : f);
  };

  const palette = useMemo((): string[] => {
    if (!src) return [];
    if (src.stops.length) return [...new Set(src.stops.map((s) => s.color.toLowerCase()))];
    const ramp = displayRampOf(src);
    return Array.from({ length: RAMP_SWATCHES }, (_, i) => rgbToHex(ramp[Math.round((i / (RAMP_SWATCHES - 1)) * (ramp.length - 1))]));
  }, [src]);

  // the faces are arranged to the tray's width
  const [trayW, setTrayW] = useState(inWindow ? 600 : 320);
  const observer = useRef<ResizeObserver | null>(null);
  const trayBox = useCallback((el: HTMLDivElement | null) => {
    observer.current?.disconnect();
    observer.current = null;
    if (!el || typeof ResizeObserver === 'undefined') return;
    observer.current = new ResizeObserver(([e]) => { if (e.contentRect.width) setTrayW(Math.round(e.contentRect.width)); });
    observer.current.observe(el);
  }, []);
  const narrow = trayW < PHONE_W;

  if (!src) return <div className="px-2 py-2 text-[12px] text-fg-muted">This gradient isn't available.</div>;
  const tabs = (
    <div role="tablist" className="flex items-center gap-px">
      {STUDIO_FACES.map((f) => {
        const on = selected === 0 && face === f.face;
        return (
          <button
            key={f.face}
            type="button"
            role="tab"
            aria-selected={on}
            title={f.title}
            data-gradient-tab={f.face}
            onClick={() => onTab(f.face)}
            className={`h-7 rounded-md transition-colors ${inWindow ? 'px-3 text-[13px]' : 'px-2 text-[12px]'} ${on ? 'bg-accent-400/15 text-accent-300' : 'text-fg-muted hover:text-fg hover:bg-line/5'}`}
          >
            {f.label}
          </button>
        );
      })}
    </div>
  );
  return (
    <div className={inWindow ? '' : 'pl-1.5 pr-0.5 pt-1 pb-1.5'} data-gradient-panel={`${featureId}.${paramKey}`}>
      <InputSkinProvider skin="soft">
        <AdvancedGradientEditor
          ref={editor}
          layout="panel"
          value={value}
          onChange={onChange}
          featureId={featureId}
          paramKey={paramKey}
          stripHeight={inWindow ? 72 : undefined}
          previewRamp={shaped}
          previewConfig={face ? undefined : elsewhere}
          stripTakeover={face === 'paint' ? PAINT_TAKEOVER : undefined}
          stripAside={lent ? <span className="px-1 text-[11px] text-fg-dim">Open in the window</span> : tabs}
          rowEnd={lent ? (
            <button type="button" className="gradient-interactive-element h-7 px-2 rounded-md text-[11px] text-accent-300 hover:bg-line/10 transition-colors" onClick={closeStudioWindow}>Put it back here</button>
          ) : (
            <>
              <KeepButton config={src} read={() => { if (face) applyStudioFace(); return readTargetConfig(target) ?? src; }} />
              {!inWindow && !phone && (
                <button type="button" className={`${iconButton} text-fg-dim hover:text-fg`} title="Open in a window" aria-label="Open in a window" data-gradient-window="" onClick={() => openStudioWindow(target)}>
                  <WindowIcon />
                </button>
              )}
            </>
          )}
          inspectorHost={inspectorEl}
          onSelectionChange={onSelection}
          pickerPalette={palette}
          pickerRoomy
        />
        <div
          ref={trayBox}
          hidden={!selected && !face}
          className="mt-1.5 rounded-lg border border-line/10 bg-surface-sunken/40"
          data-gradient-tray={selected ? 'knot' : face ?? undefined}
        >
          {/* always mounted: the editor portals the selected knot's fields into it */}
          <div ref={setInspectorEl} hidden={!selected} className="p-2" />
          {selected === 0 && (
            <>
              {face === 'presets' && sendTarget && <PresetsFace target={sendTarget} config={src} tall={inWindow} />}
              {face === 'curves' && <CurvesFace derived={derived ?? { base: null, final: null, ramp: null }} width={Math.max(240, trayW - 32)} phone={narrow} />}
              {face === 'adjust' && <AdjustFace phone={narrow} onApply={() => bakeStudio()} />}
              {face === 'paint' && <PaintFace phone={narrow} palette={palette} />}
            </>
          )}
        </div>
      </InputSkinProvider>
    </div>
  );
};

/** For the lazy import (`installGradientStudio`). */
export default GradientPanel;
