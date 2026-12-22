# ADR-0158: Fog, glow and light spheres are worked out before the shading

**Status:** Accepted, 2026-12-22. The owner, on the Ground Plane slowing Direct's Full preset while off: "if the
register use is close to limit can we find any places where it can be optimized".

## Context

A pixel's values live in registers while it is shaded, and the card runs fewer pixels at once the more of them
each needs. The main program was at the top: read back from this machine's driver (below), Direct's Full preset
took all 255 registers NVIDIA has, and 201 of AMD's 256. At that edge one line of the Ground Plane's material
(ADR-0157) made the frame 62% longer with the floor off.

About 17 of the values held through the whole shading were waiting for the last few lines: the camera ray twice
over (12), the glow and haze, the fog's sum. What those lines do to the picture is dim it by one factor and add
light.

## Decision

1. `renderPixel` (main.ts) works that out **before** the integrator, as a `vec4 veil`: rgb is the light added, a
   the share of the picture let through. After it, `col * veil.a + veil.rgb`.
2. `addPostProcessLogic` and `addCompositeLogic` code runs on `veil`, never on the picture:
   `veil = mix(veil, vec4(fogColor, 0.0), amount)`, `veil.rgb += glow`. Something that reads the picture (a
   tone curve) does not belong there; it goes in the display shader.
3. The depth written to alpha is worked out there too.
4. **The last frame's colour is still read first**, though it is held to the last line: read last, each pixel
   waits for the fetch with nothing else to do, and Fastest and Balanced took 7 to 9% longer.

## Consequences

The real app, its own GPU timer (`framePerf`), 848 x 477, RTX 5070 Ti, with ADR-0159:

| | Before | After |
|---|---|---|
| Direct, Full | 2.33 ms | 1.48 ms |
| Direct, Balanced | 1.24 ms | 1.22 ms |
| Direct, Fastest | 0.90 ms | 0.91 ms |

- Full is back within 3% of its time before the Ground Plane (1.44 ms).
- Cold compile, Direct: 3.07 to 3.14 s.
- Pixels: seven scenes replayed with the same random numbers (fog, glow, haze, a light sphere in front, depth of
  field, the floor, Physical Fog, both modes): at most 3/255, in a few pixels.
- **Measured and dropped:** summing the surface up before a raymarched reflection is traced. AMD's count went from
  185 to 168 and Full took 3% longer here.

## How to measure this (it was measured wrongly for a while)

- **Time the real app at the screen's rate** with `setPerfProbe` and `gpuTraceMs`: launches agree within 1%.
  A replay in `shader-bench.html` shows a difference between programs, not the app's number, and with many draws
  queued it reads up to four times too fast.
- **The PT Lab's ms/spp is rounded to the screen's refresh** (16.7 ms, 33.3 ms): it cannot show a change under one
  refresh, and turned a small one into 9% on kleinsideoutside.
- **Time every preset.** ADR-0157 timed Balanced alone.
- Registers: AMD's Radeon GPU Analyzer reads the DXBC for any AMD card without owning one; NVIDIA's own driver
  reports its count through Vulkan's `VK_KHR_pipeline_executable_properties`, given the DXBC translated back to GLSL.
  Give it the program after fxc: before fxc it reads 168 where the card gets 255.
