/**
 * One-off rescale of the built-in scenes authored in Direct (Stage H, 2026-12-18): Direct mode lit
 * with a third of the environment's Strength until now (`#define uEnvStrength (uEnvStrengthSlider *
 * 0.33)`), and now lights with Strength as path tracing does. So that each built-in scene keeps the
 * look it was authored with, Strength takes the old factor and Visible its inverse:
 *   Strength x 0.33, Visible / 0.33   (envLevels.ts LEGACY_DIRECT_ENV_SCALE)
 * The lighting is what Direct showed before, and the backdrop (Strength x Visible) is unchanged.
 *
 * Old files get the same factor from the v11 migration (convertLegacyEnvLevels); the built-ins were
 * already rewritten to the new keys (debug/rewrite-env-levels.mts, at the factor 1), so they never
 * reach it and are rescaled here instead.
 *
 * Left alone:
 * - a scene saved path traced (`presetIsPathTraced`): path tracing always lit with Strength itself;
 * - Strength 0: it lights nothing;
 * - an environment that lights nothing at any Strength: a black Solid with no Sky, or a Lit ground
 *   with no Sky and no Sun light. Its Sun discs in the backdrop scale by Visible alone, so raising
 *   Visible there would only brighten them.
 *
 * Covers the formula presets under engine-gmt/formulas, and every .gmf under public/,
 * debug/test-scenes and the Fragmentarium importer's reference folder (each <Metadata>
 * defaultPreset and <Scene>). Text edits, so each file's formatting stays. Not idempotent: run once.
 *
 *   tsx debug/rescale-direct-env.mts          rescale
 *   tsx debug/rescale-direct-env.mts --dry    report only
 */
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LEGACY_DIRECT_ENV_SCALE, presetIsPathTraced } from '../engine-gmt/features/envLevels';

const ROOT = resolve(fileURLToPath(import.meta.url), '../..');
const DRY = process.argv.includes('--dry');
const K = LEGACY_DIRECT_ENV_SCALE;
const SOLID = 2;

const round7 = (v: number): number => Number(v.toPrecision(7));
const isBlack = (c: unknown): boolean => {
    if (c === undefined || c === null) return true;   // the fog colour's default
    if (typeof c === 'string') return /^#?0{6}$/.test(c.trim());
    if (typeof c === 'object') { const o = c as { r?: number; g?: number; b?: number }; return !(o.r ?? 0) && !(o.g ?? 0) && !(o.b ?? 0); }
    return false;
};

type Verdict = { scale: false; why: string } | { scale: true; strength: number; visible: number; was: [number, number] };

/** What happens to one preset. */
function verdict(p: any): Verdict {
    if (presetIsPathTraced(p)) return { scale: false, why: 'path traced' };
    const m = p?.features?.materials ?? {};
    const S = typeof m.envIntensity === 'number' ? m.envIntensity : 1;
    const V = typeof m.envVisible === 'number' ? m.envVisible : 1;
    if (!(S > 0)) return { scale: false, why: 'Strength 0' };
    const sky = !!m.skyEnabled;
    const lights = [p?.features?.lighting?.lights, p?.lights].find(Array.isArray) ?? [];
    const sun = lights.some((l: any) => l?.type === 'Sun');
    if (!sky && m.envSource === SOLID && isBlack(p?.features?.atmosphere?.fogColor)) return { scale: false, why: 'black Solid, no Sky' };
    if (!sky && !sun && m.groundLit) return { scale: false, why: 'Lit ground, no Sky, no Sun light' };
    if (!('envIntensity' in m) || !('envVisible' in m)) throw new Error('a Direct scene that names no Strength or Visible: edit by hand');
    return { scale: true, strength: round7(S * K), visible: round7(V / K), was: [S, V] };
}

// ── text edits (as debug/rewrite-env-levels.mts) ──
const keyRe = (key: string) => new RegExp(`(["']?)\\b${key}\\1(\\s*:\\s*)(-?[0-9][0-9.eE+-]*)`, 'g');
function replaceKey(text: string, key: string, value: number): string {
    const hits = [...text.matchAll(keyRe(key))];
    if (hits.length !== 1) throw new Error(`${key}: ${hits.length} matches`);
    const [all, q, sep] = hits[0];
    return text.slice(0, hits[0].index!) + `${q}${key}${q}${sep}${value}` + text.slice(hits[0].index! + all.length);
}

let scaled = 0, kept = 0;
function rescale(text: string, preset: any, where: string): string {
    const v = verdict(preset);
    if (!v.scale) { kept++; console.log(`  ${where}: kept (${v.why})`); return text; }
    scaled++;
    console.log(`  ${where}: Strength ${v.was[0]} -> ${v.strength}, Visible ${v.was[1]} -> ${v.visible}`);
    return replaceKey(replaceKey(text, 'envIntensity', v.strength), 'envVisible', v.visible);
}

const save = (file: string, before: string, after: string) => {
    if (after === before) return;
    if (!DRY) writeFileSync(file, after);
    console.log(`${DRY ? '[dry] ' : ''}wrote ${relative(ROOT, file)}`);
};

// ── formula presets ──
const { registry } = await import('../engine-gmt/engine/FractalRegistry');
await import('../engine-gmt/formulas/index');
(await import('../engine-gmt/features/index')).registerFeatures();   // the Box Folds register here
const formulaDir = join(ROOT, 'engine-gmt/formulas');
const defs = (registry.getAll() as any[]).filter((d) => d?.defaultPreset);
// Each file's presets: the defs whose id it names. A file that builds its ids (boxFolds.ts) names
// none; its defs are the ones no file names, and their presets are its one literal.
const files = readdirSync(formulaDir).filter((n) => n.endsWith('.ts')).map((f) => ({ f, text: readFileSync(join(formulaDir, f), 'utf8') }))
    .filter(({ text }) => keyRe('envIntensity').test(text))
    .map(({ f, text }) => ({ f, text, mine: defs.filter((d) => new RegExp(`id:\\s*['"]${d.id}['"]`).test(text)) }));
const named = new Set(files.flatMap((x) => x.mine.map((d) => d.id)));
const builders = files.filter((x) => x.mine.length === 0);
if (builders.length > 1) throw new Error(`more than one file builds its ids: ${builders.map((x) => x.f).join(', ')}`);
for (const x of builders) x.mine = defs.filter((d) => !named.has(d.id));
for (const { f, text, mine } of files) {
    if (mine.length === 0) throw new Error(`${f}: no preset found for it`);
    const verdicts = mine.map((d) => verdict(d.defaultPreset));
    const sig = (v: Verdict) => (v.scale ? `scale ${v.strength} ${v.visible}` : 'keep');
    if (new Set(verdicts.map(sig)).size !== 1) throw new Error(`${f}: its presets disagree (${mine.map((d) => d.id).join(', ')}); edit by hand`);
    save(join(formulaDir, f), text, rescale(text, mine[0].defaultPreset, `${f} (${mine.map((d) => d.id).join(', ')})`));
}
const covered = new Set(files.flatMap((x) => x.mine.map((d) => d.id)));
const missed = defs.filter((d) => !covered.has(d.id) && verdict(d.defaultPreset).scale).map((d) => d.id);
if (missed.length) throw new Error(`Direct default scenes lit at Strength > 0 in no file above: ${missed.join(', ')}`);

// ── .gmf files ──
const gmfFiles = (dir: string): string[] => readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? gmfFiles(p) : n.endsWith('.gmf') ? [p] : [];
});
for (const file of [...gmfFiles(join(ROOT, 'public')), ...gmfFiles(join(ROOT, 'debug/test-scenes')),
    ...gmfFiles(join(ROOT, 'engine-gmt/features/fragmentarium_import/reference'))]) {
    const text = readFileSync(file, 'utf8');
    if (!text.includes('envIntensity')) continue;
    let out = text;
    for (const tag of ['Metadata', 'Scene']) {
        const re = new RegExp(`(^|\\n)<${tag}>\\r?\\n([\\s\\S]*?)\\r?\\n</${tag}>`);
        const hit = re.exec(out);
        if (!hit || !hit[2].includes('envIntensity')) continue;
        const json = JSON.parse(hit[2]);
        const preset = tag === 'Metadata' ? json.defaultPreset : json;
        if (!preset) throw new Error(`${file}: <${tag}> names Strength outside a preset`);
        const body = rescale(hit[2], preset, `${relative(ROOT, file)} <${tag}>`);
        const start = hit.index + hit[0].indexOf(hit[2]);
        out = out.slice(0, start) + body + out.slice(start + hit[2].length);
    }
    save(file, text, out);
}
console.log(`\n${scaled} presets rescaled, ${kept} kept`);
