# ADR-0152: Physical Fog, Color Haze and Distance Fog

**Status:** Accepted, 2026-12-21. The owner's calls, after trying Fog Reach (ADR-0151):

- "The new physical fog is great, and I think we should name it as such. And perhaps call the old
  one fake fog. I'm thinking the best plan is to remove the volume scatter from direct because now it
  is really poor and slow by comparison."
- "Also glow can rather not affect brightness."
- On Surface Color Scatter: "with density on, the color scatter looks too bright as soon as you turn
  it on, the 0.05 setting is already too bright and has no gradation."
- "Distance fog sounds good" (the old fog's name).

## Context

After ADR-0151, Volume Scatter (`volumetric`) was two things in one switch: path tracing's fog medium
and Direct's single-scatter god rays (a light loop with a shadow march per sample in the camera ray's
march), plus Surface Color Scatter, the gradient's colours glowing in the air. Surface Color Scatter's
emission was multiplied by the fog's Density (`max(Density, 0.001)`) and dimmed by
`exp(-Density · d)`: every one of the owner's saves that uses it sets Density 0.001, so raising
Density to 0.1 made the haze 100x brighter, and its slider started at 0.05 on a log scale. The old fog
(`atmosphere`'s Fog) shared the word "fog".

## Decision

1. **Names.** Volume Scatter is **Physical Fog**; the old fog is **Distance Fog**. Labels, help and
   engine text only: feature ids (`volumetric`, `atmosphere`) and param keys stay, so saves load.
2. **Physical Fog is path tracing only.** Direct's god rays are deleted (the density-scatter block of
   `volumetric_scatter.ts`, and with it the file). The feature's inject only arms the medium
   (`ShaderBuilder.enablePathMedium`); the path tracer's generator emits it, its `uVolReach`
   declaration included, so in Direct (and the lighting-off preview) the switch compiles nothing:
   those programs are byte-identical to Physical Fog off. The section's header says "path tracing
   only" outside path tracing (the manifest's existing `labelFn`). Six controls stay: Density, Reach,
   Anisotropy, Color (the old Scatter Tint: the albedo), Height Falloff, Height Origin. Light Sources
   is deleted.
3. **Glow does not light surfaces.** The bounce glow of ADR-0151 is reverted (commit c99c7dcd).
4. **Color Haze** (`features/colorHaze`, new): the old Surface Color Scatter as its own feature, in the
   Shader panel beside Glow, in both modes, with its own compile switch (`hazeCompile`) and its own
   uniforms, declared only by programs that compile it. Strength (0 = off, square scale to 20),
   Falloff, Tint, Quality, Step Jitter. **Strength no longer depends on fog Density:** one unit is the
   old Surface Color Scatter 1 at Density 0.001, its thinning with distance at that density
   (exp(-0.001 d)) kept as a constant (without it the owner's saves came out up to 4% brighter), the
   sampling and the sliced look (Step Jitter 0) unchanged.
5. **The fog dims what is drawn over the camera ray, in path tracing.** With Physical Fog compiled,
   what the camera ray's volume bodies add at each step (glow, Color Haze) is weighted by the fog's
   transmittance from the camera (`getTraceGLSL`'s `volumeStepWeight`, `PATH_MEDIUM_STEP_WEIGHT` in
   pathtracer.ts: the closed-form `mediumTransmittance`), and so is what main() composites over the
   picture (light spheres), to the depth the composite leaves. Emitted only with Physical Fog claimed.
6. **Migration v12** (`app-gmt/migrations.ts`; v11 was taken): a save with Volume Scatter compiled and
   on and Surface Color Scatter above 0.001 turns Color Haze on with Strength = Surface Color Scatter ×
   max(Density, 0.001) / 0.001, and Falloff, Quality, Step Jitter and Tint (the old Scatter Tint) as
   saved; without real fog (Density ≤ 0.001) Physical Fog switches off. Animation on the old keys moves
   along. Idempotent by key. The retired keys keep their share-link aliases (`retiredParams`).

## Consequences

Measured 2026-12-21, ANGLE D3D11, RTX 5070 Ti, against the tree before this work (c99c7dcd): see the
commit messages of this work and the update below for the numbers (cold compile, GPU ms per frame, the
PT Lab, the owner's saves before and after).

- Every program without Physical Fog or Color Haze is byte-identical to before, except that the
  retired params' five uniform declarations (`uVolMaxLights`, `uVolEmissive`, `uVolEmissiveFalloff`,
  `uVolQuality`, `uVolStepJitter`) are gone from every program.
- Direct scenes that used Volume Scatter's god rays lose them (no migration can keep a removed
  effect). The owner's saves use Physical Fog in path tracing; none used Direct god rays.
- Color Haze's height dependence is gone: the old emission took the fog's Height Falloff through
  `max(Density·h, 0.001)`, which at Density 0.001 (every haze save but one) was always 0.001.

Rejected:

- **Keeping god rays as a cheap Direct fog**: the owner judged them poor and slow beside the medium.
- **Color Haze inside Physical Fog**: it would compile the medium's switch for a Direct-capable
  effect, and Physical Fog is path tracing only.
- **Glow as an emitter** (ADR-0151's update): brightness changes the owner does not want.
