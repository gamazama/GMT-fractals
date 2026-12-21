/**
 * engine-gmt/engine/adoptEmbeddedFormula.ts - the formula a scene file carries, made available to load it.
 *
 * A GMF scene (a file, a gallery scene, a share) carries its formula's shader, so a Workshop, MB3D or
 * woven formula opens anywhere. Every way in calls this once, between `loadGMFScene` and `loadScene`.
 *
 * THE NAME IS NOT AN IDENTITY. Woven formulas are named per session (MB3DHybrid0, MB3DHybrid1, ...), so
 * two files often hold different formulas under one name. Until 2026-12-22 a name already registered was
 * taken as the same formula, and the second file opened with the first one's fractal. Now:
 *   - a free name is registered as it is;
 *   - a built-in formula's name keeps GMT's own (a file's copy may be an older text of it);
 *   - the same formula again is not registered twice, whatever name it got here;
 *   - a different formula under a taken name gets a name of its own, and the preset is pointed at it.
 *
 * @assumption Tried in the app: two saves both named MB3DHybrid0, one after the other, each shows its own
 *   fractal (debug/scratch/prerelease/, 2026-12-22). No standing guard.
 */
import { registry } from './FractalRegistry';
import { BUILT_IN_FORMULA_IDS } from '../formulas';
import { FractalEvents, FRACTAL_EVENTS } from './FractalEvents';
import { ensureUniqueFormulaId } from '../utils/formulaBrief';
import type { FractalDefinition } from '../types/fractal';

const signature = ({ shader: s }: FractalDefinition): string =>
    JSON.stringify([s.function, s.loopBody, s.loopInit ?? '', s.getDist ?? '', s.preamble ?? '']);

/** The name each formula opened this session got, by its shader. */
const adopted = new Map<string, string>();

/** Registers the file's formula if it has to be; returns the preset to load, naming it. */
export function adoptEmbeddedFormula<P extends { formula?: string }>(def: FractalDefinition | null | undefined, preset: P): P {
    if (!def || BUILT_IN_FORMULA_IDS.has(def.id)) return preset;
    const sig = signature(def);
    const taken = registry.get(def.id);
    let id = taken && signature(taken) === sig ? def.id as string : adopted.get(sig);
    if (!id) {
        const own = ensureUniqueFormulaId(def, (name) => !!registry.get(name));
        registry.register(own);
        FractalEvents.emit(FRACTAL_EVENTS.REGISTER_FORMULA, { id: own.id, shader: own.shader });
        id = own.id as string;
        adopted.set(sig, id);
    }
    return id === def.id ? preset : { ...preset, formula: id };
}
