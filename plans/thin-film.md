# Thin Film (branch `thin-film`, not merged: the owner's call)

Built 2026-12-22, overnight. The interference colours of soap, oil on water and heated metal, on the
base reflection, in Direct and path tracing. Off by default, and at 0 the shading is as before.

- **Controls** (Shader panel, under Coat): **Thin Film** 0 to 1; **Thickness** 50 to 1200 nm, default 400;
  **IOR** 1 to 3, default 1.8. Help topic `mat.film`.
- **How.** The film only changes F0, the reflection's colour at the surface (`thinFilmF0`, `lighting/shared.ts`),
  once per surface. The lobe, its energy, the matte base and the Coat over it follow unchanged, so a white
  surface under a film still returns all its light (`test:pt-furnace`, two film rows: 0.998 and 0.996).
- **Model.** Belcour and Barla 2017 as glTF uses it, one order. Against the exact optics over the spectrum
  (`debug/scratch/film/airy*.py`, git-ignored): rms 0.004 per channel on a non-metal facing the camera, 0.025
  on a metal; 0.15 on a metal near the rim, where the renderer's own Fresnel approximation is off too.
- **One liberty.** The metal under a film reflects 60% of its colour, as steel or titanium does. Over the
  perfect mirror a white gradient makes, real optics gives no colour at all, and the slider looked dead.

| | Before | With the film's code, film at 0 |
|---|---|---|
| Path tracing, boot scene | 7.29 ms | 7.24 ms |
| bonetower, metallonian (PT Lab) | 15.9, 16.1 ms/spp | 15.7 and 16.1, 16.3 and 15.8 |
| Direct, boot scene | 1.78 ms | 1.79 ms |
| Startup, path tracing (n = 4) | 7.12 s | 7.27 s |
| Startup, Direct (n = 3, before the last simplification) | 2.96 s | 3.00 s |

Not done: the cost with the film on; the Fast and Legacy highlight models (no film there); an ADR, a help
picture and a What's New line, which wait for the merge.

**For the owner.** The film has one thickness everywhere, so the colours turn with the angle only. Letting the
gradient or the fractal's own pattern vary the thickness would give the swirling bands of an oil slick. Worth
adding?
