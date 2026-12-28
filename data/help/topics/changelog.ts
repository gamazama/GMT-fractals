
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

## 0.99 — Light, sky and gradients
> December 28, 2026

### Light and sky
- **Environment.** A new square at the left of the light bar holds everything around the fractal. Pick a **Look** (Golden, Sunset, Moonlight, a dark studio and eight more), then set its **Strength** and how much of it is **Visible**.
- **Sky, Sun and Moon.** A physical daylight sky with haze, clouds, twilight and stars. Suns are lights: add one with the **+**, shape it as a Sun, a Moon, a Softbox, a Strip or a Ring, and drag it across the sky to aim it.
- **Floor.** A floor under the fractal that takes its shadow and finds its own height.
- **Lights have a Size.** It turns a Point light into a glowing ball, and sets how soft a light's shadow is. It replaces Sphere lights, True Area Lights and the shadow Hardness slider.
- **Direct is closer to path tracing.** Surfaces take the light of the whole environment, very smooth ones get their full highlights and rough metals keep their light. The default scene comes out about 15% brighter.
- **Fog in three parts.** **Distance Fog** dims with the sky behind it, **Physical Fog** is a real fog for path tracing, and **Color Haze** has its own section. Direct's god rays are gone: Physical Fog does it better.
- **Better water.** Reflections fade out where they used to end at a line, and water scenes draw 10 to 14% faster.

### Materials and gradients
- **Coat and Thin Film.** A clear layer like lacquer or car paint, and the rainbow colours of soap bubbles, oil and heated metal.
- **Gradient Maps.** Up to four more gradients, each driving Roughness, Metallic, Reflectivity, Coat, Thin Film, Self-illumination, Bump or more colour.
- **Eight new mappings.** Height, Facing, Cavity, Noise, Camera Distance, Normal Direction, Orbit Angle and Nearest Plane.
- **One panel for every gradient.** Presets, Curves, Adjust and Paint open right under the gradient, in GMT, Fluid Toy and Deep Zoom. It replaces the My Gradients window and the Gradient Studio: your gradients are under **Presets**.
- **Keep, drag and get back gradients.** The **♥** keeps one, you can drag a gradient onto any other, and one you replaced is under **Recent**.
- **Exposure and colour.** The Scene panel has an **Exposure** slider, with **Tone Mapping** under it. In new scenes a colour you pick renders as you picked it.
- **Chromatic Aberration** has a Center and a Rotation.

### Speed
- **Faster path tracing.** The default scene renders in about half the time, glossy scenes under a sky need half the samples or fewer, and switching to it takes about 10 seconds less.
- **A still picture clears up sooner.** The default scene is clean in under a second, and in about 2 seconds in path tracing. Path tracing then goes on to 256 samples.
- **Camera Blur without the grain**, readable from the first frame as you move.
- **Heavy scenes** no longer hang the graphics card when they start, and the low frame rate warning offers what really helps.
- **A lighter interface.** Sliders and LFOs leave more time for the picture, and the FPS counter shows the true number.

### Camera and interface
- **Undo for every camera move.** Ctrl+Shift+Z takes back zooms, flights, resets and Quick Views too, one at a time and exactly.
- **Pick Focus and Focus Lock hold still.**
- **Better on phones and in small windows.** The menus stay on screen, a **+** in the light bar adds a light, and a tablet held upright shows the app.
- **Panels open where you left them.**
- **Help with pictures.** Most of it is rewritten, shorter, with every control named as it is on screen.

### Fractals
- **Riemannbrot, a new formula.** The Mandelbrot set as a solid: from the front it is the set you know, and the minibrots on its needle are whole 3D bodies. **Form** gives it the symmetry of a tetrahedron, octahedron, cube or icosahedron.
- **Deep Zoom makes its own routes.** **Zoom out from here** and **Zoom in to here** make a flight for you, and **Go round** takes one past the solid in its way.

### Your older scenes
- **Direct scenes keep their look**: the brightness of their environment, their Ambient Occlusion and how soft their shadows are. A scene from an earlier GMT says so, with a link to open it in GMT 0.9.8.
- **Path-traced scenes can come out brighter**, as they lose a false shadow. Raise **Shadow Tolerance** to bring it back.

### Fixed
- Music from a shared tab no longer echoes.
- Opening two woven scenes one after the other could show the second with the first one's fractal.
- A scene opened while GMT was still starting did not show.
- After about one orbit in fourteen, GMT went on as if you were still dragging.
- The Noise section's Bump works in Direct again.
- Keyframes on a light's Radius, Edge Softness and Range play back. Range keys need setting again.
- A video whose file could not be written says so, instead of "saved".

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
