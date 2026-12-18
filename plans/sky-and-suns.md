# Sky and suns in the light box

The owner's design, 2026-12-18 (this file is the working brief; the decisions are his unless
marked "mine"). Sun & Sky (8833b8f6, ADR-0142) has not shipped, so it is reshaped freely with
no migrations; `materials.envRotation` has shipped and needs one.

## Decisions

1. **The environment is three layers.**
   - **Ground**, always on: today's background sources, Solid / Gradient / Image.
   - **Sky**, a toggle: the physical atmosphere (Hosek-Wilkie) over the upper half, the Ground
     below the horizon (it replaces Sun & Sky's Ground brightness). Haze; later Clouds and Stars.
     Lit by the first Sun; no sun, or the sun below the horizon, gives twilight then night.
   - **Suns are lights** of a new type in the 8 light slots, with all the light UI (orb, popup,
     direction pad, drag-to-aim, keys, undo). A Sun has a **Shape**: Sun, Moon, Softbox, Strip,
     Ring (a sun can become a softbox or a strip: studio setups). Size, softness, colour,
     brightness. Path tracing bakes suns into the sky image; Direct mode lights each as a
     directional light whose size softens its shadow.
2. **One Rotation** for the whole environment, under the Ground section, with an **Align**
   button that turns the environment's up to the camera's up ("fractals don't have a down").
   Mine: everything turns with it, suns included (a turntable), so turning is a lookup rotation
   with no rebake; sun directions are stored in the environment's frame; suns have no
   camera anchor.
3. **The background gets its own slot in the light box, a square**, first in the bar. Its popup
   holds Ground and Sky; the Scene tab's Background & Sky section moves there.
4. **"+" asks what kind**: Point, Sphere, Directional, Sun. Dragging from "+" still drops a Point.
5. **Colours**: each sun has a colour (with the Sky on, white = the physical colour for its
   height); the Sky gets a tint; the Ground has its own colours.
6. **Responsive while adjusting.** Measured 2026-12-18: one Sun & Sky change cost the worker
   ~190 ms at 1024x512 (bake 66, half pack 10, importance map 111). Fix: the composite is baked
   in the environment's frame and turned at lookup (mat3); a rebake while interacting runs at
   256x128 (~15 ms) and at full size when the interaction settles; the importance map is built
   only in path tracing.

## Stages (each its own commit; lab `sunsky-ball` vs Mitsuba after every sky change)

- A. Rotation (vec3, + Align) replacing the spin; mat3 lookup; low-res bake while interacting;
  no importance map in Direct.
- B. Layers: Ground / Sky toggle; the Sun light type with shapes; the atmosphere follows sun 1.
- C. The square Environment slot and its popup; Background & Sky leaves the Scene tab; the "+"
  dropdown.
- D. Clouds. E. Stars, twilight and night. Colours ride along where they belong.
