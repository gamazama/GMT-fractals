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
   Volumetric Scatter as a real medium in path tracing, Direct to revisit later. Designing it showed my
   recommendation had a hole: a real medium with no edge hides the sky and puts out the sun. At the
   default density 0.01 the sky is at ~2% behind 400 units of fog, and Height Falloff defaults to 0
   (fog everywhere), so every Volumetric Scatter scene would become a fog-filled sky. "Sunlight
   unattenuated" does not save it (camera rays still lose the sky) and cannot be checked against
   Mitsuba. Options: (a) a Fog Extent control, the fog filling a sphere of that radius around the
   fractal: physical, checkable against Mitsuba, the sky visible past it; (b) only Height Falloff
   fog (which thins out upward) becomes a real medium, and uniform fog keeps today's god rays.
   Recommendation: (a), with a default extent of a few times the fractal's size so current scenes
   stay close to how they look. Not built; adaptive sampling, which I put after it, waits too.
   (2026-12-17) Scope grown 2026-12-18 at your word ("add glow to the fog work"): glow becomes a
   light-emitting medium in path tracing, so it lights the surfaces around it (today it is added
   along the camera ray and dropped on bounce rays: grep `bounceGlow` in pathtracer.ts). The edge
   question covers it too.
3. **14 built-in formulas have Reflectivity above 1, and Direct now shades them as path tracing
   does.** Direct's Cook-Torrance takes the path tracer's material split (ADR-0148 update), so
   Reflectivity no longer multiplies a metal's shine after the fact: PseudoKleinian ×0.55, the boot
   Mandelbulb ×1.15, the rest within 3% (`debug/scratch/stage-h2/presets-item1.png`). No migration
   keeps the old Direct look of a Reflectivity above 1. Options: accept it (they now match their
   path-traced look), or retune the 14 presets (AmazingBox, AmazingSurf, Borromean, BoxBulb, Claude,
   Dodecahedron, Icosahedron, Octahedron, Phoenix, the three PseudoKleinians, RhombicDodecahedron,
   Tetrabrot). Recommendation: accept, and retune only the ones you dislike by eye. (2026-12-19)
4. **A dragged Sun gives no light in path tracing: which fix.** The path tracer finds a Sun through
   the importance map, built in the background ~150 ms after a change (ADR-0147); a drag supersedes
   every rebuild, so the map keeps aiming where the Sun was. A cone round the Sun in the path tracer's
   sky sampling fixes it (unbiased, cold compile +0.00 s; `debug/scratch/sun-drag/patch/`), but every
   form of that edit tried makes bonetower render ~35% slower (16 to 21 ms/spp), even with the cone
   off. Options: (a) build the importance map on the GPU on every change, so it is never behind (no
   main-shader change; the bigger job); (b) light the Suns as directional lights while the map lags
   (no shader change, quick, but approximate: the Sun's disc leaves the view during the drag); (c)
   take the 35%. Recommendation: (a). (2026-12-19)

## Gradient Explorer

5. **The tray covers the set rail.** Faces hanging below the rail were rejected ("that isnt the
   solution"); you were still thinking. (2026-09-26)

## mandelbulb_deepzoom (the standalone repo)

6. **You said yes to all four** (2026-10-16): merge `kernel-perf` into its `main` and push; hit
   landing on (then mirrored in `pertMarchJS`); BLA tolerance 1e-3; soften the "First ever!" GitHub
   description. Held, because your standing rule is that this page is FROZEN as the deep-zoom shell's
   reference: never edit it or its suites. Hit landing and the BLA change are edits. Does the yes
   lift the freeze, or should only the merge, the push and the description go ahead?

## Export and interop

7. **FBX camera rig: the After Effects Euler-order check** is still owed (C4D validated it). Needs you in AE.
8. **MB3D importer: DsyneGrafix DE** stays deferred (its IdesFormula slot has no analytic derivative). Your call.
