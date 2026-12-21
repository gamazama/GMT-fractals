/**
 * PanelRouter — renders the content of the currently-active dock tab by
 * looking up its manifest entry (see engine/PanelManifest.ts).
 *
 * Resolution order (richest first):
 *   1. `component: '…'`  — bespoke escape hatch. Renders that
 *      componentRegistry entry verbatim. Use only when `items` can't
 *      express the layout (e.g. ReactFlow node graph). Other content
 *      paths are ignored.
 *   2. `items: [...]`    — ordered render list of features, widgets
 *      (with optional props), section headers, and separators. The
 *      richest layout the manifest can produce.
 *   3. `features: [...]` + `widgets:` — shorthand. Compiles to an
 *      `items` list of features in order, with `widgets.before/
 *      between/after` injected at the obvious positions.
 *   4. Neither — fallback "Select a module" placeholder (also when the
 *      active tab isn't in the manifest at all).
 *
 * PanelRouter does NOT decide tab visibility; Dock applies the
 * manifest's panel-level `showIf` before picking an active tab. Item-
 * level `showIf` is evaluated here.
 *
 * `PanelItems` renders a bare `PanelItem[]` through the same `renderItem`,
 * for a surface that is not a dock tab (a top-bar popup, a torn-off card):
 * an item means the same thing wherever it is placed. GMT's Environment
 * popup is the first (engine-gmt/panels.ts, grep ENVIRONMENT_ITEMS).
 */

import React, { memo } from 'react';
import { EngineState, EngineActions, PanelId } from '../types';
import { componentRegistry } from './registry/ComponentRegistry';
import { AutoFeaturePanel } from './AutoFeaturePanel';
import {
    getPanelDefinition,
    evalShowIf,
    PanelDefinition,
    PanelItem,
    PanelAccordionSection,
} from '../engine/PanelManifest';
import { SectionLabel } from './SectionLabel';
import { CollapsibleSection } from './CollapsibleSection';
import { Accordion, AccordionSection } from './Accordion';
import { CompilableFeatureSection } from './CompilableFeatureSection';
import { RuntimeSection } from './RuntimeSection';
import { CompileDropdownSection } from './CompileDropdownSection';
import { SectionDivider } from './SectionLabel';
import { useEngineStore } from '../store/engineStore';
import { BenchProfiler } from '../engine-gmt/utils/BenchProfiler';

interface PanelRouterProps {
    activeTab: PanelId;
    state: EngineState;
    actions: EngineActions;
    onSwitchTab: (tab: PanelId) => void;
}

interface WidgetProps {
    state: EngineState;
    actions: EngineActions;
    onSwitchTab: (t: PanelId) => void;
}

/** Walk up from `node` to `root`, checking whether any following sibling at any
 *  level renders visible content (non-zero height). Used to decide whether a
 *  section-opening lip has a section below it, or is the panel's final edge —
 *  a non-capping section that still shows content (Chromatic Aberration at 0,
 *  Droste toggled off) counts, so the prior section's lip stays visible. */
const hasRenderedContentAfter = (node: Element, root: Element): boolean => {
    let cur: Element | null = node;
    while (cur && cur !== root) {
        let sib = cur.nextElementSibling;
        while (sib) {
            if ((sib as HTMLElement).getBoundingClientRect().height > 0) return true;
            sib = sib.nextElementSibling;
        }
        cur = cur.parentElement;
    }
    return false;
};

/** The opening lip baked into each SectionDivider must not appear when no
 *  section renders below it to open. A CSS `:last-child` rule can't capture
 *  this — it depends on runtime visibility and arbitrary nesting (group
 *  stacks, collapsibles, accordions), and "last lip" isn't even the right
 *  target: a non-capping section (Chromatic Aberration at 0, Droste off)
 *  still renders content below an earlier lip, which must stay visible. Only
 *  the final lip can be trailing, so reset all lips then hide the last one
 *  iff nothing renders after it. Resolved from the DOM after each commit. */
const useHideTrailingLip = (contentRef: React.RefObject<HTMLDivElement>) => {
    React.useLayoutEffect(() => {
        const el = contentRef.current;
        if (!el) return;
        const lips = el.querySelectorAll<HTMLElement>('.section-lip');
        lips.forEach((lip) => { lip.style.display = ''; });
        const last = lips[lips.length - 1];
        if (last && !hasRenderedContentAfter(last, el)) last.style.display = 'none';
    });
};

const renderWidget = (
    id: string,
    keySuffix: string,
    props: WidgetProps,
    extraProps?: Record<string, unknown>,
): React.ReactNode => {
    const Component = componentRegistry.get(id) as React.FC<any> | undefined;
    if (!Component) {
        console.warn(`[PanelRouter] widget "${id}" not in componentRegistry`);
        return null;
    }
    return <Component key={`${id}::${keySuffix}`} {...props} {...(extraProps ?? {})} />;
};

/** Compile the legacy shorthand (`features` + `widgets`) into a flat
 *  `items` array so the renderer below has one code path. */
const featuresToItems = (def: PanelDefinition): PanelItem[] => {
    if (!def.features || def.features.length === 0) return [];
    const w = def.widgets;
    const out: PanelItem[] = [];
    (w?.before ?? []).forEach((id) => out.push({ type: 'widget', id }));
    def.features.forEach((featureId) => {
        out.push({ type: 'feature', id: featureId });
        (w?.between?.[featureId] ?? []).forEach((id) => out.push({ type: 'widget', id }));
    });
    (w?.after ?? []).forEach((id) => out.push({ type: 'widget', id }));
    return out;
};

/** Wrap a node in a data-help-id div when the manifest item declares
 *  one. Lets right-click contextual help pick up panel-level grouping
 *  (e.g. an Effects roll-up) without requiring the underlying feature
 *  to know about it. Skips the wrapper when no helpId is set so we
 *  don't litter the DOM. */
const withHelpId = (node: React.ReactNode, helpId: string | undefined, key: string): React.ReactNode => {
    if (node === null || node === undefined) return node;
    if (!helpId) return node;
    return (
        <div key={key} data-help-id={helpId}>
            {node}
        </div>
    );
};

const renderItem = (
    item: PanelItem,
    index: number,
    state: EngineState,
    widgetProps: WidgetProps,
): React.ReactNode => {
    if (!evalShowIf(item.showIf, state as never)) return null;

    let node: React.ReactNode;
    switch (item.type) {
        case 'separator':
            // Shared SectionDivider keeps the bespoke 1.5px bar + drop-
            // gradient consistent with the dividers each section component
            // (Runtime / Compilable / CompileDropdown) emits at its bottom.
            // variant 'fade' = the soft in-feature divider (no cap/lip).
            return <div key={`sep-${index}`}><SectionDivider fade={item.variant === 'fade'} /></div>;

        case 'section':
            node = (
                <div key={`section-${index}-${item.label}`} className="px-2 pt-2">
                    <SectionLabel>{item.label}</SectionLabel>
                </div>
            );
            break;

        case 'widget':
            node = renderWidget(item.id, `item-${index}`, widgetProps, item.props);
            break;

        case 'feature':
            node = (
                <AutoFeaturePanel
                    key={`feat-${item.id}-${index}`}
                    featureId={item.id}
                    groupFilter={item.groupFilter}
                    whitelistParams={item.whitelistParams}
                    labelOverrides={item.labelOverridesFn
                        ? { ...item.labelOverrides, ...item.labelOverridesFn(state as never) }
                        : item.labelOverrides}
                    labelSuffixes={item.labelSuffixes}
                    liftChildrenOf={item.liftChildrenOf}
                    excludeParams={item.excludeParams}
                    className={item.className}
                />
            );
            break;

        case 'collapsible':
            node = (
                <CollapsibleSection
                    key={`collapsible-${index}-${item.label}`}
                    label={item.label}
                    defaultOpen={item.defaultOpen}
                    // Manifest roll-ups get the full card chrome (raised header +
                    // body + SectionDivider cap) so they read like the bespoke
                    // Compilable/Runtime sections, not floating text on the dock.
                    variant="section"
                >
                    {item.items.map((child, childIdx) =>
                        renderItem(child, index * 1000 + childIdx, state, widgetProps),
                    )}
                </CollapsibleSection>
            );
            break;

        case 'accordion': {
            const visible = item.sections.filter((s) =>
                evalShowIf(s.showIf, state as never),
            );
            const sections: AccordionSection[] = visible.map((s, sIdx) =>
                accordionSectionToProp(s, sIdx, index, state, widgetProps),
            );
            node = <Accordion key={`accordion-${index}`} sections={sections} />;
            break;
        }

        case 'compilable': {
            const dynamic = item.labelFn?.(state as never);
            node = (
                <CompilableFeatureSection
                    key={`compilable-${item.id}-${index}`}
                    featureId={item.id}
                    helpId={item.helpId}
                    compileParam={item.compileParam}
                    runtimeToggleParam={item.runtimeToggleParam}
                    compileSettingsParams={item.compileSettingsParams}
                    runtimeGroup={item.runtimeGroup}
                    runtimeExcludeParams={item.runtimeExcludeParams}
                    label={dynamic || item.label}
                    compileMessage={item.compileMessage}
                    requires={item.requires}
                />
            );
            break;
        }

        case 'compile-dropdown': {
            const dynamic = item.labelFn?.(state as never);
            node = (
                <CompileDropdownSection
                    key={`compile-dropdown-${item.id}-${index}`}
                    featureId={item.id}
                    helpId={item.helpId}
                    compileSettingsParams={item.compileSettingsParams}
                    runtimeGroup={item.runtimeGroup}
                    runtimeExcludeParams={item.runtimeExcludeParams}
                    label={dynamic || item.label}
                    compileMessage={item.compileMessage}
                />
            );
            break;
        }

        case 'runtime-section': {
            const dynamic = item.labelFn?.(state as never);
            node = (
                <RuntimeSection
                    key={`runtime-section-${item.id}-${index}`}
                    featureId={item.id}
                    helpId={item.helpId}
                    runtimeToggleParam={item.runtimeToggleParam}
                    runtimeGroup={item.runtimeGroup}
                    runtimeExcludeParams={item.runtimeExcludeParams}
                    label={dynamic || item.label}
                />
            );
            break;
        }

        default:
            return null;
    }
    // Per-item BenchProfiler boundary for diagnosing per-RAF commits.
    // Tag includes type and id (where present) so the bench output can
    // attribute commits to a specific manifest item.
    const itemTag = item.type === 'feature' || item.type === 'widget' || item.type === 'compilable' || item.type === 'compile-dropdown' || item.type === 'runtime-section'
        ? `${item.type}:${(item as any).id}${(item as any).groupFilter ? `:${(item as any).groupFilter}` : ''}`
        : `${item.type}:${index}`;
    const wrapped = (
        <BenchProfiler key={`item-${index}-${itemTag}`} id={`Item:${itemTag}`}>
            {node}
        </BenchProfiler>
    );
    return withHelpId(wrapped, item.helpId, `helpwrap-${index}`);
};

const accordionSectionToProp = (
    s: PanelAccordionSection,
    sIdx: number,
    panelItemIdx: number,
    state: EngineState,
    widgetProps: WidgetProps,
): AccordionSection => {
    const isActive = evalShowIf(s.activePredicate, state as never);
    const headerRight = s.headerWidget
        ? renderWidget(s.headerWidget, `accordion-${panelItemIdx}-${sIdx}-hdr`, widgetProps)
        : undefined;
    const closedBadge =
        !isActive && s.closedBadge ? (
            <span className="text-[8px] text-fg-faint">{s.closedBadge}</span>
        ) : undefined;
    const defaultOpen =
        typeof s.defaultOpen === 'boolean'
            ? s.defaultOpen
            : s.defaultOpen
              ? evalShowIf(s.defaultOpen, state as never)
              : undefined;
    return {
        id: s.id,
        label: s.label,
        helpId: s.helpId,
        dimmed: s.activePredicate !== undefined && !isActive,
        defaultOpen,
        group: s.group,
        groupFallback: s.groupFallback,
        headerRight,
        closedBadge,
        children: (
            <>
                {s.items.map((child, childIdx) =>
                    renderItem(
                        child,
                        panelItemIdx * 10000 + sIdx * 100 + childIdx,
                        state,
                        widgetProps,
                    ),
                )}
            </>
        ),
    };
};

const PanelRouterInner: React.FC<PanelRouterProps> = ({
    activeTab,
    state,
    actions,
    onSwitchTab,
}) => {
    const def: PanelDefinition | undefined = getPanelDefinition(activeTab);
    // Subscribe to store changes so item-level `showIf` predicates re-evaluate.
    // (`state` prop is captured by the parent's render but item showIf reads
    // are done via getState calls that won't re-trigger renders here without
    // a subscription. The Dock-level subscription already covers most cases.)
    useEngineStore((s) => s);

    const contentRef = React.useRef<HTMLDivElement>(null);
    useHideTrailingLip(contentRef);

    if (!def) {
        return (
            <div className="flex h-full items-center justify-center text-fg-faint text-xs italic">
                Select a module
            </div>
        );
    }

    // Escape hatch — bespoke component owns its layout.
    if (def.component) {
        const Component = componentRegistry.get(def.component) as React.FC<WidgetProps> | undefined;
        if (!Component) {
            console.warn(`[PanelRouter] panel "${def.id}" references unregistered component "${def.component}"`);
            return (
                <div className="flex h-full items-center justify-center text-fg-faint text-xs italic">
                    Component not registered: {def.component}
                </div>
            );
        }
        return (
            <div className="h-full" data-help-id={def.helpId}>
                <Component state={state} actions={actions} onSwitchTab={onSwitchTab} />
            </div>
        );
    }

    // Items wins over the legacy shorthand if explicitly set.
    const items: PanelItem[] = def.items && def.items.length > 0
        ? def.items
        : featuresToItems(def);

    if (items.length === 0) {
        return (
            <div className="flex h-full items-center justify-center text-fg-faint text-xs italic">
                Select a module
            </div>
        );
    }

    const widgetProps: WidgetProps = { state, actions, onSwitchTab };
    // Each section's SectionDivider carries the opening lip of the *next*
    // section (so lips only appear where a real cap closed a section). The
    // final lip in the column is hidden by the layout effect above.
    return (
        <div ref={contentRef} className="flex flex-col" data-help-id={def.helpId}>
            {items.map((item, idx) => renderItem(item, idx, state, widgetProps))}
        </div>
    );
};

export const PanelRouter = memo(PanelRouterInner);

/**
 * A bare manifest item list, rendered outside a dock tab (a popup, a torn-off
 * card) by the same `renderItem` a panel runs. Reads the store itself, as the
 * router does, so item `showIf` re-evaluates; widgets get the store as both
 * state and actions and switch tabs through `togglePanel`.
 */
export const PanelItems: React.FC<{ items: PanelItem[]; className?: string }> = ({ items, className = '' }) => {
    const store = useEngineStore((s) => s);
    const contentRef = React.useRef<HTMLDivElement>(null);
    useHideTrailingLip(contentRef);
    const widgetProps: WidgetProps = {
        state: store,
        actions: store,
        onSwitchTab: (t) => store.togglePanel(t, true),
    };
    return (
        <div ref={contentRef} className={`flex flex-col ${className}`}>
            {items.map((item, idx) => renderItem(item, idx, store, widgetProps))}
        </div>
    );
};
