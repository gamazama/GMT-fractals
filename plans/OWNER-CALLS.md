# Owner calls

Decisions and checks that wait on the owner, one line each, numbered so he can answer
"close 3, 7" (or write the answer under the line, as he did on 2026-10-16). Deep zoom keeps its
own record: [`deep-zoom-shell/OPEN-CALLS.md`](deep-zoom-shell/OPEN-CALLS.md).

How this file is kept:
- A call is added when it is put to him, with the date; the line says enough to decide on, and
  gives a recommendation when there is one.
- When he answers, delete the line. His answer goes where it is acted on (the commit message,
  the plan, an ADR), not here. Renumbering is fine.
- Verify a line against the code before acting on it; the tree moves faster than this file.

## Before the release

1. **Still to try by hand**, together, when you have the time (2026-12-28): Ambient Occlusion's Darken All Light on and off in Direct;
   Color Haze's Strength, which should rise gently from 0; the help pictures (right-click a light, shadow or fog
   control); Tutorials 3 and 4; the speed of Full and path tracing. Loaded on 2026-12-23 and not yet tried: how a
   still picture clears up (several samples a frame, ADR-0161); sliders with My Gradients open; the FPS and SPS
   readings; the Gradient panel's list; a Map's Copy, Paste and Delete; My Gradients on a Map, with Undo; Copy and
   Paste Gradient; a Bump Map's strength in both modes. (2026-12-23) Built on 2026-12-26 (the shading
   is accepted, Facets' darker look with it, 2026-12-27): Distance Fog on a dim or hidden sky (on the default scene it fades to black until
   Visible goes up or you pick a Fog Color), the Water Plane, the tabs' scroll, a narrow window's top bar, a phone
   (hints off, the + in the light bar), a tablet upright, the first screen in a private window, brighter hints.
2. **The scene that crashed Chrome** (your Julia 3D save, path traced at 4K). Fixed on 2026-12-26 (`tryOut` in
   FractalEngine), and it has not come back. You will try it hard with your next animation: a heavy scene with adaptive
   resolution off, or a detailed 300-frame render. (2026-12-28)
3. **The test site has 2,952 of the 10,509 gradients.** Your yes is in; the Cloudflare sign-in on this machine may not
   touch R2. Sign in again with the wider scope, then the gradient bucket's CORS gets
   `https://v099.gmt-fractals.com` beside the two origins it has. (2026-12-28)
