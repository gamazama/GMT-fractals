/**
 * textClipboard — copy and paste of the app's own data (a gradient, a Gradient Map) as text.
 *
 * Browsers may refuse the clipboard: an embedded pane does, Firefox asks at every read, Chrome asks
 * once and remembers a no. The last text copied HERE is therefore kept, and is what a paste gets
 * when the browser will not say, so copy and paste within the page always work. Between two tabs
 * the browser's own clipboard is the only way.
 *
 * For feedback on a Copy button use `hooks/useClipboardCopy`.
 */
let kept = '';
/** The browser holds `kept` too, so what it says is at least as new. */
let shared = false;

/** How long a paste waits for the browser's answer (it may be asking the user) before it uses `kept`. */
const ANSWER_MS = 1500;

export const copyText = async (text: string): Promise<void> => {
    kept = text; shared = false;
    try { await navigator.clipboard.writeText(text); if (kept === text) shared = true; } catch { /* kept */ }
};

/** The text to paste, or '' when there is none to be had. */
export const pasteText = async (): Promise<string> => {
    if (kept && !shared) return kept;
    const asked = Promise.resolve().then(() => navigator.clipboard.readText()).catch(() => kept);
    if (!kept) return asked;
    return Promise.race([asked, new Promise<string>((r) => setTimeout(() => r(kept), ANSWER_MS))]);
};
