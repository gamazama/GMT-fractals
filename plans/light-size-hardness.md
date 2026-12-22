# A light's Size is its shadow's softness: the Hardness goes (ADR-0154)

Status: **built, 2026-12-21, not pushed.** 6b6cb0cb (the feature, migration v14), df12d7bd (48 presets'
Hardness written into their lights' Sizes), and the commit that adds ADR-0154 (the slowdown's fix).
Measurements and what was tried are in ADR-0154. The help pass at the end of this file is next.

## The owner's calls ("yes with all four", 2026-12-21)

1. Each save keeps the look of the mode it was saved in. Direct saves, and path-traced saves with Shadow
   Jitter on, get each light's Size from the Hardness; path-traced saves with Jitter off, and
   shadows-off scenes, keep Size 0.
2. Directional lights get a Size (an angle, like a Sun's).
3. Size 0 is crisp in both modes; Jitter is Direct only.
4. The default scene and new lights get the Size Hardness 16 gave, ball hidden.

He also asked why Direct would get slower with Size in place of Hardness. It doesn't: boot 1.76 →
1.78 ms, and HEAD's program given the new lights takes 1.79.

## What was built

- `engine-gmt/features/lighting/lightSize.ts` (new) holds the one conversion. A Point's radius is
  2·d/Hardness, where d is the distance to the orbit point, held at 0.5·d and set to 0 below 0.001.
  A Directional's size is 2·atan(2/Hardness) in degrees, set to 0 below 0.05°. Camera-attached lights
  are measured in camera space. The Size-0 shadow constant is `CRISP_SHADOW_K` = 2000.
- Migration v14 (`app-gmt/migrations.ts`) runs only when `shadowSoftness` is present, then deletes the
  key. Keyframes, LFOs and rules on it are dropped with a notice (`app-gmt/legacyNotice.ts`). `'ss'`
  stays decodable through `retiredParams`.
- **Shaders.**
  - `pbr.ts`: a Size-0 light uses k = 2000.
  - `pathtracer.ts`: `jitterCone` is gone, and a sized Directional is a cone of directions (grep
    `tanHalf`).
  - `UniformManager` packs tan(half angle) for a Directional's Size.
- **UI.**
  - A Directional Size slider in degrees.
  - Jitter is hidden while path tracing.
  - New lights take the default Size (`newLightSizePatch` and `liveOrbitFrame` in `lightMenuUtils.ts`).
- Tutorial lesson 4's Hardness steps became Size steps (only that swap; see "Next" below).

His saves (1166 GMT scenes): 765 Direct scenes change (1190 Points, 288 Directionals get a Size), 16 of
17 path-traced Jitter-on scenes change, 166 Jitter-off and 69 shadows-off are unchanged. No save keys
the Hardness, so the notice never fires on his saves.

## The slowdown, closed

The first build ran bonetower and metallonian about 40% slower in path tracing. `coneExtent` in
`neeLightSetup` now starts at `float(uOpaqueZero)` instead of `0.0`, and the old speed is back (the
candidate this file named, a cone for every light, did not help). ADR-0154 has the table.

## Not verified

- Tried by hand 2026-12-22: dragging a new light in, tutorial lessons 3 and 4, the Hardness notice, the phone view.
- MB3D imports come in crisp (they were soft at 16; MB3D's own flag is "hard shadow"): the owner agreed, 2026-12-21.
- The 9 Direct saves with a Hardness below 4 come out brighter in Direct: the radius stops at half the
  light's distance (`lowH-sidebyside.png`: +4%).
- Look PNGs, before left and after right: `debug/scratch/hardness/look/*-sidebyside.png` (git-ignored).

## Help pass and tutorials 3 & 4 (the owner asked, 2026-12-21): done 2026-12-22

The owner's request: "lets do a runthrough pass of the path-tracing and direct render and
lighting/shadows help files and update it to be more clear and concise and accurate. lets also use
screenshots for explanations", and "tut 3 & 4".

1. **Rewrite about 20 help topics against the code.**
   - `data/help/topics/rendering.ts`: render.engine, pt.global, render.reflections,
     render.volumetric (Physical Fog), Color Haze, mat.ao, mat.glow.
   - `lighting.ts`: every topic, including shadows and Light Size.
   - `scene.ts`: scene.background, and scene.fog (Distance Fog).
2. **Merge the duplicate topic ids:** dof.settings, export.video, lfo.system.
3. **Teach `components/HelpBrowser.tsx` images.** `![caption](help/...)` becomes a captioned, lazy
   image at most the content width (about 470 px in the default window).
4. **Capture GPU screenshots** into `public/help/...`: about 480 px wide, about 50 KB each, under 2 MB
   in all. Cover Direct vs PT, Size 0 vs a large Size, Physical Fog off and on, Color Haze, AO off and
   on in Direct, the light types, and a few panel crops.
5. **Tutorial lesson 3** (`lessons.ts`, The Light Studio): introduce Size in the light popup step
   (`l3-popup` lists only power, colour, range and shadows).
6. **Tutorial lesson 4:** rebuild it around Size (0 crisp, larger soft), then Shadow Steps, then Jitter
   as Direct's accumulated soft shadows. Drop the old "area light shadows / Viewport Quality" flow.
7. Play both lessons through in the app, and screenshot every rewritten help page for the owner.
