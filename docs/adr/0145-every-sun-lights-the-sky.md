# ADR-0145: Every Sun lights the sky; Horizon and Clouds are part of the Sky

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
