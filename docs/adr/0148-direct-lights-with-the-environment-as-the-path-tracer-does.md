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

## Update 2026-12-19 (Stage H2: three of the four open items closed; decision extended)

Four changes, each Direct-only unless it says otherwise, each measured on the Stage H harness
(`debug/scratch/stage-h2/compare-s*-s*.md`, git-ignored) against the path tracer, AO off.

1. **Cook-Torrance takes the path tracer's material split** (`a091020f`). F0 carries Specular,
   `mix(0.04 * Specular, albedo, Metallic)`, with no Specular multiplier after it. The matte base is
   weighted by `(1 - specAlbedo) * (1 - Metallic)` from `ggxLobeEnergy`, per light and for the
   ambient, and the environment reflection by specAlbedo. The raymarched reflections take it under
   `SPECULAR_COOK_TORRANCE`. Legacy and Fast keep their split. Grey ball at Specular 0, Sun:
   0.961 → 1.001; boot material, Sun: 0.870 → 1.001, studio 0.905 → 1.000. Metals are unchanged.
   The shape is load-bearing (pbr.ts note): reading the albedo table before the light loop cost 10%
   of the frame.
2. **Specular lookups read the GGX-matched mip** (`35e7393a`, grep `envSpecRoughness`):
   `lod = maxMip - 1.2 + 2 log2(roughness)`, held to `maxMip - 4.6 + 2.1 r` past ~0.4 on the Sky
   and image grounds, whose last four mips blend to the average. `GetEnvMap`'s own mapping is
   unchanged (fog and the path tracer's backdrop rely on it). Rough metal 0.4, Sky only: top
   0.876 → 0.983, away 1.106 → 1.036.
3. **The Gradient ground blurs by roughness** (`2b045644`, grep `envGradient`): two taps across
   elevation. Shared with the path tracer, where roughness 0 reads the texture as before; depth of
   field now blurs a Gradient background in both modes. Rough metal 0.4, Studio gradient,
   underside: 0.552 → 0.964.
4. **A large Sun's highlight on a smooth surface comes from a bake of it** (`4deacbe7`, grep
   `DIRECT_BAKED_SUN`). Under roughness 0.2, a Sun whose half-size passes 2° (Softbox, Strip,
   Ring) is baked onto a 512 × 512 octahedral map that `shading.ts` reads along the reflection; its
   light keeps its diffuse and drops its own highlight (light type 1.25, set on the CPU). Chrome
   ball, Softbox: the softbox's shape where it showed a dot, whole ball 1.016 → 0.999. Each
   simpler form cost Direct's cold compile more than the 0.05 s budget: the equirect lookup, a
   per-light uniform, the shadow handed out of the loop, a per-pixel crossfade.
   `0f7a46a1` fixed the type test, which had also dropped Sphere lights' highlights (type 2).

- **Compile** (boot scene, paired cold, n=7 each): Direct +0.04, −0.01, +0.03, +0.03 s by item, about
  +0.09 s on 2.8 s. The path tracer: within noise (only item 3 touches its source, +0.03).
- **Speed:** Direct 1.79 → 1.80 ms/frame, path tracing 7.25 → 7.23 ms/spp.
- **The built-in scenes:** item 1 changes the boot Mandelbulb ×1.15 and PseudoKleinian ×0.55
  (Specular 2 on Metallic 0.52 no longer doubles its metal, which is how it always path traced).
  The other presets move by 3% or less, and items 2–4 leave all eight ×1.000. No migration keeps a
  Specular above 1's old Direct look, so that is left for the owner (`plans/OWNER-CALLS.md`).
- **Still open:**
  - a rough Softbox: at roughness 0.4 it reads 0.77–1.04 of path traced by region. A box lookup
    along R lacks the GGX lobe's tails, so above 0.2 the light keeps its own highlight. Closing it
    needs a GGX-prefiltered bake or an area highlight in the light loop, and the loop costs compile;
  - a large Sun's light past the terminator (its diffuse is still a directional light's);
  - the switch reads the material's roughness on the CPU and the pixel's on the GPU, which agree
    while nothing varies roughness across a surface;
  - on fractals, the interreflection and shadow differences.
- **Not verified:** an image ground whose mip chain is not 1024 wide; Legacy and Fast with a large
  Sun; a large Sun in raymarched reflection mode (a reflected surface loses that Sun's highlight);
  exports and bucket renders with the Suns bake; phones and Firefox.

> **Update 2026-12-22 (Darken All Light; decision unchanged):** AO shades the environment's light only, by
> default, as decided. The owner asked for the old way as a switch: **Darken All Light** (`ao.aoAllLight`, under
> Ambient Occlusion, off by default) puts AO on the lights, the reflections, Rim and Self-illumination as
> well. Scenes saved in Direct before this release open with it on (migration v11), so they keep the AO they
> were lit with: of 35 public gallery scenes several came out far brighter without it (mandelorus-16: 108 to
> 226 of 255). No measurable cost.
