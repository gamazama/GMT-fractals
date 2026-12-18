# ADR-0149: One call site in an opaque loop

**Status:** Accepted, 2026-12-18. The owner's call ("Just the rewrites").

## Context

The path tracer's cold compile had grown from 7.8 s in June to 15.2 s (the boot scene, a bare
paired cold compile on ANGLE D3D11 → fxc; the app's `gpu=` read 18.9 s). Four changes made most
of the growth: the July environment rework (+2.8 s), the QMC sampler (+2.0 s), Ground / Sky /
Sun lights (+2.2 s), and sky samples landing on the sun (+0.6 s).

The June cost model (`docs/policy/shader-compile-optimization.md` §4.3) held that fxc folds
straight-line code for free and that only removing emitted code helps. The investigation
(`debug/scratch/pt-compile/report.md`) found that true outside loops, which is most of Direct, and
false inside the path tracer's bounce loop:

- fxc inlines every call, and it does not unroll the path tracer's loops. The DXBC keeps them, and
  a `[loop]` attribute changes nothing.
- Code inside the bounce loop costs fxc about 2.5× the same code outside it. Cutting the loop's
  bound from 8 to 1, with the same body, took 15.3 s to 6.3 s.
- 87% of the path tracer's inlined code sits in loops, 76% in the bounce loop.

So in the path tracer the unit of compile cost is one inline inside the bounce loop. A function
called four times there is compiled four times, at about a second per inline for the bigger bodies.

The owner: "we must also look into the path tracing compile time. 18s sounds like we could improve
it alot". Offered rewrites, a background pre-compile, or changes to defaults, he chose "Just the
rewrites".

## Decision

1. **Repeated calls in the bounce loop go through one call site.** The site sits inside a small
   loop whose trip count fxc cannot fold (`for (int k = 0; k < 4 + uOpaqueZero; k++)`), with each
   call's arguments picked by k. A literal bound does not work, because fxc folds the count and
   unrolls the loop back into separate inlines.
2. **`uOpaqueZero` is an int uniform that is always 0.**
   - Its backing is created at 0 (`OPAQUE_ZERO_UNIFORM`, the lighting feature's `extraUniforms`) and
     nothing writes it.
   - Only path-tracing programs declare it.
   - Its only job is to be a number the compiler cannot see.
3. **Calls on exclusive paths join at one call.** A miss ray's environment light and the env-NEE
   sample's never run in the same bounce, so each path sets the arguments and `envLight` is called
   once where the paths join. A value read on two branches, a miss ray's fog radiance, is read once
   before them and shared (`sampleMissOver`).
4. **NEE's two visibility marches share one loop** (`neeVisibility`): the light's shadow ray, then
   the env-NEE ray. `PT_NEE_ALL_LIGHTS` keeps one march per light.
5. **Output stays the same.** Each call keeps its arguments and order, and each random decision
   keeps its QMC dimension.
6. **Direct is untouched.** Every rewrite is path-tracing code or sits under
   `#ifdef RENDER_MODE_PATHTRACING`, so Direct's program is the same after the preprocessor.

The sites and the reasoning are written once in `engine-gmt/shaders/chunks/opaque_loop.ts`. Each
site `@see`s this ADR.

## Consequences

- **Cold compile, the boot scene** (paired, a fresh headed Chrome per compile, n = 4-5):

  | Rewrite | Commit | Saving |
  |---|---|---|
  | Layer 3's value and 3 bump taps through one `getLayer3Noise` | 29ee630b | −3.75 s |
  | A bounce's QMC samples through one `qmc2` | 4dfcb6f3 | −1.34 s |
  | A miss ray's `fogRadiance` read once | 63cdfb80 | −0.99 s |
  | `GetNormal`'s 4 taps through one `DE_Dist` | f1861582 | −0.44 s |
  | One `envLight` per bounce | bd98539b | −0.79 s |
  | NEE's two marches in one loop | 32233e72 | −0.25 s |
  | **All six** | | **14.83 → 7.20 s (−51%)** |

  The app's PT `gpu=`: 16.9 → 7.7-8.0 s. The PT Lab's PT compile: 23.3 → 8.4 s. Direct: 2.77 →
  2.77 s.
- **Pixels:** identical at the boot scene and the test variants. With Layer 3 on, up to 3/255 in 4
  channels (turbulence's float rounding). With `PT_NEE_ALL_LIGHTS` and sphere lights, one channel
  differs by 1/255. `test:pt-furnace` reads the same as before (0.997).
- **Render speed:**
  - The boot scene's PT ms/spp is unchanged through the first five rewrites. It drops 12% with the
    shared march, because a lane done with the shadow ray starts the env ray instead of idling.
  - The lab's hero scenes are unchanged within about 1%.
  - Every bounce draws all of its compiled-in random numbers, read or not. Skipping the unread
    ones cost 0.21 s of compile and saved no measurable time.
- **A trap for later edits.** Replacing `uOpaqueZero` with 0, a `#define` or a `const`, or writing
  a loop back out as straight calls, brings back one inline per call: seconds of cold compile.
  The chunk rule (`.claude/rules/gmt-shader-chunks.md`) says so.
- **An assumption.** A miss injection's `fogRadiance(dir)` reads the shared fog along the miss ray.
  This holds for today's only injection, light spheres. An injection that fogs along another
  direction would read the wrong value (`@assumption` in `ShaderBuilder.buildMissHandler`).
- **Measured and dropped:**
  - NEE's rays as iterations of one loop holding their set-up and contribution: +0.61 s, because
    code moved to loop depth 2 costs more than the march it saves.
  - A 2-trip opaque loop around a one-ray march: −0.07 s.
- **Not verified:** other GPUs and drivers (the cost model is fxc's, so Chrome on Mac or Linux and
  Firefox may compile differently); `test:shader`'s full variant sweep.
- **Next options, not built:**
  - fog radiance from a small baked map, est. −1.5 to −1.9 s, with a quality risk;
  - the camera ray traced inside the bounce loop, est. up to −1.5 s, medium risk.
- The compile-time estimate (`profiles.ts`, L6) is not recalibrated and now overstates the path
  tracer.
- The app's `gpu=` runs 8-12% above the bare compile of the same source. The gap scales with the
  compile and is unattributed.
