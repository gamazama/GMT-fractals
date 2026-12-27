/**
 * EnvironmentLooks — the row of looks in the Environment popup: a picture each, a click puts it on the
 * scene (features/sunsky/looks.ts), as one undo entry. The one last picked is marked until something in
 * the environment or its Suns changes.
 */
import React, { useEffect, useRef, useState } from 'react';
import { useEngineStore } from '../../../store/engineStore';
import { ENVIRONMENT_LOOKS, LOOK_PICTURES, applyLook, type EnvironmentLook } from '../../features/sunsky/looks';

/** The look on the scene: its id and the state it left, which any later edit replaces. */
let picked: { id: string; materials: unknown; lighting: unknown } | null = null;

export const EnvironmentLooks: React.FC = () => {
    const materials = useEngineStore((s) => s.materials), lighting = useEngineStore((s) => s.lighting);
    const [, again] = useState(0);
    const on = picked && picked.materials === materials && picked.lighting === lighting ? picked.id : null;
    const strip = useRef<HTMLDivElement>(null);
    useEffect(() => {
        // A mouse wheel over the row runs along it.
        const el = strip.current!;
        const along = (e: WheelEvent) => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { e.preventDefault(); el.scrollLeft += e.deltaY; } };
        el.addEventListener('wheel', along, { passive: false });
        return () => el.removeEventListener('wheel', along);
    }, []);

    const pick = (look: EnvironmentLook) => {
        const s = useEngineStore.getState();
        s.handleInteractionStart('param');
        applyLook(look);
        s.handleInteractionEnd();
        const now = useEngineStore.getState();
        picked = { id: look.id, materials: now.materials, lighting: now.lighting };
        again((n) => n + 1);
    };

    return (
        <div ref={strip} data-env-looks className="flex gap-1.5 overflow-x-auto custom-scroll px-2 pt-2 pb-1 bg-surface-section border-b border-line/10">
            {ENVIRONMENT_LOOKS.map((look) => (
                <button
                    key={look.id}
                    type="button"
                    data-look={look.id}
                    aria-pressed={on === look.id}
                    onClick={() => pick(look)}
                    className={`group shrink-0 w-[66px] text-center text-[10px] leading-4 ${on === look.id ? 'text-fg' : 'text-fg-muted hover:text-fg'}`}
                >
                    <img src={`${LOOK_PICTURES}${look.id}.jpg`} alt="" draggable={false} loading="lazy"
                        className={`block w-[66px] h-11 object-cover rounded-[5px] border ${on === look.id ? 'border-accent-400 shadow-[0_0_0_1px_rgb(var(--accent-400))]' : 'border-line/20 group-hover:border-line/60'}`} />
                    {look.name}
                </button>
            ))}
        </div>
    );
};
