/**
 * SectionList — a list of sections, one of them open: every row stays where it is, and the row picked
 * shows its settings UNDER the list. For sections of one kind that are gone through in turn (GMT's
 * gradient layers and Maps).
 *
 * It replaced an accordion (owner, 2026-12-22: "everything moves on each click and closes"): with one
 * section open at a time, opening one closed another, and every row below either of them jumped.
 *
 * A row is a label and a slot for the host's own content (a gradient strip, a menu). One section is
 * always open: the one picked, or the first while that one is not in the list. The pick outlives the
 * list, so a panel left and come back to is where it was.
 *
 * `requestSectionOpen(id)` (sectionReveal.ts) picks a row from outside.
 */

import React, { useState, useEffect } from 'react';
import { subscribeSectionOpen, consumePendingSectionOpen } from './sectionReveal';

export interface ListSection {
    id: string;
    label: string;
    /** data-help-id of the row and of the settings under the list: right-click help. */
    helpId?: string;
    /** Rendered only while the section is open. */
    children: React.ReactNode;
    /** The rest of the row: preview strips, badges, a menu button. */
    headerRight?: React.ReactNode;
    /** Beside the label of a section whose content does nothing now ("off"). */
    badge?: React.ReactNode;
    /** The label is dim: the section does nothing now. */
    dimmed?: boolean;
}

/** The last pick of each list, by the list's first section. */
const picks = new Map<string, string>();

export const SectionList: React.FC<{ sections: ListSection[] }> = ({ sections }) => {
    const list = sections[0]?.id ?? '';
    const [picked, setPicked] = useState<string | undefined>(() => picks.get(list));
    useEffect(() => { if (picked) picks.set(list, picked); }, [list, picked]);
    const open = sections.find((s) => s.id === picked) ?? sections[0];

    const ids = sections.map((s) => s.id).join();
    useEffect(() => {
        const owns = (id: string) => ids.split(',').includes(id);
        // A request made just before this list mounted (its panel was being opened), then live ones.
        const pending = consumePendingSectionOpen(owns);
        if (pending) setPicked(pending);
        return subscribeSectionOpen((id) => { if (owns(id)) setPicked(id); });
    }, [ids]);

    if (!open) return null;
    return (
        <div className="flex flex-col">
            {sections.map((s) => {
                const on = s === open;
                const pick = () => setPicked(s.id);
                return (
                    <div
                        key={s.id}
                        data-help-id={s.helpId}
                        role="button"
                        tabIndex={0}
                        aria-expanded={on}
                        onClick={pick}
                        onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pick(); } }}
                        className={`flex items-center gap-2 pl-2.5 pr-3 py-1.5 border-l-2 border-b border-b-line/10 cursor-pointer transition-colors ${
                            on ? 'border-l-accent-500 bg-surface-raised' : 'border-l-transparent bg-surface-raised/50 hover:bg-line/5'
                        }`}
                    >
                        <span className={`text-[10px] font-bold ${on ? 'text-accent-400' : s.dimmed ? 'text-fg-faint' : 'text-fg-tertiary'}`}>
                            {s.label}
                        </span>
                        {s.badge}
                        {s.headerRight ?? <div className="flex-1" />}
                    </div>
                );
            })}
            <div key={open.id} data-help-id={open.helpId} className="flex flex-col">{open.children}</div>
        </div>
    );
};
