# Sphere lights always on, a Point is a Sphere of radius 0

Status: built 2026-12-21, 9df0567a (the feature, migration v13, ADR-0153) and 925aa5b2 (the PT Lab's
sized-light scenes). Measurements are in ADR-0153; what differs from the plan below: the hit's
emission is worked out at the exit, after the sky read (as P7s did it, bonetower ran about 5% slower);
bounce rays no longer see a light's ball (with two sized lights it doubled one save's brightness); the
saved-scene counts are larger than the study's, which read no PNG (57 Points with a ball, 54 Spheres).

## The owner's calls (2026-12-21, "Yes, all four" to my recommendations)

The question was his: "look into sphere lights, if we can optimize to enable them without extra
compile time, and fold the normal lights into them".

1. **Full MIS, at +0.2 s of path-tracing compile.** The 0 s form, with sphere lights in light
   sampling only, was declined: reflections count the ball twice there, and the image comes out
   1.2% bright.
2. **A Point that shows a ball lights as that ball.** One light in GMT-saves changes look.
3. **Direct takes its shadow softness from the light's size**, as a Sun's does.
4. **One light type, "Point", with a Size.** "Sphere" goes from the type menus and the "+" menu.
   A saved Sphere loads as a Point that keeps its radius.

## The design: prototype P7s (study, 2026-12-21)

The study's report and diff, against 767fff2f, are in `debug/scratch/sphere-lights/`
(git-ignored): `report.md` and `P7s-vs-head.diff`. Here is what they say.

**Path tracing**
1. One cone sampler for every light in `neeLightSetup`. A sized light's cone aims both the shading
   and the shadow. Jitter's cone (from Hardness) aims the shadow ray only, and replaces the jitter
   block. Size 0 gives today's Point exactly.
2. One sphere test per ray, with no loop. `UniformManager` packs `uSphereLightCount` and
   `uSphereLightIdx[]`. With several sized lights, one is picked at random and its emission is
   scaled by the count. `intersectAreaLight`'s loop over 8 lights goes.
3. A bounce ray that hits a sphere leaves through the sky's exit. The sky code stays byte for byte,
   and a hit only swaps in its emission and pdf.
4. `PT_AREA_LIGHTS` and `lighting.ptAreaLights` ("True Area Lights") are deleted.

**Direct** (`pbr.ts getLoopOpen`): the penumbra comes from the light's angular size,
tan = radius / distance, capped at 0.5.

**Measured against 767fff2f**
- **Compile:**
  - P7s: +0.21 s (sd 0.09, n 10).
  - True Area Lights switched on today: +0.93 to +1.13 s.
  - Direct: -0.01 s.
- **Speed:**
  - bonetower: 16.1 and 16.8 ms/spp, against a base of 15.4 to 16.7.
  - Boot scene: within 1.2%, pixel-identical with no sized light.
  - Two near-identical variants (P6, P7) ran 35-38% slower on bonetower. Re-run the PT Lab heroes
    after every edit here.
- **Saved scenes:**
  - Points of radius 0 are unchanged. That is 886 of 989 lights in GMT-saves, and every repo scene.
  - No look migration. At load, `Sphere` becomes a Point that keeps its radius, after migration v9.
    (Migration numbers v11 and v12 are taken: v11 the environment levels, v12 Volume Scatter's split
    into Physical Fog and Color Haze, 2026-12-21.)

## Building it

Rebase P7s on top of the Coat (ADR-0150) and Fog Reach: both rewrote the same NEE and `pdfBSDF`
code. Then measure again: cold compile against HEAD, the PT Lab heroes, the Mitsuba sphere-light
scenes and the furnace. Keep in mind ADR-0150's lesson on values carried across NEE's march.
