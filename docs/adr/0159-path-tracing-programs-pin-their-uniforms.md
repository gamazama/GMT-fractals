# ADR-0159: Path-tracing programs pin their uniforms

**Status:** Accepted, 2026-12-22. Part of the same pass as ADR-0158.

## Context

The path tracer also took all 255 of NVIDIA's registers (AMD: 229 of 256). fxc moves every sum that depends on
uniforms alone out of a loop: `uSpecular * 0.04`, `int(uColorMode + 0.1)`, `uFogDensity > 0.001`. The bounce loop holds
most of the program, so each result was kept in a register for the whole path: **166 values** in the boot scene.

## Decision

1. A path-tracing program reads each scalar and vector uniform as `(uX + g_zero)`: a `#define uX (uX + g_zero)`
   after the declarations (`pinUniformsGLSL`, `chunks/opaque_loop.ts`), so no shader code or feature changes. A macro
   does not expand inside itself.
2. `g_zero` is `float(k * uOpaqueZero)`: always 0, set anew by `PT_FRESH_ZERO(k)` inside the loop, where the compiler
   cannot see that it is 0 or that it stays the same. The sum is worked out where it is read.
3. **Each stage of a bounce sets its own**: the bounce, NEE's march, the environment read, the next trace. With one
   for the whole bounce, the formula's sums made at the surface were kept for the march after it.
4. Arrays, matrices, bools and samplers are left alone. Direct is left alone: it has no such loop.

## Consequences

| | Before | After |
|---|---|---|
| NVIDIA registers (after fxc) | 255 | 168 |
| AMD registers (Vega) | 229 | 181 |
| Path tracing, boot scene | 4.37 ms | 3.83 ms |
| bonetower | 14.62 ms | 13.33 ms |
| metallonian | 14.75 ms | 13.26 ms |
| kleinsideoutside | 36.4 ms | 34.0 ms |
| Cold compile (paired, n = 5) | 7.37 s | 5.78 s |

(The real app's GPU timer at 848 x 477, RTX 5070 Ti; with ADR-0158.)

- The compile is shorter because fxc has less to move and keep.
- `x + 0.0` is x, so pixels are the same. All 55 formulas compile, plain and with every switch on.
- **Measured and dropped: the sums worked out on the CPU.** 86 of them handed over as uniforms: fxc loads each
  into a register before the loop just the same (163 held, from 166), and path tracing took 35 to 65% longer.
- A uniform read inside `#if` or as an lvalue would break; neither is legal GLSL.
- `g_zero` is 0 to the compiler outside the bounce loop, so the camera ray's code is as it was.
- Not measured on a real AMD or Intel card, nor on a Mac.
