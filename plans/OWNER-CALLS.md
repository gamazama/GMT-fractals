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
   Paste Gradient; a Bump Map's strength in both modes. (2026-12-23) Built on 2026-12-26 (the shading
   is accepted, Facets' darker look with it, 2026-12-27): Distance Fog on a dim or hidden sky (on the default scene it fades to black until
   Visible goes up or you pick a Fog Color), the Water Plane, the tabs' scroll, a narrow window's top bar, a phone
   (hints off, the + in the light bar), a tablet upright, the first screen in a private window, brighter hints.

7. **The scene that crashed Chrome** (your Julia 3D save, `julia3d (14).png`, switched to path tracing): a 4K sample
   takes 4 s and Windows resets the card at 2. Fixed on 2026-12-26 (`tryOut` in FractalEngine): the longest draw is
   0.34 s at 4K. You are trying it (2026-12-27); it stays here until you say it holds.
8. **The gradient panel is built** (2026-12-27: Presets, Curves, Adjust, Paint above every gradient, in place of Choose, the
   My Gradients window and the Studio). After you have used it: whether the Explorer's tabs go above its bar too; whether
   pointing at a gradient should preview it (it restarts the picture each time); and whether the Explorer's 10,509 come
   into Presets (large).
9. **The test site has 2,952 of the 10,509 gradients.** The gradient CDN answers only app.gmt-fractals.com. Letting
   v099.gmt-fractals.com in is one line in the R2 bucket's CORS settings. (2026-12-27)
10. **Should a gradient dropped on a Map open that Map?** Its range is fitted only once it is open, so until then the
    fractal goes grey-white. Opening it on the drop fixes that and saves the click before Drives. (2026-12-28)
11. **To feel by hand after the 28 December pass:** the end of an orbit (5c358b5f: about one in fourteen never ended, here and on the
    live site), and the two new opening views, Claude and Pseudo Kleinian 06. The second opens rather dark: only its camera
    changed. Brighten its lights too? Recommendation: yes, a little. (2026-12-28)
    Also undoing camera moves (Ctrl+Shift+Z), which covers every kind now: a flight, or a scroll, is one step until you
    pause for a second. Is that the right size of step, or should a long flight be cut into several? (2026-12-28)
