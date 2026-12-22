/**
 * GradientPreview — thin colour strip rendered on the right side of an
 * section row (Layer 1 / Layer 2 in the Gradient panel).
 *
 * Registered variants:
 *   - 'gradient-preview-layer1' reads `coloring.gradient`
 *   - 'gradient-preview-layer2' reads `coloring.gradient2`
 *   - 'gradient-preview-map1' to 'map4' read `maps.gradient1` to 4, after the name of what the Map drives,
 *     and carry the Map's menu (mapActions.ts: Copy, Paste, Delete)
 *
 * Built as separate widget ids rather than a parameterised one so the
 * manifest stays declarative — no per-widget `props` needed for this
 * specific case.
 */

import React, { useMemo } from 'react';
import { useEngineStore } from '../../../../store/engineStore';
import { getGradientCssString } from '../../../../utils/colorUtils';
import { useGradientParamPreview } from '../../../../components/gradient/gradientParamPreview';
import { MenuIcon } from '../../../../components/Icons';
import type { MapsState } from '../../../features/gradientMaps';
import { mapMenu, mapTarget, mapTargetLabel } from './mapActions';

const Strip: React.FC<{ stops: any }> = ({ stops }) => {
    const bg = useMemo(() => {
        if (!stops) return 'linear-gradient(to right, #000, #fff)';
        return getGradientCssString(stops);
    }, [stops]);
    return (
        <div
            className="flex-1 h-2.5 rounded-sm overflow-hidden opacity-80"
            style={{ backgroundImage: bg, backgroundSize: '100% 100%' }}
        />
    );
};

export const GradientPreviewLayer1: React.FC = () => {
    const stops = useEngineStore((s) => (s as any).coloring?.gradient);
    // a live render-only preview (the Gradient Studio mid-face) is what the fractal shows
    const preview = useGradientParamPreview('coloring', 'gradient');
    return <Strip stops={preview ?? stops} />;
};

export const GradientPreviewLayer2: React.FC = () => {
    const stops = useEngineStore((s) => (s as any).coloring?.gradient2);
    const preview = useGradientParamPreview('coloring', 'gradient2');
    return <Strip stops={preview ?? stops} />;
};

/** The Map's menu alone while it is off: the header says so itself. */
const MapPreview: React.FC<{ map: number }> = ({ map }) => {
    const maps = useEngineStore((s) => (s as { maps?: MapsState }).maps);
    const preview = useGradientParamPreview('maps', `gradient${map}`);
    const openContextMenu = useEngineStore((s) => s.openContextMenu);
    const openMenu = (e: React.MouseEvent<HTMLElement>) => {
        e.preventDefault(); e.stopPropagation(); // the header under it opens and closes the section
        const r = e.currentTarget.getBoundingClientRect();
        openContextMenu(r.left, r.bottom + 4, mapMenu(map), ['grad.maps']);
    };
    return (
        <>
            {mapTarget(maps, map) ? (
                <>
                    <span className="text-[10px] text-fg-muted whitespace-nowrap">{mapTargetLabel(map)}</span>
                    <Strip stops={preview ?? maps?.[`gradient${map}`]} />
                </>
            ) : <div className="flex-1" />}
            <button type="button" title={`Copy, paste or delete Map ${map}`} onClick={openMenu}
                className="shrink-0 px-1 text-fg-dim hover:text-fg [&>svg]:w-3 [&>svg]:h-3">
                <MenuIcon />
            </button>
        </>
    );
};
export const GRADIENT_PREVIEW_MAPS: readonly React.FC[] = [1, 2, 3, 4].map((map) => () => <MapPreview map={map} />);
