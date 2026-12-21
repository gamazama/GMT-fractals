# ADR-0154: A light's Size is its shadow's softness

**Status:** Accepted, 2026-12-21. The owner, after ADR-0153: "its looks like the shadows's hardness
setting is no longer connected to anything ... size controls the hardness now so its no longer
relevant", and "i think it should be removed, we can migrate using light size". His answer to the
four recommendations was "yes with all four":

1. **Each save keeps the look of the mode it was saved in.**
2. **Directional lights get a Size too**: an angle, as a Sun has.
3. **Size 0 means crisp shadows in both modes**; Shadow Jitter then does something in Direct only.
4. **The default scene and new lights get the Size that Hardness 16 gives**, ball hidden, so Direct
   looks the same. He knew path tracing then gets soft shadows there.

## Context

ADR-0153 gave every Point a Size: a sized light is an area light in path tracing, and Direct takes
its penumbra from it (tan = radius / distance, capped at 0.5, as a Sun's from its angle). The global
**Hardness** (`lighting.shadowSoftness`, uniform `uShadowSoftness`, share id 'ss') was left driving
only what had no size: Direct's Size-0 Points and every Directional light, and Shadow Jitter's cone
in path tracing. A Size-0 light was then soft in Direct (k 16 by default) and crisp in path tracing,
so the two modes disagreed for every default light, and one slider set the softness of every light
at once, unlike anything a real light does.

## Decision

1. **The Hardness is deleted.** Param, uniform and slider go; an old share link's 'ss' still decodes
   (`retiredParams`) for the migration.
2. **Size 0 is crisp in both modes.** Direct marches a Size-0 light with k = 2000
   (`CRISP_SHADOW_K` in `features/lighting/lightSize.ts`, written as a literal in `pbr.ts`: the old
   slider's top, and the k Direct's Jitter marches with). The path tracer's Shadow Jitter cone is
   deleted (`jitterCone`, ADR-0153 Decision 2): Size 0 is the delta light, a Size is an area light.
   Shadow Jitter is Direct mode's: it jitters a sized light's shadow ray within its size instead of
   the analytic penumbra. The Shadows popup hides its button in path tracing.
3. **A Directional light has a Size**: its angular diameter in degrees, the Sun's `size` field and
   the Sun's slider form (log, 0.05 to 120 degrees) with an exact 0 at the left. UniformManager packs
   tan(half angle) in `uLightRadius` (`directionalTanHalf`), which Direct already read for a Sun. In
   path tracing the cone sampler takes it: the cone of directions, uniform in solid angle, shading and
   shadow aimed at the sample. No ray ever hits a directional light, so light sampling is its only
   estimator and needs no MIS: its radiance (irradiance over the cone's solid angle) cancels against
   the pdf, and the contribution is the directional term along the sample. A light that becomes a Sun
   from a Directional light (or with Size 0) takes the shape's size.
4. **One conversion** (`lightSize.ts`, `convertPresetHardness`): a Point's radius = 2·d / Hardness,
   d its distance to the point the camera orbits (camera at sceneOffset high + low plus cameraPos,
   turned by cameraRot, targetDistance ahead; a camera-attached light measured in camera space), so
   Direct's k = 2·d / radius equals the old Hardness there; held to 0.5·d (Direct's cap: no Hardness
   below 4 can be matched); 0 below 0.001. Its ball is hidden. A Directional light: tan(half angle)
   = 2 / Hardness; 0 below 0.05 degrees. A light with a Size keeps it, one that casts no shadow keeps
   Size 0. A Directional light's `size` did nothing before (one that had been a Sun kept its Sun's),
   so it is rewritten either way.
5. **Which saves convert** (the owner's call 1), migration v14: Direct, and path traced with Shadow
   Jitter on, convert; path traced with Jitter off keeps Size 0 (its crisp path-traced shadows stay;
   Direct turns crisp for it); shadows off keeps Size 0. The mode is read as v9 reads it (a version-5
   save's top-level renderMode included). The pre-feature formats (a top-level `shadows` block,
   versions 1 to 4) loaded at the default Hardness 16, their own `shadows.softness` never read: they
   convert at 16 by the same cases. Idempotent by key: `shadowSoftness` (or `shadows.softness`) is
   deleted once converted; a scene saved since names neither. Keyframes, LFOs and modulation on the
   Hardness are dropped with a notice (`HARDNESS_KEYS_NOTICE`): there were none in the owner's saves.
6. **The repo's presets were converted once, in source** (debug/scratch/hardness/rewrite-presets.mts,
   git-ignored): the 43 formula presets that set a Hardness, and the five Julia3D presets that list a
   Directional light and left the Hardness at 16. AmazingSurface lists no lights and set Hardness 12:
   the default rig is written into it, converted. Modular (Hardness 16, no lights) keeps the default
   rig. The default rig (`DEFAULT_LIGHTS`) has the Sizes Hardness 16 gives a camera orbiting the
   origin from 3.5 away, as the seven lightless Box Fold presets do. The boot scene's two shadow
   lights: radius 0.121 and 0.120.
7. **New lights** (the light bar's "+" menu, the drag that places one, the light panel's Add): the
   Size Hardness 16 gives at their distance to the live orbit point (`newLightSizePatch`), ball
   hidden; a dragged-in Point's follows where it lands; a Directional light 14.25 degrees. Sun & Sky
   (replace) adds only a Sun.

## Consequences

- **The owner's saves** (H:/GMT/GMT-saves: every .gmf, .json and PNG scene through the load chain,
  1166 GMT scenes; debug/scratch/hardness/census3.mts, git-ignored):
  - **Direct, 809 scenes**: 765 change. 1190 Points get a Size (133 of them camera-attached), 288
    Directional lights an angle; 53 Points keep Size 0 (Hardness near 2000: the radius came out under
    0.001) and 59 already had a Size. **9 scenes have a Hardness below 4** (0.25 to 2: Bristorbrot
    and MandelTerrain saves): their 8 Points stop at half their distance, softer than Direct can draw.
  - **Path traced with Jitter on, 17 scenes**: 16 change, 10 Points and 8 Directional lights.
  - **Path traced with Jitter off, 166 scenes** (14 of them version-5 saves whose mode is the top-level
    renderMode): nothing changes; their 239 Size-0 Points and 42 Directional lights are now crisp in
    Direct too.
  - **Shadows off, 69 scenes**: nothing changes.
  - **The pre-feature formats, 105 scenes**: 100 loaded in Direct at the default 16 and change (127
    Points); 5 saved path traced keep Size 0.
  - No scene animates the Hardness, so no notice is raised in practice.
- **Direct looks as it did at the point the camera orbits**, and differs away from it as a real light
  does: softer nearer the light, crisper beyond (the Hardness was one k everywhere).
- **Path tracing of a converted scene gets soft shadows** (the owner's call 4): the default scene, new
  lights, every Direct save opened path traced. Its brightness does not move with it (boot scene
  below): a sphere light and its Size-0 self light the same, only the shadows' edges differ.
- **Size 0 is crisp in Direct now**: a scene saved since ADR-0153 with Size-0 lights in Direct, or a
  path-traced Jitter-off save opened in Direct, loses the default softness it had.
- **Shadow Jitter in path tracing is gone**: its button hides there; the 17 Jitter-on saves get Sizes
  instead, real area lights where the cone used to aim the shadow ray only.
- **MB3D imports** bring no Hardness: their lights stay Size 0, crisp where they were soft at 16 (an
  MB3D light's own flag is "hard shadow"): the owner agreed to keep them crisp. The Formula Workshop's key light, GMT's
  own for a Fragmentarium import, takes a new Directional light's Size, soft as it was.
- A Point turned into a Directional light keeps no Size from its radius (Size 0); a Directional light
  turned into a Sun takes the shape's size unless it was a Sun before.

## Measured (2026-12-21, ANGLE D3D11, RTX 5070 Ti, against 6e6964b0)

- **Cold compile**, the boot scene's programs, a fresh Chrome per compile, paired, n = 6 (the final
  code): default path tracing 7.46 → 7.36 s (−0.10, sem 0.04); path tracing with Physical Fog
  9.44 → 9.42 s (−0.01, sem 0.08); Direct 3.06 → 3.08 s (+0.02, sem 0.02).
- **GPU** ms per draw, the boot scene as each build boots it (1280 x 720, timer queries, each build's
  own program and uniforms, n = 6): **Direct 1.76 → 1.78** (+1.3%, sd 0.02-0.03), the shadow march
  the same, its k now from each light's size: HEAD's program with the new uniforms 1.79. **Path
  tracing 7.30 → 7.35** (+0.8%, n = 4): the two shadow lights are now sphere lights (radius 0.121, 0.120;
  the 8.10 ms the owner was quoted was one light of radius 0.3); the new program with HEAD's
  uniforms 7.24, pixel-identical to HEAD (max 0/255): Size 0 is exactly the delta light it was.
- **Look** (640 x 640, path tracing 256 spp, Direct 32, scene-linear mean, HEAD → this;
  debug/scratch/hardness/look/, git-ignored): boot scene 0.10983 → 0.10985 path traced, 0.08552 →
  0.08614 Direct; a Direct save at Hardness 16 0.23166 → 0.23201 and 0.23096 → 0.23108; one at
  Hardness 2 (radius held at half its distance) 0.13883 → 0.13880 and 0.12912 → 0.13430 (+4.0%: the
  cap); a Directional light at Hardness 24 (9.51 degrees) 0.03387 → 0.03402 and 0.02820 → 0.02897; a
  path-traced Jitter-off save 0.07250 → 0.07256 path traced, 0.05640 → 0.06465 Direct (+14.6%: crisp
  now, as its path-traced shadows); a path-traced Jitter-on save 0.11544 → 0.11701 and 0.14221 →
  0.14202. The boot scene path traced with its lights at Size 0 in this build: 0.10988; with shadows
  off, sized 0.22609 and Size 0 0.22661: the Sizes move the shadows' edges, not the light.
- **Furnace** (`test:pt-furnace`): every row as before (the sized light against its Size-0 self
  1.000, the rest 0.996 to 0.998).
- **PT Lab against Mitsuba** (this build): sphere-light-matte −0.06%, sphere-light-glossy +0.89% (as
  ADR-0153: −0.06%, +0.90%), sun-ball +0.14%, sunlight-ball +0.18%, the fog scenes' ball +0.04 to
  +0.07% and sky −0.11 to +0.34%.
- **PT Lab heroes**, ms/spp, HEAD then this: bonetower 15.9, 16.1 → 15.9, 17.4; metallonian 16.3,
  16.3 → 16.4, 17.4; kleinsideoutside 34.1, 34.4 → 36.2, 37.2. Means unchanged (0.3187, 0.1345,
  0.3003). The HEAD runs are from earlier the same evening; alternated in shader-bench on bonetower's
  program (n = 4) the two are 26.97 and 27.12 ms/draw (+0.6%), so the drift is the machine's.

## A Size-0 light's cone starts at `float(uOpaqueZero)`

The first build (6b6cb0cb) deleted Shadow Jitter's branch from `neeLightSetup` and ran bonetower at
21.8 and 22.1 ms/spp and metallonian at 22.9 and 23.5, **about 40% slower with the same picture**; klein
and the boot scene did not move. Replayed on bonetower (ms/draw, HEAD 27.0):

| `neeLightSetup` / NEE variant | ms/draw |
|---|---|
| the first build, `coneExtent = 0.0` | 38.2 |
| older `lDir` / `distToLight` / `sampleDist` forms, or no Directional branch | 37.9-38.3 |
| one cone formula for every light (K, L) | 38.3-38.4 |
| the light's kind, distance and pdf worked out again after the march, not carried | 38.5-38.7 |
| that, and the sky ray built only when its march starts | 27.3 |
| the jitter branch put back, or any branch on a uniform there | 27.2-27.3 |
| **`coneExtent = float(uOpaqueZero)`** (built) | 27.1-27.5 |

The DXBC of a slow and a fast program is the same but for the branch and how registers are packed (113
temps in each), so the difference is made in NVIDIA's driver. We don't know its rule: it is not simply
how much is carried across the march (ADR-0150's reading), since carrying less did not fix it alone.
The opaque zero was picked as the smallest change that keeps the old speed. It is a property of this
driver and these programs, so **rerun the PT Lab heroes after any edit to NEE**: the boot scene does not
show it.

Rejected:

- **Keeping Hardness for Size-0 lights in Direct**: the two modes keep disagreeing on every default
  light, and the slider keeps setting every light's softness at once.
- **Converting at the light's distance to the camera, or to the scene's centre**: the orbit point is
  what the camera looks at, where a save's look was judged.
- **Converting path-traced Jitter-off saves too**: their shadows were crisp; a Size would soften them
  in the mode they were made in.
