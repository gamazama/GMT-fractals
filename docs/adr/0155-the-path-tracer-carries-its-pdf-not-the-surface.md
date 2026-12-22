# ADR-0155: The path tracer carries its pdf between bounces, not the surface

**Status:** Accepted, 2026-12-22.

## Context

When a bounce ray leaves for the sky or hits a light, the path tracer weighs what it finds against light
sampling (MIS), and that needs the density the direction was drawn with. It was worked out at the ray's end,
from the surface it started on: normal, view, roughness, lobe share, coat roughness and share, ten numbers
carried across both marches of a bounce (`n_prev` and the other `_prev` values).

Two small additions, the Thin Film's thickness from a colour layer and the Ground Plane, each made path
tracing 50 to 70% slower with the feature off. The cost did not follow the work added: single lines put it
there and took it away. That is the cliff ADR-0154 met (NVIDIA, ANGLE D3D11).

## Decision

1. **The density is worked out where the direction is drawn**, and one number is carried: `pdfPrev` in
   `pathtracer.ts` (`hgPhase` in the fog). Same values, same picture.
2. **The film's thickness rides on the roughness** over light sampling's march (`roughness += 2 * floor(nm)`,
   taken apart in `bsdfState`), for the same reason. Without it metallonian is 50% slower.
3. **A feature's switch is worked out on the CPU**, as a uniform that is neutral when it is off (`uFilmBy`,
   `uLayer2Mode`, `uLayer3Amount`, `uGroundPlane`, `uShadowFirstStep`), not as a condition in the shader.

## Consequences

Measured 2026-12-22, one GPU, replayed programs, before and after decision 1:

| Program | Before | After |
|---|---|---|
| Boot scene | 7.52 ms | 7.34 ms |
| Boot scene, first form of the film's variation | 12.47 ms | 7.37 ms |
| metallonian | 36.2 ms | 24.6 ms |

- **Why it helps is likely register pressure, not proven.** Freeing three more numbers in `NEERay` did not help
  metallonian. Measure each edit; do not reason from this.
- Anything added to a bounce that must live across the marches is suspect. Time the boot scene and the PT
  Lab's bonetower, metallonian and kleinsideoutside: the boot scene alone did not show metallonian's 50%.
- `test:pt-furnace` holds the weights: every row reads 0.996 to 0.998.
