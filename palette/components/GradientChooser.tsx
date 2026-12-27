/**
 * GradientChooser — the header every gradient editor shares: Choose, which opens My Gradients under
 * the bar it colours, and the ♥, which keeps the gradient on show. A click in the grid can only reach the gradient of the
 * editor it is in, so nothing has to be aimed.
 *
 * The editor (`components/AdvancedGradientEditor.tsx`) is engine-core and must not import `palette/`:
 * `registerPaletteUI` puts these in its header through the `gradientEditorEntrance` seam, for every
 * host. Choose shows in an editor whose param a send target edits (`editsParam`). The Gradient
 * Explorer has no Choose: its wall is that.
 *
 * One Choose is open at a time. It stays open for the editor that replaces the one it was in (GMT's
 * next layer), and closes when that editor goes and none takes its place.
 */
import React, { useState } from 'react';
import { create } from 'zustand';
import { COARSE_POINTER } from '../../components/gradient/BlendSpacePicker';
import type { GradientEditorEntranceContext } from '../../components/gradient/gradientEditorEntrance';
import { Icon } from '../../components/ui/Icon';
import { getSendTargets, type SendTarget } from '../../store/sendTargetRegistry';
import type { GradientConfig } from '../../types';
import { revealFavientsPanel } from '../store/favientsPanelPersist';
import { DEFAULT_GROUP, PRESETS_GROUP, favientSig, isRecentGroup, keptAs, useFavientsStore, type Favient } from '../store/favientsStore';
import { sendGradient, toggleKept } from '../store/sendGradient';
import { buildBlocks } from './favientBlocks';
import { FavientSwatch, GroupDivider } from './FavientsPanel';
import { GradientHoverPreview, type GradientHover } from './GradientHoverPreview';

type Param = Pick<GradientEditorEntranceContext, 'featureId' | 'paramKey'>;
type Tab = 'Presets' | 'Mine' | 'Recent';

/** `at`: the target Choose is open for. `handed`: its editor has just gone, the next one takes it. */
const useChooser = create<{ at: string | null; handed: boolean; tab: Tab }>(() => ({ at: null, handed: false, tab: 'Presets' }));

const targetOf = ({ featureId, paramKey }: Param): SendTarget | undefined => (featureId && paramKey
  ? getSendTargets().find((t) => t.editsParam?.featureId === featureId && t.editsParam.paramKey === paramKey)
  : undefined);

/** The targets of the editors on screen, the newest last. */
const onScreen: string[] = [];

/**
 * An editor that comes up points the My Gradients window's Destination at itself, so a favourite lands
 * on the gradient being worked on, and one that goes (a popup closed) gives it back to the editor
 * still there. A pick in the dropdown stands until then.
 */
const useOnScreen = (id: string | undefined): void => React.useEffect(() => {
  if (!id) return;
  const shelf = useFavientsStore.getState;
  onScreen.push(id); shelf().setSelectedTarget(id);
  if (useChooser.getState().handed) useChooser.setState({ at: id, handed: false });
  return () => {
    onScreen.splice(onScreen.lastIndexOf(id), 1);
    const left = onScreen[onScreen.length - 1];
    if (left && shelf().selectedTargetId === id) shelf().setSelectedTarget(left);
    if (useChooser.getState().at !== id) return;
    useChooser.setState({ at: null, handed: true });
    // The editor that takes its place mounts in the same commit.
    queueMicrotask(() => useChooser.setState({ handed: false }));
  };
}, [id]);

export const ChooseButton: React.FC<Param> = (param) => {
  const id = targetOf(param)?.id;
  const open = useChooser((s) => s.at === id);
  useOnScreen(id);
  if (!id) return null;
  return (
    <button
      type="button"
      aria-expanded={open}
      onClick={() => useChooser.setState({ at: open ? null : id })}
      title="Choose a gradient for this"
      className={`gradient-interactive-element px-1.5 py-0.5 rounded border text-[10px] leading-none font-medium transition-colors active:scale-95 ${open ? 'border-accent-400/50 text-accent-300 bg-accent-400/10' : 'border-line/10 hover:border-line/25 hover:bg-line/10 text-fg-muted hover:text-fg'}`}
    >
      Choose
    </button>
  );
};

/** The ♥: kept in My Gradients or not. `read` gives the gradient to keep when it is not yet the
 *  `config` on show (the Gradient Studio applies an open face first). */
export const KeepButton: React.FC<{ config: GradientConfig; read?: () => GradientConfig; size?: number; className?: string }> = ({ config, read, size = 12, className = 'px-1.5 py-[3px] rounded border border-line/10 hover:border-line/25' }) => {
  const kept = useFavientsStore((s) => !!keptAs(s.favients, config));
  return (
    <button
      type="button"
      aria-pressed={kept}
      onClick={() => toggleKept(read && !kept ? read() : config)}
      title={kept ? 'Kept in My Gradients. Click to remove it' : 'Keep in My Gradients'}
      className={`gradient-interactive-element flex items-center hover:bg-line/10 transition-colors active:scale-95 ${kept ? 'text-kept' : 'text-fg-dim hover:text-fg'} ${className}`}
    >
      <Icon name="heart" size={size} />
    </button>
  );
};

const EMPTY: Record<Tab, string> = {
  Presets: 'The starter gradients were removed.',
  Mine: 'Nothing kept yet. The ♥ keeps the gradient you are on.',
  Recent: 'A gradient you replace is remembered here if you had not kept it.',
};
const inTab = (tab: Tab) => (f: Favient): boolean => {
  const group = f.group ?? DEFAULT_GROUP;
  return tab === (isRecentGroup(group) ? 'Recent' : group === PRESETS_GROUP ? 'Presets' : 'Mine');
};
const nothing = (): void => {};

/** Under the bar, while Choose is open here: the starter gradients, the user's own, the recent ones. */
export const ChooserGrid: React.FC<Param & { config: GradientConfig }> = ({ config, ...param }) => {
  const target = targetOf(param);
  const { at, tab } = useChooser();
  const { favients, groupLabels } = useFavientsStore();
  const [hover, setHover] = useState<GradientHover | null>(null);
  if (!target || at !== target.id) return null;
  const sig = favientSig(config);
  const shown = favients.filter(inTab(tab));
  return (
    <div
      className="gradient-interactive-element mt-1.5 rounded border border-line/10 bg-surface-sunken/40"
      data-gradient-chooser=""
      onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); }}
    >
      <div className="flex items-center gap-1 px-1 pt-1" role="tablist">
        {(Object.keys(EMPTY) as Tab[]).map((t) => (
          <button key={t} type="button" role="tab" aria-selected={t === tab} onClick={() => useChooser.setState({ tab: t })}
            className={`px-1.5 py-0.5 rounded text-[10px] transition-colors ${t === tab ? 'text-fg bg-line/10' : 'text-fg-muted hover:text-fg'}`}>
            {t}
          </button>
        ))}
        <div className="flex-1" />
        <button type="button" onClick={revealFavientsPanel} title="Open My Gradients: groups, names, search and files"
          className="px-1.5 py-0.5 rounded text-[10px] text-fg-muted hover:text-fg hover:bg-line/10 transition-colors">
          All ↗
        </button>
      </div>
      <div className="max-h-[132px] overflow-y-auto px-2.5 py-1.5">
        {shown.length === 0 && <div className="text-[10px] text-fg-dim py-1">{EMPTY[tab]}</div>}
        {buildBlocks(shown).map((block) => (
          <React.Fragment key={block.key}>
            {tab === 'Mine' && block.group !== DEFAULT_GROUP && <GroupDivider label={groupLabels[block.group] ?? ''} onRename={nothing} autoFocus={false} fixed />}
            <div className="flex flex-wrap gap-[3px]">
              {block.favs.map((f) => (
                <FavientSwatch
                  key={f.id} fav={f} view="grid" swatchW={COARSE_POINTER ? 44 : 32} swatchH={COARSE_POINTER ? 26 : 18}
                  selected={favientSig(f.config) === sig} canDrag dragTo="onto a gradient" pickOnDrag={false}
                  onActivate={() => sendGradient(target, { config: f.config, name: f.name, source: f.source, favId: f.id })}
                  onHover={setHover} onDragBegin={nothing} onRename={nothing} onDragBlocked={nothing}
                />
              ))}
            </div>
          </React.Fragment>
        ))}
      </div>
      <GradientHoverPreview hover={hover} />
    </div>
  );
};
