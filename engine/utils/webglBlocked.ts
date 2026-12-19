/**
 * webglBlocked — tells the user how to lift a browser's WebGL block.
 *
 * When a draw runs long enough for the OS to reset the graphics driver (Windows TDR, about 2 s
 * for one GPU job), browsers stop giving the page WebGL:
 *   - Chromium blocks WebGL for every site that had a context open, and lifts it when the user
 *     reloads the page from the browser (its reload button or F5). A script's
 *     `location.reload()` is not that, so the steps name the browser's own reload.
 *   - Firefox can keep WebGL off until the browser restarts (it turns its GPU process off after
 *     repeated crashes; a context that caused a reset is never restored).
 * A page cannot undo either, so the error surfaces say what the user can do.
 *
 * Consumers: the root `AppErrorBoundary` (a canvas that fails to get a context throws during
 * React's commit, which lands there), app-gmt's boot-failure panel (`LoadingScreen`) and its
 * lost-context overlay (`RenderContextLostOverlay`). They share the wording from here.
 *
 * Pure: DOM only, no store, no React. Safe to call from the error boundary when everything
 * else may be broken.
 *
 * @assumption The browser rules above come from Chromium's GPU tests and Mozilla's bug tracker,
 *   not from documentation either vendor commits to; the steps are worded to hold if they shift.
 */

/** True when the browser refuses a WebGL 2 context: blocked after a GPU reset, turned off in
 *  its settings, or not supported. Creates a throwaway context and releases it. */
export function webgl2Refused(): boolean {
    if (typeof document === 'undefined') return false;
    try {
        const canvas = document.createElement('canvas');
        const gl = canvas.getContext('webgl2') as WebGL2RenderingContext | null;
        if (!gl) return true;
        // Release it at once: Firefox caps live contexts per page and drops the oldest.
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return false;
    } catch {
        return true;
    }
}

/** Why the page can't draw, for the top of an error surface. */
export const WEBGL_BLOCKED_INTRO =
    'This browser won’t give the page WebGL 2, which it needs to draw. If it worked here before, '
    + 'the browser has most likely turned WebGL off for this site after a heavy render made the '
    + 'graphics card stop responding. To turn it back on:';

/** The steps that lift the block in this browser, most likely to work first. */
export function webglUnblockSteps(ua: string = typeof navigator !== 'undefined' ? navigator.userAgent : ''): string[] {
    const mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
    const mac = /Macintosh|Mac OS X/.test(ua);
    const last = `If it still won’t start, restart your ${mobile ? 'device' : 'computer'}: that resets the graphics driver.`;

    if (mobile) {
        return ['Close the browser app completely (swipe it away from your recent apps) and open it again.', last];
    }
    if (/Firefox\//.test(ua)) {
        return [
            'Quit Firefox completely (close every window) and open it again. Firefox can keep WebGL off until it restarts.',
            'Still off? In Firefox Settings → General → Performance, untick “Use recommended performance settings” and make sure “Use hardware acceleration when available” is ticked.',
            last,
        ];
    }
    if (/Edg\/|Chrome\/|Chromium\//.test(ua)) {
        const name = /Edg\//.test(ua) ? 'Edge' : 'Chrome';
        return [
            `Reload with the browser’s own reload button or ${mac ? '⌘R' : 'F5'}. ${name} lifts its block when you reload the page yourself.`,
            `Still off? Quit ${name} completely (close every window) and open it again.`,
            last,
        ];
    }
    if (/Safari\//.test(ua)) {
        return ['Quit Safari (⌘Q) and open it again.', last];
    }
    return ['Quit the browser completely (close every window) and open it again.', last];
}
