# ADR-0156: Thin Film, interference colours on the reflection

> **Update 2026-12-22 (point 4 replaced by [ADR-0160](0160-gradient-maps.md)):** Vary By and Variation went before a release. A
> Gradient Map drives the thickness, with a mapping and a gradient of its own.

**Status:** Accepted, 2026-12-22. The owner: "it looks cool. if its free then we can keep it, however we will
need some why to control it thickness dynamically or by textures/grads across the surface for those cool
rainbow effects."

## Decision

1. **The film changes F0 and nothing else** (`thinFilmF0`, `lighting/shared.ts`), once per surface, in Direct's
   Cook-Torrance and in path tracing. The lobe, its energy, the matte base and the Coat over it follow, so
   a white surface under a film still returns all its light (`test:pt-furnace`, the film rows).
2. **Belcour and Barla 2017 in glTF's form, one order.** Against the exact optics over the spectrum: rms 0.004
   per channel on a non-metal facing the camera, 0.025 on a metal, 0.15 on a metal near the rim, where the
   renderer's own Fresnel approximation is off too.
3. **The metal under a film reflects 60% of its colour**, as steel or titanium does. Over the perfect mirror
   a white gradient makes, real optics gives no colour and the slider looked dead.
4. **Vary By takes a colour layer's brightness**: thickness = Thickness + Variation x brightness (Layers 1 and
   2 the gradient's, Layer 3 the noise). It reads the layers every surface already works out, so no new
   texture, no second mapping UI, and the layers' own mapping, scale and noise controls place the bands. A
   layer that is not mixed into the colour is still worked out: UniformManager runs Layer 2 at no opacity and
   Layer 3 at a strength too small to see (grep `uFilmBy`).
5. **No compile switch.** Every number is a uniform, so keyframes, LFOs and audio drive Thickness and Variation.

## Consequences

- Off, it is free to run: path tracing's boot scene within 1%, the PT Lab scenes within noise. Startup is up
  about 0.2 s in path tracing and under 0.1 s in Direct. Varied by a layer: +1.3% over the same metal.
- The Fast and Legacy highlight models have no film.
- One film order only: past about 1000 nm the colours fade into each other, as they do in a real film.
