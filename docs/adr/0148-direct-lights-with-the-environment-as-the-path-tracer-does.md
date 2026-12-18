# ADR-0148: Direct lights with the environment as the path tracer does

**Status:** Accepted, 2026-12-18. The owner's calls. Amends ADR-0146 decision 6, the v11 mapping.

## Context

Stage H of `plans/sky-and-suns.md` measured Direct against the path tracer, which matches Mitsuba
within about 0.2% (`debug/scratch/stage-h/report.md`). Under the environment's light (Ground and
Sky), Direct read 0.27 to 0.33 of the path tracer on every test ball. Sun lights matched exactly.
The causes, largest first:

1. Direct multiplied all environment light by 0.33 (`#define uEnvStrength (uEnvStrengthSlider *
   0.33)` in materials.ts `MAIN_HEADER`). The define arrived with the GMT 0.8.4 import, and no
   reason was ever recorded.
2. AO multiplied the whole pixel, Sun lights and emission included. The default Stochastic AO also
   reported 14% occlusion on an open, convex ball.
3. The ambient was `GetEnvMap(n, 1.0)`, close to the environment's average in every direction. It
   should be the cosine-weighted irradiance around the normal.

The owner: "yes, match the PT and setup the migration for old versions and update our presets that
are authored in direct so they keep their authored look". Shown the presets before and after the
AO change: "no option, physical ao, the sheet looks like the examples all improved".

## Decision

1. **Strength scales Direct's environment light as it scales the path tracer's.** The ×0.33 is
   gone: `uEnvStrength` is `uEnvStrengthSlider` in both modes.
2. **Old files keep the environment's brightness of the mode they were made in.**
   - v11 (`convertLegacyEnvLevels`, `engine-gmt/features/envLevels.ts`) converts with a factor k.
     k is `LEGACY_DIRECT_ENV_SCALE` (0.33) for a file saved in Direct (`presetIsPathTraced` false;
     a file that names no mode is Direct) and 1 for one saved path traced.
   - Strength becomes E·k and Visible becomes B / (E·k), so the backdrop stays B. Visible's cap
     becomes 100 / k.
   - Keyframes, LFOs and modulation rules on the old keys carry k; a rule's gain and offset scale
     with it.
   - The built-in scenes made in Direct were rescaled once by the same factor
     (`debug/rescale-direct-env.mts`): 34 rescaled, 30 left alone (path traced, Strength 0, or a
     black Solid). The Mandelbulb3D importer and the Opus template take k too.
3. **AO is the environment's visibility.** It shades only the ambient and the untraced environment
   reflection. Lights (which have their own shadows), traced reflections, rim and emission are not
   occluded. At Strength 0 AO has nothing to shade and is skipped. There is no option to restore
   the old whole-pixel darkening (the owner's call).
4. **Stochastic AO weights each probe by its free distance** (`h·cos(dir, n)`), so it no longer
   darkens open surfaces. Fixed AO is unchanged.
5. **Direct's ambient is the environment's SH9 irradiance.**
   - A small program of the environment's own (`ENV_IRRADIANCE_FRAG`, chunks/envPasses.ts)
     projects the Ground (lit when Lit is on) under the Sky onto 9 spherical-harmonic coefficients
     in a 9×1 float target. Sun lights are excluded, since Direct draws them as its own lights.
   - The main shader reads the target with 9 `texelFetch` (`envIrradiance`, shading.ts), in place
     of `GetEnvMap(n, 1.0)`. Fog still wraps the result.
   - The target re-renders when the ground, the Lit light, the Sky bake or the rotation changes,
     and synchronously in `flushEnvironment()`. It never runs in path tracing.
6. **The Gradient ground's texture clamps at its ends.** It used to wrap, so straight up and
   straight down read as the gradient's middle.

## Consequences

- **Direct / path traced, before → after** (defaults, `debug/scratch/stage-h-fix/compare.md`):

  | Case | Grey ball | Chrome ball | Rough metal ball | Mandelbulb |
  |---|---|---|---|---|
  | Sun and Sky | 0.52 → 0.95 | 0.47 → 0.99 | 0.48 → 1.00 | 0.31 → 0.71 |
  | Sky only | 0.27 → 0.94 | 0.29 → 1.00 | 0.29 → 1.00 | 0.23 → 0.69 |
  | Studio, uniform | 0.27 → 0.94 | 0.28 → 1.00 | 0.29 → 1.00 | 0.25 → 0.75 |

  The grey ball's regions match the model's prediction: top 0.91, away side 0.80, underside 0.92.
- **Still open:**
  - the matte base's share kD;
  - the specular blur's roughness-to-LOD mapping, about 2 mips too sharp, and the Gradient ground's
    missing blur;
  - a Softbox lit as a point;
  - on fractals, the interreflection and shadow differences the path tracer has and Direct does not.
- **The built-in scenes:**
  - The rescale is exact: mean brightness ×1.000 on all 8 presets compared.
  - Physical AO brightens scenes lit by lights in their crevices: boot Mandelbulb ×1.81, Phoenix
    ×1.76, MandelMap ×1.27, Borromean ×1.26, MengerSponge ×1.13. Scenes lit mostly by their
    environment change by ×1.02 or less.
- **What old files keep and what they don't:** they keep the environment's brightness in the mode
  they were made in. AO and the shape of the ambient follow the new model, so they change as the
  presets do. A file made in Direct, when path traced, now gets 0.33 of the environment light it got
  there before. That is the owner's trade: the authored mode wins.
- Scenes saved with today's development build, after ADR-0146 and before this, are not rescaled;
  no release carried that build.
- **Compile:**
  - Direct's main shader, paired cold (n=7): 3.04 → 2.80 s.
  - The irradiance program compiles in the background in 0.86 s, alongside the main shader.
  - The path tracer: unchanged (22.1 vs 22.4 s, interleaved).
  - PT Lab accuracy vs Mitsuba: unchanged.
- **Not verified:**
  - the irradiance's synchronous path in exports and bucket renders;
  - keyframed environment rotation;
  - a Lit or Image ground in Direct, by eye;
  - phones and Firefox.
