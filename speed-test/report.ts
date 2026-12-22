/**
 * report — what a speed test result is, and the text that is copied or sent. No DOM work, no app
 * imports.
 */

/** Every setting is timed at the size of this picture, or scaled to it (see `Stage.measured`). */
export const TEST_SIZE = [1280, 720] as const;

export type StageId = 'fastest' | 'balanced' | 'full' | 'pt';

/** The settings, lightest first: a card too slow for one is not asked for the next. */
export const STAGES: readonly { id: StageId; name: string }[] = [
    { id: 'fastest', name: 'Fastest' },
    { id: 'balanced', name: 'Balanced' },
    { id: 'full', name: 'Full' },
    { id: 'pt', name: 'Path Tracing' },
];

export interface Stage {
    id: StageId;
    /** GPU ms for one frame of 1280 x 720. Absent when the setting was not timed. */
    ms?: number;
    /** The frame rate never fell below the screen's own, so `ms` is only an upper limit. */
    atMost?: boolean;
    /** Where `ms` comes from: the graphics card's timer, or the frame rate under a heavy load
     *  (browsers without the timer: Firefox, Safari). The second can read up to a fifth high. */
    by?: 'timer' | 'frame rate';
    /** The size it was really timed at: smaller on a slow card, larger without a timer. */
    measured?: readonly [number, number];
    /** Wait for the shader, ms. Near zero when this browser has it from an earlier visit. */
    compileMs?: number;
    /** Why there is no `ms`. */
    note?: string;
}

export interface Device {
    gpu: string;
    /** The name as the browser gives it. */
    gpuRaw: string;
    browser: string;
    /** CSS pixels, and device pixels per CSS pixel. */
    screen: string;
    refreshHz: number;
    /** GMT treats this device as a phone (lighter shaders, no path tracing). */
    phone: boolean;
    version: string;
}

export interface SpeedTestResult {
    device: Device;
    stages: Stage[];
    /** The test ended early, and why. */
    stopped?: string;
}

/** The same page on the card GMT is developed on (2026-12-22). */
export const REFERENCE: { name: string; ms: Record<StageId, number> } = {
    name: 'RTX 5070 Ti',
    ms: { fastest: 1.85, balanced: 2.4, full: 3.15, pt: 8.2 },
};

/** The card's name out of the browser's: "ANGLE (NVIDIA, NVIDIA GeForce RTX 5070 Ti (0x00002C05)
 *  Direct3D11 vs_5_0 ps_5_0, D3D11)" is "NVIDIA GeForce RTX 5070 Ti". Firefox names a card of the same
 *  family, not this one, and says "or similar" (a 5070 Ti is a GTX 980 there); that stays in. */
export function gpuName(raw: string): string {
    const inside = /^ANGLE \([^,]+, (.*)\)(, or similar)?$/.exec(raw);
    const card = (inside ? inside[1] : raw.replace(/, or similar$/, ''))
        .replace(/^ANGLE Metal Renderer: /, '')
        .replace(/( \(0x[0-9a-f]+\))? Direct3D.*$|, (OpenGL|Unspecified|Vulkan|D3D).*$/i, '');
    return / or similar$/.test(raw) ? `${card} or similar` : card;
}
/** The browser gives a stand-in for the card, or only its maker. */
export const hidesCard = (raw: string): boolean => /or similar$/.test(raw) || /^Apple GPU$|^Generic/.test(raw);

/** "2.65", "13.3", "240": three figures at most. */
export const formatMs = (ms: number): string => (ms >= 100 ? ms.toFixed(0) : ms >= 10 ? ms.toFixed(1) : ms.toFixed(2));
export const formatFps = (ms: number): string => { const fps = 1000 / ms; return fps >= 10 ? fps.toFixed(0) : fps.toFixed(1); };
const formatSeconds = (ms: number): string => `${(ms / 1000).toFixed(1)} s`;

/** What is copied or sent. The first line stands alone: it becomes the mail's subject. */
export function reportText(result: SpeedTestResult, deviceName: string): string {
    const { device, stages } = result;
    const name = (id: StageId) => STAGES.find((s) => s.id === id)?.name ?? id;
    const lines = [
        `GMT speed test: ${deviceName.trim() || device.gpu}`,
        '',
        `Graphics: ${device.gpu}`,
        `Browser:  ${device.browser}`,
        `Screen:   ${device.screen}, ${device.refreshHz} Hz${device.phone ? ', phone' : ''}`,
        `GMT:      ${device.version}`,
        '',
        `One frame at ${TEST_SIZE.join(' x ')}:`,
    ];
    for (const s of stages) {
        if (s.ms === undefined) { lines.push(`${name(s.id).padEnd(13)} ${s.note ?? 'not timed'}`); continue; }
        const how = [
            s.compileMs !== undefined ? `shader ${formatSeconds(s.compileMs)}` : '',
            `by ${s.by}`,
            s.measured && s.measured[0] !== TEST_SIZE[0] ? `timed at ${s.measured.join(' x ')}` : '',
        ].filter(Boolean).join(', ');
        lines.push(`${name(s.id).padEnd(13)} ${s.atMost ? 'under ' : ''}${formatMs(s.ms)} ms  (${how})`);
    }
    if (result.stopped) lines.push('', `Stopped early: ${result.stopped}`);
    return lines.join('\n');
}
