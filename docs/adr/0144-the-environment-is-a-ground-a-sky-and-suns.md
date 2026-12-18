# ADR-0144: The environment is a ground, a sky and suns that are lights

> **Update 2026-12-18, Stage G (partly superseded by ADR-0147):** the bake is on the GPU, with no
> worker CPU bake, no 256x128 bake and no 200 ms settle (decision 6). The importance map is built in
> a helper worker from the GPU's composite (decision 3). Shapes stay round in the lighting image,
> but the camera sees them crisp through a backdrop pass, and Direct mode now shows Sun lights too
> (decisions 3 and 5). The Moon has a Phase. The rest of this ADR stands.

> **Update 2026-12-18 (partly superseded by ADR-0145):** the rule that the first Sun of shape Sun
> alone lights the atmosphere is replaced: with the Sky on, every Sun light lights it, whatever its
> Shape (grep `skySuns`). ADR-0145 also adds Horizon, Clouds, the Sky toggle adding a Sun when
> there is none, and the synchronous frame's own bake. The rest of this ADR stands.

> **Update 2026-12-18 (Stage C, where the controls are; decision unchanged):** the Ground and the Sky
> moved out of the Scene tab into a square Environment slot, first in the light bar (owner's call;
> engine-gmt/topbar/EnvironmentSlot.tsx). Its popup opens on click, not hover, because it holds a
> gradient editor, a file dialog and the Sky Library. The light bar's "+" asks for Point, Sphere,
> Directional or Sun (one source for the patches: `lightTypePatch`). A Directional or Sun added
> there is aimed from the camera, upper left (`newLightPatch`). "Directional (Sun)" now reads
> "Directional".

**Status:** Accepted, 2026-12-18. The owner's design (`plans/sky-and-suns.md`). Supersedes the source
model of ADR-0142 (Sun & Sky as a fourth Source); ADR-0142's sky model, its data, the area-weighted
disc and the spline-aware importance map stand.

## Context

ADR-0142 baked one sky with the sun in it, placed by sliders, plus an extra light in Direct mode. The
owner's design: the environment is layers, and to a user a sun is a light. Suns get the whole light
UI, there can be several, and a sun can become a softbox or a strip for studio lighting.
Environment Light must not dim a light.

## Decision

1. **Three layers.**
   - **Ground**: `materials.envSource` (Solid, Gradient or Image), shaded as before.
   - **Sky**: `materials.skyEnabled` with Haze. Hosek-Wilkie covers the upper half (cover 1 above
     the environment's horizon), lit by the first visible Sun light of shape Sun at its height above
     that horizon. Ground albedo per channel is the ground's average colour below the horizon. No
     such sun, or one below the horizon, fades the sky to black by -6 deg.
   - **Suns**: `LightType` 'Sun' with `shape` (Sun, Moon, Softbox, Strip, Ring), `size`, `aspect`,
     `roll`, `softness`. Aimed exactly like Directional lights, always world-anchored.
2. **Overlay.** The worker bakes the Sky (`uEnvOverlay`, premultiplied, alpha = cover) and, in path
   tracing only, the suns (`uEnvSuns`, scaled to fit half floats), equirect images in the
   environment's frame. `env = (ground * (1 - cover) + sky) * Environment Light + suns`; camera rays
   scale all of it by Sky Visibility. Rough lookups blend to the average of the whole picture.
3. **Render modes.** Path tracing: suns leave the analytic light list and are sampled through the
   importance map, built on the CPU from the same picture the shader draws (an image ground is read
   once and cached at 1024x512). Direct: each Sun is a directional light whose angular size sets its
   shadow penumbra; no disc is drawn.
4. **Units.** The sun overhead in clear air gives irradiance 1, so a Sun's Power is on a Directional
   light's scale. With the Sky on, the first Sun takes the real sun's colour and extinction at its
   height, and the sky shares those units: a Sun of Power 1 under Environment Light 1 is the real
   balance of sun and sky (the sky is about 1/3 of ADR-0142's, whose 45 deg clear sun gave 2.5).
5. **Shapes** are baked energy-exact by supersampled area weighting. Sun has limb darkening; Moon is
   Lambert-lit from the first Sun (and dimmed by its phase in Direct mode); rectangles stand upright
   to the world's up.
6. **Speed.** A 256x128 bake runs at once on every change and a 1024x512 one after 200 ms without
   changes (MaterialController, grep `sunSkySettle`); the importance map is built only in path
   tracing.

## Consequences

- PT Lab vs Mitsuba: `sunsky-ball` -0.05%, new `sunlight-ball` (a Sun light where `sun-ball` has a
  Directional one) +0.11%; its noise is higher than the directional light's (relMSE 4e-5 vs 1e-5),
  as a sun sampled from the environment is.
- Sun & Sky's parameters (`sunElevation`, `sunAzimuth`, `skyGround`, `sunSize`) are deleted; they
  never shipped, so there is no migration.
- In path tracing a Sun light gives no volumetric scatter and its Cast Shadows box does nothing.
- Turning the environment rebakes the sky around the world-anchored suns.
- The full bake costs about 350 ms in path tracing (the importance map is most of it), once, 200 ms
  after a change; it can show as a short stall then.
- Stage C (the environment's own slot in the light bar, the "+" dropdown, Background & Sky moving
  into the light box) builds on this.
