/**
 * The old-version notices. When the v11 migration (app-gmt/migrations.ts, ENV_LEVELS_NOTICE)
 * converts a scene the user opened — a file, a PNG scene, a share link, the gallery — a one-line
 * toast says so, ending in a link to the last GMT before the change. The conversion is exact, so
 * this is mostly reassurance: subtle (the 'info' tone), dismissed by a click, shown once per load.
 *
 * Raised through engine/migrations.ts `onMigrationNotice`: the load paths that open what the user
 * chose call `migrateUserScene`, the rest (a formula switch, a bundled scene) never raise it.
 * A share link opens the same scene in the legacy app (its state string rides the link); anything
 * else opens the app itself.
 * When migration v14 (HARDNESS_KEYS_NOTICE) drops a scene's animation of the shadow Hardness, a
 * second one-line toast says so (no link: there is nothing to convert it into).
 * @see docs/adr/0146-environment-strength-and-visible.md
 * @see docs/adr/0154-a-lights-size-is-its-shadows-softness.md
 */
import { onMigrationNotice, type UserSceneOrigin } from '../engine/migrations';
import { showToast } from '../engine/store/toastStore';
import { getProxy } from '../engine-gmt/engine/worker/WorkerProxy';
import { ENV_LEVELS_NOTICE, HARDNESS_KEYS_NOTICE } from './migrations';

/**
 * GMT 0.9.8.6a, as it was live before 0.99 changed the environment controls: the frozen `v098`
 * branch, built by Cloudflare Pages and served at this address since 2026-12-28. Never push to that
 * branch. Share links open there; the backend's allow-list (_shared/cors.ts in the sibling backend
 * repo) does not name it, so sending feedback or a new share link from it is refused.
 */
export const LEGACY_APP_URL = 'https://v098.gmt-fractals.com/';

/** Where the notice's link goes for a scene from `origin`. */
export const legacyAppLink = (origin: UserSceneOrigin): string => {
    if (origin.shareString) return `${LEGACY_APP_URL}#s=${origin.shareString}`;
    if (origin.shareId) return `${LEGACY_APP_URL}?s=${encodeURIComponent(origin.shareId)}`;
    return LEGACY_APP_URL;
};

const MESSAGE = 'Made with an earlier GMT. The environment controls have changed, so it may look a little different.';
/** Long enough to read and reach the link; a click dismisses it sooner. */
const NOTICE_MS = 12000;

/** Migration v14 (ADR-0154) dropped keyframes, LFOs or modulation on the shadow Hardness. */
const HARDNESS_MESSAGE = "Made with an earlier GMT. Its shadow Hardness animation was dropped: a light's Size sets its shadow's softness now.";

/** A boot load (a share link) runs before the app mounts: a toast's timer starts when it is pushed,
 *  so it would expire behind the loading screen. Wait for the engine, as main.tsx's other boot
 *  toasts do. */
const showWhenBooted = (show: () => void): void => {
    const tryShow = (): void => {
        if (getProxy().isBooted) show();
        else window.setTimeout(tryShow, 250);
    };
    tryShow();
};

export function installLegacyNotice(): () => void {
    const offEnv = onMigrationNotice(ENV_LEVELS_NOTICE, (origin) => {
        const link = { label: 'Open in GMT 0.9.8', href: legacyAppLink(origin) };
        showWhenBooted(() => showToast(MESSAGE, 'info', NOTICE_MS, link));
    });
    const offHardness = onMigrationNotice(HARDNESS_KEYS_NOTICE, () => {
        showWhenBooted(() => showToast(HARDNESS_MESSAGE, 'info', NOTICE_MS));
    });
    return () => { offEnv(); offHardness(); };
}
