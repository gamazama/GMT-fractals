# A light's Size is its shadow's softness: the Hardness goes (ADR-0154)

Status at handover (2026-12-21, the owner restarting on a new model): **built and committed, one speed
problem open.** 6b6cb0cb (the feature, migration v14) and df12d7bd (48 presets' Hardness written into
their lights' Sizes), on main, not pushed. Read this file first; the builder's scripts and logs are in
`debug/scratch/hardness/` (git-ignored).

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

## OPEN: two path-tracing heroes are about 40% slower

| Scene | Before (ms/spp) | After (ms/spp) | Change |
|---|---|---|---|
| bonetower | 15.9, 16.1 | 21.8, 22.1 | about +37% |
| metallonian | 16.3, 16.3 | 22.9, 23.5 | about +42% |
| kleinsideoutside | about 34 | about 34 | unchanged |

Brightness is unchanged in all three. The shader-bench replay reproduces it: 26.9 → 38.3 ms a draw
(bonetower's program and uniforms are saved in `debug/scratch/hardness/build/`; `runtime.mts`, variant
frags `bt-*.pt.frag`).

**The cause is ADR-0150's register cliff.** Deleting the jitter branch (`else if (uAreaLights > 0.5)`,
never taken in these scenes) in `neeLightSetup` lets the compiler specialise the Size-0 Point path.

| Variant | What it changed | ms a draw |
|---|---|---|
| A, B, C, D, G | restored the old `lDir`, `distToLight` or `sampleDist` forms, or removed the Directional branch | 37.9 to 38.3 (no help) |
| E | put the jitter branch back, with the Directional branch | 27.2 (fixed) |
| J | put the jitter branch back, without the Directional branch | 26.9 (fixed) |

**Candidate fix, K, not measured.** Change `else if (isDirectional) {` to `else {`, so a light without
a sphere takes a cone from `uLightRadius`. `UniformManager` must then pack radius 0 for a Point of no
Size. K's replay run hung for more than 12 minutes and was killed, so time its cold compile as well as
its draw.

**To close it:**
1. Pick the fix from one replay A/B against 6e6964b0.
2. Run the heroes A/B (`npx tsx debug/pt-lab/run.mts --only=...`), cold compile n=6 (PT, PT + Physical
   Fog, Direct), `test:pt-furnace` and `test:refine`.
3. Commit the uncommitted docs below.
4. This is a renderer fault: after one measurement of the fix, it goes to the owner.

Compile as committed, n=6 paired against 6e6964b0: PT 7.49 → 7.40 s, PT + fog 9.36 → 9.25 s, Direct
3.06 → 3.08 s. Any fix changes the program, so compile must be measured again.

## Uncommitted, waiting on the fix

- `docs/adr/0154-a-lights-size-is-its-shadows-softness.md` (new), with the OPEN paragraph to rewrite.
- Update notes atop ADR-0153 and ADR-0074.
- `.claude/rules/gmt-shader-chunks.md` (ADR-0154 and its grep targets).
- The What's New line in `data/help/topics/changelog.ts`. It says path tracing costs "1% more time a
  frame", which is true of the boot scene only; fix the claim once the heroes are back.

## Not verified

- Not run: `npm run build`, `smoke:boot`, `smoke:chrome`, `test:shader`.
- Not tried by hand: dragging a new light in, tutorial lesson 4, the Hardness notice toast.
- MB3D and Fragmentarium imports carry no Hardness, so their lights now import crisp (they were soft
  at 16). This was not asked for; the owner may want them given the default Size.
- The AO "(Direct only)" label (12b79362) has not been seen on screen in path tracing; check it isn't
  cut off.
- Look PNGs, HEAD left and this change right: `debug/scratch/hardness/look/*-sidebyside.png`. Not yet
  sent to the owner.

## Next, once this closes: help pass and tutorials 3 & 4 (the owner asked, 2026-12-21)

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
