/**
 * mapActions — what can be done with a whole Gradient Map: say what it drives, copy it, paste it, delete
 * it. The menu is on the Map's header (GradientPreview); the gradient window's menu reads the name.
 *
 * A Map is copied as text (utils/textClipboard.ts), its settings by their names without the Map's
 * number, so it can be pasted into any of the four, or into another tab's GMT.
 */
import { useEngineStore } from '../../../../store/engineStore';
import { useAnimationStore } from '../../../../store/animationStore';
import { showToast } from '../../../../engine/store/toastStore';
import { copyText, pasteText } from '../../../../utils/textClipboard';
import { removeWeaveOrphans } from '../../../animation/retargetTracks';
import { GradientMapsFeature, MAP_TARGETS, type MapsState } from '../../../features/gradientMaps';
import type { ContextMenuItem } from '../../../../types/help';

type Value = MapsState[string];
interface MapsStore {
    maps?: MapsState; setMaps(patch: MapsState): void;
    handleInteractionStart(mode: 'param'): void; handleInteractionEnd(): void;
    animations?: { id: string; target: string }[]; modulation?: { rules?: { id: string; target: string }[] };
}
const store = () => useEngineStore.getState() as unknown as MapsStore;

export const mapTarget = (maps: MapsState | undefined, k: number): number => Math.round(Number(maps?.[`target${k}`]) || 0);
/** What Map `k` drives: "Roughness", or "Off". */
export const mapTargetLabel = (k: number): string => {
    const target = mapTarget(store().maps, k);
    return MAP_TARGETS.find((t) => t.value === target)?.label ?? 'Off';
};

/** The settings of a Map, without its number. A composed vector (Rotation) is held in its parts. */
const NAMES = Object.entries(GradientMapsFeature.params).filter(([key, p]) => key.endsWith('1') && !p.composeFrom).map(([key]) => key.slice(0, -1));

const asOneEdit = (fn: () => void): void => { const s = store(); s.handleInteractionStart('param'); fn(); s.handleInteractionEnd(); };

const copyMap = (k: number): void => {
    const maps = store().maps ?? {};
    void copyText(JSON.stringify({ gmtGradientMap: Object.fromEntries(NAMES.map((n) => [n, maps[`${n}${k}`]])) }));
};

const usable = (v: unknown, like: unknown): v is Value => typeof like === 'number'
    ? typeof v === 'number' && Number.isFinite(v)
    : !!v && typeof v === 'object' && (Array.isArray(v) ? v.length > 0 : Array.isArray((v as { stops?: unknown }).stops));

const pasteMap = async (k: number): Promise<void> => {
    let from: Record<string, unknown> | undefined;
    try { from = JSON.parse(await pasteText())?.gmtGradientMap; } catch { /* not a Map */ }
    if (!from || typeof from !== 'object') { showToast('No Map to paste. Copy one first with Copy Map.', 'warning'); return; }
    const patch: MapsState = {};
    for (const n of NAMES) if (usable(from[n], GradientMapsFeature.params[`${n}1`].default)) patch[`${n}${k}`] = from[n] as Value;
    asOneEdit(() => store().setMaps(patch));
};

/** Back to a Map that was never used, with nothing left moving it: its keyframes, LFOs and audio links go too. */
const deleteMap = (k: number): void => {
    const own = new RegExp(`^maps\\.[a-zA-Z]+${k}(_[xyz])?$`), s = store();
    const mine = (list: { id: string; target: string }[] | undefined) => (list ?? []).filter((a) => own.test(a.target)).map((a) => a.id);
    asOneEdit(() => {
        s.setMaps(Object.fromEntries(NAMES.map((n) => [`${n}${k}`, structuredClone(GradientMapsFeature.params[`${n}${k}`].default) as Value])));
        removeWeaveOrphans({
            trackIds: Object.keys(useAnimationStore.getState().sequence.tracks).filter((id) => own.test(id)),
            lfoIds: mine(s.animations), ruleIds: mine(s.modulation?.rules),
        });
    });
};

export const mapMenu = (k: number): ContextMenuItem[] => {
    const off = !mapTarget(store().maps, k);
    return [
        { label: `Map ${k}`, isHeader: true },
        { label: 'Copy Map', disabled: off, action: () => copyMap(k) },
        { label: 'Paste Map', action: () => void pasteMap(k) },
        { label: 'Delete Map', danger: true, disabled: off, action: () => deleteMap(k) },
    ];
};
