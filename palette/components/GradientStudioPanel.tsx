/**
 * GradientStudioPanel — the gradient panel as a WINDOW: the same component (`GradientPanel`) with a
 * larger bar and more room, floating over the picture. Its top row names the gradient, drags the
 * window and holds the ✕; the name is a menu of the app's gradients, and choosing one also brings its
 * own place in the app into view. The window's sides resize it (a bare-chrome panel, float-only).
 *
 * What it edits, what closing it does and where it opens: `palette/store/gradientStudio.ts`.
 */
import React, { useCallback, useMemo, useSyncExternalStore } from 'react';
import { useEngineStore } from '../../store/engineStore';
import { getSendTargets, subscribeSendTargets } from '../../store/sendTargetRegistry';
import type { GradientConfig, GradientStop } from '../../types';
import { currentSendTarget, openStudioWindow, sameTarget, targetLabel, useGradientStudio, writeTarget } from '../store/gradientStudio';
import { useFloatingPanelChrome } from '../../components/ui/FloatingPanel';
import { Icon } from '../../components/ui/Icon';
import { GradientPanel } from './GradientPanel';

export const GradientStudioPanel: React.FC = () => {
  const chosen = useGradientStudio((s) => s.target);
  const target = useMemo(() => chosen ?? currentSendTarget()?.editsParam ?? null, [chosen]);
  const value = useEngineStore((s) =>
    target ? ((s as unknown as Record<string, Record<string, unknown> | undefined>)[target.featureId]?.[target.paramKey] as GradientStop[] | GradientConfig | undefined) : undefined,
  );
  const targets = useSyncExternalStore(subscribeSendTargets, getSendTargets).filter((t) => t.editsParam);
  const onChange = useCallback((v: GradientStop[] | GradientConfig) => { if (target) writeTarget(target, v); }, [target]);
  // the window's drag handle and ✕, lent by the bare-chrome float it lives in
  const chrome = useFloatingPanelChrome();
  if (!target) return null;

  const at = targets.find((t) => sameTarget(t.editsParam, target));
  return (
    <div className="rounded-[20px] bg-surface-viewport border border-line/20 px-3 pt-2 pb-3 shadow-[0_24px_48px_-12px_rgba(0,0,0,0.65)]" data-gradient-studio="">
      <div className={`flex items-center gap-2 pr-0.5 mb-1.5 min-w-0 select-none ${chrome.dragHandleProps ? 'cursor-move' : ''}`} {...(chrome.dragHandleProps ?? {})} data-gradient-studio-handle="">
        {targets.length > 1 ? (
          <select
            aria-label="Gradient"
            title="Go to another gradient"
            value={at?.id ?? ''}
            onChange={(e) => {
              const next = targets.find((t) => t.id === e.target.value);
              if (!next?.editsParam) return;
              openStudioWindow(next.editsParam);
              next.reveal?.(true);
            }}
            onPointerDown={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            className="min-w-0 bg-transparent text-[15px] font-semibold text-fg rounded hover:bg-line/10 px-1 py-0.5 outline-none cursor-pointer [&>option]:bg-surface [&>option]:text-[13px]"
            data-gradient-studio-target=""
          >
            {targets.map((t) => <option key={t.id} value={t.id}>{targetLabel(t.editsParam!, targets)}</option>)}
          </select>
        ) : <span className="px-1 text-[15px] font-semibold text-fg truncate" data-gradient-studio-target="">{targetLabel(target, targets)}</span>}
        <span className="flex-1 self-stretch" />
        {chrome.close && (
          <button type="button" onClick={chrome.close} title="Close" aria-label="Close" className="shrink-0 w-7 h-7 flex items-center justify-center rounded-lg text-fg-muted hover:text-fg hover:bg-line/10 transition-colors">
            <Icon name="close" />
          </button>
        )}
      </div>
      {value && <GradientPanel key={`${target.featureId}.${target.paramKey}`} inWindow featureId={target.featureId} paramKey={target.paramKey} value={value} onChange={onChange} />}
    </div>
  );
};

/** For the lazy import (`installGradientStudio`). */
export default GradientStudioPanel;
