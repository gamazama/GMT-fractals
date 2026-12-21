# ADR-0151: Fog Reach: path-traced fog as a medium

**Status:** Accepted, 2026-12-21. The owner's calls:

- 2026-12-17: yes to rebuilding Volumetric Scatter as a real participating medium in path tracing
  only; Direct keeps its god rays and is revisited later.
- 2026-12-18: "add glow to the fog work": glow becomes a light-emitting medium in path tracing, so
  it lights the surfaces around it.
- 2026-12-21: the fog's edge. A Fog Extent sphere around the fractal was rejected ("silly for
  fractals where we are usually in the sphere"); "go with ... fog option 1": Fog Reach, the fog
  fills everything within a distance of the camera.

## Context

Volume Scatter (`volumetric.ptVolumetric`, a compile switch) was Direct's single-scatter god rays in
both modes: along the camera ray, at a stochastic 1/128 to 1/8 of the march steps, each sample shot a
shadow ray to up to three lights and added the light the fog scatters toward the camera
(`fogScatter`, composited after the integrator). Nothing behind the fog was dimmed, bounce rays saw no
fog, the sky did not light it, and it never scattered twice. Measured against Mitsuba 3 on the PT Lab's
fog scenes (below), path tracing with it read the ball -28%, -18% and +196% off, and the sky +14%,
+19% and +1089%.

A real medium needs an edge: with none, the default density 0.01 leaves ~2% of the sky behind 400
units of fog, and every scene with Volume Scatter would become a fog-filled sky.

## Decision

1. **Reach** (`volumetric.volReach`, uniform `uVolReach`): the fog fills the ball of that radius
   around the camera, in both modes. World units, default 10, slider 0.1 to 100 (log; typed values
   go past), under Density. A runtime slider, no compile gate; no migration (old scenes get 10). Its
   uniform is declared only by programs with Volume Scatter compiled: a new engine-core param flag,
   `ParamConfig.uniformBackingOnly`, makes a param's uniform `backingOnly` and leaves its declaration
   to the feature's `inject()`.

2. **The medium (path tracing).** Extinction `uVolDensity · exp(-Height Falloff · |world y - Height
   Origin|)` (the god rays' density), zero outside the ball; single-scattering albedo
   `clamp(Scatter Tint, 0, 1)`; Henyey-Greenstein phase with g = Anisotropy, g > 0 forward.

3. **The integrator** (`chunks/pathtracer.ts`, grep `mediumFlight`, `inMedium`). Every segment (the
   camera ray, misses included, and every bounce ray) draws a free flight against the fog over its
   stretch inside the ball. The density's height is linear along a ray, so its optical depth has a
   closed form; the flight inverts it exactly with one QMC number (dimension +6 of the bounce), and a
   shadow ray's transmittance is `exp(-depth)`. A collision makes the vertex a medium vertex: the
   throughput takes the albedo, and the surface code runs it as a hit with no surface. Its NEE picks
   a light as surfaces do and samples the environment through the env sampler, both weighted by the
   phase function with MIS against its pdf, visibility from the one shared `neeVisibility` march;
   the next direction is drawn from the phase function (weight 1). Shadow rays from surfaces and
   from the fog alike take the fog's transmittance. A segment with no collision carries on unweighted.
   main() hands camera misses to the path tracer with the backdrop to return where they get through.

4. **No double count.** The god rays' density part (`VOLUMETRIC_SCATTER_BODY`) is left out of
   path-tracing programs (`#ifndef RENDER_MODE_PATHTRACING`): the medium does it. Its Surface Color
   Scatter stays on the camera ray as it was.

5. **Direct** keeps its god rays, scattered only within Reach of the camera (the transmittance to a
   scatter point, `exp(-sigma d)` with d < Reach, is `exp(-sigma min(d, Reach))`).

6. **One switch.** Every piece is under `ptVolumetric`: `getPathTracerGLSL(..., medium)` and
   `getFragmentMainGLSL(..., pathMedium)` emit it through one switch, armed by the volumetric
   feature's `inject()` (`ShaderBuilder.enablePathMedium`); the path tracer is generated after every
   feature's inject (`addDeferredIntegrator`) so it can read it. Off, the programs are byte-identical
   to before.

Light Sources, Quality and Step Jitter stay Direct's (Quality and Step Jitter still pace the Surface
Color Scatter in path tracing): the path tracer samples lights as surfaces do.

## Consequences

Measured 2026-12-21, ANGLE D3D11, RTX 5070 Ti:

- **Accuracy**, PT Lab vs Mitsuba 3 (`volpath`, a `homogeneous` medium inside a null-BSDF sphere
  centred on the sensor), the grey ball under GMT's Sky and Sun and the matte ball under a
  directional light, fog of reach 6 dimming the sky to half, albedo 0.8, 1024 spp: `fog-sunsky-g0`
  ball +0.10%, sky -0.09%; `fog-sunsky-g6` ball +0.09%, sky -0.11%; `fog-sun-g6` ball +0.09%, sky
  +0.28%.
- **Energy** (`test:pt-furnace`, fog rows): a white fog around the white object in the white sky
  reads 0.997 and 0.998 on the object (the lambert row's 0.997) and 1.000 on the sky, homogeneous
  isotropic and with Height Falloff and g 0.7; a black fog leaves the sky exactly exp(-Density·Reach)
  (1.000 of it). Height Falloff has no Mitsuba scene: its closed forms were checked against brute
  force in float64 (depth worst 1e-8 relative; flight CDF and pass rate within 2e-4 of 20000 draws).
- **Off**: the boot scene's Direct and path-tracing programs, with all lights, sphere lights, no
  shadows, no glow, fast glow, low precision and raymarched reflections, byte-identical
  (`test:refine` block F guards the collapse).
- **Compile**, cold, paired (n = 9), the boot scene with Volume Scatter: path tracing 9.46 → 9.32 s
  (-0.14 ± 0.10 s: the medium costs less than the god rays' light loop it replaces in the camera
  march), Direct 4.85 → 4.82 s.
- **Speed**, GPU timer, the boot scene at 1280 x 720 with Volume Scatter compiled: fog on (density
  0.1, reach 10) 9.18 → 10.61 ms per frame (+16%: fog now scatters real paths, sky pixels included,
  where the god rays sampled 1/128 of the steps); fog off 7.31 → 6.65 ms (path tracing without Volume
  Scatter: 7.15). PT Lab fog scenes 3.8-3.9 → 3.9-4.0 ms/spp.
- **Looks that change**, path tracing with Volume Scatter on: the sky and distant surfaces dim behind
  the fog, the fog is lit by the sky and every light, and its brightness and anisotropy are now
  physical. Direct's god rays take g with the opposite sign (`_cosT = dot(rd, -l)` in
  `volumetric_scatter.ts`: g > 0 brightens the fog looking away from the light), so the two modes
  disagree on Anisotropy until Direct's fog is revisited.
- Not in the fog: light spheres composited over the camera view, and the camera ray's glow and
  Surface Color Scatter, added after the integrator.

Tried and rejected:

- **Delta tracking with ratio-tracked shadow rays** against the majorant `uVolDensity`. It estimates
  the same thing; with Height Falloff it needs a loop of random steps per segment and per shadow ray,
  its length growing with density times distance, each step a random number. The exponential height
  profile integrates in closed form: exact, one number, no loop. For uniform fog the two are the same.
- **Keeping the god rays on the camera ray in path tracing** beside the medium: double counts.
- **A fog sphere around the fractal** (the owner's rejection, above).

## Update 2026-12-21 (same day): camera misses and the preview

**Camera misses.** The first form handed every camera miss to the path tracer, which started its
bounce loop with `hit` false for them and returned the backdrop from inside the loop when the ray got
through. With Volume Scatter compiled and switched off, that made a path-traced frame of the gallery's
kleinsideoutside 83 → 110 ms (+32%, GPU timer; the boot scene, by chance, ran 9% faster). Not the
return in the loop (without it: 111 ms) but `hit` starting unknown: starting true, with misses
returned before the loop, read 83 ms. Now main() draws a missing camera ray's free flight
(`cameraFlight`, with bounce 0's QMC number) and hands in whether it scatters; the path tracer, `hit`
starting true as before, returns the backdrop before its loop for a miss that gets through, and takes a
scattering miss's collision through `lightHit` (-2), spent before the loop. A hit's first flight is
drawn in the loop, as every segment's: drawing it in main() as well cost the fog-on frame 10.6 → 12.0
ms (boot scene).

Now: kleinsideoutside 34.2 and 34.5 ms/spp against 33.9 and 35.0 before the medium (PT Lab, wall
clock, two runs each); the boot scene with Volume Scatter compiled, fog on 9.22 → 10.85 ms per frame
(+18%), fog off 7.27 → 6.62 ms (GPU timer). The fog scenes against Mitsuba: ball +0.08 to +0.10%, sky
-0.10 to +0.38%; the furnace's fog rows as above.

**The preview.** The two-stage compile's lighting-off preview stubs the path tracer with its old
signature; main()'s medium form did not link against it. The path tracer's generator now claims the
medium (`ShaderBuilder.claimPathMedium`) and main() takes the medium form only then.

## Update 2026-12-21 (same day): glow lights its surroundings (the 2026-12-18 call)

Bounce rays never gathered glow: the bounce march (`traceSceneLean`) had no volume body, so
`bounceGlow` was always zero and glow lit nothing. Now, with glow compiled (`atmosphere.glowEnabled`,
glow's own switch, not Volume Scatter's), the bounce march sums the camera ray's per-step glow factor
(`GLOW_FACTOR`, one source for both, atmosphere/shader.ts) as a scalar, and the path tracer adds
`throughput · tint · sum · Glow Strength` after each bounce trace (`ShaderBuilder.addBounceGlow`,
claimed by the path tracer as the medium is). The tint is Glow Color, or with Glow Source Surface the
colour of the surface the ray leaves (from a fog vertex: Glow Color); the camera ray colours each step
from the gradient, which a bounce march cannot afford (the orbit trap at every step). Programs without
glow compiled are byte-identical. Glow on a segment is not dimmed by the fog, and a segment that
scatters in the fog still adds the glow beyond the scatter point.

Measured: kleinsideoutside (Glow Strength 0.0044, Surface) brightens 0.300 → 0.355 mean (+18%), its
glow now lighting the interior. Speed with glow compiled (GPU timer, the boot scene): Glow Strength 0
+0.8% and +2.5% (two runs), 0.5 +1.0% and -1.5%; PT Lab bonetower 15.9 → 16.0, metallonian 15.9 →
16.2 ms/spp, kleinsideoutside as above.

Compile, cold, paired (n = 9), after all three updates: the boot scene's path-tracing program (glow
compiled, as by default) 7.19 → 7.42 s, +0.23 s, all of it the glow sum in the bounce march (without
it: level; a one-exp form of the factor: the same +0.2 s); with Volume Scatter 9.21 → 9.21 s against
the god rays' program. This is a compile cost the owner's rule does not allow by default; it is the
price of the 2026-12-18 call and sits in its own commit, to be judged.

## Update 2026-12-21 (later the same day): glow does not light surfaces

The owner's call, after trying it: glow should not change a scene's brightness. The bounce glow
(commit 65e25e23, the section above) is reverted: the bounce march sums nothing and the path tracer
adds nothing for glow, so glow is again only what the camera ray gathers. The +0.22-0.23 s of
path-tracing compile it cost comes back, and kleinsideoutside reads its old brightness (mean ~0.300).
@see docs/adr/0152-physical-fog-color-haze-and-distance-fog.md
