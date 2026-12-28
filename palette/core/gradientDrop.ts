/**
 * gradientDrop — drag a gradient from My Gradients onto the gradient it should become. Anything that
 * shows a gradient param says which with `data-gradient-param="featureId.paramKey"` (the editor's bar
 * does, and GMT's layer rows), and the send target that edits that param takes the drop.
 *
 * One pair of listeners on the window, so the surfaces need no palette import. The shelf's own drop
 * zones run first and are elsewhere on the page.
 */
import { getSendTargets, type SendTarget } from '../../store/sendTargetRegistry';
import { sendGradient } from '../store/sendGradient';
import { FAVIENT_DND_MIME, readFavientDrag, type FavientDragPayload } from './favientDnd';

const under = (e: DragEvent): { el: HTMLElement; target: SendTarget<FavientDragPayload> } | null => {
  if (!e.dataTransfer?.types.includes(FAVIENT_DND_MIME)) return null;
  const el = (e.target as Element | null)?.closest?.<HTMLElement>('[data-gradient-param]');
  const target = el && getSendTargets().find((t) => t.editsParam && `${t.editsParam.featureId}.${t.editsParam.paramKey}` === el.dataset.gradientParam);
  return el && target ? { el, target } : null;
};

let marked: HTMLElement | null = null;
const mark = (el: HTMLElement | null): void => {
  if (el === marked) return;
  if (marked) marked.style.outline = '';
  if (el) el.style.outline = '2px solid rgb(var(--accent-400))';
  marked = el;
};

let installed = false;
export const installGradientDrop = (): void => {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  window.addEventListener('dragover', (e) => {
    const over = under(e);
    mark(over?.el ?? null);
    if (!over) return;
    e.preventDefault();
    e.dataTransfer!.dropEffect = 'copy';
  });
  window.addEventListener('drop', (e) => {
    const over = under(e), payload = over && readFavientDrag(e.dataTransfer!);
    mark(null);
    if (!payload) return;
    e.preventDefault();
    sendGradient(over.target, payload);
    if (over.target.revealOnDrop) over.target.reveal?.();
  });
  window.addEventListener('dragend', () => mark(null));
};
