/**
 * One-off rewrite of the built-in scenes into the environment's new levels (2026-12-18):
 * Env. Light / Sky Visibility (`envStrength` / `envBackgroundStrength`) -> Strength / Visible
 * (`envIntensity` / `envVisible`). Built-in data then never needs the v11 migration.
 *
 * Applies the SAME conversion as the migration (engine-gmt/features/envLevels.ts
 * `convertLegacyEnvLevels`) to each preset as the app showed it before: the raw preset through the
 * migration chain up to v10 (v5 could turn an "off" scene with a coloured fog into a Solid sky),
 * then v11's conversion. What it writes: the two new keys in place of the old ones, and
 * `envSource` / the fog colour where the converted scene differs from the file's own. Text edits,
 * so each file's formatting stays; idempotent (a file without the old keys is left alone).
 *
 * Covers: the formula presets under engine-gmt/formulas, and every .gmf under public/,
 * debug/test-scenes and the Fragmentarium importer's reference folder (each <Metadata>
 * defaultPreset and <Scene>). A .png with an embedded scene can't be rewritten; the migration
 * covers it.
 *
 *   tsx debug/rewrite-env-levels.mts          rewrite
 *   tsx debug/rewrite-env-levels.mts --dry    report only
 */
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { listMigrations } from '../engine/migrations';
import '../app-gmt/migrations';
import { convertLegacyEnvLevels, LEGACY_ENV_KEYS } from '../engine-gmt/features/envLevels';

const ROOT = resolve(fileURLToPath(import.meta.url), '../..');
const DRY = process.argv.includes('--dry');

/** The preset as the app showed it before the overhaul, converted as v11 converts it. */
function converted(raw: any): { materials: Record<string, any>; atmosphere: Record<string, any> } {
    let p = JSON.parse(JSON.stringify(raw));
    for (const m of listMigrations()) if (m.version < 11) p = m.apply(p) ?? p;
    if (!convertLegacyEnvLevels(p)) throw new Error('nothing to convert');
    return { materials: p.features.materials, atmosphere: p.features.atmosphere ?? {} };
}

// ── text edits ──
const keyRe = (key: string) => new RegExp(`(["']?)\\b${key}\\1(\\s*:\\s*)(-?[0-9][0-9.eE+-]*)`, 'g');
const fmt = (v: number) => String(v);

/** Replace the one `key: number` in `text` with `newKey: value`. */
function replaceKey(text: string, key: string, newKey: string, value: number): string {
    const hits = [...text.matchAll(keyRe(key))];
    if (hits.length !== 1) throw new Error(`${key}: ${hits.length} matches`);
    const [all, q, sep] = hits[0];
    return text.slice(0, hits[0].index!) + `${q}${newKey}${q}${sep}${fmt(value)}` + text.slice(hits[0].index! + all.length);
}

/** Insert `newKey: value` after the one `afterKey: number`: on its own line when that key has one. */
function insertAfter(text: string, afterKey: string, newKey: string, value: number): string {
    const hits = [...text.matchAll(keyRe(afterKey))];
    if (hits.length !== 1) throw new Error(`${afterKey}: ${hits.length} matches`);
    const [all, q, sep] = hits[0];
    const at = hits[0].index! + all.length;
    const lineStart = text.lastIndexOf('\n', hits[0].index!) + 1;
    const lineEnd = text.indexOf('\n', at);
    const line = text.slice(lineStart, lineEnd < 0 ? undefined : lineEnd).replace(/\r$/, '');
    const ownLine = /^\s*$/.test(text.slice(lineStart, hits[0].index!)) && /^,?\s*$/.test(line.slice(at - lineStart));
    if (!ownLine) return text.slice(0, at) + `, ${q}${newKey}${q}${sep}${fmt(value)}` + text.slice(at);
    const indent = text.slice(lineStart, hits[0].index!);
    const comma = line.slice(at - lineStart).startsWith(',');
    const eol = text.slice(lineEnd - 1, lineEnd) === '\r' ? '\r\n' : '\n';
    const end = lineEnd < 0 ? text.length : lineEnd - (eol === '\r\n' ? 1 : 0);
    return text.slice(0, at) + (comma ? '' : ',') + text.slice(at, end) + eol
        + `${indent}${q}${newKey}${q}${sep}${fmt(value)}${comma ? ',' : ''}` + text.slice(end);
}

/** Rewrite one preset's text: `raw` is that preset parsed (for the conversion). */
function rewritePreset(text: string, raw: any, where: string): string {
    const m = raw?.features?.materials ?? {};
    const { materials: out, atmosphere } = converted(raw);
    const hasE = LEGACY_ENV_KEYS.light in m, hasB = LEGACY_ENV_KEYS.backdrop in m;
    let t = text;
    if (hasE) t = replaceKey(t, LEGACY_ENV_KEYS.light, 'envIntensity', out.envIntensity);
    if (hasB) t = replaceKey(t, LEGACY_ENV_KEYS.backdrop, 'envVisible', out.envVisible);
    if (!hasE) t = insertAfter(t, 'envVisible', 'envIntensity', out.envIntensity);
    if (!hasB) t = insertAfter(t, 'envIntensity', 'envVisible', out.envVisible);
    const srcWas = typeof m.envSource === 'number' ? m.envSource : 1;
    if (out.envSource !== srcWas) {
        t = 'envSource' in m ? replaceKey(t, 'envSource', 'envSource', out.envSource) : insertAfter(t, 'envVisible', 'envSource', out.envSource);
    }
    const fogWas = raw?.features?.atmosphere?.fogColor;
    if (atmosphere.fogColor !== undefined && atmosphere.fogColor !== fogWas) {
        throw new Error(`${where}: the conversion recolours the fog (${fogWas} -> ${atmosphere.fogColor}); edit by hand`);
    }
    console.log(`  ${where}: E=${m[LEGACY_ENV_KEYS.light] ?? '-'} B=${m[LEGACY_ENV_KEYS.backdrop] ?? '-'} -> `
        + `Strength ${out.envIntensity}, Visible ${out.envVisible}${out.envSource !== srcWas ? `, Source ${srcWas} -> ${out.envSource}` : ''}`);
    return t;
}

const hasOldKeys = (s: string) => s.includes(LEGACY_ENV_KEYS.light) || s.includes(LEGACY_ENV_KEYS.backdrop);
const save = (file: string, before: string, after: string) => {
    if (after === before) return;
    if (!DRY) writeFileSync(file, after);
    console.log(`${DRY ? '[dry] ' : ''}wrote ${relative(ROOT, file)}`);
};

// ── formula presets ──
const { registry } = await import('../engine-gmt/engine/FractalRegistry');
await import('../engine-gmt/formulas/index');
const formulaDir = join(ROOT, 'engine-gmt/formulas');
const defs = (registry.getAll() as any[]).filter((d) => d?.defaultPreset);
for (const f of readdirSync(formulaDir).filter((n) => n.endsWith('.ts'))) {
    const file = join(formulaDir, f);
    const text = readFileSync(file, 'utf8');
    if (!hasOldKeys(text)) continue;
    const mine = defs.filter((d) => new RegExp(`id:\\s*['"]${d.id}['"]`).test(text) && hasOldKeys(JSON.stringify(d.defaultPreset)));
    if (mine.length !== 1) throw new Error(`${f}: ${mine.length} presets with the old keys; edit by hand`);
    save(file, text, rewritePreset(text, mine[0].defaultPreset, `${f} (${mine[0].id})`));
}

// ── .gmf files ──
const gmfFiles = (dir: string): string[] => readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? gmfFiles(p) : n.endsWith('.gmf') ? [p] : [];
});
for (const file of [...gmfFiles(join(ROOT, 'public')), ...gmfFiles(join(ROOT, 'debug/test-scenes')),
    ...gmfFiles(join(ROOT, 'engine-gmt/features/fragmentarium_import/reference'))]) {
    const text = readFileSync(file, 'utf8');
    if (!hasOldKeys(text)) continue;
    let out = text;
    for (const tag of ['Metadata', 'Scene']) {
        const re = new RegExp(`(^|\\n)<${tag}>\\r?\\n([\\s\\S]*?)\\r?\\n</${tag}>`);
        const hit = re.exec(out);
        if (!hit || !hasOldKeys(hit[2])) continue;
        const json = JSON.parse(hit[2]);
        const preset = tag === 'Metadata' ? json.defaultPreset : json;
        if (!preset) throw new Error(`${file}: <${tag}> has the old keys outside a preset`);
        const body = rewritePreset(hit[2], preset, `${relative(ROOT, file)} <${tag}>`);
        const start = hit.index + hit[0].indexOf(hit[2]);
        out = out.slice(0, start) + body + out.slice(start + hit[2].length);
    }
    if (hasOldKeys(out)) throw new Error(`${file}: old keys left outside <Metadata> / <Scene>`);
    save(file, text, out);
}
