/**
 * SpeedTestPage — the card over the running app: start, progress, results, and sending them.
 * Everything it knows about GMT comes through `runner.ts`.
 */
import React, { useState } from 'react';
import { GmtWordmark } from '../engine-gmt/topbar/GmtWordmark';
import { isMobileViewport } from '../engine/HardwareDetection';
import { webgl2Refused, webglUnblockSteps, WEBGL_BLOCKED_INTRO } from '../engine/utils/webglBlocked';
import { REFERENCE, STAGES, TEST_SIZE, formatFps, formatMs, hidesCard, reportText, type SpeedTestResult, type Stage } from './report';
import { runSpeedTest, sendReport, type Activity, type Progress } from './runner';

const ACTIVITY: Record<Activity, string> = {
    starting: 'Starting GMT…',
    compiling: 'Compiling the shader…',
    measuring: 'Timing…',
    hidden: 'Paused: bring this tab to the front',
};

const BUTTON = 'px-5 py-2.5 rounded-lg text-sm font-bold transition-colors disabled:opacity-50';
const PRIMARY = `${BUTTON} bg-accent-600 hover:bg-accent-500 text-accent-fg`;
const SECONDARY = `${BUTTON} border border-line/20 text-fg-secondary hover:bg-line/10`;

const Cell: React.FC<{ children?: React.ReactNode; dim?: boolean }> = ({ children, dim }) => (
    <td className={`py-2 pl-4 text-right tabular-nums whitespace-nowrap ${dim ? 'text-fg-dim' : ''}`}>{children}</td>
);

const Results: React.FC<{ stages: Stage[]; progress?: Progress }> = ({ stages, progress }) => (
    <table className="w-full text-sm">
        <thead>
            <tr className="text-xs text-fg-dim">
                <th className="text-left font-normal pb-1">One frame at {TEST_SIZE.join(' × ')}</th>
                <th className="text-right font-normal pb-1 pl-4">Time</th>
                <th className="text-right font-normal pb-1 pl-4">Frames a second</th>
                <th className="text-right font-normal pb-1 pl-4 hidden sm:table-cell">{REFERENCE.name}</th>
            </tr>
        </thead>
        <tbody>
            {STAGES.map(({ id, name }) => {
                const s = stages.find((d) => d.id === id);
                const busy = progress?.stage === id && !s;
                return (
                    <tr key={id} className="border-t border-line/10">
                        <td className={`py-2 ${s || busy ? 'text-fg' : 'text-fg-dim'}`}>{name}</td>
                        {s?.ms !== undefined ? (
                            <>
                                <Cell>{s.atMost ? 'under ' : ''}{formatMs(s.ms)} ms</Cell>
                                <Cell>{s.atMost ? 'over ' : ''}{formatFps(s.ms)}</Cell>
                            </>
                        ) : (
                            <td colSpan={2} className="py-2 pl-4 text-right text-fg-muted">{s?.note ?? (busy ? ACTIVITY[progress.activity] : '')}</td>
                        )}
                        <td className="py-2 pl-4 text-right tabular-nums whitespace-nowrap text-fg-dim hidden sm:table-cell">{formatMs(REFERENCE.ms[id])} ms</td>
                    </tr>
                );
            })}
        </tbody>
    </table>
);

/** Copy without the clipboard API, which a page opened over plain http (a phone on the same
 *  network) does not have. */
async function copyText(text: string): Promise<boolean> {
    try { await navigator.clipboard.writeText(text); return true; } catch { /* no API, or refused */ }
    const area = document.createElement('textarea');
    area.value = text;
    document.getElementById('speed-test')!.append(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
}

const Finished: React.FC<{ result: SpeedTestResult }> = ({ result }) => {
    const [deviceName, setDeviceName] = useState('');
    const [sent, setSent] = useState<'no' | 'sending' | 'yes' | string>('no');
    const [copied, setCopied] = useState('');
    const text = reportText(result, deviceName);
    const byRate = result.stages.some((s) => s.by === 'frame rate');

    const send = async () => {
        setSent('sending');
        try { await sendReport(text, result); setSent('yes'); }
        catch (e) { setSent(`Not sent (${e instanceof Error ? e.message : e}). Copy the text and send it another way.`); }
    };

    return (
        <>
            {result.stopped && <p className="mb-4 text-sm text-warn">The test stopped early: {result.stopped}.</p>}
            <Results stages={result.stages} />
            {byRate && <p className="mt-3 text-xs text-fg-dim">This browser has no graphics timer, so the times come from the frame rate and can read up to a fifth high.</p>}

            <label className="block mt-6 text-sm">
                What is this device?{hidesCard(result.device.gpuRaw) && <span className="text-warn"> This browser hides which graphics card it has, so please name it.</span>}
                <input
                    value={deviceName} onChange={(e) => setDeviceName(e.target.value)} maxLength={80}
                    placeholder="Laptop with a GTX 1650, Huawei P20 Pro…"
                    className="mt-1 w-full rounded-lg bg-surface-sunken border border-line/20 px-3 py-2 text-base sm:text-sm text-fg placeholder:text-fg-dim outline-none focus:border-accent-500"
                />
            </label>
            <pre data-report className="mt-3 p-3 rounded-lg bg-surface-sunken text-xs text-fg-muted whitespace-pre-wrap break-words select-text">{text}</pre>
            <div className="mt-4 flex flex-wrap items-center gap-3">
                <button className={PRIMARY} onClick={send} disabled={sent === 'sending' || sent === 'yes'}>
                    {sent === 'sending' ? 'Sending…' : sent === 'yes' ? 'Sent, thank you' : 'Send to GMT'}
                </button>
                <button className={SECONDARY} onClick={async () => setCopied(await copyText(text) ? 'Copied' : 'Select the text above to copy it')}>{copied || 'Copy'}</button>
                <button className={SECONDARY} onClick={() => window.location.reload()}>Run again</button>
                <a className="text-sm text-accent-400 hover:underline" href="./">Open GMT</a>
            </div>
            {!['no', 'sending', 'yes'].includes(sent) && <p className="mt-2 text-sm text-danger">{sent}</p>}
            <p className="mt-2 text-xs text-fg-dim">Sends the text above. No name and no account.</p>
        </>
    );
};

export const SpeedTestPage: React.FC = () => {
    const [refused] = useState(webgl2Refused);
    const [progress, setProgress] = useState<Progress | null>(null);
    const [result, setResult] = useState<SpeedTestResult | null>(null);
    const [error, setError] = useState('');

    const start = async () => {
        try { setResult(await runSpeedTest(setProgress)); }
        catch (e) { console.error('[speed-test]', e); setError(e instanceof Error ? e.message : String(e)); }
    };

    const running = !!progress && !result && !error;
    // The fractal shows behind the card while it is timed. Not on a phone: GMT's own swipe-up and
    // rotate screens are what would show there.
    const seeThrough = running && !isMobileViewport();

    return (
        <div className={`h-full overflow-y-auto text-fg ${seeThrough ? 'flex items-end justify-center p-6' : 'bg-surface'}`}>
            <div className={seeThrough
                ? 'w-full max-w-xl rounded-xl bg-surface border border-line/10 p-5'
                : 'w-full max-w-xl mx-auto px-5 pt-[12vh] pb-10'}
            >
                {!seeThrough && (
                    <h1 className="flex items-baseline gap-3 mb-6 text-2xl font-light">
                        <GmtWordmark className="h-6 w-auto" /> Speed Test
                    </h1>
                )}
                {refused ? (
                    <div className="text-sm leading-relaxed">
                        <p>{WEBGL_BLOCKED_INTRO}</p>
                        <ol className="mt-3 list-decimal pl-5 space-y-1">{webglUnblockSteps().map((s) => <li key={s}>{s}</li>)}</ol>
                    </div>
                ) : error ? (
                    <p className="text-sm text-danger">The test could not run: {error}</p>
                ) : result ? (
                    <Finished result={result} />
                ) : progress ? (
                    <Results stages={progress.done} progress={progress} />
                ) : (
                    <>
                        <p className="text-base leading-relaxed text-fg-secondary">
                            Draws the same fractal in each of GMT’s quality settings and times it on your graphics card.
                            It takes about a minute, longer on a slow device. Keep this tab in front until it is done.
                        </p>
                        <button className={`${PRIMARY} mt-6`} onClick={start}>Start</button>
                    </>
                )}
            </div>
        </div>
    );
};
