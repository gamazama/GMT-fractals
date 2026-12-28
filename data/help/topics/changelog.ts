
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

- **Riemannbrot, a new formula.** The Mandelbrot set as a solid: from the front it is the set you know, and the minibrots on its needle are whole 3D bodies with filaments in every direction. **Form** swaps in the symmetry of a tetrahedron, octahedron, cube or icosahedron.
- **Sky, Sun and Moon.** The Environment has a **Sky** switch: a physical daylight sky with Haze, Clouds, a Horizon, twilight and a starry night, sharp at any render size. Suns are lights: add one with the **+** and shape it as a Sun, a Moon with its **Phase**, a Softbox, Strip or Ring.
- **Environment in the light bar.** Background & Sky moved from the Scene panel to a square at the left of the light bar. **Looks** are pictures to click: Golden, Sunset, Moonlight, a dark studio and eight more. Under them are **Strength**, how bright the world around the fractal is, **Visible**, how much of it you see, and one choice of Color, Gradient, Image or Sky. The **+** asks which light to add; **Sun & Sky (replace)** swaps every light for one Sun under a lit Sky.
- **Direct lights as path tracing does.** Direct now takes all of the environment's light, from the side each surface faces, and AO shades only that light (open surfaces lose the 14% it took); **Darken All Light** under Ambient Occlusion puts it back on your lights and Self-illumination. Materials share their light between shine and colour, rough reflections blur and a Softbox shows its shape in a mirror, as path traced. The default scene comes out about 15% brighter, metals with Reflectivity above 1 darker.
- **Saved scenes.** Scenes, links and presets made in Direct open with the environment brightness they showed. They keep their Ambient Occlusion too, on every light as it was. A scene from an earlier GMT says so, with a link to open it in GMT 0.9.8.
- **Path tracing is ready sooner.** Switching to it takes about 10 seconds less (the default scene: 17 s down to 7 s), with the same picture.
- **Less grain, faster path tracing.** Glossy, sky-lit scenes clear in half the samples or fewer, HDR suns light fully and clear up to ten times sooner, the default scene renders in about half the time, and detailed fractals up to 20% faster. All eight lights now count, and Viewport Quality loses its Path Tracer tier and Ultra preset.
- **Coat.** A clear layer over the surface, like lacquer or car paint: the **Coat** slider in the Shader panel, with its own Roughness, IOR and Color, in Direct and path tracing.
- **Thin Film.** The rainbow colours of soap bubbles, oil on water and heated metal, on the reflections: the **Thin Film** slider in the Shader panel, under Coat. A Gradient Map can change its thickness over the surface, for bands that you can animate.
- **Gradient Maps.** Up to four more gradient layers, each with its own mapping and gradient, that can drive **Roughness**, **Metallic**, **Reflectivity**, **Coat**, **Thin Film**, **Self-illumination**, **Bump** or more colour. Find them in the Gradient panel, under Noise.
- **Gradients are easier to move around.** Copy and Paste Gradient work for every gradient and in every browser, Maps can be copied, pasted and deleted from the ☰ on their row, and the layers in the Gradient panel stay in place when you click one.
- **One panel for gradients.** Every gradient in GMT, Fluid Toy and Deep Zoom has four tabs, **Presets**, **Curves**, **Adjust** and **Paint**, that open right under its knots and stay open as you go from layer to layer. A knot's colour opens there too. The button beside the ♥ opens it all in a bigger window. It replaces the My Gradients window and the Gradient Studio: your gradients are under Presets, with their groups, search, import and export.
- **Keep, drag and get back gradients.** The **♥** keeps the one you are on, in every app. Drag a gradient onto any other, or onto a layer: one that is off comes on at half. One you replace without keeping it is under **Recent**. Fluid Toy's Interior and Walls take gradients the same way.
- **Undo for every camera move.** Ctrl+Shift+Z now takes back zooms, flights, resets, Quick Views and saved cameras too, one move at a time and exactly; Ctrl+Shift+Y brings them back. **Reset Position** in the Camera menu goes to the formula's opening view again, and recording keeps camera keys for zooming and flying straight.
- **Color from the start.** GMT opens on a copper Mandelbulb instead of a white one.
- **New mappings, and a Rotation.** Gradient layers can now follow Height (Y), Facing, Cavity, Noise, Camera Distance, Normal Direction, Orbit Angle and Nearest Plane, and the ones with a direction can be turned.
- **A better Bump.** Set a Gradient Map to Bump and any mapping can shape the surface, at any zoom. It replaces Layer 2's Bump blend mode. The Noise section's Bump works in Direct again: since May it only showed in path tracing.
- **Take hold of the sky.** The pad that aims a light now shows the sky behind it, so you see where the light comes from. The Environment has the same pad with every Sun on it: drag a Sun down to the horizon for a sunset, or drag the sky to turn it.
- **Floor.** A floor under the fractal that takes its shadow, the last row in the Environment square, in Direct and path tracing. Turn it on and it finds its height; set its Color and Roughness. No waiting for a compile.
- **Physical Fog.** Volume Scatter is now Physical Fog, a real fog in path tracing: light scatters through it, the sky and the scene behind it dim, and the sky and every light light it, within 0.4% of a reference renderer. **Reach** sets how far from the camera it goes. Path tracing only.
- **Direct's god rays are gone.** Physical Fog does the job in path tracing, better and faster; in Direct it now compiles nothing.
- **Color Haze.** Surface Color Scatter is now Color Haze, its own section beside Glow, in both modes. Its Strength no longer jumps with the fog's Density (at Density 0.1 it was 100× brighter) and rises gently from 0. Old scenes keep their look.
- **Distance Fog.** The Scene panel's Fog is now called Distance Fog, to tell it from Physical Fog. It is now as bright as the sky behind it, so it dims with the environment's Strength and Visible; a Fog Color you chose stays as picked.
- **Lights have a Size.** Drag a Point light's **Size** up from 0 and it becomes a glowing ball that lights as one: shadows soften with its size in both modes, and glossy surfaces show it. No setting to turn on and no wait: the Sphere light type and True Area Lights are gone, and old Sphere lights open as Points of their size, path traced as before.
- **A Point that shows a ball now lights as that ball** (softer shadows), and in path tracing it is no longer counted twice in reflections.
- **A light's Size sets its shadow's softness.** The shadow Hardness slider is gone: Size 0 casts crisp shadows and a bigger Size softer ones, in both modes, and Directional lights have a Size too. Your Direct scenes open with each light given the Size that matches its old Hardness, and path-traced scenes keep their crisp shadows. New lights start a little soft, as before, and the default scene now has soft shadows in path tracing too. Shadow Jitter is for Direct only.
- **Ambient Occlusion says "(Direct only)" while path tracing.** It only ever worked in Direct: the path tracer finds the same crevices by tracing how much of the sky each point sees.
- **Truer shading in Direct.** Surfaces used to lean very slightly to one side in Direct, which favoured lights on the right. They now face the way path tracing has them, so the two modes agree and thin details catch the light.
- **Better water.** Open water is no longer darkened by Ambient Occlusion, reflections fade out where they used to end at a line, and scenes with a Water Plane draw 10 to 14% faster.
- **Truer materials.** Highlights on very smooth surfaces are no longer far too dim, Reflectivity 0 is fully matte, and rough metals keep all their light in both modes (a white metal at roughness 0.8: about 85% brighter in Direct).
- **Path tracing goes on to 256 samples.** Pictures and still renders used to stop at 64, as Direct's still do. A count you set yourself stays.
- **Max Shadow Steps.** The shadow Quality slider is now called what it is, a limit, and is in Advanced mode only. It starts at 256, which stops light leaking into the shadows of fine fractals. Scenes keep their own number.
- **Slow while moving.** The low frame rate warning now measures the fractal itself, so it appears when a scene really is slow to move, and offers what helps: Adaptive Resolution, the next lighter quality, or a third less resolution.
- **A still picture finishes sooner.** When the graphics card has time to spare, GMT now adds several samples per frame: the default scene is clean in under a second (it took three), and in about 2 seconds instead of 5 in path tracing. Heavy scenes find the right resolution at once when you start to move.
- **Panels remember their place.** Each tab opens where you left it, from its top the first time, not as far down as the tab before it was scrolled. On a phone the panel opens on Formula. GMT also remembers whether the lights' handles are shown.
- **The menus stay on screen.** In a window under about 1250 pixels wide, and on many phones, the top bar ran off its right end with File, System and Help on it. It now makes room by leaving out what a menu or panel has too.
- **Tidier on a phone.** The formula picker has a Close button, and buttons over the picture no longer lie on each other: Orbit Mode on Fixed, or the render scale on a narrow picture's Fill button (on any screen). In a Light theme the navigation hints over the picture can be read again. Hints start turned off on a phone, a **+** in the light bar adds a light, and a tablet held upright shows the app, not the note to turn it.
- **Hints you can read.** The short descriptions under the controls are a step brighter.
- **A lighter interface.** Dragging a slider redraws half as much, so sliders and LFOs leave more time for the picture.
- **The FPS counter tells the truth.** Samples per second jumped between the real number and almost none; both readings now count the frames that were drawn and the time they took, and show slow ones to a tenth. Updating it no longer makes the interface stutter twice a second.
- **Camera Blur without the grain.** The blurred parts of a picture clear up in a fraction of the samples, in Direct and path tracing, and are readable from the first frame as you move. What is in focus stays exactly as sharp. A depth export is clean under the blur too.
- **Pick Focus and Focus Lock hold still.** Picking the same spot gives the same distance every time, a quick click counts, and pressing the button again cancels. Focus Lock could restart the picture over and over; it no longer does.
- **Chromatic Aberration has a Center and a Rotation.** Move the point the colors split away from, and turn the split from outward to around it.
- **Exposure and colour.** A new **Exposure** slider in the Scene panel, with **Tone Mapping** under it, out of Color Correction (it always applied). AgX tone mapping is no longer two stops too bright, and new scenes use Linear gradient colours and the Neutral tone mapper, so a picked colour renders as picked.
- **Lights.** On a phone a second tap turns a light off. In the **Fastest** preset, metals no longer lose most of their reflection to a low Reflectivity. Keyframes on a light's Radius, Edge Softness and Range now play back (Range keys need setting again), and a deleted light no longer lights a path-traced scene.
- **Older path-traced scenes lose a false shadow.** Scenes saved path traced before October load with matched shadows and more light; raise Shadow Tolerance to bring it back.
- **Help with pictures.** The help on lights, shadows, path tracing, fog and materials is rewritten: shorter, with every control named as it is on screen, and with side-by-side pictures of what each one does. Lessons 3 and 4 now teach a light's Size and Jitter.
- **Saved weaves open as themselves.** Opening two woven or MB3D scenes one after the other could show the second with the first one's fractal, or with nothing at all.
- **Very heavy scenes no longer hang the graphics card.** GMT now times a new shader on a narrow strip of the picture before it draws the rest, so switching a slow scene to path tracing on a 4K screen no longer asks for several seconds of work at once.
- **When the browser turns WebGL off.** If a very heavy render makes the graphics card stop responding, browsers can turn WebGL off for the site. The error page now says how to turn it back on in yours: restart Firefox, or in Chrome and Edge reload with F5.
- **Fixes.** Music from a shared tab no longer echoes: GMT was playing it a second time, slightly late. Path tracing no longer loses the sky's light to a Fog Density while Distance Fog is off, which could turn a metal black. A scene opened in the first seconds, while GMT is still starting, now shows; the picture used to stay on the default fractal. With Camera Blur on, the picture no longer freezes after you move the camera while the samples keep counting. Fog Tint is kept when a scene reopens, depth of field blurs a Gradient background, video renders count their samples (265 / 800), and in Advanced mode the camera's Rotation no longer reads 57 times too large. A video whose file cannot be written says so instead of "saved", dragging in a new light no longer moves one already in the scene, an LFO or audio link on a light's Range moves it, audio links can use every LFO, and the Light tab in Advanced mode has every setting the light bar has.
- **Help, with pictures.** Getting Started, the panels, the camera, weaves, the node graph and the timeline are rewritten for GMT as it is now, with 19 new pictures: every mapping side by side, each effect, and the parts of the window by name.
- **An orbit always ends.** After about one orbit in fourteen GMT went on as if you were still dragging. A share link made then opened at the wrong angle.
- **Claude and Pseudo Kleinian 06 open on their fractal** instead of an empty sky, and seven formulas that had a blank card in the picker have a picture.
- **Escape closes the formula picker and the gallery** again, and Enter in a search takes the first match, wherever the mouse rests.
- **Tidier left panels.** The Animate button no longer covers them, and the node graph's cards no longer cover each other.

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
