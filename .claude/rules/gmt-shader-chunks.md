---
paths:
  - "engine-gmt/shaders/**"
---

# engine-gmt GLSL chunk library

The 21 files under `engine-gmt/shaders/chunks/` are the GLSL every GMT fragment
shader is assembled from — the raymarcher, the distance-estimator twins, the
lighting stack, the path tracer and the post chain. `ShaderFactory` concatenates
them; it is source text that becomes a program, not modules the app imports.

## Read first

- `chunks/trace.ts` — `getTraceGLSL`. The ray march itself: the MB3D-faithful
  step (clamp / damper / `uFudgeFactor`), the compile-gated post-hit refinement,
  and the glow/lean/histogram variants. Grep `enableRefine` for the gate.
- `chunks/de.ts` — `DE_MASTER`. Emits `map()` and `mapDist()` from ONE formula
  body, plus the numeric finite-difference DE path behind `kernel.numericDE`.
- `chunks/lighting/**` — shading, shadows, env, PBR, the sky.
- `chunks/pathtracer.ts`, `chunks/post.ts`, `chunks/post_process.ts`.

Decisions: **ADR-0084** (post-hit surface refinement), **ADR-0085** (numerical
finite-difference DE), **ADR-0092** (the MB3D-faithful step IS the marcher — the
legacy plain sphere step and `uMb3dStepDiv` must never come back), ADR-0093
(zoom-normalised shadow march), ADR-0076 (trace/map inline removal), ADR-0070
(path-tracer procedural sun NEE). Also: ADR-0088 (the faithful marcher's first,
MB3D-only compile-gated form — superseded in part by ADR-0092), ADR-0071 (the path
tracer's soft-knee firefly clamp, grep `clampByLuminance`), ADR-0074 (area-light PT
shadows fold into one shadow march, grep `shadowLogic`), ADR-0075 (one normal estimator
in the path tracer, grep `getSurfaceMaterial`), ADR-0068 (the VNDF sampler in
`chunks/vndf.ts`, shared by reflections and the path tracer), ADR-0151 (the path tracer's fog
medium, grep `mediumFlight`: emitted only with Physical Fog compiled), ADR-0152 (Physical Fog is
path tracing only, Direct's god rays and `volumetric_scatter.ts` gone; its transmittance dims the
camera march's volume bodies, grep `volumeStepWeight`), ADR-0153 (a Point has a Size: one cone
sampler for every light in NEE, one sized light tested per ray, grep `SPHERE_LIGHT_COUNT`; no area-light
compile switch), ADR-0154 (a light's Size is its shadow's softness: no global Hardness, Size 0 is
crisp in Direct, grep `CRISP_SHADOW_K` in `lighting/pbr.ts`; a Directional light's Size is a cone of
directions in NEE, grep `tanHalf` in `pathtracer.ts`; no Shadow Jitter in path tracing), ADR-0077 (Edge Polish and
Step Relaxation removed from the march loop), ADR-0100 (navigation renders the same
integrand as the final image — no cheaper motion path in `ray.ts`, `trace.ts` or
`lighting/shared.ts`).

## What's load-bearing

- **Compile gates must collapse to nothing when off.** `enableRefine: false` and
  `numericDE: false` emit the *byte-identical* unrefined source, not a disabled
  branch: same pixels, zero compile cost. `test:refine`'s block A asserts it
  character-for-character. If you add a gate, add the collapsed-form assertion with it.
- **`map()` and `mapDist()` are twins.** Both come out of `DE_MASTER` from the
  same formula body, loop init and `getDist`, because the refine loop's mid-point
  `mapDist` has to converge on the silhouette `map` found the hit on. `mapDist`
  strips the colour/trap machinery only — never anything that perturbs `z`.
- **Every random number the path tracer draws comes from `qmc2(dim)`** (`chunks/blue_noise.ts`),
  each decision with its own dimension id (`QMC_PT_PER_BOUNCE` in `pathtracer.ts`). Two
  decisions sharing a number, or a non-uniform warp like `fract(x * 1.618)`, bias the
  converged picture; `test:pt-furnace` sees it.
- **The GGX lobe's pdf, sample weight and G1 come from `chunks/vndf.ts`** (`<fn>Pdf`,
  `<fn>Weight`, `<fn>G1`, emitted with the bounded sampler), never a textbook VNDF form:
  `F * G1(L)` is the unbounded cap's weight and overstated rough specular by up to ~90%.
  `engine-gmt/shaders/ggxAlbedoTable.ts` (multiple-scattering compensation) is measured from
  that sampler — regenerate it with `python -I debug/pt-lab/ggx-albedo.py` if it changes.
  `test:pt-furnace`'s metal and dielectric rows see either going wrong.
- **A loop counted with `uOpaqueZero` stays a loop.** In the path tracer, repeated calls
  go through one call site in a loop fxc cannot unroll (Layer 3 taps, `GetNormal`, a
  bounce's `qmc2`), exclusive calls join at one call (`envLight`), and NEE's two marches
  share one loop (`neeVisibility`). Writing them back out as straight calls, or the
  uniform as 0, costs seconds of cold compile. `chunks/opaque_loop.ts`, ADR-0149.
- **A path-tracing program reads every scalar and vector uniform as `(uX + g_zero)`** (`pinUniformsGLSL`),
  or fxc holds 166 uniform-only sums in registers for the whole path and the card runs out (255 of 255).
  Each stage of a bounce sets its own zero (grep `PT_FRESH_ZERO`). ADR-0159.
- **Fog, glow and light spheres are worked out before the shading**, on `veil` (`main.ts`, grep `THE VEIL`):
  dim and add, never read the picture. ADR-0158, which also says how to time a shader change: the real app at
  the screen's rate, every preset.
- **These are strings, so a typo is a runtime compile error, not a type error.**
  `typecheck` cannot see inside them.

## Guards

```
npm run test:refine        # fast (0.8 s); reaches 9 of the 21 files
npm run test:env-sampling  # env-map sampling contract (ADR-0069 / ADR-0072)
npm run test:pt-furnace    # real GPU, ~1 min, dev server on 3400 — path tracer energy: white furnace
npm run lab:pt             # real GPU + Mitsuba 3, ~5 min — the PT Lab: lab scenes vs Mitsuba, gallery hero scenes; report in debug/scratch/pt-lab/out
npm run test:shader        # long — full native config sweep, compiles the real programs (19 of 21)
```

`test:env-sampling` reads `chunks/lighting/env.ts` as text because `test:shader` only
proves the program COMPILES: an implicit-LOD fetch (`texture()` on the mipmapped env
texture) compiles and renders wrong.
