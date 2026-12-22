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

1. **Material source routing is gated on three choices:** Direct mode first and the path tracer
   later; the phone posture (at most two images, refraction off); how it leaves the dev-only Shader
   Compiler panel for a user "Advanced Material" section. (2026-06-21)
2. **14 built-in formulas have Reflectivity above 1, and Direct now shades them as path tracing
   does.** Direct's Cook-Torrance takes the path tracer's material split (ADR-0148 update), so
   Reflectivity no longer multiplies a metal's shine after the fact: PseudoKleinian ×0.55, the boot
   Mandelbulb ×1.15, the rest within 3% (`debug/scratch/stage-h2/presets-item1.png`). No migration
   keeps the old Direct look of a Reflectivity above 1. Options: accept it (they now match their
   path-traced look), or retune the 14 presets (AmazingBox, AmazingSurf, Borromean, BoxBulb, Claude,
   Dodecahedron, Icosahedron, Octahedron, Phoenix, the three PseudoKleinians, RhombicDodecahedron,
   Tetrabrot). Recommendation: accept, and retune only the ones you dislike by eye. (2026-12-19)

## Gradient Explorer

3. **The tray covers the set rail.** Faces hanging below the rail were rejected ("that isnt the
   solution"); you were still thinking. (2026-09-26)

## mandelbulb_deepzoom (the standalone repo)

4. **You said yes to all four** (2026-10-16): merge `kernel-perf` into its `main` and push; hit
   landing on (then mirrored in `pertMarchJS`); BLA tolerance 1e-3; soften the "First ever!" GitHub
   description. Held, because your standing rule is that this page is FROZEN as the deep-zoom shell's
   reference: never edit it or its suites. Hit landing and the BLA change are edits. Does the yes
   lift the freeze, or should only the merge, the push and the description go ahead?

## Export and interop

5. **FBX camera rig: the After Effects Euler-order check** is still owed (C4D validated it). Needs you in AE.
6. **MB3D importer: DsyneGrafix DE** stays deferred (its IdesFormula slot has no analytic derivative). Your call.

## Before the release

7. **Old Direct scenes come out brighter, some washed out.** Ambient Occlusion no longer darkens the
   lights (ADR-0148, your call from the presets' sheet). On the 35 public gallery scenes it shows much more:
   mandelorus-16 goes from 108 to 226 of 255, and 669 of your 880 Direct saves have AO on. Sheet: `debug/scratch/prerelease/old-ao-gallery.png` (live, new,
   new with the old AO kept). Branch `old-scenes-ao` keeps the old AO for scenes made in Direct before this
   release, with no control for it; new scenes are not touched. It matches live in the scenes tried.
   Recommendation: take the branch. (2026-12-22)
8. **Thin Film is on the branch `thin-film`,** off by default: soap, oil and heated-metal colours on the
   reflection, both modes. Record: `plans/thin-film.md` on that branch. Take it, change it or leave it? (2026-12-22)
9. **Distance Fog does not follow the environment's Strength.** At Strength 0.5 a full fog is brighter than the
   sky behind it (grey level 127 to 181). The live version does the same with its Sky Visibility. Should the
   fog dim with Strength? Old scenes with both would change. Recommendation: yes, for new scenes only. (2026-12-22)
