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
   Built (87d9a48e). Mine, revised 2026-12-18: suns are **world-anchored** like every light
   (they stay where you put them; the Rotation turns the ground and the sky, and the sky is
   rebaked around the sun). Small bakes cost ~15 ms, so the turntable's no-rebake win is not
   needed, and suns keep the directional lights' positioning exactly. No camera anchor for suns.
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

## Stage B design (mine, from the decisions above)

- **Ground** = `materials.envSource` Solid / Gradient / Image, rendered by the shader exactly as
  today (an HDRI stays sharp). The Sun & Sky option (-1) leaves Source; its params
  `sunElevation`, `sunAzimuth`, `skyGround`, `sunSize` are deleted (unshipped). `skyTurbidity`
  stays (Haze). New `materials.skyEnabled` (Sky, default off).
- **Overlay texture** (`uEnvOverlay`, half-float RGBA equirect in the environment's frame,
  mipmapped like the sky image), present when the Sky is on or a Sun light is visible:
  `rgb` = sky radiance (premultiplied), `a` = how much it covers the ground (1 above the horizon
  with the Sky on, 0 below; 0 everywhere with the Sky off). A second channel set carries the suns
  (separate texture or packed: builder's choice) because suns must NOT scale with Environment
  Light: env = (ground·(1-a) + sky)·uEnvStrength + suns at every lighting/reflection call site;
  the camera-ray backdrop scales the whole of it by Sky Visibility (suns included).
- **Sun light type** (`LightType` 'Sun'): direction from `rotation` exactly as Directional
  (world space; the pad and drag-to-aim unchanged; `fixed` forced false and its button hidden).
  New light fields: `shape` 'Sun' | 'Moon' | 'Softbox' | 'Strip' | 'Ring'; `size` (deg, the main
  angular size: disc diameter, rectangle height, ring outer diameter); `aspect` (rectangle
  width/height, ring thickness fraction); `roll` (deg, rectangle/ring turn about its axis);
  `softness` (edge falloff, existing field). Defaults: Sun 0.5358 deg disc with limb
  darkening (as the Hosek sun); Moon 0.52 deg, cool white, dim (0.05 of a sun), phase lit from
  the first Sun; Softbox 25 x 35 deg; Strip 8 x 45 deg; Ring 30 deg, 0.2 thickness. Intensity
  and colour as a directional light's (same scale); with the Sky on, the FIRST visible Sun lights
  the atmosphere and its colour and intensity are further multiplied by the physical sun's colour
  (normalised) and its extinction at its height (white = physical).
- **Path tracer**: Sun lights are left out of the analytic light list and live in the overlay
  (importance-sampled through the env CDF, built on the CPU from ground + overlay at the same
  composite the shader forms). **Direct**: each Sun is a directional light (as Sun & Sky's sun is
  today, UniformManager grep SUN & SKY), and the overlay leaves its emitter out (no double count),
  as Direct's sky does today ("no disc").
- **Atmosphere** lit by the first visible Sun at its elevation above the environment's horizon
  (elevation from `M * sunWorld`); Hosek ground albedo per channel = the ground layer's average
  colour below the horizon. No sun, or the sun below the horizon: the sky fades to black by -6 deg
  (Stage E adds twilight and stars).
- **Speed**: the overlay bakes small on every change and full after 200 ms still (as Stage A,
  grep sunSkySettle); ground pixels for the CPU composite are read once per image and cached at
  1024x512.

## Stages (each its own commit; lab `sunsky-ball` vs Mitsuba after every sky change)

- A. DONE (87d9a48e, e01e13e5). Rotation (vec3, + Align) replacing the spin; mat3 lookup; low-res bake while interacting;
  no importance map in Direct.
- B. Layers: Ground / Sky toggle; the Sun light type with shapes; the atmosphere follows sun 1.
  DONE 2026-12-18 by a builder: a248d482 .. df799c6a, ADR-0144. Lab: sunsky-ball -0.05%,
  sunlight-ball +0.11%, furnace exact. Departures: only a Sun of shape Sun lights the atmosphere;
  units = the sun overhead gives irradiance 1 (sky ~1/3 of stage A's); in PT a Sun gives no
  volumetric scatter and ignores Cast Shadows; the full bake is ~350 ms in PT (a short stall 200 ms
  after a change). Open for the owner: the type menu still reads "Directional (Sun)" beside "Sun".
- C. The square Environment slot and its popup; Background & Sky leaves the Scene tab; the "+"
  dropdown. DONE 2026-12-18 by a builder: 24275388 .. bcdaa5d1. Mine: the popup opens on click,
  not hover (gradient editor, file dialog, Sky Library); a Directional or Sun from "+" is aimed
  from the camera, upper left; "Directional (Sun)" reads "Directional" (his open call answered by
  default). On a phone (landscape) the bar's gap drops to gap-4 to fit, and the controls now touch.
- D. Clouds, plus a Horizon control under Sky (the owner's idea, 2026-12-18: the line where the sky
  meets the ground, -30..+30 deg, level; the sky's horizon band, the sun's setting and the clouds
  follow it; the Ground does not move). DONE (fbfdaa5e .. f1ffe0f1); D2 below DONE
  (3e634219 .. ff05242b) with the export fix (an exported frame bakes its own sky, full size).
  ADR-0145.
- D2. The owner's calls, 2026-12-18 (my recommendations, agreed):
  - **Every Sun light lights the sky, whatever its shape**: the Sky toggle is the outdoors/studio
    switch. With the Sky on, each Sun scatters in the atmosphere (the sky is the sum, which is
    physical) and is reddened at its height (white = physical); a Moon gives a dim blue moonlit
    sky. With the Sky off the shapes are studio lights in their own colour. The clouds follow
    the same suns.
  - **Turning the Sky on with no Sun light adds one**: afternoon height, upper left of the view,
    one undo step with the toggle; only on a user's toggle (never on load, undo, preset or
    animation); not when all 8 slots are used.
- E. Next after D2: twilight, then night with stars, so no sun above the horizon is never a black
  sky. Colours ride along where they belong. DONE 2026-12-18 by a builder (42fff5ab .. c17f06a9;
  ADR-0145 update): twilight to -18 deg, a night floor, per-pixel stars on the backdrop. With it,
  the owner's addition: turning the Sky on sets Sky Visibility and Env. Light to 1 where 0
  (skyTurnOn.ts), and "Environment Light" reads "Env. Light". E2 (owner's calls; 18a561fa .. e5899da0):
  night reads at 0 EV (navy, ~190 stars at Stars 1); the Ground gets a Lit switch (colour = albedo x
  E/pi). Lit stays physical (owner, 2026-12-18: "it feels right").
- F. The environment controls overhaul (owner's design, 2026-12-18), building:
  - **Strength** (default 1) lights the scene and is what you see; **Visible** (default 1) is a
    multiplier of it for the backdrop (Strength x Visible). His rule: at Strength 0, Visible stays
    independent (backdrop = Visible), so a background that does not light the fractal survives.
    Both first in the Environment popup. Off = a black Solid ground.
  - Old files: migration v11, exact in all three cases (E>0: S=E, V=B/E; E=0,B>0: S=0, V=B;
    both 0: black Solid, S=1, V=1); built-in data rewritten to the new keys. A user-loaded old
    scene shows a subtle notice linking to a frozen GMT 0.9.8 (LEGACY_APP_URL); publishing that
    deployment (a branch push) still needs his word.
  - Supersedes ADR-0098's independent Sky Visibility: a new ADR when it lands.
  - The popups are flush (0 px) like the dock (84bd9823).
- G. The sky on the GPU in shaders of its own (lighting bake + a camera backdrop pass the main
  shader samples; the main shader must not grow), the importance map off the render thread,
  crisp clouds / Sun / Moon in camera, the Sun flattened near the line, the Moon textured
  (NASA CGI Moon Kit, public/textures/moon) with a Phase option (Auto from the Sun, or manual).
  Owner's calls 2026-12-18. DONE 2026-12-18 by a builder (d91b0e6c .. de7be5e8), plus my crescent
  fix (f5a0375a); ADR-0147. Three programs (bake, clouds, backdrop), not two. Main shader cold
  compile: Direct 3.83 -> 3.36 s, PT 18.8 -> 18.6 s. Drags hold 60 fps; ms/spp unchanged. Open:
  black background for ~0.9 s at boot while the backdrop compiles; phones and Firefox unchecked.
- H. Direct mode matched to the path tracer for the environment (owner, 2026-12-18): measure
  Direct vs PT on lab scenes, sky only / sun only / both, then fix. First suspect, read in
  shading.ts: Direct's ambient is `GetEnvMap(n, 1.0)`, a near-global average, not the
  cosine-weighted irradiance around the normal, so a sphere's top and underside get the same
  sky light; the fix would be irradiance from the bake (e.g. 9 spherical-harmonic coefficients).
  After G (same files). DONE 2026-12-18: measured (debug/scratch/stage-h/), then built
  (25eb2a7d .. 664464a8), ADR-0148. The real gap was a hidden x0.33 on Direct's environment light;
  old files keep the brightness of the mode they were made in (v11's k), Direct presets rescaled;
  AO physical, no option (owner); Stochastic AO bias fixed; SH9 ambient. Both: grey 0.52 -> 0.95,
  Mandelbulb 0.31 -> 0.71. Open: kD on the matte base, the specular LOD (~2 mips too sharp) and an
  unblurred Gradient, a Softbox lit as a point, fractal interreflection.
- H2. Three of H's four open items closed, overnight 2026-12-19 by a builder (a091020f .. 4deacbe7,
  my fix 0f7a46a1; ADR-0148 update): Cook-Torrance takes the path tracer's material split (boot
  material 0.87 -> 1.00 of PT), the GGX-matched specular mip, the Gradient ground blurred by
  roughness, and a large Sun's highlight from a bake of it under roughness 0.2. Direct compile +0.09 s
  over the four, ms/frame flat. Open: a rough Softbox (0.77-1.04 of PT at 0.4), a large Sun past the
  terminator, fractal interreflection; the 14 presets with Reflectivity above 1 wait on the owner
  (OWNER-CALLS).
- Later: **fold Directional into Sun** as Shape "None" (invisible, sizeless, may follow the
  camera), old scenes loading as that, once a Sun has volumetric scatter and the Cast Shadows
  switch in path tracing. Until then Directional stays: it follows the camera, moves for free
  (no sky rebake), scatters in fog, and is invisible; 15 built-in presets use it.
