
import { HelpSection } from '../../../types/help';

/**
 * "What's New" — GMT's user-facing release history, newest first.
 *
 * This is the in-app changelog surfaced from Help → What's New. Entries are
 * normalized to release-notes voice and grouped by version; older entries are
 * condensed from the release announcements (the primary record for GMT's early
 * history is the r/GMT_fractals archive, cross-checked against git history and
 * the docs/releases/ notes).
 *
 * ADDING A NEW RELEASE: prepend a new `## X.Y.Z — <title>` block at the TOP of
 * the content (just under the intro), with a `> <Month DD, YYYY>` date line and
 * a short list of user-facing highlights, then a `---` divider above the prior
 * entry. Source the highlights from `docs/releases/<version>.md` (the
 * going-forward home) and keep them marketing-toned, not implementation detail.
 * Bump `version` in package.json (and package-lock.json) to match: About, the
 * loading screen and the unseen-update dot all read it, so there is no string
 * to edit in `app-gmt/HelpExtras.tsx`. Gradient Explorer v2 has its own version
 * and its own What's New topic.
 *
 * BETWEEN RELEASES (owner, 2026-10-13): user-facing work adds its line to the
 * `## Unreleased` block at the top as it lands, without a version bump. The block
 * is reviewed at the push session, where it is trimmed and renamed to the
 * version and date; if nothing is pending it is absent. It is live content, so
 * a push that skips that review ships a heading that says "Unreleased".
 *
 * VERSION BOUNDARIES are taken from package.json bump commits, not Reddit
 * announcement dates (the owner announces cumulatively, so a feature often ships
 * one version before it's posted). If you re-attribute, prefer the git ship date.
 *
 * The page renders through the shared HelpBrowser markdown parser: `##`/`###`
 * headings, `- ` bullets, `**bold**`, `> ` muted asides, `` `code` `` spans, and
 * `---` rules.
 */
// Not exported: app-gmt/HelpExtras.tsx intentionally hardcodes this literal so
// the lazy changelog content never gets pulled into the main bundle.
const CHANGELOG_TOPIC_ID = 'changelog.whats-new';

export const CHANGELOG_TOPICS: Record<string, HelpSection> = {
    [CHANGELOG_TOPIC_ID]: {
        id: CHANGELOG_TOPIC_ID,
        category: "What's New",
        title: 'Version History',
        content: `
Every GMT release, newest first.

## Unreleased

- **Path tracing is ready sooner.** Switching to path tracing, or changing a setting that rebuilds it, now takes about 9 seconds less to get ready on our test machine (the default scene: 17 s down to 8 s). The picture is the same.
- **A sharper sky and a real Moon.** The background is now drawn in full detail for every pixel: crisp clouds and stars, and Sun lights with clean edges in both render modes. A Sun near the horizon flattens as a setting sun does, and a Moon shows its face, lit by your Sun or by a **Phase** you set yourself. Changing the sky no longer makes the picture stutter, and path tracing catches up with it within a moment.
- **Direct lights with the whole environment.** Direct mode lit the fractal with a third of the environment's light; it now uses all of it, as path tracing does, so the Ground and the Sky light a scene alike in both modes. Your saved scenes and links keep the environment's brightness they were made with, in the mode they were made in: one made in Direct opens with Strength lowered to what it showed and Visible raised to keep its background, and so do the built-in presets.
- **Ambient occlusion shades the sky's light only.** In Direct mode, AO darkens the light that comes from the environment and its reflection, as a crevice sees less of the sky; your lights, Self-Illumination and Rim Light are no longer darkened by it. Scenes with strong AO come out brighter where lights reach into crevices.
- **Stochastic AO leaves open surfaces alone.** In Stochastic mode, the default, ambient occlusion darkened every surface by about 14% even with nothing near it; open surfaces now read as unoccluded, as they do in Fixed mode, and crevices still darken.
- **Direct's environment light has a direction.** Direct lit every surface with the environment's average colour; it now lights each one with the part of the Ground and Sky it faces, as path tracing does: undersides take the Ground's light, tops the Sky's, and the side toward a bright horizon its glow. A Gradient ground also loses the dot it showed straight up and straight down.
- **Reflectivity and Metallic work as in path tracing.** In Direct mode with the default Cook-Torrance highlights, a surface now shares its light between its shine and its colour the way path tracing does: at Reflectivity 0 it is fully matte and keeps all its colour, and Reflectivity above 1 no longer doubles the shine of a metallic surface. Scenes with a low Reflectivity come out a little brighter (the default scene by about 15%), and metallic ones with Reflectivity above 1 darker, as they always were when path traced.
- **Rough reflections blur as in path tracing.** In Direct mode, a rough surface reflected the sky or an environment image too sharply, and a very rough one washed it out toward the sky's average colour; its reflection now spreads as wide as path tracing's, with the bright and dark parts of the sky where they belong.
- **Gradient grounds blur in rough reflections.** In Direct mode a rough surface now reflects a Gradient ground blurred, as it does the sky, where it showed it sharp: the underside of rough metal picks up light from higher up the gradient instead of only its darkest end, as path traced. Depth of field now blurs a Gradient background too, in both modes.
- **Softbox, Strip and Ring lights in mirror-like reflections.** In Direct mode, a shiny surface (Roughness under 0.2) now reflects a Softbox, Strip or Ring Sun light in its real shape and size, as path tracing does, where it showed a small dot. Rougher surfaces keep the soft highlight they had.
- **Strength and Visible.** The Environment opens on two new controls in place of Env. Light and Sky Visibility: **Strength** is how bright the world around the fractal is, both the light it gives and what you see, and **Visible** is how much of it you see behind the fractal. Both start at 1, so what lights the fractal is what you see; at Strength 0, Visible alone sets a background that lights nothing. Your saved scenes and links keep the environment's brightness, and one made with an earlier GMT says so when it opens, with a link to open it in GMT 0.9.8.
- **A lit Ground.** The Environment's Ground has a new **Lit** switch: its colour becomes a surface lit by your Sun lights and the Sky, bright and warm at midday, orange at sunset, dark blue at night and soft grey under cloud.
- **Twilight, night and stars.** A Sky whose sun has set is no longer black. The sun leaves a twilight behind it: a deep blue sky overhead, an orange glow fading to red where it went down, the Earth's shadow and a pink band opposite, and clouds glowing pink just after sunset. Then night falls, with a dark blue sky and stars, sharp at any render size, that clouds hide and a Moon dims. **Stars** under the Sky sets how bright they are.
- **Clouds and a Horizon for the Sky.** With the Sky on, **Clouds** fills it with a cloud layer from a few puffs to overcast, lit by your Sun: white at noon, golden underneath at sunset, fading into the haze toward the horizon. **Size**, **Density** and **Drift** shape them, and keyframing Drift sets them moving. A Sun behind a cloud gives softer, dimmer light. **Horizon** raises or lowers the sky's edge, and the sunset follows it.
- **Environment and lights in the light bar.** Background & Sky has left the Scene panel for a square at the left of the light bar: it shows your sky at a glance, and a click opens its Ground and Sky. The **+** beside your lights now asks what to add: Point, Sphere, Directional or Sun, with a new Directional or Sun lighting the fractal from above left of your view. Dragging the **+** into the view still places a Point light.
- **Turn the sky any way.** The Environment's Rotation (the square at the left of the light bar) now turns the sky around all three axes, since a fractal has no down, and **Align** beside it turns the sky's up to match the view. Gradient skies turn with it too; saved scenes keep their spin.
- **One path tracer quality.** Viewport Quality no longer has a Path Tracer tier or an Ultra preset: path tracing always aims its samples at the bright parts of the sky (Balanced used to switch that off, and sky-lit scenes took up to three times longer to clear). Saved scenes render the same picture, with less grain.
- **Lights turn off with a second tap on phones.** Tapping a light opens its settings; tapping it again now turns it off, where it used to hide and re-show the settings and only a double tap worked. A light starts to drag only once your finger moves.
- **Fog Tint is kept.** A saved scene with fog on came back with Fog Tint at 1 every time it was opened; it now keeps the Fog Tint you set.
- **Light keyframes play back.** Keyframes on a light's Radius, Edge Softness and Range now animate it, in the viewport and in renders; they used to be ignored. Range keys made before this need setting again.
- **Video renders show their samples.** While a video renders, the sample counter in the top bar counts up through each frame (about once a second), and the render window shows how far the frame is, as in 265 / 800.
- **Camera numbers in the Scene panel.** In Advanced mode the camera's Rotation showed numbers about 57 times too large (a 90° turn read as 5157°), and its Position could lag behind the camera; both now read what a camera key records, and a typed rotation lands where you type it.
- **Less grain in path tracing.** Glossy, sky-lit scenes reach the same smoothness in half the samples or fewer, and surfaces now settle at their true brightness (they could be up to 3% off).
- **Exposure.** A new Exposure slider in the Scene panel brightens or darkens the whole picture in stops, as a camera does.
- **AgX tone mapping fixed.** It was washed out and about two stops too bright; it now shows the soft highlights it is known for.
- **Colours look the way you pick them.** New scenes use Linear (Physical) gradient colours and the Neutral tone mapper, so a picked colour renders as picked instead of washed out; built-in presets open with deeper colour. Your saved scenes keep their look.
- **HDR suns light the scene fully.** With an HDR sky image, the path tracer was losing about half of the sun's light (and its reflection in shiny surfaces); sunlit scenes now come out at their true brightness, with far less grain.
- **Sky and suns.** The Environment (the square at the left of the light bar) has a new **Sky** switch: a physical daylight sky over the upper half, with Haze, and your Ground below the horizon. Suns are lights: add one with the **+** in the light bar, or pick **Sun** in a light's Light Type menu, and aim it like any other. Every sun lights the sky, and turning the Sky on brings it into view and, with no sun, adds one: high, white noon light under a blue sky; low, warm light and long shadows; below the horizon, night. A sun's Shape can be Sun, Moon, Softbox (25° x 35°), Strip or Ring, for studio lighting too; bigger shapes cast softer shadows.
- **No more sparkle under HDR suns.** Path-traced sunlit surfaces under an HDR sky could carry bright speckles that took very long to clear, depending on where the sun sat in the image; they are gone, and the path tracer now aims its sky samples at the sun itself rather than the patch of sky around it: a matte surface lit by an HDR sun clears its grain up to ten times sooner.
- **Faster path tracing.** Bounced light now sees the fractal at the detail the camera sees, instead of finer: path tracing is up to 20% faster on detailed fractals, and deep crevices that trapped light in detail smaller than a pixel come out a little brighter.
- **Crisp highlights on smooth surfaces.** Reflections of lights on very smooth materials (roughness under about 0.1) were drawn far too dim, up to thousands of times at the smoothest, in both render modes.
- **Specular 0 is fully matte.** Surfaces with Specular at 0 no longer show a mirror-like rim at glancing angles.
- **Deleted lights stay off.** In path tracing, a light you deleted could keep lighting the scene.
- **All eight lights in path tracing.** Path tracing only used the first three lights of a scene; lights four to eight now light it too, as in Direct mode.
- **Older path-traced scenes lose a false shadow.** Scenes saved path traced before October kept a self-shadow on fine detail to preserve their old look; with the sky now lighting properly it cost them light, so they now load with matched shadows (raise Shadow Tolerance to bring it back).
- **Rough metals as bright in Direct as path traced.** Direct mode now puts back the light a rough metal's reflection loses, as path tracing already does, so rough metals no longer render darker in Direct (a white metal at roughness 0.8: about 85% brighter). Smooth metals and plastics are unchanged.
- **Rough metals and glossy plastics keep their light.** Path-traced rough metals now reflect all the light they should (at full roughness they were losing more than half), glossy dielectrics no longer gain or lose a few percent, and rough reflections in both modes are no longer overstated.

---

## 0.9.8.6a — KaliBox
> October 22, 2026

- **Deep Zoom: KaliBox by iteration.** Scale, MinRad2, Translation, Rotation and the Julia constant can now be given other values at chosen iterations, as the Mandelbox's rows can.
- **Deep Zoom: KaliBox opens as GMT's.** Switching to KaliBox turns Julia mode on with GMT's preset numbers and constant, so it shows GMT's KaliBox from outside.

---

## 0.9.8.6 — Deep Zoom
> October 18, 2026

- **Deep Zoom, a new app.** Fly into a Mandelbulb, a Mandelbox or a KaliBox down to 1e-77, and render the flight. System ▸ Open Deep Zoom.
- **Gradient Studio.** The pop-out button in a gradient editor's header opens the gradient in a floating window with Curves, Adjust and Paint.
- **Truer highlights in Direct mode.** Surfaces no longer wash out to white, saved scenes load with the look they had, and Fastest keeps its speed.
- **Cleaner path-traced lighting.** Surfaces no longer shadow themselves, and Sphere lights match between Direct and Path Tracing. For older path-traced scenes, set Shadow Tolerance to 1 (Advanced mode, System ▸ Shader Compiler Panel) to get the fix.
- **Better frame rate with audio and LFOs on**, and modulating bloom or colour grading no longer restarts the render.
- **Sturdier video export.** H.265, AV1 and WebM work again, videos are written to disk as they render and can be seeked, and a failed export no longer blocks the next one.
- **Image sequences ask before replacing frames** (Overwrite, Continue or Cancel), and the Render dialog remembers what you set.
- **Undo covers the timeline's length**, and a saved scene remembers its frame rate.
- **Fluid Toy:** a zoom animation is drawn and edited as a zoom in the Graph Editor, and a pan keeps pace with the zoom on very deep moves.

---

## 0.9.8.5 — The new Gradient Explorer
> September 26, 2026

- **The new Gradient Explorer.** Open it from System ▸ Gradient Explorer… or the Explorer ↗ button in My Gradients — it opens on the gradient you're using, and Back to GMT returns you to your scene. It replaces the Gradient Library.
- **System ▸ My Gradients** shows or hides your saved gradients.
- **Reduce Stops** in the gradient editor's menu.
- **Drop a gradient file on GMT** (Explorer PNG, set .zip, .map, .gpl and more) to add it to My Gradients.
- **Favients are now called My Gradients**; your collection is unchanged.
- **Tidier System and File menus.**
- **Fixed:** Firefox's dark mode no longer darkens gradient swatches.
- Bug fixes and touch-ups.

---

## 0.9.8.4a — Gradients
> September 14, 2026

- **Library gradients support up to 256 colours.**
- **Save your Favients as a PNG.** Carries every gradient with its stops, name and set.
- **Gradient import/export improvements.**

---

## 0.9.8.4 — Sliders and gradients
> September 14, 2026

- **Better fine control on slider text fields.**
- **Three new gradient blend modes:** Spectral (mixes like paint), CIE LCh, and Oklab as a straight line.
- **The Graph Editor's selection box can mirror keys.** Drag a side handle past the opposite edge to flip them; hold Alt to scale around the centre, Ctrl to transform a copy. The top and bottom handles now work in normalised view too.
- **Pencil strokes in the Graph Editor follow what you drew more closely** and join the existing curve without a kink or loop at either end.
- **Export gradients to Cinema 4D and Blender** — one .py script rebuilds every gradient as a ramp — and to Adobe .ase swatches, Tailwind, design tokens and CSS variables.
- **Gradient stops drag with a finger** on phones and tablets, and the blend mode opens as a list there.
- **The Help window fits on a phone screen.**

**Gradient Explorer v2 is coming along** — it works on phones, and adds a wave tool to Curves.

---

## 0.9.8.3 — Repairs, and a new Gradient Explorer
> September 9, 2026

The rest of the codebase audit landing as real fixes — including one that changes how some saved scenes look — plus a rebuilt Gradient Explorer, online as a preview.

**If you use the Modular node graph, read this one.** Five nodes — Scale, Twist, Bend, Smooth Union and Mix — each read one of their own settings twice, which shifted the values of every node placed after them. A Scale in front of a Mandelbulb made the bulb read a power of 0.1 instead of 8, and dragging Power moved the phase instead. Now fixed, which means **saved Modular scenes using those five nodes will render differently**: they read the values their sliders show.

- **Auto Compile is gone from the node graph.** It threw an error when clicked and nothing behind it was ever implemented. COMPILE now lights up only when the graph would actually build a different shader — and deleting a connection or swapping which shape feeds a boolean finally counts as a change.
- **The Formula Workshop imports the formulas it could not read.** For two of the shipped library formulas, Preview and Import did nothing at all — no import, no error. They work now, and you can name the import first.
- **21 shipped formulas are no longer hidden** behind "show broken" on an April snapshot that said they render under neither pipeline. All 21 load today; they are greyed rather than hidden.
- **A crash while drawing the interface shows a page with the error and a Reload button**, instead of a white screen.
- **A shader that fails to compile says so** — a red notice with the actual error, instead of an empty image and no explanation.
- **An export frame that stalls now fails and reports** rather than waiting forever. It gives up only on no progress, so a slow 4K path-traced frame is never cut short.
- **Audio modulation no longer drops a whole ring of onsets** at one exact timing coincidence.
- **One broken overlay can no longer freeze the whole renderer** — the rest of the frame carries on and the failure is named.
- **A saved camera renamed to nothing cancels** instead of storing a blank name.
- **Less of the audio path competes with the renderer for the graphics card.** The interface was repainting sixty times a second with audio running; it is twenty now, and the spectrum display no longer draws on the GPU at all. This is an improvement, not a cure — audio still costs frame rate, and the rest needs proper profiling.

**New: Gradient Explorer v2, in preview** — [app.gmt-fractals.com/gradient-explorer-next.html](https://app.gmt-fractals.com/gradient-explorer-next.html). A ground-up rebuild — one gradient seen as both palette and stop editor, a browsable wall with "More like this" ranked by how the colours actually look, working faces to Mix · pull from an Image · reshape with Curves · Adjust, a new colour wheel with harmony handles, and a Wallpaper mode whose live frames now render on the graphics card (about 130ms down to under 2ms at 1440p). It has since replaced the old Gradient Explorer, and this link still opens it.

---

## 0.9.8.2 — Repairs
> September 1, 2026

A maintenance release. Most of it is a codebase-wide audit you will never see, but it turned up real defects along the way — several worth knowing about if you have older scenes, exported meshes, or shared links.

- **Older scenes no longer break the Camera Manager.** Loading a scene saved before late April and opening the panel took the whole app down, losing unsaved work. Those cameras load properly now.
- **Mesh exports were half a voxel off.** Every \`.vdb\` GMT has written was shifted half a cell against its fractal. Re-export anything that needs to line up precisely with other geometry.
- **Share links were dropping Droste settings and the Environment Profile.** Two features were competing for the same slot. Existing links open exactly as before; new ones carry both.
- **Video export used the wrong frame rate when frame step was set.** Rendering every 2nd frame now plays at half rate, as it should.
- **Mirror reflections no longer show hard stair-stepped edges.** Bright highlights on polished curved surfaces broke into 2-pixel steps that never smoothed out however long you accumulated. The grey band down the seam of reflected environment maps is gone too.
- **New: Reflection Filtering** (Engine settings, off by default) calms reflection shimmer while you navigate. It adds about 1.5s to shader compile and changes little in a finished still, so it is opt-in.
- **Restarting an image sequence mid-timeline numbers the files correctly.** Starting at frame 690 saved them from \`00000\`, and a second run could overwrite the first.
- **The sample progress bar shows the right total during a render** instead of counting against the viewport's limit and sitting at 100%.
- **The Audio panel no longer halves your frame rate** when it is open with audio running.
- **Panel and menu animations work again** — they were defined in a file the built app never loaded. Sliders and switches deliberately stay instant.
- **Undo keeps audio clips**, the FPS remap keeps your decks, a crashed export reports instead of hanging, and a blank-named saved camera can be renamed again.

---

## 0.9.8.1 — Audio modulation
> July 25, 2026

- **Musical frequency bands.** Analysis bands are equal width per octave, so the bass gets as many as the treble, and bands are picked in real Hz rather than as a share of the spectrum. **Tilt** lifts the highs to offset music's natural roll-off.
- **Transient mode** fires a link on each hit instead of following loudness, and ignores notes merely sliding in pitch — vibrato and filter sweeps no longer read as continuous hits.
- **Live input** gained a device picker for mic, line-in and system audio, an input trim and a level meter. Chrome's echo cancellation, noise suppression and auto-gain are now switched off; they were ducking and notching desk feeds.
- **Auto Gain** keeps one set of thresholds working across tracks.
- **Analysis moved to the audio thread**, so it keeps running while the interface is busy compiling or loading. About 40% less lag, and response no longer varies with frame rate.
- **Scenes restore their audio links** when loaded, while the input stays connected.
- **Modulation recording** captures every frame, instead of holding one value through busy stretches.
- **Rotation, camera and lighting** now modulate live, and curved parameters respond evenly across their range.
- Audio panel reorganised around the spectrum and the links.

---

## 0.9.8 — Weave & Mandelbulb3D
> July 12, 2026

- **Weave** — the headline feature. Stack any formulas into a single fractal — built-in GMT formulas, Fragmentarium/DEC formulas, and imported Mandelbulb3D formulas, mixed freely. Two timing modes (**Sequence** and **Rhythm**), and every woven formula keeps its own live, animatable sliders.
- **Mandelbulb3D import** — load classic \`.m3p\` scenes, including hybrids, plus a picker catalog of 180 converted formulas and 38 ready-to-load sample scenes. The ray marcher now steps the way Mandelbulb3D does, so imports match the source — and native scenes gained crisper surface detail from the same change.
- **Sky, fog & background overhaul** — one Background & Sky section for solid colors, gradients, images and HDR environments, with a Sky Library of bundled HDRs. Fog now takes its color from the sky.
- **True multi-bounce reflections** — accurate colors, fog along reflected rays, and far less noise.
- **Shadows at depth** — shadows no longer silently fade out on deep zooms.
- **Share a scene by link** — free, no sign-in: any scene behind a short link that opens straight into the editor.
- **New genuinely-3D formulas** — Julia3DKucera and Julia3DZorich, from the 3D quadratic Julia/Mandelbrot research program.
- Timeline, workflow and UI-consistency polish throughout — one color picker, one slider system, and an interface theme composed from brightness / tint / contrast.

---

## 0.9.7 — The engine goes live
> June 17, 2026

- **The rebuilt engine is now the production app** — GMT runs entirely on the new reusable core, so fixes and features land faster and more consistently.
- **Quality tiers in the viewport** — set path-tracer, shadow and reflection quality from one dropdown (with an estimated compile time), plus a single **UI Responsiveness** control for how hard the GPU works while you interact.
- **Runtime color themes** — dark, light and high-contrast, with brightness, surface-tint and accent-hue sliders. No reload.
- **A floating Settings panel** — Interface, Files and Hardware tabs, reachable from anywhere.
- **Modify & Convert with AI** — export a formula as a ready-made prompt for your favourite LLM and paste the result straight back, with error repair; Convert rewrites an imported self-contained formula into native GMT.
- **FBX camera-rig export** — send your animated camera, lights and parameters to Cinema 4D, Blender or Fusion.
- **Aim lights by dragging** them in the viewport, and tear panels off to float freely — all undoable.
- **Click the FPS counter** to switch it to a samples-per-second readout.
- **On-screen diagnostics** — a \`?diag\` overlay and a friendly WebGL error screen (with a send-report button) when a device can't boot the renderer.

---

## 0.9.6 — Rebuilt on a new engine
> June 1, 2026

- **GMT was rebuilt on a generic, reusable engine** — the same core now powers GMT, the Gradient tool and Fluid Toy, so improvements and fixes flow to every app at once. Mostly an under-the-hood rebuild, with a few visible wins:
- **Smoother, more responsive rendering** — the fractal refines progressively, band by band, while the UI stays live.
- **Deeper minibrot dives** — a new nucleus-reference path uses exact periodic orbits so deep zooms into minibrots stay sharp and stable, alongside a reworked deep-zoom coloring engine.
- **Favients** — a gradient **favourites shelf**: save, group and reorder the gradients you love in a dedicated panel, kept in sync across GMT.
- **Export to After Effects** — a *Save AFX comp* option builds a ready-to-composite AE composition from your camera, lights and animated parameters.

---

## 0.9.5 — Gallery, unified picker & feedback
> May 24, 2026

- **User creations gallery** — browse and load other users' scenes, and submit your own, with high-res image links; works with custom Workshop formulas and sky maps.
- **A unified formula picker** — six categories with thumbnails, type-to-search, grid/list views and full keyboard navigation, with the online gallery built right in.
- **Send Feedback** in the Help menu — the bug reports and requests that shape the road to 1.0.
- **New formula: Sine Julia 3D** — Kleinian-like limit-set forms from a 3D sine map.
- Saved cameras round-trip cleanly, UI preferences persist across reloads, and bucket render gains more sizes and an embedded-metadata toggle.

---

## 0.9.4 — Area lights, mobile & the audio timeline
> May 3, 2026

- **True area lights** — the path tracer now supports real sphere lights that reflect and cast physically soft shadows, and converge about twice as fast.
- **Mobile mode** — GMT is genuinely usable on phones and tablets, with better performance and a touch-friendly UI.
- **Audio in the timeline** — a rebuilt canvas timeline that stays smooth with thousands of keyframes, audio in video exports, and modulation recording over long durations.
- **Performance** — volumetric god-rays about 60% faster while you interact, plus a broad polish pass (log-scale Repeats, a custom viewport aspect-ratio dialog, and more).
- One consolidated **File menu**, JPG export, and paint/erase brushes plus a Post-FX panel in Fluid Toy.

---

## 0.9.3 — Cursor-anchored navigation & deterministic playback
> April 27, 2026

- **Orbit and zoom around your cursor** — the view now pivots on the point under the mouse instead of the screen center (toggle the DST HUD for the old behaviour).
- **Deterministic playback** — the live preview plays at your project's frame rate, so it matches the exported video frame-for-frame.
- **FPS Keep / Match modes** — change the project frame rate and either keep keyframes on their frames or rescale the whole animation to the same wall-clock timing.
- **Per-scope undo** — camera moves and parameter edits undo on separate stacks, so Ctrl+Z rolls back what you actually just did.

---

## 0.9.2 — Desktop app, camera slots & the Modular Builder
> April 2026

- **Install GMT as a desktop app** (PWA) — precache the whole app and run it offline.
- **Camera slots** — \`Ctrl+1–9\` to save a view, \`1–9\` to recall it.
- **Modular Graph Builder** — assemble fractals from nodes (first round).
- **New Kleinian formulas** and a smarter Formula Workshop — 490 tested formulas, each tagged Iteration or Standalone.
- **GMT gets its own website**, plus unlimited tiled hi-res rendering, a full-resolution 1:1 preview region, and multi-pass (beauty / alpha / depth) video and image-sequence export.

---

## 0.9.1 — New solids, Formula Interlace & mesh export
> April 8, 2026

- **A wave of new formulas** — Platonic solids (Octahedron, Icosahedron, Cuboctahedron, Truncated Icosahedron), Catalan duals, Coxeter, Apollonian and PseudoKleinian.
- **Formula Interlace** — blend two formulas by alternating their iteration steps, in both the renderer and mesh export.
- **An experimental mesh exporter** — VDB output with optional colour grids, plus GLB/STL for preview and camera presets in the preview view.
- **Adaptive resolution on by default**, a contextual tutorial-hints system, and a Support link for the project.

---

## 0.9.0 — Formula Library & the .gmf scene format
> March 21, 2026

- **Formula Library** — browse and search 100+ Fragmentarium and 300+ DEC formulas by author and category, backed by a completely rewritten Workshop.
- **The \`.gmf\` scene format** — one file captures formula, camera, lighting, features and animation; PNG snapshots embed their formula too, and older JSON/PNG presets still load.
- **Light gizmos and light duplication**, vec4 parameter support, and a smarter bucket renderer with a live region-stats overlay.

---

## 0.8.9 — A multithreaded engine & the Formula Workshop
> March 13, 2026

- **The render engine moved to a second thread** — the UI no longer stalls while compiling, and on Chrome/Edge you get a preview shader to play with while the full one builds.
- **The Formula Workshop** — import Fragmentarium formulas, write your own, and map their variables straight onto GMT's sliders.
- **Vec controls** — 3-in-1 xy/zy drag-pads with a rotation mode, a units toggle and double-click reset — plus Hybrid-Box variants, clearer volumetric scattering, and a step-jitter control that smooths slicing artifacts like butter.

---

## 0.8.6 — Faster, smoother, and a permanent home
> February 2026

- **Blazing fast, no extra compilation** — a big responsiveness pass that made the whole app feel smooth.
- **A permanent URL** for the app.
- And a brand-new fractal — the **MandelBolic**.

---

## 0.8.2 — GMT goes public
> January 7, 2026

- The first public build of the **GPU Mandelbulb Tracer** — real-time 3D fractals, right in the browser — and the start of the r/GMT_fractals community.
`,
    },
};
