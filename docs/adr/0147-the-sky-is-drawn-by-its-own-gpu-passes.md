# ADR-0147: The sky is drawn by its own GPU passes, outside the main shader

> **Update 2026-12-18, later (ADR-0148; decision unchanged):** a fourth program,
> `ENV_IRRADIANCE_FRAG`, projects the environment onto SH9 coefficients for Direct's ambient. It is
> built the same way: compiled once in the background, about 0.9 s, and never on a slider.

Status: Accepted (2026-12-18)

## Context

Stage G of `plans/sky-and-suns.md`. The environment's sky was baked on the CPU (ADR-0144 decision 6,
ADR-0145 decision 4). That had three costs:

- a full bake took 0.3 to 0.6 s in path tracing, so dragging a Sun or Clouds stuttered;
- its 1024 x 512 picture made the clouds, the stars and a Sun's disc soft in camera;
- Direct mode drew no Sun disc at all.

The owner asked for the speed pass and crisp clouds together, a better Sun and Moon in camera and a
Moon phase option. He also said: "i'd rather not increase the compile time, any way to do the sky
separate from the main shader?"

## Decision

1. **The sky has three programs of its own.** They live in `engine-gmt/engine/EnvironmentPasses.ts`,
   with their GLSL in `chunks/envPasses.ts`.
   - **Bake** renders the 1024 x 512 lighting image: the Sky and clouds overlay, plus the Sun lights
     for path tracing. It also runs the small passes around it: ambient, totals, stats, and the
     importance map's composite. It runs at once on every change. The small bake and the 200 ms
     settle are gone.
   - **Clouds** renders the cloud field's samples and each Sun's dimming by the clouds.
   - **Backdrop** renders the environment along each output pixel's ray at full detail: Ground,
     Sky, clouds, stars and the Sun lights' crisp shapes. It draws the frame plus a margin, or one
     bucket plus a margin in a bucket render.

   Each program compiles once, in the background, at its first use and never on a slider. An export
   or a bucket render compiles them at once if they are not ready.
2. **The main shader looks the backdrop up and does not draw the sky.**
   - The lookup (`main.ts` `backdropAt`) reads the texel at the ray's own output pixel, including
     its sub-pixel jitter and lens offset.
   - A ray past the margin reads the clamped edge texel. The margin covers a lens swing of up to
     256 px.
   - The sky model and the stars left the main shader.
   - Lighting and reflections still read the 1024 x 512 lighting image.
3. **The importance map is built off the render thread.** A helper worker (`envCdfWorker.ts`) builds
   it from the GPU composite's readback. The previous map keeps sampling until the new one lands,
   about 150 ms after a change. `flushEnvironment()` builds it synchronously for a frame that cannot
   wait.
4. **In camera, shapes are crisp; in the lighting image they stay round.**
   - The Sun is a limb-darkened disc that refraction flattens near the Horizon line (Bennett's
     formula, `refractionSquash`).
   - The Moon carries NASA's CGI Moon Kit map (`public/textures/moon`, credited in the About panel).
     Its disc uses Lommel-Seeliger shading in camera, with 1% earthshine on the dark part. Near the
     limb that shading's mu is floored at a footprint, so a crescent's horns do not alias into
     specks.
   - Softbox, Strip and Ring are softened only by their Edge Softness.
   - Sun lights now show in the backdrop in Direct mode too.
5. **The Moon has a Phase.**
   - `phaseAuto`, on by default, lights it from the first Sun of shape Sun, as before.
   - With `phaseAuto` off, `phase` runs from 0 to 1: 0 new, 0.25 first quarter lit on the right,
     0.5 full.
   - Its light follows Lambert's phase law, so a full Moon gives its Power.
   - Phase is not keyframable, like Size and Roll: light shape fields have no binder.
6. **Compile time is watched like speed.** The PT Lab records the main shader's cold compile (Direct
   and path tracing, the boot scene) beside ms/spp in `debug/pt-lab/history.jsonl`. Every rendering
   stage reports both against the previous run (the owner's rule, 2026-12-18).

## Consequences

- **The main shader compiled no slower, and Direct got faster.**
  - Headless, four interleaved pairs against a pre-Stage-G build: Direct went from 3.83 to 3.36 s,
    and path tracing from 18.8 to 18.6 s (within its noise of about 1.5 s).
  - The lab's own rows read Direct 3.7 to 3.1 s and path tracing 25.0 to 21.1 s, but the row before
    Stage G was taken with the GPU busy.
  - The new programs compile in the background: bake 1.5 s, clouds 0.1 to 0.7 s, backdrop 0.9 s.
- **The sky costs almost nothing per frame.**
  - At 1280 x 720 the bake takes 0.3 ms p50 on the GPU, and the bake and backdrop together about
    0.3 ms per frame.
  - Dragging a Sun or Clouds now holds 60 fps in both modes. Before, a path-traced Sun drag had a
    p95 frame gap of 25.4 ms and a Clouds drag 58 ms.
  - Path-tracing ms/spp is unchanged against the last clean run: bonetower 16.07 (was 15.99),
    metallonian 16.08 (was 16.46).
- **The GPU bake matches the CPU bake it replaced.** Across 14 states the mean difference is at most
  0.02% of the mean, and the Sun's energy ratio is 0.9996.
- **PT Lab vs Mitsuba:** sunsky-ball +0.01%, sunlight-ball +0.19%, grey-ball +0.10%, furnace +0.00%.
  The CPU bake is deleted, so Mitsuba now gets the GPU's environment (`proxy.captureEnvironment`).
- Keyframed Drift and Sun exports match each frame exported alone, pixel for pixel.
- The background is black for about 0.9 s at boot while the backdrop program compiles.
- A Sun on the horizon still fades rather than being cut by the ground.
- Not verified: phones, devices without float render targets, Firefox, and the importance map's
  nested worker in a production build (the build passes but was not run).

## Update 2026-12-19 (a dragged Sun gave no light in path tracing; the owner's call)

Point 3 had a cost nobody saw. While a Sun light moves, every bake's stats are superseded before
they land, so the importance map stays the one from before the drag and aims at where the Sun was. A
Sun is a few texels of the map, so path tracing showed almost none of its light until the drag
stopped.

Now, while the live map was not built from the visible Sun lights as they are
(`MaterialController.sunsLagging`, grep `SUNS WHILE THE MAP LAGS`), path tracing lights the Suns as
Direct mode does, as directional lights (`UniformManager`, `sunIrradiance`), and they leave the
environment (`uEnvSunsOn` 0) until the map catches up.

- No shader change: the Direct and path-tracing programs are byte-identical.
- An approximation while it lasts: hard shadows, a Softbox lights from one direction, and the Sun's
  disc leaves the view. A still Sun lit this way gives 1.007 of the environment Sun's mean.
- A still render, an export or a bucket render samples the map as before (`flushEnvironment` builds
  it first).
- Rejected: a cone round the Sun in the path tracer's sky sampling. Unbiased and free to compile,
  but every form of it tried made bonetower render ~35% slower in the PT Lab (15.5 to 21 ms/spp),
  even with the cone off. The owner chose the directional lights over building the importance map
  on the GPU, the bigger job.
