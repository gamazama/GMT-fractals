# ADR-0153: A Point light has a Size

> **Update 2026-12-21 (ADR-0154; decision unchanged):** the global Hardness (`lighting.shadowSoftness`,
> `uShadowSoftness`) is gone: a light's Size is its shadow's softness in both modes. Size 0 is crisp in
> Direct (k `CRISP_SHADOW_K`, 2000) where Decision 3 says "Size 0 keeps Hardness"; Shadow Jitter's cone
> in path tracing (Decision 2, "Shadow Jitter on a light of Size 0") is deleted, and Jitter is Direct
> mode's only; a Directional light has a Size (an angle) and the cone sampler carries it. QMC dimension
> +1 is a sized light's point or a sized Directional light's direction. Saves convert by migration v14.

**Status:** Accepted, 2026-12-21. The owner's question: "look into sphere lights, if we can optimize
to enable them without extra compile time, and fold the normal lights into them". His four calls on
the study's recommendations ("Yes, all four", plans/sphere-lights.md):

1. Full MIS for sized lights, at about +0.2 s of path-tracing compile. (The 0 s form, sized lights
   in light sampling only, was declined: reflections count the ball twice, and the image came out
   1.2% bright.)
2. A Point that shows a ball lights as that ball: an area light of its radius.
3. Direct takes its shadow softness from the light's size (its angular size, as a Sun's).
4. One light type, Point, with a Size. Sphere goes from the menus; a saved Sphere loads as a Point
   that keeps its radius.

## Context

Until this, GMT had two kinds of positional light. A **Point** was a delta light: hard shadows in
path tracing (Shadow Jitter could fake a penumbra), Hardness or Jitter in Direct. Its radius drew a
glowing ball (Light Spheres) and never lit anything; in path tracing a bounce ray that missed the
fractal saw that ball at its raw colour on top of the light's own sample, so the light was counted
twice. A **Sphere** was an area light in path tracing, but only with True Area Lights
(`lighting.ptAreaLights`, the `PT_AREA_LIGHTS` define) compiled: +0.93 to +1.13 s of cold compile, a
loop over 8 lights per bounce ray and a copy of it for the env-NEE ray. Without the option, and in
Direct always, a Sphere was a Point at its centre.

The study (debug/scratch/sphere-lights/, git-ignored: report.md and the prototype P7s) found a form
of the area light that costs about 0.2 s of compile and nothing per frame, and that gives a light of
radius 0 exactly the Point it was.

## Decision

1. **One light type.** `LightType` is Point, Directional and Sun. A Point's `radius` is its **Size**:
   0 is a point light; above 0.001 it is a sphere light of that radius (UniformManager packs it as
   type 2 to the shaders). The ball's visibility is `hideSphere`: a hidden ball still lights as its
   Size. The popup's Size slider reaches an exact 0 at its far left (`LIGHT_RADIUS_SCALE` reserves
   it); Visible Sphere and Edge Softness show for a sized light. Power has one range for every type
   (0 to 100, EV 10).

2. **Path tracing** (`chunks/pathtracer.ts`, no compile switch):
   - **One cone sampler for every light** (`neeLightSetup`). A sized light: the cone it subtends,
     sampled uniformly in solid angle; shading and shadow aim at the sample, and its MIS pdf is
     `pdfSphereDir`. Shadow Jitter on a light of Size 0: a cone from Hardness that aims the shadow
     ray only (it replaces the jitter block; the penumbra's shape changes from a disc to a cone, the
     same width). Otherwise a cone of extent 0: the axis, exactly the delta light it was.
   - **One sphere test per ray, no loop.** UniformManager packs the sized lights the path tracer
     samples (`uSphereLightCount`, `uSphereLightIdx[]`); each bounce picks one at random (QMC
     dimension +2) and tests the env-NEE ray (a sized light across it blocks the sky) and the next
     bounce ray against it; a hit counts its emission `uSphereLightCount` times.
   - **A hit leaves through the sky's exit.** The sky code stays as it was; at the exit a hit only
     swaps in its emission and pdf for the sky's (grep `pdfSelBsdf`), weighed against the same BSDF
     pdf. Everything about the hit is worked out there, after the sky read, so nothing of it is kept
     across that read (worked out before it, as the study's P7s did, bonetower ran about 5% slower).
   - **Only the camera ray sees a light's ball.** Every ball is a sized light's, and a bounce ray
     takes that light from the sphere test; the ball's raw colour (the Light Spheres composite in
     `sampleMissOver`) on a bounce ray counted it again. Before, that was every Point's ball in path
     tracing (the study's 1.2%); with two sized lights it brought back the ones a ray was not tested
     against, and one of the owner's saves came out 2.3x as bright until this went in.
   - **QMC dimensions:** +1 is the cone's (a sized light's point, or Jitter's direction), always
     drawn; +2, Jitter's until now, is the sized-light pick.
   - **Physical Fog** (ADR-0151): at a fog vertex the BSDF pdf is the phase function, on both MIS
     halves; light sampling is dimmed by `mediumTransmittance` to the point it sampled on the sphere;
     a segment's free flight ends at the sphere it hits.
   - `PT_AREA_LIGHTS`, `intersectAreaLight` and `lighting.ptAreaLights` are deleted; an old share
     link's `pal2` still decodes (`retiredParams`).

3. **Direct** (`chunks/lighting/pbr.ts`, `getLoopOpen`): a sized light's shadow penumbra comes from
   its angular size, tan = radius / distance, capped at 0.5 (the path tracer's apparent radius), as
   a Sun's comes from its; Size 0 keeps Hardness. Shadow Jitter on a sized light jitters within that
   size. The Coat's own light loop keeps its shape (ADR-0150).

4. **Migration v13** (`app-gmt/migrations.ts`): a Sphere becomes a Point that keeps its radius (and
   its hidden ball, as `hideSphere`), after v9 has converted an old one's falloff; a Point whose ball
   was hidden (`hideEmitter` on a Point) lit as a point and showed nothing, so it loads with Size 0;
   `ptAreaLights`, `hideEmitter` and v9's mark `unifiedFalloff` are deleted. Idempotent by key.

## Consequences

- A scene with no sized light renders pixel-identically in path tracing (Shadow Jitter off; with it
  on, the penumbra is a cone's instead of a disc's, the same width, and its noise differs). A sized
  light renders as True Area Lights did.
- **Look changes, by the owner's calls**, in the owner's saves (H:/GMT/GMT-saves: every .gmf, .json
  and PNG scene, read through the load chain, migrations included: 1161 scenes, 3240 lights):
  2718 Points of Size 0 and 404 Directional lights unchanged; **57 Points showing a ball (in 51
  scenes) now light as that ball** (6 more are switched off), softer-shadowed in both modes, and in
  path tracing their ball no longer adds its raw colour to bounce rays; 51 Spheres saved with True
  Area Lights on (40 with the ball shown, 10 hidden, 1 of radius 0) keep their path-traced look, and
  their Direct shadows now follow their size; 3 Spheres saved with it off now light as their size in
  path tracing too; 1 Point with a hidden ball loads at Size 0 (unchanged). 13 scenes have more than
  one visible sized light. The study's count (989 lights, 1 Point with a ball) read only the .gmf
  and .json files.
- Power above a Point's slider (100, EV 10) is kept: 21 old Spheres (Power 103 to 10000, v9's
  conversion included) join 43 Points that were already above it. The slider shows such a light at
  the end of its track until dragged (plans/OWNER-CALLS.md).
- With several sized lights, a bounce ray tests one: a ray that crosses another passes through it.
  Their light is counted right on average; only their shadowing of each other's bounce light is not.
- Migration v13 raises no notice: it changes no look itself.

Rejected:

- **Sized lights in light sampling only** (0 s of compile): declined by the owner (call 1).
- **A hit with its own exit, or the sky code under a branch** (the study's P6 and P7): the same
  pictures, 35-38% slower on bonetower.
- **Testing every sized light per ray** (True Area Lights' loop): about 0.2 s more compile.

## Measured (2026-12-21, ANGLE D3D11, RTX 5070 Ti, against 18c38186)

- **Cold compile**, boot scene, a fresh Chrome per compile, paired (n = 6, the final code; n = 8 for
  the same shader text before the last restructure gave the same): default path tracing 7.04 →
  7.18 s (+0.14 s, sd 0.11; +0.18 s, sd 0.03 at n = 8); against True Area Lights switched on, the
  only way to have an area light before, 8.01 → 7.18 s (−0.83 s); path tracing with Physical Fog
  8.67 → 9.00 s (+0.33 s, sd 0.06: the fog's paths to and from a sphere light were dead code
  before, `lightHit >= 0` never being true there; sharing the phase function between the two MIS
  halves took 0.03 s of it back, an opaque loop for the two sphere tests cost 0.17 s more and was
  dropped); Direct 2.97 → 2.97 s (±0.00).
- **GPU** ms per draw (1280 x 720, timer queries, replayed without the sky textures): boot scene
  7.18 → 7.25 path traced (+1.0%, within its sd), 1.80 → 1.77 Direct; in the first form (the hit's
  emission worked out before the sky read), bonetower 27.11 → 27.08 and metallonian 23.54 → 23.45,
  and the boot scene with one sized light 8.11 (True Area Lights) → 8.10, its picture identical to
  True Area Lights' (max 1/255); in the final form, 8-bit mean 35.93 → 35.92 with 0.17% of pixels
  more than 2/255 apart (bounce rays that clip the ball's drawn edge no longer see its raw colour).
  The boot scene with no sized light is pixel-identical to HEAD in both forms.
- **PT Lab heroes** in the app, ms/spp, HEAD and this alternately (±3% run to run): bonetower 15.1,
  15.2, 15.7 → 16.0 (the last pair 15.7 → 16.0, +1.9%; with the hit's emission worked out before the
  sky read and kept across it, the first form, 15.9 and 15.9: +5%); metallonian 15.8, 15.0, 16.1 →
  16.2; kleinsideoutside 33.5, 33.7, 34.0 → 35.3 and 34.2. Means unchanged (0.3187, 0.1345, 0.3003).
- **PT Lab against Mitsuba**: the new sized-light scenes, a matte ball −0.06% and a glossy metal ball
  +0.90% (HEAD with True Area Lights: −0.06% and +0.90%; the metal's offset is the lab's metal
  model, chrome-ball +0.80%); every other lab scene as before, the fog scenes' ball +0.03 to +0.10%,
  sky −0.10 to +0.26%. With the bounce hit given full weight (a deliberate break) the two read
  +99.8% and +78.5%.
- **Furnace** (`test:pt-furnace`): the new row, a sized light against its Size-0 self, 1.000 (1.680
  with the same break); every other row 0.996 to 0.998 as before.
- **The owner's saves**, 640 x 640, path tracing 256 spp, Direct 32, scene-linear mean, HEAD → this
  (debug/scratch/sphere-lights/look/, git-ignored): a Point with a small ball (GMT_Mandelbulb_v1 (12),
  r 0.079) 0.05101 → 0.04890 path traced (−4.1%: its ball no longer adds to bounce rays), 0.04281 →
  0.04271 Direct; a large ball (GMT_MandelTerrain_v1(7), r 3.16) 0.25676 → 0.25679 and 0.25679 →
  0.25675; two Spheres with True Area Lights on (mandelbulb (12)) 0.05397 → 0.05403 path traced, and
  0.21214 → 0.16453 Direct (−22%: both lights are large and near, and their shadows' softness now
  comes from their size, Hardness 16 before).
