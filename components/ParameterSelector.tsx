
import React, { useState, useRef } from 'react';
import { featureRegistry } from '../engine/FeatureSystem';

// FractalRegistry removed in engine extraction. Apps that want the
// ParameterSelector dropdown to label coreMath items with the active
// formula's authored names ("Power", "Fold Limit", …) install a
// resolver here. Without one, labels fall back to the generic DDFS
// labels ("Param A", "Vec 2 A", …).
interface FormulaParamMeta {
    parameters: Array<{ id?: string; label?: string; type?: string; feature?: string; group?: string } | null>;
}
type FormulaParamResolver = (formulaId: string) => FormulaParamMeta | undefined;
let _paramResolver: FormulaParamResolver | null = null;
export const setFormulaParamResolver = (fn: FormulaParamResolver | null) => {
    _paramResolver = fn;
};
const registry = { get: (id: string): FormulaParamMeta | undefined => _paramResolver?.(id) };
import { MAX_LIGHTS } from '../data/constants';
import { useEngineStore } from '../store/engineStore';
import { CategoryPickerMenu } from './CategoryPickerMenu';
import type { PickerCategory, PickerItem } from './CategoryPickerMenu';
import { checkParamActive } from '../utils/paramConditions';
import { isModulatable, LIGHT_PROPS, MODULATION_EXCLUDED_FEATURES } from '../engine/features/modulation/targetRouting';

interface ParameterSelectorProps {
    value: string;
    onChange: (value: string) => void;
    className?: string;
}

// Features excluded from modulation (not visual params). Shared with the
// coverage gate via targetRouting so the menu and the audit filter alike.
const EXCLUDED_IDS = MODULATION_EXCLUDED_FEATURES;
// Display ordering for the dropdown menu
const PRIORITY_ORDER = ['coreMath', 'geometry', 'materials', 'coloring', 'atmosphere', 'lighting', 'optics'];

// Virtual Expansions for Array-based features.
//
// The light array is not a DDFS param set — its targets are synthesised here
// and applied by AnimationSystem's lighting branch. LIGHT_PROPS is the shared
// list of props that branch knows how to apply, so offering exactly it keeps
// the menu from listing a target nothing consumes (falloff and rotation used
// to be the other way round: applied, or read by UniformManager, but never
// offered).
const LIGHT_PROP_LABELS: Record<string, string> = {
    intensity: 'Intensity',
    falloff: 'Range',
    posX: 'Pos X', posY: 'Pos Y', posZ: 'Pos Z',
    rotX: 'Rot X', rotY: 'Rot Y', rotZ: 'Rot Z',
};
const getVirtualParams = (featureId: string): { label: string, key: string }[] => {
    if (featureId === 'lighting') {
        const opts = [];
        for (let i = 0; i < MAX_LIGHTS; i++) {
            for (const prop of LIGHT_PROPS) {
                opts.push({ label: `Light ${i + 1} ${LIGHT_PROP_LABELS[prop] ?? prop}`, key: `light${i}_${prop}` });
            }
        }
        return opts;
    }
    return [];
};

// `isModulatable` lives in engine/features/modulation/targetRouting.ts — the
// same module the dispatcher and the coverage gate read, so what the picker
// offers and what the tick can route are one decision, not two that drift.

/** Per-formula groups of the active woven scene (ADR-0090). A fused weave stamps
 *  each slot's params with `group` = "Formula <n>: <name>" — whether the slot is a
 *  NATIVE formula (params on the `weave` feature, feature:'weave') or an MB3D slot
 *  (dense-packed onto `coreMath`, feature absent). ONE path: every distinct group
 *  becomes its own modulation category, so imported scenes and editor-built weaves
 *  read identically. Empty for a plain (non-woven) formula. */
function formulaGroups(activeFormula: string): PickerCategory[] {
    const def = activeFormula ? registry.get(activeFormula) : null;
    const seen: string[] = [];
    for (const p of def?.parameters ?? []) {
        if (!p?.group || !p.id) continue;
        if (!seen.includes(p.group)) seen.push(p.group);
    }
    return seen.map(g => ({ id: `fgroup:${g}`, name: g, highlight: true }));
}

function buildCategories(activeFormula: string): PickerCategory[] {
    // A woven scene routes every slot's params into per-formula `fgroup:` categories,
    // so hide the standalone "Formula Math" (coreMath) category — it would be empty.
    const def = activeFormula ? registry.get(activeFormula) : null;
    const woven = !!def?.parameters?.some(p => !!p?.group);

    const standardFeatures = featureRegistry.getAll()
        .filter(f => !EXCLUDED_IDS.has(f.id) && (Object.values(f.params).some(p => isModulatable(p)) || f.id === 'lighting'))
        .filter(f => !(woven && f.id === 'coreMath'))
        .sort((a, b) => {
            const pA = PRIORITY_ORDER.indexOf(a.id);
            const pB = PRIORITY_ORDER.indexOf(b.id);
            if (pA !== -1 && pB !== -1) return pA - pB;
            if (pA !== -1) return -1;
            if (pB !== -1) return 1;
            return a.name.localeCompare(b.name);
        });

    // Per-formula categories lead the list (highlighted) — for a woven scene these
    // ARE the primary params you modulate. Standard features + camera follow.
    return [
        ...formulaGroups(activeFormula),
        ...standardFeatures.map(f => ({ id: f.id, name: f.name, highlight: f.id === 'coreMath' })),
        { id: 'camera', name: 'Camera' },
    ];
}

function buildItems(catId: string, activeFormula: string, storeState: any): PickerItem[] {
    if (catId === 'camera') {
        return [
            { key: 'camera.unified.x', label: 'Camera Pos X' },
            { key: 'camera.unified.y', label: 'Camera Pos Y' },
            { key: 'camera.unified.z', label: 'Camera Pos Z' },
            { key: 'camera.rotation.x', label: 'Rotation X' },
            { key: 'camera.rotation.y', label: 'Rotation Y' },
            { key: 'camera.rotation.z', label: 'Rotation Z' },
        ];
    }

    // Per-formula category (ADR-0090): one weave slot's params, by their real
    // names. ONE path for native (feature:'weave', keyed weave.<id>) and MB3D
    // (feature absent, keyed coreMath.<id>) slots — each param routes to its own
    // feature. Only the slots the weave declares appear (def.parameters already
    // omits unused banks), so nothing to filter/hide here.
    if (catId.startsWith('fgroup:')) {
        const group = catId.slice('fgroup:'.length);
        const def = activeFormula ? registry.get(activeFormula) : null;
        const out: PickerItem[] = [];
        for (const p of def?.parameters ?? []) {
            if (!p?.id || p.group !== group) continue;
            const fid = p.feature || 'coreMath';
            const t = p.type;
            if (t === 'vec2' || t === 'vec3' || t === 'vec4') {
                const axes = t === 'vec2' ? ['x', 'y'] : t === 'vec3' ? ['x', 'y', 'z'] : ['x', 'y', 'z', 'w'];
                axes.forEach(axis => out.push({ key: `${fid}.${p.id}_${axis}`, label: `${p.label} ${axis.toUpperCase()}` }));
            } else {
                out.push({ key: `${fid}.${p.id}`, label: p.label ?? p.id });
            }
        }
        return out;
    }

    const feat = featureRegistry.get(catId);
    if (!feat) return [];

    const virtuals = getVirtualParams(catId);
    const items: PickerItem[] = [];
    const sliceState = storeState[catId] || {};

    // For coreMath, get formula definition to check which params are used
    const formulaDef = catId === 'coreMath' && activeFormula ? registry.get(activeFormula) : null;
    const formulaParamIds = formulaDef?.parameters?.map(p => p?.id).filter(id => !!id) as string[] || [];

    Object.entries(feat.params).forEach(([key, config_raw]) => {
        if (!isModulatable(config_raw)) return;

        // The `weave` feature's per-slot BANK params (ws*) are surfaced by their real
        // names under the per-formula `weave:<group>` categories above — skip them
        // here so the generic "Weave" category shows only the rhythm-schedule params.
        if (catId === 'weave' && key.startsWith('ws')) return;

        // coreMath: only show params the active formula uses
        if (catId === 'coreMath' && formulaParamIds.length > 0) {
            if (!formulaParamIds.includes(key)) return;
        }

        // Apply DDFS dynamicConfig + dynamicVisible — same path
        // AutoFeaturePanel uses for its sliders. Keeps dynamically-
        // configured params showing their authored labels in the
        // modulation target dropdown (and hides unused slots).
        let config: any = config_raw;
        if ((config_raw as any).dynamicConfig) {
            const overrides = (config_raw as any).dynamicConfig(sliceState);
            if (overrides) config = { ...config_raw, ...overrides };
        }
        if ((config_raw as any).dynamicVisible) {
            if (!(config_raw as any).dynamicVisible(sliceState)) return;
        }

        // Check if the param's parent condition is active (e.g., juliaMode must be on for juliaX)
        const isActive = checkParamActive(config.condition, sliceState, storeState, config.parentId);

        if (config.type === 'vec2' || config.type === 'vec3' || config.type === 'vec4') {
            const axes = config.type === 'vec2' ? ['x', 'y'] : config.type === 'vec3' ? ['x', 'y', 'z'] : ['x', 'y', 'z', 'w'];
            axes.forEach(axis => {
                let label = `${config.label} ${axis.toUpperCase()}`;
                if (catId === 'coreMath' && formulaDef) {
                    const pDef = formulaDef.parameters.find(p => p?.id === key);
                    if (pDef) {
                        const shortKey = key.replace('vec', 'V-');
                        label = `${shortKey}: ${pDef.label} ${axis.toUpperCase()}`;
                    }
                }
                items.push({
                    key: `${catId}.${key}_${axis}`,
                    label,
                    description: `${config.description || config.label} - ${axis.toUpperCase()} component`,
                    disabled: !isActive,
                    disabledSuffix: !isActive ? '(off)' : undefined,
                });
            });
            return;
        }

        if (config.type === 'float' || config.type === 'int') {
            let label = config.trackLabel ?? config.label;
            if (catId === 'coreMath' && formulaDef) {
                const pDef = formulaDef.parameters.find(p => p?.id === key);
                if (pDef) {
                    const shortKey = key.replace('param', 'P-');
                    label = `${shortKey}: ${pDef.label}`;
                } else if (key.startsWith('param')) {
                    label = `(${config.label})`;
                }
            }
            items.push({
                key: `${catId}.${key}`,
                label,
                description: config.description,
                disabled: !isActive,
                disabledSuffix: !isActive ? '(off)' : undefined,
            });
        }
    });

    // Sort: active items first, then inactive (greyed out)
    items.sort((a, b) => {
        if (a.disabled !== b.disabled) return a.disabled ? 1 : -1;
        return 0; // Preserve DDFS definition order within each group
    });

    // Merge virtuals at the top
    return [
        ...virtuals.map(v => ({ key: `${catId}.${v.key}`, label: v.label })),
        ...items,
    ];
}

export const ParameterSelector: React.FC<ParameterSelectorProps> = ({ value, onChange, className }) => {
    const [isOpen, setIsOpen] = useState(false);
    const buttonRef = useRef<HTMLButtonElement>(null);
    const [coords, setCoords] = useState({ x: 0, y: 0, right: 0 });

    const activeFormula = useEngineStore(s => s.formula);

    const handleClick = () => {
        if (buttonRef.current) {
            const rect = buttonRef.current.getBoundingClientRect();
            setCoords({ x: rect.left, y: rect.bottom + 4, right: rect.right });
            setIsOpen(true);
        }
    };

    // --- ROBUST LABEL RESOLUTION ---
    let label = value;

    if (value.includes('.')) {
        const [fid, pid] = value.split('.');

        if (fid === 'lighting' && pid.startsWith('light')) {
             // Read the prop off the key rather than sniffing substrings — the
             // old `includes('pos')` collapsed all three position axes to "Pos",
             // so three different links displayed the same label.
             const m = pid.match(/^light(\d+)_(\w+)$/);
             const idx = parseInt(m?.[1] ?? '0');
             const prop = m?.[2] ?? '';
             label = `Light ${idx + 1} ${LIGHT_PROP_LABELS[prop] ?? prop ?? 'Param'}`;
        }
        else if (fid === 'camera') {
             if (pid.includes('unified')) {
                 const axis = pid.split('.').pop()?.toUpperCase();
                 label = `Camera Pos ${axis}`;
             } else if (pid.includes('rotation')) {
                 const axis = pid.split('.').pop()?.toUpperCase();
                 label = `Camera Rot ${axis}`;
             } else {
                 label = `Camera Param`;
             }
        }
        else {
             const feat = featureRegistry.get(fid);
             if (feat) {
                 // Check for vector axis target (e.g., vec3A_x → param vec3A, axis X)
                 const vecAxisMatch = pid.match(/^(.+)_(x|y|z|w)$/);
                 const baseParamId = vecAxisMatch ? vecAxisMatch[1] : pid;
                 const axisLabel = vecAxisMatch ? ` ${vecAxisMatch[2].toUpperCase()}` : '';

                 const param = feat.params[baseParamId];
                 if (param) {
                     if ((fid === 'coreMath' || fid === 'weave') && activeFormula) {
                         // A woven-scene slot param (ADR-0090): show "Formula N: <name>
                         // · <real label>" from the def's group, whether it's a NATIVE
                         // bank param (weave.ws*) or an MB3D slot param (coreMath.*).
                         const formulaDef = registry.get(activeFormula);
                         const pDef = formulaDef?.parameters.find(p => p?.id === baseParamId && (p?.feature || 'coreMath') === fid);
                         if (pDef?.group) {
                             label = `${pDef.group} · ${pDef.label}${axisLabel}`;
                         } else if (pDef && fid === 'coreMath') {
                             const shortKey = baseParamId.replace('param', 'P-').replace('vec', 'V-');
                             label = `${shortKey}: ${pDef.label}${axisLabel}`;
                         } else {
                             label = `${param.label}${axisLabel}`;
                         }
                     } else {
                         label = param.trackLabel ?? `${feat.name}: ${param.label}${axisLabel}`;
                     }
                 } else {
                     label = `${feat.name}: ${pid}`;
                 }
             }
        }
    }

    const categories = buildCategories(activeFormula);
    const getItems = (catId: string) => {
        const storeState = useEngineStore.getState();
        return buildItems(catId, activeFormula, storeState);
    };

    return (
        <>
            <button
                ref={buttonRef}
                onClick={handleClick}
                className={`text-left px-2 py-1 bg-surface-section border border-line/10 rounded text-[10px] text-accent-400 hover:bg-line/5 truncate ${className}`}
                title={label}
            >
                {label}
            </button>
            {isOpen && (
                <CategoryPickerMenu
                    x={coords.x} y={coords.y}
                    anchorRight={coords.right}
                    categories={categories}
                    getItems={getItems}
                    onSelect={onChange}
                    onClose={() => setIsOpen(false)}
                />
            )}
        </>
    );
};
