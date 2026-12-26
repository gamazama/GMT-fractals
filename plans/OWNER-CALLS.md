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

## GMT

1. **14 built-in formulas have Reflectivity above 1, and Direct now shades them as path tracing
   does.** Direct's Cook-Torrance takes the path tracer's material split (ADR-0148 update), so
   Reflectivity no longer multiplies a metal's shine after the fact: PseudoKleinian ×0.55, the boot
   Mandelbulb ×1.15, the rest within 3% (`debug/scratch/stage-h2/presets-item1.png`). No migration
   keeps the old Direct look of a Reflectivity above 1. Options: accept it (they now match their
   path-traced look), or retune the 14 presets (AmazingBox, AmazingSurf, Borromean, BoxBulb, Claude,
   Dodecahedron, Icosahedron, Octahedron, Phoenix, the three PseudoKleinians, RhombicDodecahedron,
   Tetrabrot). Recommendation: accept, and retune only the ones you dislike by eye. (2026-12-19)

## Gradient Explorer

2. **The tray covers the set rail.** Faces hanging below the rail were rejected ("that isnt the
   solution"); you were still thinking. (2026-09-26)

## mandelbulb_deepzoom (the standalone repo)

3. **You said yes to all four** (2026-10-16): merge `kernel-perf` into its `main` and push; hit
   landing on (then mirrored in `pertMarchJS`); BLA tolerance 1e-3; soften the "First ever!" GitHub
   description. Held, because your standing rule is that this page is FROZEN as the deep-zoom shell's
   reference: never edit it or its suites. Hit landing and the BLA change are edits. Does the yes
   lift the freeze, or should only the merge, the push and the description go ahead?

## Export and interop

4. **FBX camera rig: the After Effects Euler-order check** is still owed (C4D validated it). Needs you in AE.
5. **MB3D importer: DsyneGrafix DE** stays deferred (its IdesFormula slot has no analytic derivative). Your call.

## Before the release

6. **Still to try by hand** (your note, for the next round): Ambient Occlusion's Darken All Light on and off in Direct;
   Color Haze's Strength, which should rise gently from 0; the help pictures (right-click a light, shadow or fog
   control); Tutorials 3 and 4; the speed of Full and path tracing. Loaded on 2026-12-23 and not yet tried: how a
   still picture clears up (several samples a frame, ADR-0161); sliders with My Gradients open; the FPS and SPS
   readings; the Gradient panel's list; a Map's Copy, Paste and Delete; My Gradients on a Map, with Undo; Copy and
   Paste Gradient; a Bump Map's strength in both modes. (2026-12-23) Built on 2026-12-26: Direct's truer shading
   (your deep views change most), Distance Fog on a dim or hidden sky (on the default scene it fades to black until
   Visible goes up or you pick a Fog Color), the Water Plane, the tabs' scroll, a narrow window's top bar, a phone.

7. **A scene of yours crashes Chrome with no recovery.** On hold until you can send it (2026-12-26): the file, what
   happens and when, and whether the live app does it too. A guess to check first: `savefiles/pseudokleinian.png`
   (your saves) holds a 71 MB HDR sky, 94 MB of scene text. Not opened, only its text read. (2026-12-23)
8. **Tablets held upright get the "rotate your device" screen**, meant for phones. At 820 pixels wide the whole
   interface fits. Recommendation: show it only under 768 pixels. (2026-12-26)
9. **The hints under the sliders are hard to read**, most of all in the grey boxes (Coat, Thin Film, Rim Light,
   Camera Blur, Distance Fog). Recommendation: one step brighter everywhere. (2026-12-26)
10. **The first screen on a computer** shows the My Gradients window over the fractal's left side, and the lights'
    handles. Recommendation: both off for a new visitor; whoever has used GMT before keeps what they had. (2026-12-26)
11. **On a phone** the hints take about half of the panel, there is no way to add a light, and the menus name keyboard
    shortcuts. Recommendation: hints off and no shortcut names on phones, and a + in the light bar. (2026-12-26)
