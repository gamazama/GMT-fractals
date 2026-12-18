# ADR-0145: Every Sun lights the sky; Horizon and Clouds are part of the Sky

> **Update 2026-12-18, Stage G (ADR-0147; decisions 1-5 unchanged):** the clouds are baked on the
> GPU by their own small program, and the backdrop pass draws them crisp per pixel. That resolves the
> "Not done" consequence about soft clouds. Stars moved from env.ts into the backdrop pass
> (chunks/lighting/sky.ts `envStars`), and `uEnvCloudAlpha` is gone. A synchronous frame still bakes
> its own sky (decision 5), now on the GPU at once. The cost figures below are the CPU bake's; the
> GPU bake takes about 0.3 ms.

> **Update 2026-12-18, later (owner's calls; decisions 1-5 unchanged):**
> - **Night reads at normal exposure.** The night is navy at 0 EV, about 1/6 of a clear day's
>   zenith, with brighter stars. This replaces the 1e-2 floor in the note below. It comes in only
>   as twilight fades and is 0 while any Sun is above the line, so daytime stays bit-identical.
>   The constants are in sunSky.ts, `@assumption` tuned by eye.
> - **The Ground has a Lit switch** (`materials.groundLit`). When on, the Ground's colour is its
>   albedo, lit by the Suns (through the clouds) and the Sky. The bake computes one RGB value
>   (`uGroundLight`, E / pi on a surface facing the environment's up). The shader and the CPU
>   composite for the importance map both multiply the ground by it.

> **Update 2026-12-18 (Stage E and an owner's addition; decisions 1-5 unchanged):**
> - The handler is now `engine-gmt/features/sunsky/skyTurnOn.ts`, renamed from `skyAddsSun.ts`.
>   Turning the Sky on also sets Sky Visibility and Env. Light (renamed from "Environment Light")
>   to 1 where either is 0, in the same undo entry. Owner's call: a first-time Sky showed nothing.
> - A Sun below the Horizon line no longer fades to black by -6 deg. Its share of the sky follows
>   a twilight model down to -18 deg: blue overhead, the afterglow toward its azimuth, and Earth's
>   shadow under the Belt of Venus opposite it. The sky then reaches a night floor, about 1e-2 of a
>   45 deg day zenith rather than physical airglow, so it reads as navy at +4 to +6 EV.
> - Clouds keep direct sunlight to about 1.2 deg below the line, the geometric dip of a 1.5 km layer.
> - Stars (`materials.skyStars`) are drawn per pixel on the camera ray's backdrop only
>   (env.ts `envStars`), about one output pixel wide, never in lighting or reflections. They are
>   seen as far as the night factor (`uEnvNight`, from the bake), the Sky's coverage and the
>   clouds (`uEnvCloudAlpha`) allow.
> - The twilight colours and the star field are tuned by eye. Daytime bakes are bit-identical.

**Status:** Accepted, 2026-12-18. The owner's calls on my recommendations (`plans/sky-and-suns.md`,
D and D2). Supersedes ADR-0144's rule that the first Sun of shape Sun alone lights the atmosphere;
the rest of ADR-0144 stands.

## Context

Under ADR-0144 the Sky was lit by the first visible Sun whose Shape was Sun. Turning that light
into a Moon, Softbox, Strip or Ring, or having no Sun, gave a black upper half that also hid the
Ground. The owner asked what to do about the sky being black in every shape but Sun. He also asked
for a horizon height control, and Stage D added clouds.

## Decision

1. **The Sky toggle is the outdoors / studio switch.** With the Sky on, every visible Sun light
   lights the atmosphere, whatever its Shape. The sky is the sum of each one's Hosek-Wilkie sky
   at its own elevation, scaled by its colour x Power relative to the real sun at Power 1.
   Scattering is linear, so the sum is physical. One white Sun at Power 1 gives ADR-0144's sky
   bit for bit. Every Sun also gets the real sun's colour and extinction at its height. A Moon
   gives a dim blue moonlit sky. With the Sky off, the shapes are studio lights in their own colour
   over the Ground. One list for all of it: grep `skySuns`. The Moon's phase is still lit by the
   first Sun of shape Sun.
2. **Turning the Sky on with no Sun light adds one.** It sits 35 deg above the Horizon line, from
   the upper left of the view, in the same undo entry as the toggle. It happens only on a user's
   toggle in a panel, and never on load, undo, preset, share link or animation. Nothing is added
   when all 8 slots are used. The seam is generic: `store/userEditRegistry.ts`, run by
   AutoFeaturePanel inside the edit's interaction bracket. GMT registers
   `engine-gmt/features/sunsky/skyAddsSun.ts`. Features stay isolated: no setter reaches from
   materials into lighting.
3. **Horizon** (`materials.skyHorizon`, -30..+30 deg) moves the Sky's edge, keeping it level.
   Above it, elevations are remapped so the zenith stays overhead and the horizon band sits at the
   line. A sun's elevation counts from the line everywhere: the sky, `physicalSun`, the night fade
   and the clouds all go through one function (grep `aboveHorizon`). The Ground does not move.
   A raised line is a small circle, so it curves in a tilted camera.
4. **Clouds** are a thin layer 1.5 km up over a curved Earth, baked on the CPU with the sky into
   the overlay. Controls: Cover, Size, Density, Drift. They are lit by the same Suns as the sky
   and fade into the haze with distance. A Sun behind cloud loses its direct light in both modes
   (grep `cloudTransmittance`). The look is tuned by eye; nothing checks it against a reference.
5. **A synchronous frame bakes its own sky.** Video and image-sequence export and the bucket
   render call `MaterialController.flushEnvironment()` after the frame's state is applied: a full
   bake now, with no small bake and no 200 ms settle. The timed bakes are worker tasks that cannot
   run inside a synchronous frame, so before this an exported frame showed the previous frame's
   sky from the small bake. Measured with Drift and a Sun direction keyframed.

## Consequences

- The sky's bake cost grows with the number of Suns. Measured 2026-12-18, Clouds 0.7, full bake
  in path tracing: 333 / 379 / 606 ms for 1 / 2 / 4 Suns. The bake is small while dragging and full
  after 200 ms still.
- An exported frame whose sky inputs change pays a full bake, about 0.4 s in path tracing.
- The clouds are baked at 1024 x 512, so in the backdrop they are soft. Crisp clouds would need
  the backdrop to draw them per pixel on the GPU, with the bake kept for lighting. Not done.
- PT Lab after the change: sunsky-ball -0.05%, sunlight-ball +0.14%, grey-ball +0.04%,
  furnace-matte -0.01% vs Mitsuba.
