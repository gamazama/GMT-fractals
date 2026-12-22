/**
 * GradientPreview — thin colour strip rendered on the right side of an
 * accordion section header (Layer 1 / Layer 2 in the Gradient panel).
 *
 * Registered variants:
 *   - 'gradient-preview-layer1' reads `coloring.gradient`
 *   - 'gradient-preview-layer2' reads `coloring.gradient2`
 *   - 'gradient-preview-map1' to 'map4' read `maps.gradient1` to 4, after the name of what the Map drives
 *
 * Built as separate widget ids rather than a parameterised one so the
 * manifest stays declarative — no per-widget `props` needed for this
 * specific case.
 */

import React, { useMemo } from 'react';
import { useEngineStore } from '../../../../store/engineStore';
import { getGradientCssString } from '../../../../utils/colorUtils';
import { useGradientParamPreview } from '../../../../components/gradient/gradientParamPreview';
import { MAP_TARGETS, type MapsState } from '../../../features/gradientMaps';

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

/** Nothing while the Map is off: the header says so itself. */
const MapPreview: React.FC<{ map: number }> = ({ map }) => {
    const maps = useEngineStore((s) => (s as { maps?: MapsState }).maps);
    const preview = useGradientParamPreview('maps', `gradient${map}`);
    const target = Math.round(Number(maps?.[`target${map}`]) || 0);
    if (!target) return null;
    return (
        <>
            <span className="text-[10px] text-fg-muted whitespace-nowrap">{MAP_TARGETS.find((t) => t.value === target)?.label}</span>
            <Strip stops={preview ?? maps?.[`gradient${map}`]} />
        </>
    );
};
export const GRADIENT_PREVIEW_MAPS: readonly React.FC[] = [1, 2, 3, 4].map((map) => () => <MapPreview map={map} />);
