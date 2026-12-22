# ADR-0157: The Ground Plane is a ray test, not part of the distance

> **Update 2026-12-22, later (cured; the decision stands, no compile switch):** ADR-0158 and ADR-0159 took the main
> program back from the edge described below. In the real app's GPU timer, floor off, against fc1de73a (before the
> film and the floor): boot 4.43 to 3.83 ms path traced, bonetower 14.05 to 13.33, metallonian 14.23 to 13.26,
> kleinsideoutside 35.9 to 34.0; Direct's Full 1.44 to 1.48, Balanced 1.22 and Fastest 0.91 as they were. The 9% on
> kleinsideoutside in the table was mostly the PT Lab rounding to the screen's refresh: it was 1.3%.

> **Update 2026-12-22 (the cost was measured too narrowly; decision under review):** the table below timed
> Direct in the Balanced preset only. In the **Full** preset (raymarched reflections) the boot scene goes from
> 2.50 to 4.06 ms a frame with the floor off (+62%, 7d62bfad against 84c7130e, 1280 x 720). It is the material's
> colour line (`uGroundPlaneColor`, features/ground_plane.ts): without it 2.44 ms. At the camera ray's hit alone
> it is free (2.50), at the reflection's hit alone it is free (2.48), at both it costs all of it (4.10); a
> constant colour is free (2.51), and no other way of writing the line helped. So the program sits at an edge
> and anything more can push it over. Fastest and Balanced are within 3.4% of the live version.

**Status:** Accepted, 2026-12-22. The owner, on the help pictures: "we dont normally have shadows on the ground
plane, how did you do it? this would be an option users would like to have too. hopefully also free in fps/compile
time."

## Context

The help pictures used the Water Plane with its waves at 0. That is part of the distance estimator: it needs a
compile, every march step of every ray works it out, a grazing ray creeps along it, and AO darkens it.

## Decision

1. **A plane is one division per ray** (`groundRay`, `features/ground_plane.ts`). Each ray that marches caps its
   march there and asks once at the end (`groundHit`): the camera ray, path-traced bounces, Direct's raymarched
   reflections. AO takes it into its samples.
2. **Off is a uniform, not a compile**: an up of 0 and a height out of reach. So is a camera under the floor.
3. **Shadow rays do not test it.** A light under it that casts shadows is dimmed on the CPU; one above it is
   never behind it.
4. **It is level with the Environment**, not with the world, so the floor and the horizon agree.
5. **It is its own material**: Color, Roughness, the scene's Reflectivity. The fractal's Metallic, Coat, Thin
   Film, Rim and Self-illumination leave it alone. The lighting knows it by its normal, 1.000001 long.
6. **Turned on by hand it finds its height** from the depth of the frame on screen (`groundTurnOn.ts`), only
   while Height is at its default.
7. **A shadow ray's first step is halved while it is on** (`uShadowFirstStep`). Past the escape radius the
   distance is too long, and a full first step from there went clean over the fractal: long shadows ended in an
   arc. Halved, they reach about 20 units from it at DE Bailout 100. Working out the exact start in the shader
   took 11% of Direct's frame with the floor off, in every form tried.

## Consequences

Measured 2026-12-22 against the build before the film's variation and the floor, both off:

| | Before | After |
|---|---|---|
| Direct, boot scene | 1.78 ms | 1.83 ms |
| Path tracing, boot scene | 7.26 ms | 7.29 ms |
| bonetower | 16.0 ms/spp | 16.6 ms/spp |
| metallonian | 16.2 ms/spp | 16.7 ms/spp |
| kleinsideoutside (3 runs each) | 34.1 ms/spp | 37.2 ms/spp |
| Startup, path tracing | 7.08 s | 7.35 s (mostly the film) |
| Startup, Direct | 2.95 s | 3.04 s |

- **kleinsideoutside pays 9% for a floor it does not use.** It is the floor's hooks together: taking out the
  rays' part or the material's part each gives it all back, no single line does, and four lighter forms
  did not help. The way out, if it matters, is a compile switch, and then turning the floor on waits for a
  compile.
- On, the path-traced boot scene takes 24% longer: half of a black picture becomes a lit surface.
- In Direct a light's highlight on the floor follows the scene's Metallic. Asking per pixel before the light
  loop cost 10 to 28%.
- The meshes, the histogram and the camera's distance probe do not see it.
