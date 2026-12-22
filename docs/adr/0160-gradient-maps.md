# ADR-0160: Gradient Maps, gradient layers that drive a property of the surface

**Status:** Accepted, 2026-12-22. The owner: "roughness gradient maps and mostly the allows for more gradient layers …
the gradient needs to be mapped to one of the fractals rendering outputs"; new mappings and a rotation for the
layers, the same evening; "bump is mostly unused aswell because not mappable and doesnt look great".

## Context

A colour layer is a Mapping (a reading of the fractal at the surface), a range, Repeats and Phase, and a gradient.
There were two, and only the colour could take them. The Thin Film's Vary By (the day before) reused a colour
layer's brightness, so its bands had to follow what that layer already followed.

## Decision

1. **A Map is a whole layer** with its own Mapping and gradient, plus what it Drives and an Amount. Four of them
   (`engine-gmt/features/gradientMaps.ts`). Targets: Color, Self-illumination, Roughness, Metallic, Reflectivity, Coat,
   Thin Film Thickness, Bump. A number takes the gradient's brightness as picked, black 0 and white 1; Amount
   fades from the property's slider to it.
2. **One loop, one mapping call for every layer**, 1 and 2 included (`material_eval.ts`, grep `uLayerCount`). A call per
   layer cost 0.3 to 0.4 s of cold compile each time the mappings grew. The CPU packs what is on
   (`coloring/layerUniforms.ts`), and the shader adds.
3. **One texture**: the four gradients are its rows, the picked brightness its alpha, in half floats: Bump reads its
   slope, and bytes of linear light step by up to 5% in the darks. Path tracing had one texture
   unit left with an image on Layer 1.
4. **Compiled in when picked**: Bump (`MAP_BUMP`), and Metallic, Reflectivity or Coat (`MAP_SURFACE`, read by the
   integrators under the sliders' own names, `#define uReflection g_mapSurface.x`). The rest needs no compile. The
   pick applies at once (`compilesAtOnce`), not through the Shader Compiler's queue.
5. **Bump is the slope of the gradient over the surface**, from the four samples the normal takes anyway, in
   proportion to the distance. It replaces Layer 2's Bump (Normal), which read a colour as a world direction (one
   of the owner's scenes used it: migration v15), and Vary By (never released: removed).
6. **Mappings for every layer**: Height (Y), Normal Direction, Facing, Camera Distance, Cavity, Noise, Orbit Angle,
   Nearest Plane; for the Maps also Surface Color. All but Cavity read what the surface already knows; Cavity
   takes three distance samples while a layer reads it. All of them share one log and one atan.
7. **Rotation** on a layer turns the space its mapping reads.
8. **Not saved while off** (`FeatureDefinition.omitFromPreset`): share links carry every other slice in full.

## What it cost, and what paid for it

RTX 5070 Ti, 1280 x 720, every Map off, against the build before.

| | Before | After |
|---|---|---|
| Fastest / Balanced / Full, ms | 1.62 / 2.12 / 2.77 | 1.46 / 1.95 / 2.83 |
| Path tracing, boot scene, ms | 7.35 | 6.40 |
| bonetower / metallonian / kleinsideoutside, ms | 27.1 / 25.4 / 71.1 | 26.8 / 23.2 / 70.2 |
| Cold compile, Balanced / Full / path tracing, s | 2.44 / 8.13 / 5.79 | 2.27 / 7.87 / 5.87 |

- With a Map on: Roughness 1.94 ms in Balanced and 6.32 in path tracing (as with none), Bump 1.99 and 6.85.
- The first version ran as fast but started 1.6 s later in both modes. What paid: the noise's five calls of
  `snoise` became one in a loop (0.4 to 1.2 s), and so did Direct's bump taps.
- A separate loop for the bump put a second copy of the formula in every program: Fastest ran 11% slower with every
  Map off. Sharing the normal's samples through `map()` cost 2 to 4% everywhere. Hence the compile switch.

## Not done

- Bump on a mapping with detail under a pixel (Orbit Trap at many Repeats) is stronger in Direct than in path tracing, by
  0.40 to 0.23: Direct's one-sided samples exaggerate it. On a smooth mapping both tilt the normal the same.
- A layer's Repeats and Phase are worked out on the main thread for Layers 1 and 2 (as Scale and Offset) and in the
  worker for the Maps, so the Maps need no binders of their own for keyframes. Moving 1 and 2 over would change saves.
- Bump from Facing, Cavity or Noise: they do not vary between the four samples. Noise has its own Bump.
