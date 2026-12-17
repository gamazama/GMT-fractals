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
2. **Fog in Direct mode.** Path-traced fog is being rebuilt as a real medium (your yes,
   2026-12-17); Direct keeps today's god rays for now. You said to revisit Direct later.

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
