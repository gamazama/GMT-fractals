/**
 * MapHistogram — a Gradient Map's range over its mapping's values (features/gradientMaps.ts), as the
 * colour layers' histogram is (ColoringHistogram). The range is the Map's own Min and Max; Repeats and
 * Phase are ordinary sliders under it, and the worker puts the three together.
 *
 * The range fits itself to the values when the Map is turned on and when its mapping changes: most
 * mappings' values fill a sliver of 0 to 1, and until the range fits the gradient shows one colour. A
 * range that came with the change (a pasted Map, an undo) is kept.
 */
import React from 'react';
import Histogram from '../../../../components/Histogram';
import { useEngineStore } from '../../../../store/engineStore';
import { analyzeHistogram, calculateSmartLevels } from '../../../../utils/histogramUtils';
import type { GradientConfig, GradientStop } from '../../../../types';
import type { MapsState } from '../../../features/gradientMaps';
import { MAPPING } from '../../../features/coloring/MappingModes';

/** What the panel hands a customUI component, and the histogram fields of the store. */
interface Props { sliceState?: MapsState; map?: number }
interface HistogramStore {
    histogramData: Float32Array | null; histogramLoading: boolean; histogramAutoUpdate: boolean;
    setHistogramAutoUpdate(on: boolean): void; refreshHistogram(): void; registerHistogram(): void; unregisterHistogram(): void;
    setMaps(patch: MapsState): void;
}
const store = () => useEngineStore.getState() as unknown as HistogramStore;

export const MapHistogram: React.FC<Props> = ({ sliceState, map: k = 1 }) => {
    const state = sliceState ?? {};
    const num = (key: string) => Number(state[`${key}${k}`]) || 0;
    const { histogramData: data, histogramLoading, histogramAutoUpdate } = useEngineStore() as unknown as HistogramStore;
    const on = num('target') > 0.5, mode = Math.round(num('mode'));
    const shown = on && mode !== MAPPING.surfaceColor;

    React.useEffect(() => { if (!shown) return; store().registerHistogram(); return () => store().unregisterHistogram(); }, [shown]);

    // The reading that was there when the fit was asked for: the one after it is the new mapping's.
    const waiting = React.useRef<{ after: Float32Array | null } | null>(null);
    const last = React.useRef({ on, mode }), lastRange = React.useRef(''), range = `${num('min')} ${num('max')}`;
    const fresh = on && num('min') === 0 && num('max') === 1;
    React.useEffect(() => {
        const was = last.current;
        last.current = { on, mode };
        if (!on || (was.on && was.mode === mode && !fresh) || (!fresh && range !== lastRange.current)) return;
        if (mode === MAPPING.surfaceColor) { store().setMaps({ [`min${k}`]: 0, [`max${k}`]: 1 }); return; }
        const t = setTimeout(() => { waiting.current = { after: store().histogramData }; store().refreshHistogram(); }, 150);
        return () => clearTimeout(t);
        // `fresh` and `range` are read, not watched: a range dragged to 0 to 1 by hand is not a new Map.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [on, mode, k]);
    React.useEffect(() => { lastRange.current = range; });
    React.useEffect(() => {
        if (!waiting.current || !data || data === waiting.current.after) return;
        const bars = analyzeHistogram(data), fit = bars && calculateSmartLevels(bars.buckets, bars.min, bars.max);
        waiting.current = null;
        if (fit) store().setMaps({ [`min${k}`]: fit.start, [`max${k}`]: fit.end });
    }, [data, k]);

    if (!shown) return null;
    return (
        <Histogram
            data={data}
            min={num('min')}
            max={num('max')}
            gamma={num('gamma') || 1}
            repeats={num('repeats') || 1}
            phase={num('phase')}
            gradientStops={state[`gradient${k}`] as GradientStop[] | GradientConfig}
            labelTitle="Range"
            labelLeft="Min"
            labelMid="Bias"
            labelRight="Max"
            onChange={({ min, max, gamma }) => store().setMaps({ [`min${k}`]: min, [`max${k}`]: max, [`gamma${k}`]: gamma })}
            autoUpdate={histogramAutoUpdate}
            onToggleAuto={() => store().setHistogramAutoUpdate(!histogramAutoUpdate)}
            onRefresh={() => store().refreshHistogram()}
            isLoading={histogramLoading}
        />
    );
};
