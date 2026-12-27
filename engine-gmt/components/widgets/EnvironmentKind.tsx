/**
 * EnvironmentKind — what surrounds the fractal, as one choice: Color, Gradient, Image or Sky.
 *
 * It is two params in one switch: `materials.skyEnabled`, and with it off `envSource` (ADR-0144: the Sky
 * lies over a Ground, which without it is the whole environment). Choosing the Sky keeps the Ground as it
 * is: its row under the Sky's says what it is.
 *
 * - The Sky comes on as its switch always did: seen, lit, with a Sun if there is none (the param's
 *   user-edit handler, sunsky/skyTurnOn.ts), and lights the Ground. Leaving it takes Lit off, which
 *   without a Sky leaves only the Suns to light the environment, or nothing.
 * - Image with no image yet loads the first of the sky photos: the choice always shows something.
 */
import React from 'react';
import { useEngineStore } from '../../../store/engineStore';
import { runUserEditHandlers } from '../../../store/userEditRegistry';
import { getGradientCssString } from '../../../utils/colorUtils';
import { SKY_PHOTOS, skyPhotoPatch, skyThumb } from '../../features/sunsky/skyPhotos';
import { LOOK_PICTURES } from '../../features/sunsky/looks';
import { colorCss } from '../../utils/colorCss';

type Kind = 'color' | 'gradient' | 'image' | 'sky';
const SOURCE = { image: 0, gradient: 1, color: 2 } as const;

function choose(kind: Kind): void {
    const s = useEngineStore.getState(), before = { ...s.materials };
    s.handleInteractionStart('param');
    // One not lit or not seen would look like a switch that does nothing.
    if (!((before.envIntensity ?? 1) > 0)) s.setMaterials({ envIntensity: 1 });
    if (!((before.envVisible ?? 1) > 0)) s.setMaterials({ envVisible: 1 });
    if (kind === 'sky') {
        s.setMaterials({ skyEnabled: true, groundLit: true });
        runUserEditHandlers('materials', { skyEnabled: true }, before);
    } else {
        s.setMaterials({ skyEnabled: false, groundLit: false, envSource: SOURCE[kind], ...(kind === 'image' && !before.envMapData ? skyPhotoPatch(SKY_PHOTOS[0].id) : {}) });
    }
    s.handleInteractionEnd();
}

export const EnvironmentKind: React.FC = () => {
    const source = useEngineStore((s) => s.materials?.envSource ?? 1);
    const sky = useEngineStore((s) => !!s.materials?.skyEnabled);
    const stops = useEngineStore((s) => s.materials?.envGradientStops);
    const image = useEngineStore((s) => s.materials?.envMapData);
    const color = useEngineStore((s) => colorCss(s.atmosphere?.fogColor));
    const now: Kind = sky ? 'sky' : source > 1.5 ? 'color' : source > 0.5 ? 'gradient' : 'image';

    const kinds: [Kind, string, React.CSSProperties][] = [
        ['color', 'Color', { backgroundColor: color }],
        ['gradient', 'Gradient', { backgroundImage: getGradientCssString(stops, 1, '0deg') }],
        ['image', 'Image', { backgroundImage: `url(${skyThumb(image)})` }],
        ['sky', 'Sky', { backgroundImage: `url(${LOOK_PICTURES}sky.jpg)` }],
    ];
    return (
        <div role="group" aria-label="What surrounds the fractal" data-env-kind={now} className="grid grid-cols-4 gap-px mt-1.5">
            {kinds.map(([kind, name, background]) => (
                <button
                    key={kind}
                    type="button"
                    aria-pressed={kind === now}
                    onClick={() => { if (kind !== now) choose(kind); }}
                    className={`relative h-8 overflow-hidden text-[11px] font-semibold text-white transition-shadow ${kind === now ? 'shadow-[inset_0_0_0_2px_rgb(var(--accent-400))]' : 'hover:shadow-[inset_0_0_0_1px_rgb(var(--accent-500))]'}`}
                >
                    <span className={`absolute inset-0 bg-cover bg-center transition-opacity ${kind === now ? 'opacity-90' : 'opacity-45'}`} style={{ ...background, zIndex: -1 }} />
                    <span className="[text-shadow:0_1px_2px_#000,0_0_6px_#000]">{name}</span>
                </button>
            ))}
        </div>
    );
};
