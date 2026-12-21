# ADR-0143: The path tracer has one quality

> **Update 2026-12-21 (ADR-0153; decision unchanged):** True Area Lights (`ptAreaLights`) is deleted: a
> Point with a Size is an area light in every path-traced render. Sample All Lights is the one scene
> switch left of the two named below.

**Status:** Accepted, 2026-12-18. The owner's call: "remove the path tracer's quality tiers".

## Context

Viewport Quality carried a Path Tracer tier (`SUBSYSTEM_PATHTRACER`, Balanced / Full) beside the
Direct-mode subsystems, and an advanced-only Ultra preset.

- **Balanced** set Env Sampling (`lighting.ptReflMode`) to Off: no sky sampling at all, only
  bounce rays that happened to hit the sky.
- **Full** set Env MIS + importance sampling and True Area Lights.
- Both set Sample All Lights (and the retired `ptSobolBounce`).
- **Ultra** differed from Full only by the Lighting tier "PT + NEE", whose `ptNEEAllLights` the
  Path Tracer tier overrode and whose `ptEnvNEE` was a retired flag. In path tracing it was Full.

Sky sampling is MIS-weighted with the BSDF, so every Env Sampling mode converges to the same
image; the mode changes only how fast the grain clears. After the stage-4 work (B-spline-aware
CDF, sub-cell sampling of the sun) it is what makes sky-lit scenes clear: a grey ball under a 2K
HDR sun reads relMSE 7e-5 at 1024 samples, and the gallery's bonetower reaches the same noise 3x
sooner than at the start of the overhaul. Balanced gave that up to save about 1.7 s of path-tracer
compile, in a mode where the user waits for samples anyway. The tier was also only applied when a
preset was picked from the menu, so most scenes ran with the param's own default (Env MIS + IS).

## Decision

- Path tracing always compiles `PT_ENV_MIS` and `PT_ENV_MIS_IS` (`engine-gmt/features/lighting`,
  grep `Sky sampling is always on`). The params `ptReflMode` and `ptEnvNEE` are deleted.
- The Path Tracer tier, the Lighting tier "PT + NEE" and the Ultra preset are deleted
  (`engine-gmt/types/viewport.ts`). Viewport Quality keeps Preview / Fastest / Balanced / Full,
  which set the Direct-mode subsystems and the path-tracer capability (`ptEnabled`).
- Sample All Lights and True Area Lights stay scene switches in the Shader Compiler panel; True
  Area Lights is offered when a light is made a Sphere (`LightControls.tsx`, grep `ptAreaLights`).

## Consequences

- No pin and no migration: a scene saved with Env Sampling Off renders the same image, with less
  grain. Scenes and share links that carry `ptReflMode` / `ptEnvNEE` still load; the keys are
  ignored (`applyPresetState` reads only declared params).
- A path-tracing compile costs the env sampling every time: its 1.7 s moved into `ptEnabled`'s
  `estCompileMs` (4200), so the compile estimate is unchanged for the common case.
- A stored subsystem index for the removed tiers clamps (`applyTierOverrides`); nothing persists
  the Ultra preset.
- `debug/bench-shader.mts` loses `--pt-env-nee` and `--pt-refl-mode`. The one-off compile-cost
  studies (`debug/measure-pt-*.mts`) still set `ptReflMode`, which now does nothing; their
  numbers are history (docs/policy/shader-compile-optimization.md §2.5).
