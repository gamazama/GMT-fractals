
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import path from 'path';
import { fileURLToPath } from 'url';
import { readFileSync } from 'fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(readFileSync(path.resolve(__dirname, 'package.json'), 'utf-8'));

export default defineConfig({
  plugins: [
    react(),
    // Every page opts out of Dark Reader, including the copy Firefox for iOS runs as its
    // "Website Dark Mode". These are colour tools with their own dark UI, and Dark Reader
    // rewrites CSS colours but not canvas pixels. So a gradient's swatches came out darker
    // than the ramp bar they sample (light colours worst: a #b8b8b8 swatch showed dark
    // grey beside a light-grey bar end painted from the same bytes; owner, 2026-09-16,
    // iPhone Firefox). `color-scheme: dark` in each page's own <style> does not stop it.
    // Injected here rather than per-page so a new HTML entry cannot miss it.
    {
      name: 'gmt-darkreader-lock',
      transformIndexHtml: () => [{ tag: 'meta', attrs: { name: 'darkreader-lock' }, injectTo: 'head-prepend' }],
    },
    VitePWA({
      // 'prompt' is effectively vestigial: the workbox skipWaiting/clientsClaim
      // below make every new SW take over immediately — the chosen update model
      // (decided 2026-06-17, suite-wide), so there's never a WAITING worker. Since
      // 2026-09-26 the takeover itself is shown: engine/plugins/PwaUpdate.tsx
      // lights its "Update" pill on `controllerchange` and a click reloads (never
      // automatically). Guard: `npm run smoke:pwa-update` (builds + serves).
      registerType: 'prompt',
      // Don't run SW in dev (avoids middleware-mode complexity with Express server).
      devOptions: { enabled: false },
      manifest: {
        name: 'GMT — Fractal Explorer',
        short_name: 'GMT',
        description: 'Real-time GPU-accelerated 3D fractal explorer',
        theme_color: '#000000',
        background_color: '#000000',
        display: 'standalone',
        // './' matches base: './' in Vite config — safe for both root and subdirectory deploys.
        start_url: './',
        // 'id' pins the app identity independently of start_url.
        id: '/',
        icons: [
          {
            src: 'icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            // 'any' only — 'maskable' requires a purpose-built icon with safe-zone
            // padding. Replace with a proper maskable icon file if desired.
            purpose: 'any',
          },
        ],
        screenshots: [
          {
            src: 'screenshots/desktop.png',
            sizes: '900x600',
            type: 'image/png',
            form_factor: 'wide',
            label: 'GMT Fractal Explorer — Desktop',
          },
        ],
      },
      workbox: {
        globPatterns: [
          // Vite-built assets (hashed filenames = safe to cache forever)
          '**/*.{js,css,html}',
          // Static engine assets
          'blueNoise.png',
          // Formula library — precache all .frag and .json so offline rendering
          // works for any formula without a prior online session.
          'formulas/**/*.{frag,json}',
          // Formula thumbnails shown in the formula picker
          'thumbnails/**/*.jpg',
          // Preset gallery (gallery.json index + .gmf scene files)
          'gmf/**/*.{gmf,json}',
        ],
        // Serve cached index.html for offline navigation to unknown
        // URLs (typos, deep links). The denylist excludes our actual
        // .html entry points so they get served from precache directly
        // instead of being swapped for the landing — without this,
        // clicking /dev/demo.html on the listing page would route
        // through NavigationRoute and return the cached index.html.
        //
        // ignoreURLParametersMatching strips ALL query params before the
        // precache lookup, so a deep-link like `app-gmt.html?gallery=<slug>`
        // resolves to the precached `app-gmt.html` instead of missing the
        // cache and falling through to navigateFallback (the listing page).
        // Without this, the default only ignores utm_/fbclid, so any
        // ?-param navigation served the launcher. The denylist regex also
        // tolerates a trailing query string (`.html?…`) as defence-in-depth
        // for any .html the precache hasn't covered.
        navigateFallback: 'index.html',
        navigateFallbackDenylist: [/\.html(\?|$)/],
        ignoreURLParametersMatching: [/.*/],
        // ── dev→prod cutover hardening (F2) ──────────────────────────────
        // dev and stable register a SW at the SAME /sw.js on the SAME origin.
        // At the cutover, returning visitors still hold STABLE's SW + precache.
        // Without skipWaiting the new (dev) worker would WAIT, so stable's SW
        // keeps serving — and if its precache was partially evicted it falls
        // back to the network, which now serves DEV's deploy → 404 on stable's
        // hashed filenames → blank page until the SW finally rotates. So the
        // new worker activates immediately, claims open clients, and purges the
        // outdated (stable) precache. cleanupOutdatedCaches also reclaims any
        // prior-revision precache on every normal update.
        // CHOSEN UPDATE MODEL (decided 2026-06-17): silent auto-update — every
        // app updates on the next reload, no pill, suite-wide (one SW serves
        // app-gmt + gradient-explorer + fluid-toy + mesh-export). Keep these on.
        cleanupOutdatedCaches: true,
        skipWaiting: true,
        clientsClaim: true,
        // (No runtimeCaching for third-party CDNs — Tailwind is now compiled
        // at build time and reactflow CSS is bundled, so the app loads zero
        // runtime CDN resources. This removes the blank-page-on-CDN-blip class.)
      },
    }),
  ],
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  base: './', // CRITICAL: Makes paths relative (e.g., "assets/..." instead of "/assets/...")
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './'),
    },
  },
  worker: {
    format: 'es',
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        // Canonical root — the GMT app (same module as 'app-gmt' below). `/`
        // serves the app, so the SW navigateFallback ('index.html') resolves to
        // the app (never a menu) and prod's apex matches stable. (Was the static
        // launcher menu — that's now 'launcher' / launcher.html.)
        main: path.resolve(__dirname, 'index.html'),
        // Dev launcher — the static 6-app menu (no JS entry). Shipped but
        // unlinked in prod; the discovery page for the /dev preview.
        launcher: path.resolve(__dirname, 'launcher.html'),
        // Engine "Demo" app — the generic plugin-host showcase that
        // used to live at the root. Now has its own URL so the public
        // landing site can deep-link to it. Loads /index.tsx (kept as
        // the demo entry for minimal churn).
        demo: path.resolve(__dirname, 'demo.html'),
        'fractal-toy': path.resolve(__dirname, 'fractal-toy.html'),
        'fluid-toy': path.resolve(__dirname, 'fluid-toy.html'),
        // The Gradient Explorer (the v2 shell since the entry-point swap, 2026-09-16).
        'gradient-explorer': path.resolve(__dirname, 'gradient-explorer.html'),
        // ALIAS of the page above, same markup and module: the address the v2 shell had while
        // it was in preview, kept so the share links (?g=…) made there keep opening.
        'gradient-explorer-next': path.resolve(__dirname, 'gradient-explorer-next.html'),
        'app-gmt': path.resolve(__dirname, 'app-gmt.html'),
        'mesh-export': path.resolve(__dirname, 'mesh-export.html'),
        // Deep Zoom, the gmt-shell (deep-zoom/). The prototype it replaces,
        // deep-zoom-prototype.html, is dev-only and has no input here on purpose.
        'deep-zoom': path.resolve(__dirname, 'deep-zoom.html'),
      },
      output: {
        // FORCED vendor chunks. Only for libraries that are (a) big, (b) genuinely shared
        // across entries, so one cached copy serves all of them.
        //
        // `@react-three/drei` and `@react-three/fiber` were listed here until 2026-09-12 and
        // should not be again. Forcing a package into a named chunk makes every entry that
        // touches the chunk GROUP carry it, and neither is imported by anything reachable
        // from the Gradient Explorer, the old Explorer, mesh-export or fluid-toy — yet all
        // four preloaded both at boot. Removing the two entries took 146 kB off each of them
        // and left app-gmt, which does use them, unchanged (measured, both ways, per entry).
        //
        // `three` STAYS, and not because it helps this build shake: three publishes one
        // bundled ESM file, so importing `Vector3` pulls all 674 kB whatever the chunking
        // says — removing this entry changed the total by 500 bytes. It stays because a
        // single shared chunk is one cached copy across five entries instead of a copy
        // inlined into each. The way to stop PAYING for three is to stop importing it; see
        // the note in docs/adr or grep `import * as THREE` for who still does.
        manualChunks: {
          'three': ['three'],
          'react': ['react', 'react-dom'],
          // Compression (needed at startup for URL parsing)
          'pako': ['pako'],
        }
      }
    }
  },
  server: {
    port: 3400,
    // Standalone dev server (not middleware mode) — HMR WebSocket is
    // attached to the same HTTP server and works out of the box.
    // Not watched: a test browser's profile there holds files Windows locks, and a locked file in
    // the watch ends the server (EBUSY; it took 3400 down on 2026-12-28).
    watch: { ignored: ['**/debug/scratch/**'] },
  }
});
