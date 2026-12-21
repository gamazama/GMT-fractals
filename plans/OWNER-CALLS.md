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
2. **Path-traced fog needs an edge before it is built.** You said yes (2026-12-17) to rebuilding
   Volumetric Scatter as a real medium in path tracing (Direct later). A medium with no edge hides the
   sky and puts out the sun. A Fog Extent sphere around the fractal was rejected (2026-12-21: "silly for
   fractals where we are usually in the sphere"). Options now: (a) the fog reaches a distance from the
   camera (Fog Reach): you are always inside it, the sky shows past it, Height Falloff still shapes it;
   (b) only Height Falloff fog becomes the medium, up taken from the Sky's frame, uniform fog stays as
   today; (c) mist that hugs the fractal, its density from the distance to the surface, gathered in the
   marches that already run (no edge needed). Recommendation: (a) now, (c) later as a Mist option.
   Glow becomes a light-emitting medium in the same work (grep `bounceGlow` in pathtracer.ts), and
   adaptive sampling waits behind it. (2026-12-17, options revised 2026-12-21)
3. **14 built-in formulas have Reflectivity above 1, and Direct now shades them as path tracing
   does.** Direct's Cook-Torrance takes the path tracer's material split (ADR-0148 update), so
   Reflectivity no longer multiplies a metal's shine after the fact: PseudoKleinian ×0.55, the boot
   Mandelbulb ×1.15, the rest within 3% (`debug/scratch/stage-h2/presets-item1.png`). No migration
   keeps the old Direct look of a Reflectivity above 1. Options: accept it (they now match their
   path-traced look), or retune the 14 presets (AmazingBox, AmazingSurf, Borromean, BoxBulb, Claude,
   Dodecahedron, Icosahedron, Octahedron, Phoenix, the three PseudoKleinians, RhombicDodecahedron,
   Tetrabrot). Recommendation: accept, and retune only the ones you dislike by eye. (2026-12-19)

## Gradient Explorer

4. **The tray covers the set rail.** Faces hanging below the rail were rejected ("that isnt the
   solution"); you were still thinking. (2026-09-26)

## mandelbulb_deepzoom (the standalone repo)

5. **You said yes to all four** (2026-10-16): merge `kernel-perf` into its `main` and push; hit
   landing on (then mirrored in `pertMarchJS`); BLA tolerance 1e-3; soften the "First ever!" GitHub
   description. Held, because your standing rule is that this page is FROZEN as the deep-zoom shell's
   reference: never edit it or its suites. Hit landing and the BLA change are edits. Does the yes
   lift the freeze, or should only the merge, the push and the description go ahead?

## Export and interop

6. **FBX camera rig: the After Effects Euler-order check** is still owed (C4D validated it). Needs you in AE.
7. **MB3D importer: DsyneGrafix DE** stays deferred (its IdesFormula slot has no analytic derivative). Your call.
