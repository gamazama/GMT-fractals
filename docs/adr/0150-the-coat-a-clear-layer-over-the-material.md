# ADR-0150: The Coat, a clear layer over the material

**Status:** Accepted, 2026-12-21. The owner's call ("yes go with the coat"), after asking for a
Redshift-style coat "very much" on 2026-12-18: its own weight, colour, IOR and roughness over the
base reflection.

## Context

GMT's material was a GGX reflection (F0 from Reflectivity and Metallic) over a matte base that gets
what the reflection leaves (`ggxLobeEnergy`, ADR-0139 and ADR-0148). There was no separate clear
layer: what stage 5 slice 2 called a "coat" is that base reflection. Car paint, lacquered or
varnished looks, a glossy layer over a rough or metallic surface, could not be made.

The owner's standing rules: compile time and render speed must not grow, and sliders stay runtime
(no compile gates on continuous controls). The path tracer's speed is chaotically sensitive to
small changes in its bounce loop (ADR-0149's context, and this work).

## Decision

1. **Controls** (`materials`, the Shader panel under Roughness): **Coat** 0 to 1, default 0;
   **Roughness** (default 0), **IOR** (default 1.5) and **Color** (default white, the tint of the
   light that passes through to the base) show while Coat is above 0. At Coat 0 the shading is the
   same as before the Coat existed, so no migration.

2. **The model, both modes.** The coat is a white GGX lobe at its own roughness (floor 0.04, the
   path tracer's, and regularised per bounce as the base's is), Fresnel by Schlick from
   F0 = ((IOR - 1) / (IOR + 1))^2 with `fresnelSchlick`'s F90 rule. Layering is albedo scaling, the
   rule the base already uses for its matte part: the coat reflects
   `coatAlb = Coat · E_coat(NdotV)` (the GGX albedo table, multiple scattering included), and the
   whole base under it is weighted by `coatPass = (1 - coatAlb) · mix(1, Color, Coat)`, on the view
   side. A white base under any coat returns all the light (`test:pt-furnace`, the coat rows).

3. **Path tracing** (`chunks/pathtracer.ts`, grep `bsdfState`, `layeredSpec`, `coatShare`): the
   coat is a third lobe. `probSpec` is the glossy picks, coat and base reflection together;
   `coatShare` splits them by their albedos, in the bounce sampler and in `pdfBSDF` alike.
   `layeredSpec` evaluates both glossy lobes for light sampling and env NEE. The two lobes'
   energies come from one read of the albedo table in an opaque loop (ADR-0149). The surface's BSDF
   state is set after NEE's visibility march, not before it, so none of it is carried across the
   march (`PT_NEE_ALL_LIGHTS` builds set it before NEE, where each light is marched in the loop).

4. **Direct** (`chunks/lighting/pbr.ts`, Cook-Torrance only; `shading.ts`): the coat's highlights
   come from a light loop of their own after the lights' loop, run only with a Coat. They take the
   shadowing the lights put on the base as one factor, the shadowed sum over the open one: exact
   for one light, the lights' average for several. The coat's reflection of the environment is read
   along the mirror at its roughness, without the base filter and unfogged. The Legacy and Fast
   specular models (old scenes, the Fastest preset) have no coat.

## Consequences

Measured on the boot scene, ANGLE D3D11, RTX 5070 Ti (2026-12-21):

- **Cold compile:** path tracing 7.03 → 7.35 s, Direct 2.72 → 3.05 s (paired, n = 9; +0.3 s each).
- **Speed** (GPU timer, ms per draw): path tracing -0.1% with the Coat at 0, level with it on;
  Direct +1.0% at 0, level on. PT Lab heroes level: bonetower 15.9-16.5, metallonian 16.2,
  kleinsideoutside 35.8-36.0 ms/spp (before: 16.1, 16.2, 35.8).
- **Accuracy:** the PT Lab's Mitsuba scenes unchanged (sun scenes within 0.17%, oven -0.01%);
  every furnace row 0.996-0.998. Direct and path tracing agree on a red coat over white (frame mean
  0.293 and 0.295).
- **Direct's approximations:** the multi-light shadow factor; the unfogged coat reflection; no coat
  under the Fast and Legacy models.

Tried and rejected, each measured:

- Opaque loops (ADR-0149) for `pdfBSDF` and `layeredSpec`: +0.35 s of PT compile over writing the
  two lobes out (small bodies; the pattern pays for big ones).
- Sharing Direct's `GetEnvMap` call between the base's and the coat's lookups in a loop: +1.8 s of
  Direct compile. As a second `GetEnvMap` inline: +0.29 s; `envSampleCore` without the base filter
  is the cheap form.
- Any coat term inside Direct's light loop, even a bare D: +11% of Direct's frame at Coat 0. A
  per-light shadow array kept for a second loop: the same.
- The coat's table read as a second inline in the bounce loop: +68% on the path-traced frame at
  Coat 0.
- The coat's pass folded into the base's weights before NEE's march: +35% on bonetower; kept as a
  vector of its own across the march: +50-60% on metallonian. Setting the state after the march
  is level on both.
- A polynomial fit of the albedo table instead of the read: errors up to 0.08 at low roughness.

Any edit to the path tracer's BSDF code needs the PT Lab heroes re-run (bonetower and metallonian
moved in opposite directions here), not only the boot scene.
