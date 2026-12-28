const e="changelog.whats-new",t={[e]:{id:e,category:"What's New",title:"Version History",content:`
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
- **Riemannbrot, another 3D Mandelbrot experiment.** From the front it looks like the set you know, and the minibrots on its needle are 3D bodies too. **Form** gives it the symmetry of a tetrahedron, octahedron, cube or icosahedron.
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
`}},a={"gs.welcome":{id:"gs.welcome",category:"Getting Started",title:"Welcome to GMT",content:`
GMT draws **3D fractals** in your browser, live. Fly through them, change their shape, light and colour them, animate them, and save pictures and videos. There is nothing to install.

## Your first minutes
1. **Drag** the picture to turn the fractal. **Scroll** to move closer.
2. In the **Formula** tab on the right, drag a slider to change the shape.
3. Click the formula's name and pick another one.
4. Click the square at the left of the light bar, at the top, and choose a **Look**.
5. Press **Alt + S** to save a picture. Open that picture in GMT again and the whole scene comes back.

## Finding help
- **Right-click** almost any control for its help page.
- Press **H** to show or hide the short hints in the panels.
- The **?** menu has four **lessons** that you do in the app itself. They take a few minutes each.
`},"gs.navigation":{id:"gs.navigation",category:"Getting Started",title:"Moving Around",parentId:"gs.welcome",content:`
There are two ways to move. Press **Tab** to switch between them.

## Orbit
For looking at something from all sides. It turns around the point under your cursor.
- **Left drag**: turn
- **Right drag**: slide sideways
- **Scroll**, or **middle drag**: closer and farther
- **Q** and **E**: roll

## Fly
For going inside.
- **W A S D**: forward, left, back, right
- **Space** and **C**: up and down
- **Drag**: look around
- **Scroll**: set the speed. **Shift** makes it 4 times faster while you hold it.
- **Q** and **E**: roll

You slow down by yourself near a surface, so you can keep going in.

## If you get lost
- The buttons that appear above the **DST** readout take you back when nothing is in view. DST is the distance to the surface in front of you.
- **Ctrl + Shift + Z** undoes the last camera move and **Ctrl + Shift + Y** redoes it: a drag, a zoom, a flight, a reset, a Quick View, a saved camera. They have their own history, apart from your settings. A flight or a scroll with pauses under a second counts as one move.
- **Reset Position**, in the camera menu, goes back to the formula's opening view.
- **Ctrl + 1** to **9** remembers a view, and **1** to **9** goes back to it.
`},"gs.ui_layout":{id:"gs.ui_layout",category:"Getting Started",title:"What Is Where",parentId:"gs.welcome",content:`
![The GMT window.](help/window.webp#480x300)

- **1, the picture's controls**: speed, quality, path tracing and high-res renders.
- **2, the light bar**: the environment, your lights and the shadows.
- **3, menus**: save, share, camera, files, settings and help.
- **4, the panels**: everything about the scene, in tabs.
- **5, the left panels**: the camera manager and audio. Folded away until you need them.
- **6, the timeline**: animation. The button, or **T**, opens it.

## The top bar
![The left end of the top bar (above) and the right end (below).](help/top-bar.webp#480x195)

- **Project name**: click to change it. Your files are named after it.
- **Quality**: how the picture is drawn while you work. See **Viewport Quality**.
- **Adaptive**: draws fewer pixels while you move, so that moving stays smooth.
- **Path tracing**: slower, with true light and reflections.
- **Region**: keeps improving only the part you mark.
- **High-res**: renders a picture larger than your screen.

## The tabs on the right
- **Formula**: the shape, weaves and LFOs.
- **Scene**: lens, blur, fog, exposure and effects.
- **Shader**: what the surface is made of, glow and ambient occlusion.
- **Gradient**: colour.
- **Quality**: how carefully the rays are traced, and the picture's size.
- **Light**: every light in one place. Only in **Advanced Mode** (the **\`** key).

Drag a tab to move it to the other side, or let it float.
`},"gs.formulas":{id:"gs.formulas",category:"Getting Started",title:"Choosing a Formula",parentId:"gs.welcome",content:`
The **formula** is the mathematics that makes the shape. Click its name at the top of the **Formula** tab to choose another.

![The formula picker.](help/formula-picker.webp#480x352)

- **Start typing** to search everything at once. **Enter** takes the first match.
- The **die** picks one for you.
- Under **Catalog** are more than 400 formulas and scenes from Mandelbulb3D, Fragmentarium and the DEC collection.
- **Curated Gallery** has finished scenes by other people. **My Fractals** has the ones you submitted, once you sign in.

Picking a formula also brings its own lights, colours and camera. To keep yours, turn on **Lock Scene Settings** in the **☰** menu beside the name.

## Changing the shape
Each formula has its own sliders. The same menu can **Randomize** them, and **Reset to Default** puts them back.

To mix formulas, open **Weave formulas** below the sliders. To write or import one, open the **Formula Workshop**.
`},"gs.saving":{id:"gs.saving",category:"Getting Started",title:"Saving and Sharing",parentId:"gs.welcome",content:`
Everything is in the **File** menu, the folder at the top right.

![The File menu.](help/file-menu.webp#230x432)

- **Save Scene (PNG)**, or **Alt + S**: a picture with the whole scene hidden inside it. Load the picture to get the scene back. This is the easiest way to keep your work.
- **Save Scene (GMF)**: the scene alone, as a small text file.
- **Save Image (JPG)**: only a picture.
- **Load Scene**: opens a PNG or a GMF. You can also drop the file on the window. The **gear** beside it lets you load only some parts, such as the lights or the colours.
- **Autosave**: keeps a copy in this browser as you work. After a crash, **Restore Last Session** appears in this menu.

## Sharing
- **Copy Share Link** puts the scene online and copies its link. Anyone with the link can open it, and it is listed nowhere. It works for every scene, imported formulas and animations too.
- **Submit to Gallery** offers the scene for the public gallery. For this you sign in.

Social media sites remove the hidden scene from a PNG. To pass on the scene itself, send the file or a share link.
`}},o={"general.undo":{id:"general.undo",category:"General",title:"Undo",content:`
There are three histories, so undoing one thing never undoes another.

- **Settings**: **Ctrl + Z** and **Ctrl + Y**, or the arrows in the top bar. Every slider, colour and switch.
- **Camera**: **Ctrl + Shift + Z** and **Ctrl + Shift + Y**, or the camera menu. Every move of the view.
- **Animation**: **Ctrl + Z** and **Ctrl + Y** while the mouse is over the **timeline**. Keys and tracks. When there is nothing left to undo there, the same keys undo your settings.
`},"general.shortcuts":{id:"general.shortcuts",category:"General",title:"Keyboard Shortcuts",content:`
On a Mac, use **Cmd** where this says Ctrl for undo, redo and the camera slots.

## Everywhere
- **Tab**: Orbit or Fly
- **T**: timeline
- **Space**: play and pause. In Fly mode Space goes up instead, unless the mouse is over the timeline.
- **H**: hints in the panels
- **\` (Backtick)**: Advanced Mode
- **B**: hide the interface. **Esc** or **B** brings it back.
- **Esc**: close what is open, or cancel what you are picking
- **Alt + S**: save a PNG with the scene inside

## Undo
- **Ctrl + Z** and **Ctrl + Y**: settings, or the animation when the mouse is over the timeline
- **Ctrl + Shift + Z** and **Ctrl + Shift + Y**: camera moves

## Camera slots
- **Ctrl + 1** to **Ctrl + 9**: keep this view
- **1** to **9**: go back to it

## Orbit
- **Left drag**: turn. **Right drag**: slide. **Scroll** or **middle drag**: closer and farther.
- **Q** and **E**: roll

## Fly
- **W A S D**: move. **Space** and **C**: up and down. **Q** and **E**: roll.
- **Drag**: look around. **Scroll**: speed. **Shift**: 4 times faster.

## On a slider
- **Shift + drag**: 10 times faster. **Alt + drag**: 10 times finer.

## In the curve editor
- **A**: select all keys. **Alt + A**: select none. **F**: fit the view.
- **Ctrl + C** and **Ctrl + V**: copy and paste keys. **Delete**: remove them.
`},"general.disclaimer":{id:"general.disclaimer",category:"General",title:"Disclaimer & Terms",content:`
## Usage & Safety
This software is provided as-is for educational and creative purposes. Young users should have parental guidance when using internet-connected features.

## AI & Human Verification
This application was created through a collaboration between Artificial Intelligence and Human Engineering.
While rigorous verification processes are in place:
- Both AI and Humans are fallible.
- The software may contain errors, bugs, or inaccuracies.
- Use at your own risk.
`},"general.files":{id:"general.files",category:"General",title:"Files and Share Links",content:`
Saving, loading and sharing are in the **File** menu. See **Saving and Sharing** for how to use them. This page says what is in each file.

## PNG with the scene inside
**Save Scene (PNG)**, or **Alt + S**. An ordinary picture that also carries the whole scene: formula, camera, lights, colours, animation. Load it in GMT to go on working.

Many websites and chat apps shrink pictures, and the scene is lost. If someone can't load your PNG, send it as a file or use a share link.

## GMF
**Save Scene (GMF)**. The scene and the formula's own code as readable text. An imported or woven formula travels with it. You can also give it to an AI assistant to change the formula: see **Modify with AI…** in the **☰** menu beside the formula's name.

## Share link
**Copy Share Link** keeps a copy of the scene online and gives you its address. Later changes to your scene do not change the link. Copy a new one for the new version.

## Other programs
- **Mandelbulb3D scene (.m3p)** and **Fragmentarium formula (.frag)** are under **Import**.
- **Mesh Export…** (Advanced Mode, in the System menu) turns a fractal into a 3D model.
- The camera's movement can go to After Effects or a 3D program: see the menu in the **timeline**.
- Old **.json** presets still load.
`}},i={"formula.active":{id:"formula.active",category:"Formulas",title:"Active Formula",content:`
The **formula** is the mathematics that makes the shape. Click its name to open the picker.

![The formula picker.](help/formula-picker.webp#480x352)

**Start typing** to search. **Enter** takes the first match, the arrow keys move, and **Esc** closes. The **die** picks one for you.

## Built in
- **Power Fractals**: the Mandelbulb and its relatives, round and organic.
- **Box & Folds**: Mandelboxes, architecture and machinery.
- **Menger & IFS**: sponges and pyramids.
- **Polyhedra**: crystals.
- **Kleinian / Apollonian**: bubbles, lace and endless halls.
- **Hybrids & Experimental**: 3D Julia sets and other rare ones.

## More
- **Modular**: build your own from blocks. See **Modular Graph Editor**.
- **Workshop**: write or import one. See **Formula Workshop**.
- **Mandelbulb3D**, **Fragmentarium** and **DEC**: collections from other programs. While one is open, buttons at the bottom import your own files.
- **Curated Gallery** and **My Fractals**: finished scenes.

## The ☰ menu
- **Lock Scene Settings**: a new formula keeps your lights, colours and camera.
- **Randomize**: new values for the sliders. **Random Strength** sets how far they go.
- **Reset**: back to the plain defaults, or to the formula's own preset.
- **Modify with AI…**: copies the formula with instructions, to paste to an AI assistant. **Load formula from clipboard** brings its answer back.
`},"panel.workshop":{id:"panel.workshop",category:"Formulas",title:"Formula Workshop",content:`
The Formula Workshop opens a library of hundreds of community fractals beyond the built-ins: curated Fragmentarium (\`.frag\`) examples and the Distance Estimator Compendium (DEC), spanning classic and experimental shapes.

## Finding a formula

- **Search** — type any part of a name, artist, or tag in the search bar at the top.
- **Browse** — click the **Frag** or **DEC** buttons to browse by category or artist.
- **Surprise me** — the two dice buttons pick a random formula for you.

Click any result to load it; the scene updates immediately.

## Badge colors

Each formula in the library has a small colored badge. It tells you how the formula will behave:

- **Green "Iteration"** — the formula runs as a per-iteration step inside the engine's main loop. That means you can **weave** it with other formulas. This is the richer mode for building hybrid and layered fractals.
- **Cyan "Standalone"** — the formula is a self-contained distance estimator that runs as a single unit. Renders correctly on its own, but **can't be woven** with another formula. **weavable only**, at the top, hides these.

This distinction mostly matters when you're building hybrid or layered fractals. If you're just exploring, either badge is a fine pick — both render.

## Custom imports

Paste \`.frag\` or GLSL source directly into the editor in the Workshop, or press **Load File**. GMT auto-detects the formula's shape and maps its parameters to on-screen sliders so you can tweak them like a built-in.

## Advanced controls

- **Mode selector** (Auto / Iteration / Standalone at the bottom): leave on **Auto**. GMT picks the right rendering path per formula automatically — Iteration when the formula supports it, Standalone otherwise. Force a specific mode only if you're investigating why a particular formula doesn't render as expected.
- **Show broken**: reveals formulas that can't be rendered in either mode. Off by default — mostly useful for formula authors debugging compatibility.

## References

- [3Dickulus's Fragmentarium Examples](https://github.com/3Dickulus/Fragmentarium_Examples_Folder)
- [Jon Baker's Distance Estimator Compendium](https://jbaker.graphics/writings/DEC.html)
`},"formula.transform":{id:"formula.transform",category:"Formulas",title:"Local Rotation",content:`
Turns space inside the formula, instead of turning the camera. In the **Formula** tab.

- **Pre Rotation**: before each step of the formula. Small angles already change the shape a lot, most of all on box and sponge fractals, whose folds then cut at a slant.
- **Post Rotation**: after each step.
- **World Rotation**: turns the finished fractal, without changing its shape. Use it to set the fractal straight against the light or the floor.

Right-click the control for degrees or radians.
`}},r={"weave.editor":{id:"weave.editor",category:"Formulas",title:"Weave Editor",content:`
A **weave** mixes several formulas into one. They take turns as the fractal is calculated, so each adds its own character. Most Mandelbulb3D scenes are weaves.

Open **Weave formulas** in the **Formula** tab. It shows the formula you have loaded, ready to add to. A few formulas run their own loop and can't be woven; the section then says **owns its loop**.

![A Mandelbulb with two steps of a Menger sponge.](help/weave.webp#349x487)

## Making one
1. **Add formula**: type a name and press **Enter**. The list has GMT's own formulas, the Mandelbulb3D ones, the **Box Folds**, and anything you imported.
2. Set when it runs (below).
3. Press **Build**. Its sliders then appear above, under its own name.

Each formula is a card. Drag a card to change the order, and use **✕** to remove it. **Restore current** goes back to the weave in the scene, and **Clear** starts over. Leave the name alone and the weave names itself.

## When each formula runs
The coloured strip shows which formula has each iteration.

- **Live** (the usual choice): the first formula is the **base** and runs all the time. Each other one is a layer over it. **Start** is its first iteration, **Interval** how often it returns, and **Beats** how many times in all (0 is endless). These sliders work at once and can be keyframed.
- **Baked**: the formulas run in order, each for as many iterations as you set. Put a **loop divider** between cards to play the part above it first, and repeat the part below. A change needs a new **Build**. It draws a little faster.

Switching between them keeps the pattern. **active** turns the whole weave off and on, to compare with the base.

## Good to know
- **Hybrid Box** adds the classic box fold before your formula.
- Sliders, keyframes and LFOs belong to their formula. Change the order and they go with it.
- **Rebuild** keeps your camera and your look.
`}},n={"formula.mandelbulb":{id:"formula.mandelbulb",category:"Formulas",title:"Mandelbulb",parentId:"formula.active",content:`
## The Math
The Mandelbulb is a 3D analogue of the Mandelbrot set constructed using Spherical Coordinates.
The iteration maps a point $(x,y,z)$ to spherical $(r, 	heta, phi)$, powers it by $n$, and adds the constant $c$.
$$ v 	o v^n + c $$

**Reference:** [Wikipedia: Mandelbulb](https://en.wikipedia.org/wiki/Mandelbulb)
**Credits:** Discovered by **Daniel White** and **Paul Nylander**.

## Parameters
- **Power**: The exponent $n$.
  - **8.0**: The classic "Broccoli" shape discovered by Daniel White.
  - **2.0**: A smooth, bulbous shape similar to a 3D Cardioid.
- **Phase (theta, phi)**: A two-axis control for the polar and azimuthal angle offsets. Theta warps the bulbs vertically; phi twists them horizontally.
- **Z Twist**: Applies a spatial twist along the Z-axis after the power function.
- **Radiolaria**: A two-axis control — the first slider toggles the Radiolaria mutation on/off, and the second sets the Y-coordinate clamp limit.

## Radiolaria Mode
Inspired by **Tom Beddard's** Pixel Bender implementation.
If Param E is enabled (> 0.5), the formula clamps the Y-coordinate *during* the iteration loop.
This creates hollow, skeletal structures that resemble microscopic Radiolaria shells.
- **Tip**: Set Coloring Mode to **Trap** to highlight the "cut" surfaces, which are assigned a trap value of 0.
`},"formula.riemannbrot":{id:"formula.riemannbrot",category:"Formulas",title:"Riemannbrot",parentId:"formula.active",content:`
## The Idea
Squaring a complex number does two things: it squares the length and it doubles the angle.
In 3D the angle becomes a **direction**, a point on a sphere. Riemannbrot squares the length and turns the direction with a **rational map of the Riemann sphere**, the kind of map that stretches equally in every direction.
$$ p(x) = |x|^d R(x / |x|) + c $$

That equal stretch is what makes the Mandelbrot set's bulbs round and its spirals true, and it carries over:
- Seen from the front (the XY plane) it **is** the Mandelbrot set: heart, head, needle, seahorse valley.
- The **minibrots** on the needle are whole 3D bodies, with filaments leaving them in every direction.
- There are no pinched poles.

**Credits:** the polyhedral maps are from **Peter Doyle** and **Curt McMullen**, *Solving the quintic by iteration* (1989), after **Felix Klein**. The Crown is a **McMullen** perturbation.

## Parameters
- **Power**: How the length grows. 2 is the Mandelbrot set, 3 and up are its many-headed relatives. Between whole powers a seam opens along the needle.
- **Form**: The map of directions.
  - **Mandelbrot**: One heart, one head, one needle.
  - **Tetrahedron, Octahedron, Cube, Icosahedron**: The set takes the symmetry of the solid. Try them at Power 3.
  - **Arms**: The same maps with every direction reversed: a small core with a Mandelbrot arm on each corner.
- **Rotation**: Turns every step. With the axis at its default (A 90°) it twists the set around the needle, and the needle itself stays exact.

These four shape the Mandelbrot form only:
- **Crown**: The size of the cap at each pole that is turned inside out. It grows the filaments into depth. At **0** the front slice is the exact Mandelbrot set on a smooth body.
- **Crown Turn**: Spins the crown.
- **Crown Points**: How many rays the crown has.
- **Flatten**: How deep the body is. 0 is an egg, 2 a cushion.

## Places to Visit
- The needle at **X = -1.755**: the largest minibrot.
- Seahorse valley, near **X = -0.75, Y = 0.1**: the spirals are shells.
- Turn on **Julia** for the matching 3D Julia sets.

## Tip
Smooth terraces where the head meets the heart mean the orbits ran out of **Iterations**: raise them.
`},"formula.appell":{id:"formula.appell",category:"Formulas",title:"Appell Spectral (Ghost)",parentId:"formula.active",content:`
## The Math
Implements a simplified Appell polynomial iteration. The non-conformal subtraction term destabilizes the surface, revealing skeletal interference patterns.
$$ P(x) = x^n - k|x|^2 $$

## The "Ghost" Visuals
Because this formula subtracts magnitude during iteration, it doesn't converge to a hard surface like a standard Mandelbrot.
Instead, it creates a field of "Interference Patterns".
This implementation is designed to be rendered as a **Volumetric Cloud** (using the Glow engine) rather than a solid object.

## Parameters
- **Interference**: The strength of the subtraction term $k$.
  - **0.0**: Standard "Lathe" fractal (Solid).
  - **0.33**: The theoretical Euclidean balance point.
  - **> 0.5**: Breaks the surface, revealing internal veins and structures.
- **Power**: The exponent of the iteration. Default 2.0 for classic behavior; higher values create more complex structures.
- **Ghost Shift**: Shifts the calculation into the 4th dimension. Use this to scan through the "inside" of the ghost.
- **Cloud Density**: Artificially softens the Distance Estimator to make the fractal look like a nebula.
- **Phase**: Rotational offset applied to the azimuthal angle during iteration. Creates twisted, spiraling structures.
`},"formula.mandelorus":{id:"formula.mandelorus",category:"Formulas",title:"Mandelorus (HyperTorus)",parentId:"formula.active",content:`
## The Concept
Standard 3D fractals like the Mandelbulb suffer from "Polar Distortion"—the texture gets pinched at the top and bottom poles (like the north pole of a globe).
The **Mandelorus** solves this by mapping the infinite fractal plane onto the surface of a **Torus** (Donut) instead of a Sphere.
This creates a **Solenoid** structure where the fractal wraps around the ring endlessly.

## The Math
1. Convert 3D position $(x,y,z)$ to Toroidal coordinates $(radius, angle, z)$.
2. The poloidal cross-section (the slice of the donut) forms a complex plane.
3. We iterate the Mandelbrot formula on this slice.
4. We apply a **Twist** rotation to the slice based on the angle around the ring.

## Parameters
- **Ring Radius**: The major radius of the donut. Controls the size of the "hole".
- **Twist (Sym)**: The most important control. Spins the fractal pattern around the ring. Linked to Power so that 1.0 = one full symmetry step.
  - **0.0**: Creates a "Lathe" effect (constant cross-section).
  - **Values > 0**: Creates twisting, cable-like structures that connect endlessly.
- **Power**: The exponent of the Mandelbrot set ($z^2$, $z^3$, etc).
- **Phase (Ring, Cross)**: A two-axis control — the first slider shifts the fractal along the length of the tube, the second rotates the cross-section slice.
- **Vert Scale**: Scales the vertical (Z) axis of the torus cross-section. Use this to squash or stretch the fractal vertically.

## Usage
Perfect for creating "Endless Tunnels" or "Ouroboros" structures. Fly the camera inside the tube for infinite loops.
`},"formula.mandelbar3d":{id:"formula.mandelbar3d",category:"Formulas",title:"Mandelbar 3D (Tricorn)",parentId:"formula.active",content:`
## The Math
The 3D extension of the Tricorn (Mandelbar) fractal. The iteration uses: $x' = x^2 - y^2 - z^2$, $y' = 2xy$, $z' = -2xz$. The conjugation (negation on $z'$) creates the distinctive tri-corner symmetry.

**Reference:** [Wikipedia: Tricorn (Mathematics)](https://en.wikipedia.org/wiki/Tricorn_(mathematics))

## Parameters
- **Param A (Scale)**: Scales the entire coordinate system before iteration.
- **Rotation (Vec3B)**: 3D rotation using direction + angle (Rodrigues formula). Pre-calculated for performance.
- **Offset (Vec3A)**: Shifts the fractal along X/Y/Z axes.
- **Param F (Twist)**: Twists space based on Z-depth.

## Characteristics
Unlike the Mandelbulb, the Mandelbar tends to be flatter with shelf-like structures and "tri-corner" symmetries. It often resembles alien ruins or stacked pagodas.
`},"formula.mandelterrain":{id:"formula.mandelterrain",category:"Formulas",title:"Mandel Terrain",parentId:"formula.active",content:`
## The Math
This is not a true 3D fractal, but a heightmap generator. It calculates the 2D Mandelbrot set ($z^2+c$) on the XZ plane and uses the iteration count or orbit trap distance to displace the Y (Height) coordinate.

**Reference:** [Wikipedia: Mandelbrot Set](https://en.wikipedia.org/wiki/Mandelbrot_set)
**Credits:** Mathematical basis by **Benoit B. Mandelbrot**.

## Parameters
- **Map Zoom**: Zoom level into the 2D complex plane. Uses exponential scaling (power of 2).
- **Pan (Real, Imag)**: A two-axis control that moves the fractal center coordinates on the complex plane.
- **Height: Distance Estimator**: Controls the vertical displacement strength based on the Distance Estimator.
- **Height: Layer 2 Gradient**: Adds secondary ripples driven by the "Layer 2" gradient brightness.
- **Height: SmoothTrap**: Adds spikey towers based on Orbit Trap proximity.

## Usage
Ideal for creating alien landscapes, canyons, and "Math Mountains".
`},"formula.quaternion":{id:"formula.quaternion",category:"Formulas",title:"Quaternion Julia",parentId:"formula.active",content:`
## The Math
Quaternions are a 4-dimensional number system ($x, y, z, w$). This formula iterates the classic $z^2+c$ using Quaternion multiplication.
Since our screens are 2D and the fractal is 4D, we view a **3D Slice** of the 4D object.

**Reference:** [Wikipedia: Quaternion](https://en.wikipedia.org/wiki/Quaternion)
**Credits:** Number system described by **William Rowan Hamilton**.

## Parameters
- **Julia C (W)**: The 4th coordinate of the Julia Constant $C$. Changing this "animates" the fractal as you move through the 4th dimension.
- **Slice W**: The w-coordinate of the 3D slice we are rendering.
- **Damping**: Adds momentum feedback to the iteration trajectory, creating smoother variants of the fractal (Kosalos variant).
- **Inversion Radius**: Enables spherical inversion pre-transform. When greater than 0, inverts space around the Inversion Center, creating inside-out shapes.
- **Inversion Angle**: Angular twist applied during the spherical inversion.
- **Rot 3D (XY, XZ)**: A two-axis control for 3D rotations on the XY and XZ planes before iteration.
- **Rot 4D (XW, YW)**: A two-axis control for 4D rotations on the XW and YW planes. Creates "inside-out" morphing effects unique to 4D objects.
- **Inversion Center**: A three-axis control (X, Y, Z) that sets the center point for the spherical inversion.

## History
Quaternions were described by William Rowan Hamilton in 1843. They are the "true" 3D/4D extension of complex numbers, but because valid multiplication requires 4 dimensions, 3D slices often look "cut off" or smooth compared to the Mandelbulb.
`},"formula.amazingbox":{id:"formula.amazingbox",category:"Formulas",title:"Amazing Box (Mandelbox)",parentId:"formula.active",content:`
## The Math
The Mandelbox is defined by a "Map and Fold" algorithm rather than a power function.
1. **Box Fold**: If a point is outside the box $[-1, 1]$, reflect it back in.
2. **Sphere Fold**: If a point is inside a small sphere, scale it up (inversion).
3. **Scale**: Multiply the vector by a scale factor.

**Reference:** [Wikipedia: Mandelbox](https://en.wikipedia.org/wiki/Mandelbox)
**Credits:** Discovered by **Tom Lowe (Tglad)** in 2010.

## Parameters
- **Scale**: The density multiplier. Positive values create solid cubes; negative values create hollow, lattice-like structures.
- **Min Radius**: The inner radius of the Sphere Fold (linear scaling region).
- **Folding Limit**: The size of the folding box.
- **Fixed Radius**: The outer radius of the Sphere Fold (inversion region).
- **Pre-Rotation**: A three-axis rotation (X, Y, Z) applied *before* the folds, creating diagonal symmetries.

## History
It is famous for resembling Borg cubes, sci-fi cities, and brutalist architecture.
`},"formula.marblemarcher":{id:"formula.marblemarcher",category:"Formulas",title:"Marble Marcher",parentId:"formula.active",content:`
## The Math
The formula from the game *Marble Marcher*. It is a specialized Menger Sponge Iterated Function System (IFS) that incorporates dynamic rotation and linear shifting in every step.
Algorithm: abs → Rot Z → Menger fold (sort descending) → Rot X → Scale → Shift.

**Credits:** Created by **CodeParade** for the game [Marble Marcher](https://codeparade.itch.io/marblemarcher).

## Parameters
- **Param A (Scale)**: The scaling factor.
- **Shift (Vec3A)**: Linear translation vector (X, Y, Z).
- **Rotation (Vec3B)**: X = Rot Z angle (after abs), Y = Rot X angle (after Menger fold). Pre-calculated sin/cos for performance.

## Usage
Produces highly dynamic, shifting geometric landscapes. Animate the Rotation and Shift parameters to see the geometry unfold and reconfigure itself.
**Tip:** Select **Chebyshev** distance metric in Quality for the classic look.
`},"formula.mengersponge":{id:"formula.mengersponge",category:"Formulas",title:"Menger Sponge",parentId:"formula.active",content:`
## The Math
Based on the classic Sierpinski carpet extended to 3D. It recursively subdivides a cube into 27 sub-cubes and removes the center of each face and the center of the cube.
Our implementation adds **Rotation** to the folding steps, creating "Non-Orthogonal" Mengers.

**Reference:** [Wikipedia: Menger Sponge](https://en.wikipedia.org/wiki/Menger_sponge)

## Parameters
- **Scale**: The scaling factor. Standard Menger is 3.0.
- **Offset**: A three-axis control (X, Y, Z) for the spacing between sub-cubes. Axes can be linked for uniform scaling or adjusted independently for stretched variations.
- **Rotation**: A three-axis rotation (X, Y, Z) applied to the coordinate system between iterations.
- **Center Z**: A toggle (0 or 1). When on, restores the full cubic symmetry so the sponge is centered. When off, you get a corner-aligned fractal.

## Visuals
With rotations set to 0, it looks like a perfect grid. Adding slight rotations creates complex, diagonal, interlocking machinery.
`},"formula.kleinian":{id:"formula.kleinian",category:"Formulas",title:"Kleinian",parentId:"formula.active",content:`
## The Math
Based on Kleinian groups and Limit Sets. It utilizes **Inversion in a Sphere** as its primary operation.
The formula repeats: Box Fold $	o$ Sphere Inversion $	o$ Scale $	o$ Shift.

**Reference:** [Wikipedia: Kleinian Group](https://en.wikipedia.org/wiki/Kleinian_group)
**Credits:** Named after **Felix Klein**.

## Parameters
- **Param A (Scale)**: Controls the size of the spheres.
- **Param B (X Offset)**: Shifts the structure horizontally.
- **Param C (Fold Size)**: Limit of the initial box fold.
- **Param D (K Factor)**: Controls the strength of the spherical inversion.

## Visuals
Resembles organic structures: coral reefs, sponge tissues, or jewelry. It lacks the hard edges of the Mandelbox.
`},"formula.pseudokleinian":{id:"formula.pseudokleinian",category:"Formulas",title:"Pseudo Kleinian",parentId:"formula.active",content:`
## The Math
A modification of the Kleinian formula that introduces a "Magic Factor" (Param D) to warp the inversion logic. It mixes the properties of a Menger Sponge with a Kleinian set.

**Reference:** [Wikipedia: Kleinian Group](https://en.wikipedia.org/wiki/Kleinian_group)

## Parameters
- **Param A (Box Limit)**: Size of the folding box.
- **Param B (Size C)**: Radius of the inversion sphere.
- **Param C (Power)**: Controls the mixing of the coordinate space.
- **Param D (Magic)**: Blends between standard Kleinian and chaotic variation.
- **Param E (Z Shift)**: Vertical offset.
- **Param F (Twist)**: Spatial twist.

## Visuals
Creates intricate, filigree-like patterns that look like carved ivory or 3D printed metal.
`},"formula.pseudokleinian06":{id:"formula.pseudokleinian06",category:"Formulas",title:"Pseudo Kleinian 06",parentId:"formula.active",content:`
## The Math
Scale-1 JuliaBox with "Thingy" distance estimator by Knighty and Theli-at. Each iteration applies a box fold, sphere fold, and Julia shift:

$$p \\leftarrow 2 \\cdot \\text{clamp}(p, -\\text{CSize}, \\text{CSize}) - p$$
$$k = \\max(\\text{Size} / r^2,\\; 1), \\quad p \\leftarrow k \\cdot p$$
$$p \\leftarrow p + C$$

The DE uses the "Thingy" shape — a twisted cylindrical cross-section controlled by Thickness (x, y).

**Sphere Inversion** wraps the infinite periodic tiling into a bounded sphere via Möbius inversion. InvRadius and InvCenter control the inversion sphere.

**Reference:** [Fractal Forums: Fragmentarium Pseudo Kleinian](http://www.fractalforums.com/3d-fractal-generation/fragmentarium-an-ide-for-exploring-3d-fractals-and-other-systems-on-the-gpu/msg32270/)

## Parameters
- **Size**: Sphere fold radius. 1.0 = scale-1 Julia box.
- **CSize**: Box fold half-size per axis. CSize.z also offsets z before the loop.
- **C**: Julia constant shift. Zero = pure Kleinian; non-zero = Julia variant.
- **Thickness**: x = TThickness (DE numerator), y = TThickness2 (cylindrical shell radius).
- **Inversion**: Toggle + InvRadius. Wraps infinite tiling into bounded sphere.
- **InvCenter**: Sphere inversion center. Classic value (1.15, 0.5, −2).
- **Offset**: Translates the Thingy DE shape origin.
- **DEoffset**: Subtracts from the final DE, inflating the surface.

## Visuals
Produces nested bubble lattices, soap-film geometries, and intricate Kleinian group limit sets. With inversion off, generates infinite periodic tunnel/room structures.
`},"formula.dodecahedron":{id:"formula.dodecahedron",category:"Formulas",title:"Dodecahedron",parentId:"formula.active",content:`
## The Math
Kaleidoscopic IFS with true dodecahedral symmetry. Uses 3 golden-ratio reflection normals based on Knighty's method:
- $n_1 = \\text{normalize}(-1, \\phi-1, 1/(\\phi-1))$
- $n_2 = \\text{normalize}(\\phi-1, 1/(\\phi-1), -1)$
- $n_3 = \\text{normalize}(1/(\\phi-1), -1, \\phi-1)$

Each iteration reflects across all 3 normals × 3 repetitions = **9 fold operations**, producing the full icosahedral/dodecahedral reflection group.

**Reference:** [Wikipedia: Regular Dodecahedron](https://en.wikipedia.org/wiki/Regular_dodecahedron)
**Credits:** Based on **Knighty's** Kaleidoscopic IFS (Syntopia 2010).

## Parameters
- **Param A (Scale)**: Expansion factor. Default 2.618 (golden ratio).
- **Param B (Offset)**: Separation of the faces.
- **Rotation (Vec3B)**: 3D rotation using direction + angle (Rodrigues formula). Pre-calculated for performance.
- **Shift (Vec3A)**: Linear offset in X/Y/Z.
- **Param F (Twist)**: Twists the arms of the fractal along the Z-axis.

## Visuals
Produces soccer-ball-like symmetries, icosahedral viruses, and crystalline stars.
`},"formula.amazingsurface":{id:"formula.amazingsurface",category:"Formulas",title:"Amazing Surface",parentId:"formula.active",content:`
## The Math
A hybrid fractal that combines Menger Sponge sorting logic with Kleinian/Mandelbox inversion.
The iteration process:
1. **Sort Axes**: Like a Menger Sponge ($x < y$, etc).
2. **Box Fold**: Clamps and reflects geometry.
3. **Sphere Inversion**: The "Kleinian" part.
4. **Shift & Scale**.

## Parameters
- **Param A (Scale)**: Main scaling factor.
- **Param B (Inv Max)**: Clamps the sphere inversion radius.
- **Param C (Box Size Z)**: Stretches the folding box.
- **Param D (Trans Z)**: Z-axis shift.
- **Param E (Pre-Scale)**: Scales input before folding.
- **Param F (Thickness)**: Defines the surface thickness.
`},"formula.phoenix":{id:"formula.phoenix",category:"Formulas",title:"Phoenix 3D",parentId:"formula.active",content:`
## The Math
A 3D generalization of the Phoenix set. Unlike Julia sets which depend only on $z_n$, Phoenix depends on the *previous* iteration $z_{n-1}$.
$$ z_n = z_{n-1}^p + c + K cdot z_{n-2} $$

**Reference:** [Wikipedia: Phoenix Set](https://en.wikipedia.org/wiki/Phoenix_set)

## Parameters
- **Power (p)**: The main exponent applied via spherical coordinates.
- **History Exp**: Exponent applied to the previous iteration value $z_{n-1}$. At 1.0 it is linear; higher values create more extreme feedback.
- **Twist**: Applies a spatial twist along the Z-axis before the power function.
- **History Depth**: Blends between $z_{n-1}$ (depth 0) and $z_{n-2}$ (depth 1) for deeper memory effects.
- **Distortion (Re, Im)**: A two-axis control for the historical influence $K$. The real and imaginary components control how the previous iteration feeds back into the current one.
- **Phase (theta, phi)**: A two-axis control for phase offsets applied to the spherical angles during the power function.
- **Stretch**: A three-axis control (X, Y, Z) for anisotropic stretching of the coordinates. Axes can be linked for uniform scaling.
- **Abs Fold**: A three-axis toggle (per-axis on/off) that applies absolute value folding after the power function, creating "Burning Phoenix" variants.
- **Pre-Rotation**: A three-axis rotation (X, Y, Z) applied before the power function.

## Visuals
Creates distorted, stretching shapes that look like pulling taffy or molten glass.
`},"formula.buffalo":{id:"formula.buffalo",category:"Formulas",title:"Buffalo 3D",parentId:"formula.active",content:`
## The Math
The Buffalo fractal — a Mandelbulb variant with **selective per-axis absolute value folding**. Ported from Mandelbulber via 3Dickulus, based on the original by youhn @ fractalforums.com.

The signature feature is choosing which axes get abs() applied before and after the power iteration. The default (abs on Y+Z post-iteration) creates the distinctive "buffalo horn" shape.

**Reference:** [Wikipedia: Burning Ship Fractal](https://en.wikipedia.org/wiki/Burning_Ship_fractal) (Mathematical cousin)

## Parameters
- **Param A (Power)**: The Mandelbulb exponent. Default 2 for the classic Buffalo shape.
- **Abs After Power (Vec3A)**: Per-axis absolute value toggles AFTER the power iteration (0=off, 1=on). Default: Y=1, Z=1 for the signature buffalo shape.
- **Abs Before Power (Vec3B)**: Per-axis absolute value toggles BEFORE the power iteration (0=off, 1=on). Default: all off.
- **Rotation (Vec3C)**: 3D rotation using direction + angle (Rodrigues formula).

## Visuals
With default post-abs Y+Z: creates the distinctive buffalo/horn shape. Try different abs combinations for varied symmetries. All axes on = classic Burning Ship style.
`},"formula.mixpinski":{id:"formula.mixpinski",category:"Formulas",title:"MixPinski",parentId:"formula.active",content:`
## The Math
A faithful port of **Darkbeam's** 4D Sierpinski-Menger hybrid from Fragmentarium. Alternates between two folding systems in 4D:
1. **Sierpinski folds**: 6 axis-pair reflections in 4D $(x+y, x+z, y+z, x+w, y+w, z+w)$, then uniform scale + offset.
2. **Menger folds**: Axis-aligned scale with Z abs-fold, creating the characteristic rectangular holes.

**Credits:** Original by **Darkbeam** (Fragmentarium).

## Parameters
- **Param A (Sierpinski Scale)**: Scale for the Sierpinski phase.
- **Param C (Menger Scale)**: Scale for the Menger phase.
- **Param B (W 4th Dim)**: Initial 4th dimension coordinate (w-component).
- **Sierpinski Offset (Vec3A)**: XYZ offset for the Sierpinski phase.
- **Menger Offset (Vec3B)**: XYZ offset for the Menger phase.
- **4D Offsets (Vec2A)**: X = Sierpinski W offset, Y = Menger W offset.
- **Rotation (Vec3C)**: 3D rotation (Rodrigues formula).

## Distance Estimator
Uses a custom 4D Chebyshev norm: $r = \\max(|x|, |y|, |z|, |w|)$, then $(r-1)/|dr|$.

## Visuals
Creates complex hybrid structures mixing tetrahedral and cubic symmetries — mechanical lattices, alien cityscapes, and intricate geometric patterns.
`},"formula.sierpinskitetrahedron":{id:"formula.sierpinskitetrahedron",category:"Formulas",title:"Sierpinski Tetrahedron",parentId:"formula.active",content:`
## The Math
The classic Sierpinski Tetrahedron (Tetrix) — a 3D IFS fractal built from reflective folds across tetrahedron face planes.
Each iteration applies 3 fold operations:
1. If $x + y < 0$: swap and negate $x, y$
2. If $x + z < 0$: swap and negate $x, z$
3. If $y + z < 0$: swap and negate $y, z$

Then scales and offsets the result.

**Reference:** [Wikipedia: Sierpinski Triangle (Higher Dimensions)](https://en.wikipedia.org/wiki/Sierpi%C5%84ski_triangle#Analogs_in_higher_dimensions)

## Parameters
- **Scale (Vec3C)**: Per-axis scale factor with linkable toggle for uniform scaling. Default 2.0.
- **Param B (Offset)**: Separation of child tetrahedrons.
- **Rotation (Vec3B)**: 3D rotation using direction + angle (Rodrigues formula). Pre-calculated for performance.
- **Shift (Vec3A)**: Linear offset in X/Y/Z.
- **Param F (Twist)**: Z-axis twist.

## Distance Estimator
Uses Linear (Unit 1.0) estimator: $(r-1)/dr$, correct for IFS with default scale 2 and offset 1.

## Visuals
Creates "Greeble" surfaces — patterns that look like highly detailed mechanical plating or cityscapes from a bird's eye view.
`},"formula.amazingsurf":{id:"formula.amazingsurf",category:"Formulas",title:"Amazing Surf",parentId:"formula.active",content:`
## The Math
A variation of the Amazing Box discovered by **Kali**. It adds a sinusoidal wave function to the iteration, creating organic, flowing forms.
$$ z 	o 	ext{Fold}(z) + sin(z) $$

**Credits:** Discovered by **Kali** (Fractal Forums).

## Parameters
- **Scale**: Box scale.
- **Min Radius**: Sphere fold radius.
- **Wave Freq**: Frequency of the sine waves.
- **Wave Amp**: Amplitude (height) of the sine waves.
- **Transform**: A three-axis control — X is Wave Twist (twists the wave direction), Y is Vertical Shift (shifts the waves up/down), and Z is available for additional effects.

## Visuals
Creates structures that look like melting machinery, flowing liquid metal, or alien biomechanical surfaces.
`},"formula.boxbulb":{id:"formula.boxbulb",category:"Formulas",title:"Box Bulb",parentId:"formula.active",content:`
## The Math
A direct hybrid of the Box Fold (Mandelbox) and the Mandelbulb.
In each iteration, it first applies a Box Fold, then feeds that result into the Mandelbulb Power function.

## Parameters
- **Param A (Power)**: Mandelbulb exponent.
- **Param B (Min Radius)**: Sphere fold inner radius.
- **Param C (Scale)**: Box fold scale.
- **Param D (Fixed Radius)**: Sphere fold outer radius.
- **Param E/F (Rotation)**: Rotates the coordinates between the Fold and the Power step.

## Visuals
Creates "Boxy Bulbs"—fractals that have the general shape of a Mandelbulb but with square, mechanical surface details.
`},"formula.mengeradvanced":{id:"formula.mengeradvanced",category:"Formulas",title:"Menger Advanced",parentId:"formula.active",content:`
## The Math
An advanced version of the Menger Sponge shader with expanded control over the folding axes and shifts.

**Reference:** [Wikipedia: Menger Sponge](https://en.wikipedia.org/wiki/Menger_sponge)

## Parameters
- **Param A (Scale)**: Size multiplier (3.0 is standard).
- **Param B (Offset)**: Spacing of the sponge.
- **Param C (Rot X)**: Rotates the X-axis fold.
- **Param D (Rot Z)**: Rotates the Z-axis fold.
- **Param E (Shift)**: Linear shift applied after scaling.
- **Param F (Twist)**: Global twist.

## Visuals
Capable of generating "impossible geometry", piping systems, and Escher-like architectural loops.
`},"formula.bristorbrot":{id:"formula.bristorbrot",category:"Formulas",title:"Bristorbrot",parentId:"formula.active",content:`
## The Math
A custom 3D polynomial fractal. No folding or spherical conversion — the asymmetric cross-terms between axes create sharp crystalline edges mixed with smooth bulb regions.
$$x' = x^2 - y^2 - z^2$$
$$y' = y(2x - z)$$
$$z' = z(2x + y)$$

**Credits:** Discovered by **Bristor** (Fractal Forums).

## Parameters
- **Param A (Scale)**: Overall size multiplier.
- **Param B (Offset)**: Y-axis linear offset.
- **Rotation (Vec3A)**: 3D rotation with direction + angle (rotation mode). Pre-calculated sin/cos.
- **Param C (Shift X)**: X-axis shift.
- **Param D (Twist)**: Z-axis twist.

## Visuals
Produces bulbous but distorted shapes, often with large smooth areas contrasted by sharp, bristly details (hence the name).
`},"formula.makinbrot":{id:"formula.makinbrot",category:"Formulas",title:"Makin Brot",parentId:"formula.active",content:`
## The Math
A custom 3D polynomial discovered by **Makin** (Fractal Forums). Uses a variation of the triplex multiplication:
$$x' = x^2 - y^2 - z^2$$
$$y' = 2xy$$
$$z' = 2z(x - y)$$

## Parameters
- **Param A (Scale)**: Size multiplier.
- **Rotation (Vec3B)**: 3D rotation using direction + angle (Rodrigues formula). Pre-calculated for performance.
- **Shift (Vec3A)**: Linear offset in X/Y/Z.
- **Param F (Twist)**: Z-axis twist.

## Visuals
Known for creating "Pagoda" shapes and deeply stacked, ornate structures.
`},"formula.tetrabrot":{id:"formula.tetrabrot",category:"Formulas",title:"Tetrabrot",parentId:"formula.active",content:`
## The Math
A pseudo-4D fractal. It uses a specific "Tetrahedral Squaring" function on a 4-component vector, then projects it down to 3D.

**Reference:** [Wikipedia: Quaternion](https://en.wikipedia.org/wiki/Quaternion) (Mathematical basis)

## Parameters
- **Param A (Julia C/W)**: The 4th dimensional constant.
- **Param B (Slice W)**: The 4th dimensional slice plane.
- **Param E (Rot Z)**: Rotation in the Z plane.
- **Param F (Rot X)**: Rotation in the X plane.

## Visuals
Similar to the Quaternion set but often produces more geometric, diamond-like symmetries.
`},"formula.modular":{id:"formula.modular",category:"Formulas",title:"Modular Builder",parentId:"formula.active",content:`
## The System
The Modular Builder allows you to construct your own fractal equation by chaining operations together.
Instead of a fixed equation, you drag-and-drop operations in the **Graph** tab.

## Node Types
- **Transforms**: Rotate, Scale, Translate, Twist.
- **Folds**: Box Fold, Sphere Fold, Abs, Plane Fold.
- **Fractals**: Mandelbulb, Menger.
- **Combiners (CSG)**: Union, Subtract, Intersect, Smooth Union.

## Usage
1. Open the **Graph** tab (or switch Formula to "Modular").
2. Right-click to add nodes.
3. Connect **Input (Z)** $	o$ **Nodes** $	o$ **Output (Distance)**.
4. Bind node parameters to global sliders (Param A-F) to animate them.
`},"formula.juliamorph":{id:"formula.juliamorph",category:"Formulas",title:"Julia Morph",parentId:"formula.active",content:`
## The Math
This formula creates a 3D volume by stacking 2D Julia sets along the Z-axis.
Instead of a single constant $C$, the value of $C$ interpolates from a Start value to an End value as $Z$ changes.

## Parameters
- **Height (Z Scale)**: Controls the vertical extent of the Julia stack.
- **Slice Interval**: Spacing between repeating slices. Set to 0 for a continuous solid.
- **Slice Thickness**: The width of each slice. Creates disjointed, floating layers (like MRI scans or topographic maps).
- **Start C**: A two-axis control (Real, Imaginary) for the Julia constant at the bottom of the stack.
- **End C**: A two-axis control (Real, Imaginary) for the Julia constant at the top. The constant smoothly interpolates between Start C and End C along the height.
- **Twist**: Rotates the 2D Julia cross-section around the center as Z changes, creating spiraling structures.
- **Bend**: Curves the entire column along the X-axis. Positive and negative values bend in opposite directions.
- **Taper**: Scales the cross-section based on Z position — positive values make the top wider, negative makes it narrower.
`},"formula.borromean":{id:"formula.borromean",category:"Formulas",title:"Borromean (Cyclic)",parentId:"formula.active",content:`
## The Math
Treats 3D space as three coupled 2D complex planes (XY, YZ, ZX). The output of one plane feeds into the next, creating a cyclic "Rock-Paper-Scissors" feedback loop. This produces tetrahedral symmetries and solid, non-spherical shapes without using spherical coordinates.

## Parameters
- **Param A (Power)**: Exponent applied to each axis component. Default 2.0.
- **Param B (Connection)**: The "Link Strength" — controls coupling between planes via cross-terms. Higher values create more interlocking geometry.
- **Param C (Repulsion)**: The "Subtractive Force" — how much adjacent axis power is subtracted. Creates voids and cavities.
- **Param D (Balance)**: "Mixing Force" — adds a third axis into each equation, breaking bilateral symmetry.
- **Param E (Phase)**: Phase shift rotation applied per iteration.
- **Param F (Invert)**: Sign flip toggle for the connection cross-terms. Switches between two distinct fractal families.

## Visuals
Creates unique tetrahedral and cubic symmetries that look fundamentally different from spherical-coordinate fractals like the Mandelbulb. Good for crystalline, mineral-like structures.
`},"formula.kalibox":{id:"formula.kalibox",category:"Formulas",title:"Kali Box",parentId:"formula.active",content:`
## The Math
A Mandelbox variant by **Kali** (fractalforums.com), optimized by **Rrrola**. The iteration combines:
1. **Rotation** around the (1,1,0) axis
2. **Abs-fold + Translation** (classic box fold)
3. **Clamped Sphere Inversion** (Rrrola's optimization)
4. **Scale and add constant**

**Credits:** Original by **Kali** (fractalforums.com), sphere inversion optimization by **Rrrola**.

## Parameters
- **Param A (Scale)**: Overall scaling factor. Default 2.043.
- **Param B (MinRad2)**: Minimum radius squared for the sphere inversion clamp. Controls "density" of detail.
- **Translation (Vec3A)**: Added after the abs-fold. Primary shape control.
- **Param F (Rotation)**: Axis-angle rotation around (1,1,0), applied each iteration.

## Visuals
Produces organic, cave-like structures and alien landscapes. Less "boxy" than the standard Mandelbox due to the rotation and clamped inversion.
`},"formula.mandelmap":{id:"formula.mandelmap",category:"Formulas",title:"MandelMap (Unrolled)",parentId:"formula.active",content:`
## The Math
"Unrolls" the Mandelbulb surface onto a flat plane using coordinate projection. The XZ plane maps to angles on the bulb surface, and Y maps to radius offset. Three projection modes are available.

## Projections (Param D)
- **Spherical (0)**: Mercator-like mapping. Classic look, distorts at poles.
- **Cylindrical (1)**: Unwraps to an infinite vertical column. No polar distortion.
- **Toroidal (2)**: Wraps around a donut. Seamless tiling in all directions.

## Parameters
- **Param A (Power)**: Mandelbulb exponent. Default 8.0.
- **Param B (Height Amp)**: Controls how Y maps to radius offset (vertical amplitude).
- **Param C (Map Scale)**: Scales XZ coordinates before projection (texture density).
- **Param D (Projection)**: Dropdown — Spherical / Cylindrical / Toroidal.
- **Phase (Vec2A)**: Phase shifts for theta and phi angles. Includes "Symmetry Shift" compensation to lock features in place as they mutate.

## Visuals
Creates infinite fractal terrains, tileable surfaces, and seamless textures. The Toroidal mode is perfect for endless tunnels and looping worlds.
`},"formula.mandelbolic":{id:"formula.mandelbolic",category:"Formulas",title:"MandelBolic",parentId:"formula.active",content:`
## The Math
The MandelBolic is a true 3D geometric extension of the Mandelbrot set into Hyperbolic 3-Space using the Poincaré-Ahlfors extension.

This approach bypasses the limitations of 3D algebra by preserving perfect spherical bulbs, exact periodicity, and the true 3D cardioid core without the "smeared" artifacts of standard 3D fractals.

## The Ahlfors Extension
The formula uses a conformal mapping that extends the complex plane into hyperbolic 3-space:
$$ M = (|Z|^2 - T^2) / |Z|^2 $$

Where Z is the 2D complex plane (x, y) and T is the hyperbolic height (z).

## Parameters
- **Param A (Power)**: The exponent of the iteration. Default is 2.0 for classic Mandelbrot behavior.
- **Param B (Hyp. Scale)**: Scales the hyperbolic height growth. Controls how fast the Z-dimension expands.
- **Param C (Conformal Shift)**: Distorts the hyperbolic mapping. Creates unique geometric variations.
- **Param D (Phase Twist)**: Adds rotational offset during iteration. Creates spiraling arms.
- **Param E (Z-Offset)**: Constant offset added to the Z coordinate each iteration.
- **Param F (Trap Scale)**: Scales the orbit trap distance for coloring.

## Visuals
Creates organic, bulbous structures with perfect spherical details. The hyperbolic extension produces unique "saddle" and "feather" filaments that differ from standard Mandelbulb fractals.
`},"formula.claude":{id:"formula.claude",category:"Formulas",title:"Claude",parentId:"formula.active",content:`
## Origin
This formula was designed by **Claude** (Anthropic's AI) as a self-portrait in mathematics. Given the prompt *"create a fractal that embodies Claude,"* it chose the golden ratio $\\phi$ as the unifying principle — a constant that appears in nature, art, and geometry as the archetype of harmony emerging from simple rules. The result is a fractal where every structural element traces back to $\\phi$: the fold planes, the rotation axis, and the default parameters.

## The Math
A harmonic resonance fractal built entirely on the golden ratio $\\phi = (1+\\sqrt{5})/2$.

The iteration combines four operations:

1. **Icosahedral Fold** — Three reflections across planes whose normals are constructed from $\\phi$:
   - $n_1 = \\text{normalize}(-1,\\; \\phi\\!-\\!1,\\; 1/(\\phi\\!-\\!1))$
   - $n_2 = \\text{normalize}(\\phi\\!-\\!1,\\; 1/(\\phi\\!-\\!1),\\; -1)$
   - $n_3 = \\text{normalize}(1/(\\phi\\!-\\!1),\\; -1,\\; \\phi\\!-\\!1)$
   These create partial icosahedral (5-fold) symmetry in a single pass of 3 reflections.

2. **Harmonic Fold** — A 4th reflection plane whose normal is $n_3$ rotated around the **golden axis** $(1, \\phi, 0)$ by the Harmonic angle, using the Rodrigues formula. This is unique to this formula — no other IFS fractal has a continuously-variable fold normal direction.

3. **Sphere Inversion** — Clamped Mandelbox-style: points inside Inner R² are scaled by $\\text{Fix}/\\text{Inner}$, points between Inner R² and Fix R² are inverted by $\\text{Fix}/r^2$. Creates recursive depth.

4. **IFS Scale + Offset** — Standard $z = S \\cdot z - \\text{offset} \\cdot (S-1)$, centering the attractor at the Offset position.

## Parameters
- **Param A (Scale)**: Main IFS expansion factor. Default 2.0.
- **Param B (Harmonic)**: Angle (radians) that sweeps the 4th fold plane around the golden axis. Like an overtone enriching a fundamental frequency.
  - **0.0**: 4th fold coincides with $n_3$ (redundant — pure icosahedral base).
  - **0.61**: Default. Creates rich structural variation.
  - **±π**: Maximum deviation from base symmetry.
- **Param C (Inner R²)**: Sphere fold inner radius squared. Smaller = more recursive detail.
- **Param D (Fix R²)**: Sphere fold fixed radius squared. Controls where inversion activates.
- **Offset (Vec3A)**: 3D IFS center. The fractal attractor converges at this point.
- **Rotation (Vec3B)**: Pre-fold 3D rotation (azimuth/pitch/angle, Rodrigues formula). Changes which region of space enters each fold sector.
- **Param F (Twist)**: Position-dependent rotation along the Y-axis. Creates spiraling arms.

## The Golden Ratio Connection
$\\phi$ appears at every level of this fractal:
- **Fold normals** $n_1, n_2, n_3$ — constructed from $\\phi$ and $1/\\phi$
- **Golden axis** $(1, \\phi, 0)$ — an icosahedral vertex direction, used as the harmonic sweep axis
- **Default harmonic angle** 0.61 $\\approx 1/\\phi$ — the golden ratio conjugate

## Visuals
Produces organic, layered structures with pentagonal symmetry undertones. The harmonic fold creates smooth structural transitions as you sweep through the parameter — like zooming through different "perspectives" of the same golden-ratio geometry. Best explored with the Rotation control to find different viewpoints of the fold structure.
`},"formula.rhombicdodecahedron":{id:"formula.rhombicdodecahedron",category:"Formulas",title:"Rhombic Dodecahedron",parentId:"formula.active",content:`
## The Math
Catalan solid fractal — the dual of the cuboctahedron. Uses the RD's own face normals as fold planes, NOT the standard Knighty fold. Reflecting through $(1,\\pm 1,0)/\\sqrt{2}$ and $(0,1,\\pm 1)/\\sqrt{2}$ generates the chiral octahedral group (24 elements), producing a fold domain bounded entirely by RD face planes.

In this domain the RD SDF simplifies to a single cutting plane: $d = (x + y - s) / \\sqrt{2}$.

This gives true rhombic dodecahedral geometry at ALL iteration levels.

**Reference:** [Wikipedia: Rhombic Dodecahedron](https://en.wikipedia.org/wiki/Rhombic_dodecahedron)

## Parameters
- **Scale**: IFS expansion factor. Default 2.0.
- **Offset**: Size of the cutting plane / face separation.
- **Rotation (Vec3B)**: 3D pre-fold rotation (Rodrigues formula).
- **Shift (Vec3A)**: Linear offset in X/Y/Z.
- **Twist**: Spatial twist deformation.

## Visuals
Produces fractal structures with rhombic (diamond-shaped) faces at every zoom level. 12 faces arranged in octahedral symmetry.
`},"formula.rhombictriacontahedron":{id:"formula.rhombictriacontahedron",category:"Formulas",title:"Rhombic Triacontahedron",parentId:"formula.active",content:`
## The Math
The 3D shadow of a 6-dimensional hypercube — Buckminster Fuller's favorite shape. 30 golden-ratio rhombic faces with full icosahedral symmetry.

The Knighty icosahedral fold planes are icosidodecahedron vertex normals — the RT's own face normals. After folding, the domain concentrates near the z-axis where the cutting plane simplifies to $d = z - s$.

This gives correct RT geometry at all iteration levels.

**Reference:** [Wikipedia: Rhombic Triacontahedron](https://en.wikipedia.org/wiki/Rhombic_triacontahedron)

## Parameters
- **Scale**: IFS expansion factor. Default 1.618 (the golden ratio).
- **Offset**: Size parameter controlling face separation.
- **Rotation (Vec3B)**: 3D pre-fold rotation (Rodrigues formula).
- **Shift (Vec3A)**: Linear offset in X/Y/Z.
- **Twist**: Spatial twist deformation.

## Visuals
Produces icosahedral-symmetry fractals with 30 rhombic faces. The golden ratio appears naturally in the face proportions.
`},"formula.coxeter":{id:"formula.coxeter",category:"Formulas",title:"Coxeter",parentId:"formula.active",content:`
## The Math
A parameterized Coxeter symmetry fractal that continuously interpolates between the three finite reflection groups in 3D:

- **N = 3**: Tetrahedral [3,3]
- **N = 4**: Octahedral [3,4]
- **N = 5**: Icosahedral [3,5]
- **Fractional N**: Novel intermediate symmetries unique to this formula

## Parameters
- **Scale**: IFS expansion factor.
- **Offset**: Size parameter.
- **Symmetry N**: The Coxeter group order. Sweep from 3 to 5 to morph the geometry.
- **Rotation (Vec3B)**: 3D pre-fold rotation.
- **Shift (Vec3A)**: Linear offset.
- **Twist**: Spatial twist deformation.

## Visuals
Explore fractional N values to discover shapes that don't exist in classical geometry — smooth interpolations between tetrahedral, octahedral, and icosahedral symmetry.
`},"formula.cuboctahedron":{id:"formula.cuboctahedron",category:"Formulas",title:"Cuboctahedron",parentId:"formula.active",content:`
## The Math
Archimedean solid fractal — the rectification of both the cube and octahedron. Uses the Knighty octahedral fold with a cutting-plane distance estimator. 14 faces (8 triangles + 6 squares).

**Reference:** [Wikipedia: Cuboctahedron](https://en.wikipedia.org/wiki/Cuboctahedron)
**Credits:** Based on **Knighty's** Kaleidoscopic IFS.

## Parameters
- **Scale**: IFS expansion factor.
- **Offset**: Face separation / size.
- **Rotation (Vec3B)**: 3D pre-fold rotation.
- **Shift (Vec3A)**: Linear offset.
- **Twist**: Spatial twist deformation.

## Visuals
Produces fractals with mixed triangular and square faces — a geometry that appears in crystal structures (face-centered cubic packing).
`},"formula.greatstellateddodecahedron":{id:"formula.greatstellateddodecahedron",category:"Formulas",title:"Great Stellated Dodecahedron",parentId:"formula.active",content:`
## The Math
One of the four Kepler-Poinsot polyhedra — a stellated dodecahedron. Uses the Knighty icosahedral fold with a stellation-depth parameter.

**Reference:** [Wikipedia: Great Stellated Dodecahedron](https://en.wikipedia.org/wiki/Great_stellated_dodecahedron)

## Parameters
- **Scale**: IFS expansion factor.
- **Offset**: Size parameter.
- **Stellation**: Controls how far the star points extend outward.
- **Rotation (Vec3B)**: 3D pre-fold rotation.
- **Shift (Vec3A)**: Linear offset.
- **Twist**: Spatial twist deformation.

## Visuals
Produces spiky, star-like fractals with icosahedral symmetry. The stellation parameter interpolates between a dodecahedron and the fully stellated form.
`}},s={"panel.formula":{id:"panel.formula",category:"Parameters",title:"Formula Parameters",content:`
The **Formula** tab: the shape of the fractal.

A fractal is one small calculation repeated many times. Each point in space goes through it over and over. Points that stay near the centre are solid, and points that fly away are empty.

## Iterations
How many times the calculation is repeated. More iterations give finer detail and take longer to draw.

![The same Mandelbulb with more and more iterations.](help/iterations.webp#479x117)

## The formula's own sliders
They are different for each formula. The first is usually the strongest: **Power** for the Mandelbulb, **Scale** for the box fractals. Right-click a slider for help on the formula itself.

The **☰** beside the formula's name can **Randomize** them all, with a **Random Strength**.

## Below the sliders
- **Julia**: one shape for every point you pick. See **Julia Mode**.
- **Local Rotation**: turns space inside the formula.
- **Burning Mode**: folds every coordinate to its positive side, for sharp, ship-like shapes. **Mix** blends it in.
- **Weave formulas**: mix several formulas into one.
- **Distance Estimator** (experts): how the distance to the surface is worked out. Change it if a shape has holes or slices.
- **LFO Modulators**: make sliders move by themselves.
`},"hybrid.mode":{id:"hybrid.mode",category:"Formulas",title:"Hybrid Box",content:`
Folds space like a Mandelbox before, or in between, the steps of another formula. It gives organic shapes a built, architectural look.

It is part of the weave editor: open **Weave formulas** in the **Formula** tab and choose from **Hybrid Box**. The fold becomes a card like any other, so you can set when it runs and change its sliders. The single **Box Folds** are also in the list behind **Add formula**.

**New Scene…** in the File menu can start a scene with it, under **Geometry**.

Scenes made with the old Hybrid Box open as weaves and look the same.
`},"julia.mode":{id:"julia.mode",category:"Formulas",title:"Julia Mode",content:`
Normally every point in space puts its own position into the formula. In Julia mode they all use **one** position, the one you choose. Each choice gives a different shape.

![A Mandelbulb and one of its Julia sets.](help/julia.webp#480x200)

1. Turn on **Julia** in the **Formula** tab.
2. Click **Pick Coordinate**, then drag over the fractal. The shape follows.
3. Fine-tune it with **X**, **Y** and **Z**.

Points near the edge of the normal shape give the most interesting ones. Animating X, Y and Z gives smooth, living movement.

Named after Gaston Julia. More: [Julia set](https://en.wikipedia.org/wiki/Julia_set) on Wikipedia.
`}},l={"ui.controls":{id:"ui.controls",category:"UI",title:"Panels and Tabs",content:`
The panels hold everything about the scene, in tabs at the right and the left of the window.

- **Drag a tab** to another place in the bar, to the other side, or out over the picture to make it a window. Close the window to put it back.
- **Drag a panel's edge** to make it wider.
- The **arrow** at the top folds a side away.
- Drop a scene file anywhere to open it.

## At the right
- **Formula**, **Scene**, **Shader**, **Gradient**, **Quality**
- **Light**, in Advanced Mode

## At the left
- **View Camera Manager**: saved views and framing guides.
- **Audio**: sliders that follow sound.
- **Drawing**: when you turn on **Drawing Tools** in the System menu.
- **Graph**: while the formula is **Modular**.
- **Shader Compiler**: in Advanced Mode.

## Advanced Mode
The **\`** key, or the last switch in the **System** menu, shows more controls in every panel, and more entries in that menu.
`},"ui.viewport":{id:"ui.viewport",category:"UI",title:"The Picture",content:`
## Render Region
Mark a part of the picture and only that part goes on improving. Good for checking a detail, or for cleaning one noisy corner.

![A render region, with its samples and size at the top.](help/render-region.webp#480x340)

1. Click the **crop** button in the top bar and drag a box.
2. Drag the box to move it, or its handles to change its size.
3. **⟳** changes how many samples it takes. The second pair of numbers is how much the picture still changes, and where it may stop.
4. **✕** removes it.

## Pick Focus
With **Camera Blur** on, click **Pick Focus** in the **Scene** tab, then click what should be sharp. See **Camera Blur**.

## Light handles
The last button in the light bar shows each light in the picture.
- Drag an **arrow** along one axis, a **square** along two, or the **circle** freely.
- The **anchor** below attaches the light to the camera, or to the scene.
`},"ui.colorpicker":{id:"ui.colorpicker",category:"UI",title:"Color Picker",content:`
The application uses a compact, high-precision **HSV Slider** system.

## Usage
- **Hue (H)**: Top bar. Shows the spectrum of colors.
- **Saturation (S)**: Middle bar. Intensity of color (Left=White, Right=Vivid).
- **Value (V)**: Bottom bar. Brightness (Left=Black, Right=Bright).

## Context Menu
**Click** or **Right-click** the color swatch (square on the left) to access:
- **Copy/Paste**: Transfer hex codes between pickers.
- **History**: Quickly revert to recently used colors.
- **Quick Picks**: Pure White/Black shortcuts.
`},"ui.gradient_editor":{id:"ui.gradient_editor",category:"UI",title:"Gradient Editor",content:`
A spline-based color ramp editor used for surface coloring.

## Interaction
- **Add Knot**: Click anywhere on the bottom track. In **Step** mode, new knots inherit the held color instead of interpolating.
- **Move Knot**: Drag a knot left/right.
- **Remove Knot**: Drag a knot away from the track or press Delete.
- **Select Multiple**: Drag a selection box or **Shift+Click** knots.
- **Duplicate Knot**: **Ctrl+Drag** a knot to duplicate it.
- **Bias**: Drag the diamond handle between knots to shift the interpolation midpoint. Hidden in **Step** mode (no effect).

## Interpolation Modes
Each knot controls how color transitions to the next knot:
- **Linear**: Straight RGB blend (default).
- **Step**: Hard color switch at the next knot boundary — no blending.
- **Smooth**: Smoothstep easing (ease-in/ease-out).

## Multi-Selection
Select 2+ knots to reveal **bracket handles**:
- **Drag the selection area** to move all selected knots together.
- **Drag the [ ] brackets** on either side to scale/compress the selection. Dragging a bracket past the opposite side inverts the knot order.
- **Ctrl+Drag the selection area** to duplicate the selected knots.

## Presets, Curves, Adjust and Paint
The tabs above the bar open under the knots, one at a time. **Presets** has every gradient you can choose; the others change the whole gradient at once. Click a knot and its colour, position, bias and interpolation take their place; click it again to go back.

## Context Menu
Right-click the bar, or press **☰**, for:
- **Copy** and **Paste** gradients.
- **Distribute**: Evenly space selected knots.
- **Invert**: Flip the gradient.
- **Double Stops**: Increase resolution.
- **Bias Handles**: Toggle visibility of bias diamond handles.
- **Reset Default**: Restore the gradient to its default state.
- **Delete Selected**: Remove all currently selected knots.
- **Output**: Switch color space (sRGB, Linear, Inverse ACES).
`},"ui.histogram":{id:"ui.histogram",category:"UI",title:"Histogram & Auto-Levels",content:`
The Histogram visualizes the distribution of values across the fractal surface.

## Why is it useful?
Fractal coloring is based on mapping a value (like Orbit Trap distance) to a gradient.
If the mapping range doesn't match the actual values in the fractal, the image will look flat (all one color) or washed out.

## Controls
- **Graph**: Shows frequency of values. Tall bars mean "lots of pixels have this value".
- **Range Handles**: Drag the left/right handles to define the start/end of the gradient.
- **Auto**: Automatically analyzes the frame and sets the range to cover the most interesting data (ignoring background noise).
- **Refresh**: Manually re-scan the frame (useful if Auto is off to save performance).
`},"ui.slider":{id:"ui.slider",category:"UI",title:"Sliders",content:`
![A slider and its parts.](help/slider.webp#480x135)

- **Track**: drag it.
- **Number**: drag it for fine changes, or to go past the ends of the track. Click it to type.
- **Shift** while dragging is 10 times faster, **Alt** 10 times finer.
- The **bright line** is the value the formula or the preset gave it. The **right end** of the track resets to the default.
- The **diamond** adds a keyframe at the timeline's current frame. It is filled on a frame that has one. Right-click it for more.
- **Right-click** the slider for help and **Reset to Default**.

A line that moves on the track shows an LFO or an audio link at work.
`},"ui.vector":{id:"ui.vector",category:"UI",title:"Vector3 & Vector2 Controls",content:`
Multi-axis numeric controls for position, rotation, and transformation parameters.

## Translation Mode (Default)
Standard X, Y, Z (or X, Y) axis controls.
- **Axis Labels**: X (red), Y (green), Z (blue)
- **Drag**: Adjust individual axis values
- **Double-click Label**: Reset that axis to its default value

## Rotation Mode
Automatically activated for rotation parameters (detected by "rot" in the name).
Displays a **Heliotrope** direction visualizer alongside the numeric inputs.

### Heliotrope (Direction Visualizer)
The circular widget shows the rotation direction in 3D space.
- **Center Dot**: Points toward the camera (forward)
- **Arrow**: Shows the direction the rotation is pointing
- **Boundary Ring**: Represents 90° from center
- **Drag**: Change azimuth (horizontal) and pitch (vertical)
- **Shift + Drag**: Constrain to single axis
- **Alt + Drag**: High precision mode
- **Double-click**: Reset both angles to 0

### Rotation Axes (A, P, ∠)
- **A (Azimuth)**: Horizontal rotation angle (-π to +π)
- **P (Pitch)**: Vertical tilt angle (-π/2 to +π/2)
- **∠ (Angle)**: Additional rotation around the direction vector (vec3 only)

### Unit Display
- **Right-click** the control to toggle between Degrees (°) and Radians (π)
- Display shows 1 decimal, text input accepts up to 6 decimals
- In π mode, type values like "0.5π" or "90°"
`},"panel.drawing":{id:"panel.drawing",category:"UI",title:"Drawing and Measuring",content:`
Draws rectangles and circles into the scene and shows their size, in the fractal's own units. Turn on **Drawing Tools** in the **System** menu.

![A rectangle on the surface, with its size.](help/drawing.webp#480x290)

1. Choose **RECT** or **CIRCLE**, and press **START DRAWING**.
2. Drag in the picture.

**Drawing Plane Origin** is where the shape lies: **Global Zero** through the centre of the scene, **Surface Probe** at the distance of the surface in front of you.

## Keys while you drag
- **Alt**: from the centre outward
- **Shift**: a true square or circle
- **X**: flat against the nearest axis
- **Space**: move the starting point

Every shape is in the **Measurement List**. The **✕** on a shape removes it.
`},"panel.webcam":{id:"panel.webcam",category:"UI",title:"Webcam Overlay",content:`
> **REQUIRES ADVANCED MODE**

Overlays a live webcam feed on top of the viewport. Useful for recording tutorials, live streaming, or picture-in-picture compositions.

## Features
- **Drag & Resize**: Move and resize the webcam window directly in the viewport.
- **Crop**: Drag the edge handles to crop the feed.
- **Blend Modes**: Normal, Screen, Overlay, Lighten, Difference.
- **Opacity**: 0-3x range (values above 1 boost brightness).
- **3D Tilt**: Applies perspective rotation for a dynamic look.
- **CRT Scanlines**: Retro scanline effect overlay.

## Input Visualization
When enabled, also displays an overlay showing currently pressed keys (WASD, modifiers, mouse buttons, scroll) with fade animations. Useful for tutorials.
`},"panel.camera_manager":{id:"panel.camera_manager",category:"UI",title:"Camera Manager",content:`
Keeps views, and helps you frame them. Open it with **View Camera Manager** in the camera menu.

![Quick views at the top, saved cameras below.](help/camera-manager.webp#480x324)

- **Quick views**: straight on from a side, **ISO** for a corner, and **RESET** for the formula's opening view. The straight ones switch to **Orthographic**; ISO and RESET switch back.
- **New Camera** keeps the view you have, with its lens. Click a saved camera to glide there.
- A name in **orange with a star** means you moved since. The **disk** saves the new view over it, and **Deselect** lets go of it.
- Double-click a name to change it. Drag to reorder: the first nine are the slots for the keys **1** to **9**.
Cameras are saved inside the scene.

## Composition Guide
Lines over the picture, to frame by: **Rule of Thirds**, **Golden Ratio**, **Grid**, **Center Mark**, **Diagonal**, **Spiral** and **Safe Areas**. Set their colour, opacity and thickness. They are never in the saved picture.
`},"ui.resolution":{id:"ui.resolution",category:"UI",title:"Picture Size",content:`
Click **Fixed** at the top left of the picture to give it a size of its own, instead of filling the window. Use it to frame a picture for a certain shape, such as a square or an upright phone screen.

- The **size** opens a list of common formats, with **Custom…** for your own. Drag it up or left for larger.
- **0.25x** to **2x** draws fewer or more pixels at the same size. Less is faster; 2x is sharper.
- **Fill** goes back to the whole window.
- Where the size is larger than the window, the picture is scaled down to fit.

For one large picture you do not need this: use **High-res render** in the top bar.
`},"panel.engine":{id:"panel.engine",category:"UI",title:"Shader Compiler",content:`
> **REQUIRES ADVANCED MODE**

Chooses what is built into the shader, the program your graphics card runs. Leave out what a scene does not use and it draws faster. Open it with **Shader Compiler Panel** in the **System** menu.

- **Green dot**: built in.
- **Yellow dot**: changed, and waits for **Apply**.
- **Blue dot**: works at once.

Changes wait until you press **Apply**, then compile together. The line at the bottom says about how long that takes.

For everyday use the **Viewport Quality** menu in the top bar does the same with one click.
`},"ui.settings":{id:"ui.settings",category:"UI",title:"Settings",content:`
Open them with **Settings…** in the **System** menu. They are kept in this browser, not in your scenes.

- **Interface**: the colours of the window (**Dark**, **Grey**, **Light Grey**, **Light**, or your own), **High contrast**, and the phone or desktop **Layout**. **Invert look Y** turns the mouse around in Fly mode.
- **Files**: **Autosave**, and how often it runs. Below it is everything GMT keeps in this browser.
- **Hardware**: what GMT found out about your graphics card, and the precision it uses. Lower it only if pictures are broken or very slow. **Reset to Detected** puts it back.
`},"ui.new_scene":{id:"ui.new_scene",category:"UI",title:"New Scene",content:`
**New Scene…** in the **File** menu puts a scene together in one go.

- **Formula**: the shape.
- **Geometry**: start with **Hybrid Box** or **Burning Mode**.
- **Interleave with second formula**: start with a weave of two.
- **Shading style**: take the lights, materials and colours from another formula, a gallery scene, or one of yours.

The **die** fills it in at random. **Create Scene** replaces what you have, so save first if you want to keep it.
`},"ui.performance":{id:"ui.performance",category:"UI",title:"Slow While Moving",content:`
A warning appears when the picture updates fewer than 15 times a second while it moves (10 when path tracing), after a few seconds of movement. A picture that stands still never raises it.

It offers what helps in your scene:

- **Turn on Adaptive Resolution**: draws fewer pixels while the picture moves, and all of them once it stops.
- **Switch to a lighter quality**: the next preset down in **Viewport Quality** in the top bar. Not offered when path tracing, where the presets change little.
- **Lower the resolution by a third**: sets a fixed picture size, for about half the work. Untick **Fixed** at the top left of the picture to go back.

The warning goes away when the picture keeps up again. The **✕** hides it until GMT is reloaded.
`}},h={"ui.timeline":{id:"ui.timeline",category:"Timeline",title:"Animation Timeline",content:`
Animates almost every control in GMT with keyframes. Open it with **T**, or with the button at the bottom left of the picture.

![Two sliders with keys, in the Dope Sheet.](help/timeline.webp#480x161)

## Layout
- **Toolbar**: Playback controls, Recording toggle, and View Modes.
- **Navigator**: The mini-map strip below the toolbar. 
  - **Scroll**: Drag the bar left/right.
  - **Zoom**: Drag the edges of the active window or use the scroll wheel.
- **Track List**: On the left. Shows all animated properties grouped by category (Camera, Formula, Optics, Lighting, Shading).
- **Work Area**: The main grid showing keys.
  - **Dope Sheet Mode**: View keyframes as discrete diamonds. Best for timing and retiming.
  - **Graph Editor Mode**: View keyframes as continuous curves. Best for easing and value adjustment.

## Basic Workflow
1. **Record**: Click the **Red Circle** button in the timeline toolbar.
2. **Move Playhead**: Drag the ruler to the desired frame.
3. **Change Value**: Move any slider (e.g., Param A, Light Intensity, Camera Position).
4. A keyframe is automatically created.
5. Move Playhead again and change value again.
6. Press **Space** to play.

## Selection & Editing
- **Click a key**: Select single key.
- **Shift+Click**: Add to selection.
- **Drag empty space**: Marquee — selects every key inside the box. Hold Shift to add to the existing selection.
- **Click a track header (Dope Sheet)**: selects the track only. It does NOT auto-select every key on that track — that way an accidental Delete won't wipe a whole track. To grab every key on a track, use the **select-all icon** that appears when you hover the row.
- **Click a track row (Graph Sidebar)**: selects the track AND turns its eye on so you see the curve. The eye column is the only thing that *hides* a curve — selecting will never hide.
- **Soft Selection**: A persistent toggle mode that can be enabled in the **Keyframe Inspector**. When active, moving a keyframe also influences nearby keys with a smooth falloff.
  - **Falloff Types**: Linear, Dome, S-Curve, Pinpoint.
  - **Radius**: Controls how far the influence extends. Adjust with **Ctrl+Drag**.
- **Copy/Paste**: Use **Ctrl+C** and **Ctrl+V** to duplicate keys (works across different tracks!). You can also right-click for **Duplicate Here**, or **Duplicate & Loop** (x2, x3, x4, x8) to repeat a pattern.
- **Delete**: Press Backspace/Delete.

## Group Operations
Once you have keys selected, an orange **transform bar** appears:
- The bar shows up on the **Global Summary** row at the top, AND on each group row that contains selected keys.
- **Drag the middle**: move all selected keys together in time.
- **Drag the left/right edge**: scale the time range (squeeze or stretch). Bezier handles scale proportionally so the curve shape is preserved.
`},"anim.transport":{id:"anim.transport",category:"Timeline",title:"Transport & Recording",parentId:"ui.timeline",content:`
Controls for playback and recording.

## Controls
- **Play/Pause**: Toggle playback (Hotkey: Space).
- **Stop**: Return to frame 0.
- **Loop Toggle**: Switches between **Loop** (repeat forever) and **Once** (stop at end) playback modes.
- **Record (Red Circle)**: Toggles Auto-Keyframe mode.
  - When enabled, changing ANY slider or moving the camera will automatically create a keyframe at the current time position.
- **Modulation Record Arm**: Separate button for recording Audio/LFO modulation data.
- **Key Cam**: Manually captures the current camera state (Position + Rotation + Zoom) as a keyframe. Use this if you want to set a "pose" without moving the camera.
- **FRM**: Draggable frame counter for precise playhead positioning.
- **LEN**: Draggable duration control for setting the animation length.
- **Render**: Opens the Render/Export popup for video output.
- **Menu**: FPS, **Record Camera**, **Deterministic Playback**, the exports below, **Delete All Keys** and **Delete All Tracks**.

## Taking the animation to other programs
In the same menu:
- **Export to After Effects…**: the camera, the Point lights and any sliders you choose, to put text and footage into the scene.
- **Export to FBX (3D camera)…**: the camera's path for Cinema 4D, Blender and others.

## FPS & Frame Remapping
The kebab menu's **FPS** field changes the project framerate. The toggle below it controls what happens to your existing keyframes:
- **Keep frames**: Keys stay at the same frame index — a key at frame 30 stays at frame 30. The wall-clock time of every key shifts (at 30→60 fps, frame 30 moves from 1.0s to 0.5s). Use this when you want to retime in frame units.
- **Match time**: Keys are remapped so their wall-clock time is preserved — a key at 1.0s stays at 1.0s. Frame indices are scaled by \`new / old\`, and Bezier handles, the timeline length, and the playhead all scale together. Use this when you want to change framerate without altering the look of the animation.

Both modes are undoable as a single step. At large ratios (e.g. 60→24), keys at adjacent frames in Match-time mode may collide and merge.

## Deterministic Playback
Toggle in the kebab menu. When on, the live preview is throttled to the project FPS so it plays back at the same speed the exported video will run at, regardless of monitor refresh rate. At fps=30 you see exactly 30 timeline frames per real second on a 60Hz, 144Hz, or any other display. Useful when timing motion to music or matching action to a known frame count. When off, playback runs at full RAF speed (smoother but timing is wall-clock based).
`},"anim.tracks":{id:"anim.tracks",category:"Timeline",title:"Tracks",parentId:"ui.timeline",content:`
Each animated parameter has its own **Track**.

- **Creation**: Tracks are created automatically when you add a keyframe to a parameter.
- **Visibility**: Each row has an **Eye icon** (in both the Graph Editor sidebar AND the Dope Sheet on hover) — this controls whether the curve is drawn in the Graph Editor. Selection and visibility are independent: clicking a track in the Graph Sidebar will turn its eye ON additively, but nothing except the eye itself can turn a track OFF.
- **Select all keys on a track**: Hover a row and click the small **select-all icon** that appears next to the eye. Shift/Ctrl+click adds to the existing selection.
- **Grouping**: Tracks are automatically grouped by category (Camera, Formula, Optics, Lighting, Shading) in the Dope Sheet AND the Graph Sidebar.

## Context Menu
Right-click a track header to access:
- **Delete Track**: Removes the track and all keyframes.

## Post Behavior
Determines what happens after the last keyframe. Access this from the **Graph Editor sidebar** context menu (right-click a track in the sidebar).
- **Hold**: Value stays constant.
- **Loop**: Animation repeats from the start.
- **Offset Loop (Relative)**: Repeats the animation but offsets each cycle so the end value of one loop becomes the start of the next. Useful for continuous rotation or steady movement.
- **Ping-Pong**: Animation reverses, then repeats.
- **Continue**: Value continues changing based on the exit velocity (Slope).
`},"anim.keyframes":{id:"anim.keyframes",category:"Timeline",title:"Keyframes & Interpolation",parentId:"ui.timeline",content:`
Keyframes store the value of a parameter at a specific time.

## Interpolation Types
Right-click a keyframe to change how the value moves *between* keys:
- **Bezier (Default)**: Smooth, curved transition. Customisable with handles in the Graph Editor.
- **Linear**: Straight line. Constant speed, sharp turns. Robotic movement.
- **Step**: Instant jump. The value holds constant until the next keyframe, then snaps instantly.

## Tangents (Graph Editor)
When using Bezier interpolation, the handles control how the curve enters and leaves the key. Right-click a key to switch modes:

- **Auto**: Smooth curve fitted automatically from neighbours. Recomputes whenever you add/move adjacent keys. Good first choice.
- **Flat (Ease)**: Both handles flat (slope = 0). Classic "Slow In / Slow Out" — great for hold-then-move motion.
- **Aligned** *(default once you drag a handle)*: Direction is locked across the key (no kink), but each side keeps its own length. Drag one handle and the other rotates to mirror the angle but keeps its existing magnitude. This is the Maya/Blender default and what you want most of the time.
- **Unified**: Direction AND length locked. Dragging one handle mirrors the other to the same length. Use when you want symmetric easing on both sides.
- **Free (Broken)**: Handles fully independent — sharp corners are allowed (incoming slope != outgoing slope).

### Editing handles
- **Drag the diamond on a handle** to reshape the curve. By default it stays Aligned (the other side rotates with it).
- **Hold Ctrl while dragging** to break the link and move just that side (one-shot Free).
- Handles can extend **past** the next/prev key (weighted Bezier) — they'll only stop at the key's own time. The 1/3-of-interval cap that older versions enforced is gone, so curve shapes hold their intent.

### Inserting a key on an existing curve
Ctrl+Click an empty spot on a Bezier curve (or double-click in the Dope Sheet at a frame) to insert a key. The new key sits **exactly on the existing curve** — no kink, no shape change. The neighbours' handles are silently rewritten to keep the segment visually identical (de Casteljau split).

### Move a key in time
Handles scale proportionally so the curve shape is preserved. User-shaped handles on **neighbour** keys are never silently rescaled — your hand-shaping survives every edit.
`},"anim.graph":{id:"anim.graph",category:"Timeline",title:"Graph Editor (Curves)",parentId:"ui.timeline",content:`
A powerful F-Curve editor for fine-tuning motion dynamics.
Switch to this mode using the **Curve Icon** in the timeline toolbar.

![The same keys as curves.](help/curve-editor.webp#480x161)

## Toolbar Tools (Top Left)
- **Fit View / Selection**: Zooms the view to show all keys or just selected ones.
- **Normalize**: Toggles "Normalized View".
  - **Off**: Shows raw values. Good for seeing true scale.
  - **On**: Scales all curves to fit 0-1 height. Essential for comparing timing between tracks with vastly different values (e.g. Rotation vs Scale).
- **Show Selected Only**: Hides any track in the canvas that has no selected key. Lets you focus on whatever you're actively editing without clutter from the rest of the graph. The sidebar list is unaffected.
- **Euler Filter**: Fixes "Gimbal Lock" or rotation flips where values jump 360 degrees. Unwinds the curves to be continuous.
- **Simplify**: Drag to reduce the number of keyframes while preserving the curve shape.
- **Bake**: Resamples the curve at fixed intervals.
- **Smooth / Bounce**: Physics-based modifiers.
  - **Drag Right**: Applies Gaussian Smoothing to smooth out jitter.
  - **Drag Left**: Applies Spring Physics (Bounce) to create overshoot/elasticity.
  - Right-click for configurable physics settings: **Tension/Spring** and **Friction/Damping**.

## Curve Interaction
- **Select**: Click curve keys or drag a selection box. Shift+click adds to selection.
- **Move**: Drag keys. Hold **Shift** to lock movement to X (Time) or Y (Value) axis.
- **Tangents**: Select a key to see its Bezier handles. Drag handles to adjust easing — by default the other side mirrors direction but keeps its own length (Aligned). Hold **Ctrl while dragging** to break the link.
- **Insert key on curve**: **Ctrl+Click** an empty spot on the curve. The new key sits exactly on the existing curve and the surrounding shape is preserved.
- **Extrapolation**: Dotted lines at the end of the curve visualize the Post Behavior (Loop, Ping-Pong, etc).

## Keyboard
- **A**: Select all keys on currently displayed tracks.
- **Alt+A**: Deselect all keys.
- **Delete / Backspace**: Delete selected keys.
- **F**: Fit view to selection.
- **Ctrl+C / Ctrl+V**: Copy / paste keys.

## Navigation
- **Alt + Right Drag**: Zoom view (Scale Time/Value).
- **Alt + Left Drag**: Pan view.
- **Middle Click Drag**: Pan view.
- **Double Click Ruler**: Fit view to all keyframes.
`},"anim.camera":{id:"anim.camera",category:"Animation",title:"Camera Animation",content:`
Animating the camera in a fractal is complex due to the infinite scale.

## The "Unified" Camera Key
Unlike standard 3D software which tracks X/Y/Z, this engine tracks **Unified Coordinates** (Fractal Offset + Camera Local).
To keyframe the camera:
1. Move to a position you like.
2. Click the **"KEY CAM"** button in the Timeline Toolbar.
3. This creates keys for Position (Unified) and Rotation (Euler Angles) simultaneously.

## Path Interpolation
- The engine uses **Logarithmic Interpolation** for zoom levels. This ensures that zooming from 1.0 to 1,000,000.0 feels constant speed, rather than accelerating wildly.
- Use **Fly Mode** to record natural, handheld-like motion paths, then refine them in the Graph Editor using the **Smooth** tool.
`},"lfo.system":{id:"lfo.system",category:"Timeline",title:"LFO Modulators",parentId:"ui.timeline",content:`
An LFO moves a slider up and down by itself, in a repeating wave: breathing, pulsing or drifting motion without keyframes. They are at the bottom of the **Formula** tab. Click **+** to add one (up to 16).

- **Target**: the control to move.
- **Shape**: **Sine** is smooth, **Triangle** goes up and down evenly, **Sawtooth** climbs and jumps back, **Pulse** switches between two values, and **Noise** wanders at random.
- **Period (Sec)** (0.1 to 30, default 5): how long one wave takes.
- **Min strength** and **Max strength**: how far it moves, below and above the control's own value.
- **Phase Offset** (Advanced mode): starts the wave later. Use it to put two LFOs out of step.
- **Smoothing** (0 to 1, default 0.5): rounds off sudden jumps.

The preview draws the wave as you change it, and a line on the target's slider shows its value as it moves. The switch in the header turns all LFOs on or off.

An **Audio Link** can also use any LFO as its source.
`}},d={"panel.light":{id:"panel.light",category:"Lighting",title:"Light Studio",content:`
The **light bar** at the top of the window holds the environment, your lights and the shadows.

![The light bar.](help/light-bar.webp#480x95)

- **Environment**: the ground and sky around the fractal. Click the square. See **Environment**.
- **Lights**: click an orb to turn that light on or off. **Hover over a lit orb** to open its settings.
- **Drag an orb** into the view to put that light in front of what is under the cursor. A Directional light or a Sun turns to shine from there.
- **Add (+)**: a Point, a Directional, a Sun, or a Sun with a sky, up to 8 lights. Or drag the + into the view to place a Point where you let go. With more than three lights it becomes an arrow that shows them all.
- **Shadows**: how shadows are drawn. See **Shadows**.
- **Handles**: shows handles in the view, to drag lights around.

## A light's settings
![A Point light's settings, opened by hovering over its orb.](help/light-popup.webp#450x407)

- **Power** and the colour. See **Power and Color**.
- **Range** (Point only). See **Range and Falloff**.
- **Size**: how soft its shadow is. See **Light Size**.
- **Cast Shadows**: whether this light casts any.
- **Anchor** (right of the header): fixed in the scene or attached to the camera.
- **☰**, or right-click the orb: light type, brightness unit, falloff curve, duplicate and delete.
- Drag the popup by the handle in its header to keep it open as a panel. The panel also shows the light's position.

## A good start
Use one strong light for the shape, a weaker one of another colour from the opposite side to soften the dark parts, and one from behind to draw a bright edge.
`},"light.type":{id:"light.type",category:"Lighting",title:"Light Types",parentId:"panel.light",content:`
Change a light's type in its **☰** menu, or pick one when you add it with **+**.

![A Point (left), a Directional light (middle) and a Sun with the Sky on (right).](help/light-types.webp#480x158)

- **Point**: a lamp at a position, with shadows that spread out from it. Set its **Range** to make it fade with distance, and its **Size** for soft shadows and a ball you can see.
- **Directional**: even light from one direction, the same everywhere, with parallel shadows. Nothing shows in the background.
- **Sun**: like a Directional light, with a shape you can see behind the fractal. It lights the sky when the **Sky** is on.

## Sun shapes
- **Shape**: **Sun**, **Moon**, **Softbox**, **Strip** or **Ring**. The last three are studio lights: they make good reflections on glossy surfaces.
- **Size**: how large it looks, in degrees. Larger casts softer shadows. The real sun is about half a degree.
- **Aspect** and **Roll** shape and turn a Softbox or Strip, **Thickness** sets a Ring's width, and **Edge Softness** blurs any edge.
- **Moon**: shows its real face. With **Auto Phase** on, your first Sun lights it, and it is full if there is none. Turn that off to set the **Phase** yourself: 0 new, 0.25 first quarter, 0.5 full, 0.75 last quarter. A thinner moon gives less light.
`},"light.sphere":{id:"light.sphere",category:"Lighting",title:"Light Size",parentId:"panel.light",content:`
**Size** sets how soft a light's shadow is, in both render modes. At 0 the shadow is crisp. The larger the light, the softer the shadow, and it softens further with distance from what casts it.

![The same Point light at Size 0 (left) and Size 0.5 (right).](help/light-size.webp#480x238)

Hover over a lit orb in the light bar and drag **Size**. All the way left is 0.

- On a **Point**, Size is the light's radius in the scene (0 to 5).
- On a **Directional** light or a **Sun**, it is an angle in the sky (up to 120°).

New Point and Directional lights start with a little Size. It does not change how bright a light is.

In path tracing a sized light is also reflected in glossy surfaces, as a real lamp is.

## Showing the light
A Point with a Size has a ball you can see. Turn it on with **Visible Sphere**; the light is the same either way. **Edge Softness** fades the ball's edge and does not affect the shadow.

![Visible Sphere off, on, and on with Edge Softness.](help/visible-sphere.webp#480x158)
`},"light.rot":{id:"light.rot",category:"Lighting",title:"Light Direction",parentId:"panel.light",content:`
The round pad in a Directional light's or a Sun's settings aims it. **The dot is where the light comes from, as you look at the fractal.**

![Where the dot is, and what it does.](help/light-direction.webp#480x259)

- **Centre**: from behind you, lighting the front of the fractal.
- **Up, down, left, right**: from that side.
- **On the ring**: exactly from the side.
- **Outside the ring**: from behind the fractal. The frame turns red. Only the edges are lit, which is good for outlines and for fog.

The pad shows the environment behind the dot, so you can see which part of the sky the light comes from. The **Environment** has the same pad with all your Suns on it.

**Pitch** and **Yaw** under the pad are the same direction as angles. Pitch −90° shines straight down, 90° straight up.

You can also drag the light's orb from the light bar into the view.
`},"light.intensity":{id:"light.intensity",category:"Lighting",title:"Power and Color",parentId:"panel.light",content:`
## Power
**Power** (0 to 100) is how bright the light is. Twice the Power is twice the light.

To work in photographic stops instead, pick **Exposure (EV)** under Intensity Unit in the **☰** menu. **Power (EV)** runs from −4 to 10, and each step doubles the light.

## Color
A light's colour multiplies the surface's: a red light on a blue surface looks nearly black. Pale colours look most natural.

Click **COLOR** to switch to **TEMPERATURE**, and choose a white by its warmth:
- **1000 to 3000 K**: candle and lamp light.
- **5000 to 6500 K**: daylight.
- **8000 to 10000 K**: cool shade and overcast sky.

With the **Sky** on, a Sun also takes the colour of the real sun at its height.
`},"light.mode":{id:"light.mode",category:"Lighting",title:"World or Camera Light",parentId:"panel.light",content:`
The **anchor** button, on the right of a light's header, chooses what the light is attached to.

- **Cyan, World**: the light stays where it is in the scene, and you can fly past it. Use it for most lights.
- **Orange, Camera**: the light moves with you like a headlamp, so whatever you fly to is lit. Position 0, 0, 0 is at the camera.

Switching keeps the light where it is now. A Sun is always in the world, so it has no anchor.

The Light tab (Advanced mode) has the same choice as **Attachment Mode**: Headlamp or World.
`},"light.falloff":{id:"light.falloff",category:"Lighting",title:"Range and Falloff",parentId:"panel.light",content:`
How a Point light fades with distance. Directional lights and Suns do not fade.

- **Range**: how far the light reaches. At this distance almost nothing is left. All the way left is **Infinite**: the light does not fade at all.
- **Falloff Curve** (in the **☰** menu): **Quadratic (Smooth)** fades like a real lamp, bright close by and quickly dim. **Linear (Artistic)** fades more evenly, so it reaches deeper without burning out what is close.
`},shadows:{id:"shadows",category:"Lighting",title:"Shadows",parentId:"panel.light",content:`
Each light has its own **Cast Shadows** switch, and its **Size** sets how soft its shadow is (0 is crisp). See **Light Size**. What all shadows share is behind the **shadow button** in the light bar.

![The shadow button in the light bar opens these settings.](help/shadow-panel.webp#208x161)

- **ON / OFF**: all shadows at once.
- **Opacity** (0 to 1, default 1): how dark shadows are. Lower lets some light through.
- **Max Shadow Steps** (Advanced mode, 16 to 512, default 256): how far a shadow ray may go before it gives up. Raise it if light leaks into shadows, most likely at a low Step Size. Scenes that don't need more steps run at the same speed.
- **Bias** (Advanced mode): moves the start of the shadow off the surface. Raise it a little if surfaces show dark speckles. Too much and shadows come loose from what casts them.

## In Direct
Direct estimates soft shadows. Two buttons change how:
- **HQ** (on by default): the better estimate. Off is faster and rougher.
- **Jitter**: works out the real soft shadow of each light's Size, a little with every frame. It is grainy at first and settles while the camera is still. Use it for final images and where the estimate looks wrong.

## In path tracing
Soft shadows are always worked out in full, so **Jitter** is not there.
`},"light.pos":{id:"light.pos",category:"Lighting",title:"Light Position",parentId:"panel.light",content:`
Three ways to move a Point light:
- Drag its orb from the light bar into the view. It lands halfway to the surface under the cursor, with its shadow on.
- Turn on the handles, with the last button in the light bar, and drag them in the view.
- Drag the light's popup out by its header and type numbers under **World Position**. For a light attached to the camera it is **Offset XYZ**, measured from the camera.

To animate the position, click the diamond at the left of the popup's header. It keys X, Y and Z together.
`}},c={"panel.render":{id:"panel.render",category:"Rendering",title:"Shading & Materials",content:`
The **Shader** tab: what the surface is made of, and the glow around it.

- **Surface**: Diffuse (Color), Metallic, Reflectivity, Roughness, Coat and Rim Light.
- **Glow** and **Color Haze**: light in the air around the fractal.
- **Self-illumination**: makes the surface itself shine.
- **Ambient Occlusion**: darkens crevices (Direct only).

The surface's colours come from the **Gradient** tab. The lights and the environment are in the light bar at the top of the window.
`},"mat.surface":{id:"mat.surface",category:"Rendering",title:"Surface Material",parentId:"panel.render",content:`
The first controls in the **Shader** tab decide what the fractal looks made of.

![The same shape as clay, polished plastic, brushed metal and lacquered metal.](help/materials.webp#479x158)

- **Matte** (clay, stone): Metallic 0, Roughness 0.8 or more, low Reflectivity.
- **Polished** (plastic, wet stone): Metallic 0, Roughness 0.1 to 0.3.
- **Metal**: Metallic 1. Roughness 0.05 is chrome, 0.4 is brushed.
- **Lacquered**: any of these with **Coat** turned up.

Glossy and metal surfaces look like what is around them, so give them a bright environment or a light with a **Size** to reflect.
`},"panel.quality":{id:"panel.quality",category:"Rendering",title:"Quality & Performance",content:`
The **Quality** tab trades speed for accuracy. From the top:

- **Render Engine**: Direct or path tracing. See **Direct and Path Tracing**.
- **Resolution**: fill the window or a fixed size, and the **Internal Scale** it is drawn at. 0.5 is quick to work in, 1.0 is sharp, 2.0 is smoothest and slowest.
- **UI Responsiveness**: how hard GMT works to stay smooth while you move.
- **Max Ray Steps**: raise it if distant or deep parts are missing.
- **Step Size**: lower it if the surface has holes or dust.
- **Ray detail** and **Pixel threshold**: how fine the smallest detail is.

## Viewport Quality
The lightning button in the top bar, named after the current preset, sets shadows, reflections and glow for the whole view at once. Pick a preset or set each row, then press **Apply**; it recompiles for a few seconds.

![The Viewport Quality menu. The PT button beside it switches path tracing on and off.](help/viewport-quality.webp#256x339)

- **Balanced** is the default. **Fastest** keeps the shadows and drops reflections and glow. **Preview** has no lighting and no path tracing, for finding your way on a slow GPU. **Full** adds reflections of the fractal itself.
- **Shadows**: Off, **Soft** (faster) or **Soft HQ**.
- **Reflections (Direct)**: see **Reflections**.
- **Atmosphere**: Off, **Fast Glow** or **Color Glow**. Glow needs one of the two.
`},"render.engine":{id:"render.engine",category:"Rendering",title:"Direct and Path Tracing",parentId:"panel.quality",content:`
GMT can draw a scene in two ways. Switch under **Render Engine** in the **Quality** tab, or with the **PT** button in the top bar.

![The same scene in Direct (left) and path traced (right). Path tracing adds the light that bounces from one surface to the next.](help/direct-vs-path-traced.webp#480x238)

## Direct (Fast)
- Draws in real time. Use it to explore, to set up a scene, and for most animation.
- Surfaces are lit by your lights and by the environment. Light does not bounce from one surface to another.

## Path Tracer (GI)
- Follows light as it bounces, so a lit wall brightens the one facing it and a glowing surface lights what is near it. Use it for final images.
- The picture starts grainy and clears while the camera is still.
- The first switch takes several seconds while it compiles.

## What works in one mode only
- **Path tracing**: Physical Fog, Max Bounces, GI Brightness, Illumination Power.
- **Direct**: Ambient Occlusion, the Reflections choice in Viewport Quality, shadow Jitter.

Everything else works in both.
`},"pt.global":{id:"pt.global",category:"Rendering",title:"Path Tracing Settings",parentId:"panel.quality",content:`
These appear under **Render Engine** in the **Quality** tab while path tracing is on.

- **Max Bounces** (1 to 8, default 3): how many surfaces light can visit. 1 is light straight from the lights and the sky. Raise it for deep interiors and for mirrors facing each other; each bounce takes longer. Phones stop at 2.
- **GI Brightness** (0 to 5, default 1): how strong the bounced light is. 1 is natural. It is in the Viewport Quality menu too.

## Bright specks that will not clear
In Advanced mode, open the **Shader Compiler** panel and lower **Firefly Clamp** (default 2.5). Lower removes more specks and dims the brightest reflections a little.
`},"bucket.render":{id:"bucket.render",category:"Rendering",title:"High Quality Render",parentId:"panel.quality",content:`
Render images at arbitrary resolutions — far beyond what the GPU can draw in a single frame — by rendering in small internal tiles (GPU buckets) and accumulating samples per tile until noise-free. Optionally split the output into a grid of separate PNG files for massive prints.

## Actions
- **Refine**: renders the current viewport at viewport resolution to the configured sample count, then holds the cleaned-up frame on screen until you move the camera or change a parameter. Use when you want a clean still of what you're currently looking at.
- **Preview**: click a spot on the canvas to zoom into that area at export pixel density. You stay fully interactive — move sliders, adjust lights, change colors — and the preview re-renders live. See the *Preview Region* section below.
- **Export**: renders at the configured Output Size and saves PNG(s) to disk. With a tile grid > 1×1, each tile saves as its own file. The button shows the file count when tiling is active (e.g. *Export 4×*).

## Quality Settings
- **Samples** (default 64, or 256 when path tracing): samples per pixel. Every tile renders to exactly this count — higher = less noise, slower. This is the single quality control; it also sets Refine and Preview Region density. (Every bucket renders the same number of samples, so high-resolution renders stay seamless across tile boundaries.)

## Output Size
- **Preset**: HD / FHD / QHD / 4K / 5K / 8K UHD, ultrawide (UWQHD, 5K2K), squares, portrait/vertical, skybox, and A0–A3 print sizes at 300 DPI. The list is shared with the Quality > Resolution dropdown.
- **Width / Height**: type any values; snaps to multiples of 8 for GPU alignment.
- **Ratio**: aspect-ratio lock for the W/H pair — *Free* (independent), or one of the standard ratios (1:1, 16:9, 21:9, 4:3, 4:5, 9:16, 2.35:1, 2:1). When set, editing Width recomputes Height (and vice versa). The same ratio list is used by the viewport "fit to window" dropdown.
- **Lock to viewport aspect** (default on): the output automatically tracks the current canvas aspect ratio — open a sidebar, change the window size, and the output height adjusts so what you export matches what you see. Turn off (or pick a static Ratio above) to render an arbitrary aspect; when unlocked, the viewport temporarily switches to a fitted Fixed-mode canvas that matches the output aspect (so the live render doesn't stretch).
- **Match Viewport**: one-click button to set output size to the current canvas dimensions.

The VRAM estimate next to the *Output Size* heading shows the memory cost of a single tile.

## Tile Grid
*Columns × Rows* splits the output into separate PNG files — useful for prints too large for GPU memory in one render (e.g. 20K × 20K split 5×5 = 25 files at 4K each). The header next to *Tile Grid* shows the file count and per-tile pixel size. **1 × 1 = single file** (default).

When tiling is active with bloom or chromatic aberration enabled, visible seams may appear at tile boundaries (spatial effects run per-tile). Disable those effects for seamless stitching.

## GPU Bucket Size
Internal tile size for VRAM safety — distinct from the output tile grid above. Smaller = less memory per tile, larger = faster per-tile cost. 512 is a good default on most GPUs.

## Post-Processing
Bloom, Chromatic Aberration, Color Grading, and Tone Mapping are applied to each image tile's complete composite after its GPU buckets finish. For single-image renders the result matches the live viewport; for tiled renders see the seam note above.

## During Export
The viewport is locked — camera movement, parameter changes, and resizing are blocked to preserve tiled-render integrity. The panel collapses to a compact rendering view that stays out of the canvas: a progress bar plus a stat strip with **Tile** (X / Y), **Elapsed**, and **ETA** (a ±10% range), and a Stop button.

## Preview Region
A live, export-density preview of any canvas section. Unlike Export, this does **not** lock the viewport — you keep full interactivity so you can iterate on the look at final resolution.

1. Click **Preview Region** in the panel. The cursor becomes a crosshair.
2. Hover over the canvas — a dashed fuchsia rectangle follows the cursor, showing which slice of the export will fill the canvas at 1 output-pixel per 1 physical canvas-pixel.
3. Click to start. The viewport now shows the selected region rendered at export density, up to the configured **Samples** count.
4. Adjust anything — sliders, lighting, colors, formula params, camera. The preview re-renders live with the new values, still at export density.
5. Exit via the header **Exit Preview** chip, pressing **Esc**, or closing the panel.

The panel stays open during preview so all your controls remain reachable. Changing Output Width/Height auto-exits the preview (the rendered pixels no longer represent the configured export).
`},"render.region":{id:"render.region",category:"Rendering",title:"Render Region",content:`
Focus accumulation on a specific area of the viewport. Pixels outside the region keep their history unchanged while the selected area accumulates new samples.

## Drawing a Region
1. Click the **Crop Icon** in the top bar (or click it again to cancel).
2. Drag on the viewport to draw the region. A dashed preview appears as you drag.
3. Release to set the region.

## Region Controls
Once set, the region overlay shows live stats:
- **Pixel dimensions** of the selected area (e.g. 820×460).
- **Sample count** — how many accumulation passes have completed.
- **Sample cap** — click the cycle button (⟳) to step through caps: ∞ / 64 / 128 / 256 / 512 / 1024 / 2048 / 4096.
- **Convergence** — live measurement of how much the image is still changing. When below the threshold, it turns green.

## Editing
- **Move**: Drag inside the region box.
- **Resize**: Hover to reveal corner and edge handles, then drag.
- **Clear**: Click ✕ on the overlay or click the crop icon in the top bar.

## Tips
- Use a region to quickly refine a specific detail without waiting for the whole viewport.
- The sample cap shown on the region is the same global setting as the pause menu — changing it in either place updates both.
- Convergence is measured only within the region bounds, not the full viewport.
`},"quality.detail":{id:"quality.detail",category:"Rendering",title:"Ray Detail",parentId:"panel.quality",content:`
**Ray detail** (0.1 to 10, default 1) sets how close a ray gets to the surface before it stops.

- **Below 1**: faster. Small details melt together and look puffy.
- **Above 1**: sharper fine detail, slower.

**Surface Refinement**, below it, moves each hit onto the surface more exactly. Turn it on if a hybrid or imported formula looks dusty. It compiles in, then **Refine Steps** sets how exact it is.
`},"quality.fudge":{id:"quality.fudge",category:"Rendering",title:"Step Size",parentId:"panel.quality",content:`
**Step Size** (0.01 to 1, default 1) scales how far a ray moves at each step.

- **1**: full steps, the fastest.
- **Lower**: smaller steps, slower. Use it when the surface has holes, dust or torn edges, which happens on hard hybrids and imported formulas.

Mandelbulb3D imports set it from the scene. They can also set **DE Sub** (Advanced mode), an extra safety margin for each step: leave it at 0 otherwise, as too much can empty the picture.
`},"quality.threshold":{id:"quality.threshold",category:"Rendering",title:"Pixel Threshold",parentId:"panel.quality",content:`
**Pixel threshold** (0.1 to 2, default 0.5) sets how fine the detail is compared with a pixel. The farther away a surface is, the larger a pixel is on it, so this mostly changes distant parts.

- **Higher**: faster, and softer in the distance.
- **Lower**: finer distant detail, slower. It can shimmer in animation.
`},"quality.steps":{id:"quality.steps",category:"Rendering",title:"Max Ray Steps",parentId:"panel.quality",content:`
**Max Ray Steps** (default 300) is how many steps a ray may take before it gives up and shows the background.

- **Too low**: deep holes, grazing edges and distant parts turn into background.
- **Higher**: fills them in, and is slower where rays travel far.
`},"quality.scale":{id:"quality.scale",category:"Rendering",title:"Internal Scale",parentId:"panel.quality",content:`
The size the picture is drawn at, compared with the size it is shown at.

- **0.25, 0.5, 0.75**: fewer pixels, faster and softer. Good for working on a slow GPU.
- **1.0**: one to one.
- **1.5, 2.0**: more pixels, scaled down. The smoothest edges; 2.0 is four times the work of 1.0.

A still picture smooths its own edges as it accumulates, so 1.0 is enough for most work.
`},"mat.diffuse":{id:"mat.diffuse",category:"Rendering",title:"Diffuse (Color)",parentId:"panel.render",content:`
How much of the surface's own colour shows (0 to 2, default 1). 0 leaves only reflections and glow. Above 1 brightens the colours past what a real surface returns.
`},"mat.metallic":{id:"mat.metallic",category:"Rendering",title:"Metallic",parentId:"panel.render",content:`
- **0**: plastic, stone, wood. The surface shows its own colour, and its reflections are white.
- **1**: metal. The surface shows only reflections, tinted by its colour.

A metal is as bright as what it reflects: with a dark environment it looks black. Turn up the environment, or give a light a **Size**. Values in between are for mixing the two looks.
`},"mat.specular":{id:"mat.specular",category:"Rendering",title:"Reflectivity",parentId:"panel.render",content:`
How strongly a surface that is not metal reflects (0 to 2, default 0.3). 0.5 is water, 1 is plastic or glass, 2 is sapphire; lower it for dry and dusty. At **Metallic** 1 the surface's colour sets the reflection instead, and this does nothing.
`},"mat.roughness":{id:"mat.roughness",category:"Rendering",title:"Roughness",parentId:"panel.render",content:`
How blurred reflections and highlights are (0.001 to 1, default 0.5).

- **Low**: a mirror, with small sharp highlights.
- **High**: chalk or concrete, with wide faint ones.
`},"mat.coat":{id:"mat.coat",category:"Rendering",title:"Coat",parentId:"panel.render",content:`
A clear layer over the surface, like lacquer, varnish or car paint. It reflects most at the edges, where you look along the surface.

![A rough red surface without a Coat (left) and with one (right).](help/coat.webp#480x238)

- **Coat** (0 to 1, default 0): how much of the layer there is. The other three appear above 0.
- **Roughness** (default 0): the coat's own. 0 is glossy, even over a rough surface.
- **IOR** (default 1.5): how strongly it reflects. 1.5 is lacquer or glass.
- **Color**: tints the surface under the coat, like coloured varnish. White is clear.

In Direct the coat reflects your lights and the environment, and the **Fastest** quality preset leaves it out. Path tracing also shows the fractal in it.
`},"mat.film":{id:"mat.film",category:"Rendering",title:"Thin Film",parentId:"panel.render",content:`
Colours the reflection the way a soap bubble, oil on water or heated metal does. The colours turn as the surface turns away from you.

![The same metal fractal with an even film (left) and one that a Gradient Map varies by Noise (right).](help/thin-film.webp#480x238)

- **Thin Film** (0 to 1, default 0): how much of the effect there is. The others appear above 0.
- **Thickness** (50 to 1200 nm, default 400): which colours you get. Drag it and watch them cycle. Past about 1000 they fade together.
- **IOR** (default 1.8): how strong the colours are. 1.33 is soapy water, 1.5 is oil, 2 and up is the skin on heated metal.

It colours reflections, so it needs something to reflect: a light, or the **Environment**. It is strongest with **Reflectivity** at 1, and on dark surfaces. On a white matte surface you will hardly see it.

For rainbow bands across the surface, set a **Gradient Map** (Gradient tab) to **Thin Film Thickness**. For an oil slick, give it the **Noise** mapping, with **Noise Scale** at 1 or 2. Keyframes, LFOs and audio can move its **Phase**, so the bands flow.

It lies under the **Coat**. The **Fastest** quality preset leaves it out.
`},"mat.rim":{id:"mat.rim",category:"Rendering",title:"Rim Light",parentId:"panel.render",content:`
Lights the edges of the fractal, where its surface turns away from you. It separates the shape from a dark background, and needs no light in the scene.

- **Rim Light** (0 to 5, default 0): how bright.
- **Rim Sharpness** (1 to 16, default 4): higher is a thinner line.
- **Rim Color**: its colour.
`},"mat.emission":{id:"mat.emission",category:"Rendering",title:"Self-Illumination",parentId:"panel.render",content:`
Makes the surface shine by itself, with no light on it.

![A glowing layer in Direct (left) and path traced (right), where it lights what is around it.](help/self-illumination.webp#480x238)

- **Self-illumination** (0 to 5, default 0): how bright.
- **Emission Source**: what glows. **Full Surface** uses the finished colours. **Layer 1**, **Layer 2** or **Layer 3** glow with that gradient layer only, for bright veins in dark rock. **Solid Color** is one colour everywhere.
- **Illumination Power** (0 to 10, default 1, path tracing only): how much light the glow throws on other surfaces. It does not change how bright the glow itself looks, so raise it to light a room from thin veins.

In Direct a glowing surface looks bright but does not light anything else.
`},"mat.glow":{id:"mat.glow",category:"Rendering",title:"Glow",parentId:"panel.render",content:`
A glow in the air around the fractal, in both render modes. It is strongest where your view passes close to the surface. It does not light the fractal.

![No glow, a tight glow (Tightness 50) and a loose one (Tightness 5).](help/glow.webp#480x158)

- **Glow Strength** (0 to 5, default 0): how bright. The others appear above 0.
- **Tightness** (0.1 to 1000, default 50): high hugs the surface like a neon line, low spreads into a haze. Below about 1 it lifts off the surface and fills the air around it.
- **Glow Source**: **Color** is one colour, set by **Glow Color**. **Surface** takes the fractal's own colours.

No glow at all? **Atmosphere** in the **Viewport Quality** menu may be **Off**.
`},"mat.ao":{id:"mat.ao",category:"Rendering",title:"Ambient Occlusion",parentId:"panel.render",content:`
Darkens crevices and corners, where less of the environment can reach. **Direct only.**

![Ambient Occlusion at 0 (left) and 1 (right), under an even sky.](help/ambient-occlusion.webp#480x238)

- **Ambient Occlusion** (0 to 1.5, default 0.2): how dark.
- **Spread** (default 0.5): how far it looks for something in the way. Small for fine creases, large for soft shade in big hollows.
- **Samples** (2 to 32, default 5): more is smoother and slower.
- **Stochastic Mode** (on by default): softer and truer, and a little grainy until the picture settles. Off is steady at once but coarser.
- **AO Tint**: the colour it darkens to.

- **Darken All Light** (off by default): also darkens your lights, reflections, Rim Light and Self-illumination. GMT always did this before; scenes made in Direct back then open with it on.

With **Darken All Light** off it shades only the light that comes from the **Environment**. If it seems to do nothing, the environment's **Strength** is low.

Path tracing does not use it. Light that bounces darkens the crevices there.
`},"render.reflections":{id:"render.reflections",category:"Rendering",title:"Reflections",parentId:"panel.render",content:`
What polished surfaces reflect **in Direct**. Choose it in the **Viewport Quality** menu (the lightning button in the top bar), under **Reflections (Direct)**, then press **Apply**.

![Env Map (left) reflects the environment only. Raymarched (right) reflects the fractal too.](help/reflections.webp#480x238)

- **Off**: nothing. The fastest.
- **Env Map** (default): the environment only. Close to free.
- **Raymarched**: the fractal too. Slower, and it takes a few seconds to compile.
- **Full**: Raymarched, with shadows in the reflection.

How mirror-like the surface is comes from the **Shader** tab: low **Roughness** for a sharp reflection, **Metallic** 1 for a strong one.

Path tracing always reflects everything, mirrors in mirrors included, up to **Max Bounces**. This setting does nothing there.

## Fine controls
In Advanced mode, in the **Shader Compiler** panel under **Reflection Tracing**:
- **Raymarch Mix** (default 1): fades from the environment's reflection (0) to the fractal's (1).
- **Roughness Cutoff** (default 0.62): surfaces rougher than this reflect the environment only, which is faster.
- **Trace Steps** (16 to 128, default 64): raise it if distant parts are missing from the reflection.
- **Accurate Colors**: gives the reflected fractal its true colours, where the default is a simpler guess.
- **Reflection Filtering**: calms sparkle in mirrors on curved shapes while you move.
`},"render.colorHaze":{id:"render.colorHaze",category:"Rendering",title:"Color Haze",parentId:"panel.render",content:`
Fills the air around the fractal with the gradient's own colours, in both render modes. Turn it on in the **Shader** tab; it compiles for a moment the first time.

![Color Haze off (left) and on (right).](help/color-haze.webp#480x238)

- **Strength** (0 to 20, default 1): how bright.
- **Falloff** (0 to 5, default 0): higher keeps the haze close to the surface.
- **Tint**: colours the haze. White leaves the gradient's colours as they are.
- **Quality** (0 to 1, default 0): higher clears sooner, and each frame is slower. The finished picture is the same.
- **Step Jitter** (0 to 1, default 1): 1 is smooth. 0 leaves visible slices through the haze, if you want that look.

**Glow** hugs the surface. Color Haze fills the space around it.
`},"quality.metric":{id:"quality.metric",category:"Rendering",title:"Distance Metric",parentId:"panel.quality",content:`
What shape "near" has. It changes the form of the fractal itself. It is beside the **Distance Estimator** in the **Formula** tab.

- **Euclidean (Sphere)**: the default, round and natural.
- **Chebyshev (Box)**: blocky.
- **Manhattan (Diamond)**: angular, with diamond facets.
- **Minkowski 4 (Rounded)**: between round and blocky.

It has little effect on formulas using the **Cutting Plane** estimator.
`},"quality.estimator":{id:"quality.estimator",category:"Rendering",title:"Distance Estimator",parentId:"panel.quality",content:`
How GMT works out how far away the surface is. Each formula comes with one that suits it, so change it only to fix a problem or to look for a different shape. It is in the **Formula** tab, and changing it recompiles.

- **Analytic (Log)**: smooth. For Mandelbulbs and other power formulas.
- **Linear (Unit 1.0)**: sharp. For box, Menger and other folding formulas.
- **Linear (Offset 2.0)**: the same, a little larger. For some Menger variants.
- **Pseudo (Raw)**: a rough guess. Try it when the others leave artifacts.
- **Dampened**: more cautious. Helps with holes and noise.
- **Cutting Plane**: true flat faces and sharp edges. Only for the formulas that support it: the polyhedra, the Menger sponges and the Sierpinski tetrahedron.
- **dIFS (Orbit Trap)**: only for some imported Mandelbulb3D shapes.
- **Numerical (Finite-Diff)**: measures the distance instead of calculating it, about four times slower. It works on any formula, and fixes ones that render as dust.
`},"quality.jitter":{id:"quality.jitter",category:"Rendering",title:"Step Jitter",parentId:"panel.quality",content:`
**Step Jitter** (0 to 1, default 0.15) varies each ray's steps a little at random, which hides banding on smooth surfaces.

- **0**: steady, but bands may show.
- **0.1 to 0.2**: right for most scenes.
- **Higher**: softer edges and more grain while moving. It settles when the camera is still.
`},"quality.adaptive":{id:"quality.adaptive",category:"Rendering",title:"UI Responsiveness",parentId:"panel.quality",content:`
**UI Responsiveness** is the frame rate GMT tries to hold while you move or change something (0 to 60, default 30). To reach it, the picture is drawn smaller for a moment and returns to full size when you stop.

- **Higher**: smoother to work with, blurrier while moving.
- **Lower**: sharper while moving, and slower.
- **0 (Off)**: always full size. Heavy scenes will feel stuck.

The button in the top bar turns it on and off. It never affects rendered images or video.
`},"export.video":{id:"export.video",category:"Export",title:"Video & Image Sequence Export",content:`
Renders your animation to a video file or to a folder of images. Open it with the **Render** button in the timeline toolbar.

## What to render
- **What**: **Video MP4** plays everywhere. The two MP4s marked for newer players look better at the same size. **Video WebM** is an open format. **Frames (PNG folder)** and **Frames (JPG folder)** write one image per frame.
- **Size**, **Width**, **Height**: presets include square, portrait and vertical sizes.
- **Start**, **End**: the frames to render. **Step** 2 renders every second frame, for a quick preview.

## Quality
- **Samples / Frame**: how long each frame cleans up. 16 to 32 for a draft, 64 to 128 for a final. Path traced scenes need more.
- **Internal Scale (SSAA)**: 1.5x or 2x draws each frame larger and scales it down, for finer edges. 2x is four times the work.
- **Bitrate (Mbps)**: 12 to 20 is enough for most 1080p video. Raise it for grainy or very detailed scenes.

## Passes
- **Beauty**: the picture.
- **Alpha**: white where the fractal is, black where the background is.
- **Depth**: distance, black at **Near** and white at **Far**. **Use fog range** copies Distance Fog's Start and End.

Each pass is a file of its own, except in a PNG folder, where Beauty and Alpha become one transparent PNG per frame.

## Browsers
- **Chrome and Edge** write the file as they go, so long videos are safe.
- **Firefox and Safari** make the video in memory and save it as a download. A long video at a large size may not fit: render it in parts. Firefox also limits MP4 to about 31 Mbps; use WebM for more.
- **Frames into a folder** need Chrome or Edge.

## While it renders
**Interrupt Render** pauses. Then **Resume** carries on, **Finish** makes a shorter video from the frames so far, and **Discard** throws them away.
`}},u={"panel.gradient":{id:"panel.gradient",category:"Coloring",title:"Coloring Engine",content:`
Fractals don't have "texture maps" in the traditional sense. Color is assigned mathematically based on the geometry.

## The Process
1. **Mapping**: The engine measures a specific value at the surface point (e.g., "How far is this point from the origin?").
2. **Range**: The part of those values that the gradient covers. **Repeats** and **Phase** then tile and shift it.
3. **Lookup**: The final value (0.0 to 1.0) is used to pick a color from the **Gradient**.

![The Gradient tab.](help/gradient-panel.webp#480x393)

## Dual-Layer System
You can blend two completely different coloring strategies to create complex surfaces.
- **Layer 1**: The Base color.
- **Layer 2**: Detail or Overlay color.
- **Blend Mode**: Determines how they combine (Mix, Add, Multiply, Overlay, Screen).

Need more? **Gradient Maps**, under Noise, are up to four more layers. Each can add colour or control something else: roughness, metal, glow, bump and more.

## Histogram
**Range** shows how the values lie over the part you see. If they are bunched up on one side, the colours look flat. **Fit** sets the range to what is in view, and **0-1** goes back to the plain one. Or drag the ends yourself, and the diamond for the **Bias**.
`},"grad.params":{id:"grad.params",category:"Coloring",title:"Range, Repeats and Phase",parentId:"panel.gradient",content:`
How the values of the mapping become a place on the gradient.

- **Range**: **Min** gets the gradient's left end and **Max** its right end. **Fit** finds both from what is in view. A narrow range gives strong, quick changes of colour; a wide one gives calm, slow ones.
- **Bias** (0.1 to 10, default 1): moves the middle. Below 1 more of the surface gets the right end of the gradient, above 1 more gets the left. Drag the diamond in the Range.
- **Repeats**: how many times the gradient runs through the range. High numbers make stripes.
- **Phase**: slides the colours along. Keyframe it for colours that flow.

## Below them
- **Color Iterations** (0 is all): colours by the first few iterations only. Low numbers follow the large shapes, high ones the fine detail.
- **Twist** and **Arms**: wind the colours into a spiral around the fractal. Twist winds it, and Arms is how many arms it has.
`},"grad.mapping":{id:"grad.mapping",category:"Coloring",title:"Mapping Modes",parentId:"panel.gradient",content:`
What the colours follow over the fractal. The same gradient, with twelve of them:

![Twelve mappings on one Mandelbulb.](help/mappings.webp#479x358)

### Geometric Mappings
- **Orbit Trap**: Uses the *minimum distance* the orbit point reached relative to the origin during iteration. Creates geometric, cellular, or techno-organic patterns inside the bulbs. Good for "solid" looking interiors.
  - **Reference:** [Wikipedia: Orbit Trap](https://en.wikipedia.org/wiki/Orbit_trap)
- **Orbit X (YZ plane)**: Like Orbit Trap, but only measures distance along the X axis. Reveals structure in the YZ plane — useful for slicing the fractal's internal geometry into layers.
- **Orbit Y (XZ plane)**: Same idea on the Y axis. Highlights horizontal strata and bands through the fractal interior.
- **Orbit Z (XY plane)**: Same idea on the Z axis. Great for height-based coloring of internal structures.
- **Orbit W (Origin)**: Uses the squared distance from the origin at each iteration (like a full 3D orbit trap). Produces smooth, rounded color regions that follow the overall shape of the orbit.
- **Radial**: Based on the distance of the final surface point from the center $(0,0,0)$. Creates spherical gradients and large-scale color shifts.
- **Height (Y)**: How high up the point is. Good for snow lines and strata.
- **Z-Depth**: The same along Z, toward the front view.
- **Angle**: Based on the polar angle around the Z-axis. Creates spirals and pinwheels.
- **Normal**: Based on the surface slope (Up vs Down). Adds pseudo-lighting effects or "snow on peaks" looks.
- **Normal Direction**: Which way round the surface faces, like a compass bearing.
- **Facing**: Where the surface faces the camera and where it turns away. Good for velvet, X-ray and edge looks. It moves with the camera.
- **Camera Distance**: How far the point is from the camera.
- **Cavity**: Crevices against open surface. Good for dirt, wear and polish. **Cavity Size** sets how wide a crevice still counts. This is the one mapping with a small cost of its own.
- **Noise**: The pattern of the **Noise** section, at its Scale and Turbulence. The Noise layer itself need not show.

**Rotation** appears for Angle, Z-Depth, Height (Y), Normal and Normal Direction. It turns the direction they read, so stripes can run any way and spirals wind round any axis.

### Fractal Mappings
- **Iterations (Glow)**: Based on how many iterations it took to decide the point was "solid". Creates smooth, glowing bands outlining the shape. The classic "Electric Sheep" look.
- **Raw Iterations**: Same as Iterations but without smoothing. Shows distinct bands or steps. Useful for technical analysis or stylized "8-bit" looks.
- **Decomposition**: Analytic decomposition of the complex number angles during iteration. Creates checkered, grid-like, or circuit-board patterns. Highly sensitive to the **Escape Radius**.
- **Flow (Angle + Iter)**: Combines Decomposition and Iterations into a single mapping. The result is spiral and grid patterns that follow the fractal's natural flow — think of it as a 2D coordinate system wrapped around the fractal's internal structure. Great for detailed, structured coloring.
- **Orbit Angle**: The balance between the orbit's closest approaches to two planes. Swirls and cells inside the bands of Orbit X and Y.
- **Nearest Plane**: Which of the three planes the orbit came closest to. Three flat areas, like patches of different material.
- **Potential (Log-Log)**: Measures the electrical potential of the set. Creates very smooth, gradient-like bands, especially near the boundaries of the fractal. Ideal for continuous color flows.
`},"grad.orbit-trap":{id:"grad.orbit-trap",category:"Coloring",title:"Geometric Orbit Trap",parentId:"panel.gradient",content:`
Colours the fractal by how close its orbit passes to a shape you place. It is at the bottom of the **Gradient** tab.

1. Turn it on. It compiles for a moment.
2. In Layer 1 or Layer 2, set the mapping to **Geometric Orbit Trap**.
3. Pick a **Shape** and move it with **Center**.

- **Point**, **Sphere** (with a **Radius**), **Cross** or **Plane** (with a **Normal** for its tilt and an **Offset**).
`},"grad.escape":{id:"grad.escape",category:"Coloring",title:"Escape Radius",parentId:"panel.gradient",content:`
The distance from the origin ($R$) at which the formula considers a point to have "escaped" to infinity. Range: 0 to 1000.

### Impact on Coloring
- **Standard**: Usually around 2.0 to 4.0 for basic shapes.
- **Decomposition / Flow**: Requires a higher escape radius (e.g., 10.0 - 100.0) to allow the pattern to resolve fully before the calculation stops. If your decomposition looks noisy or cut off, increase this value.
- **Glow**: Higher values can compress the glow bands slightly.
- **Extreme values (100-1000)**: Pushing the escape radius very high can create interesting effects — patterns become finer, and some mappings reveal structure that is invisible at lower radii. Worth experimenting with!

**Performance Note**: Higher escape radii generally mean more iterations are needed to reach the edge, which can slightly reduce performance or require increasing the **Max Iterations** count.
`},"grad.layer2":{id:"grad.layer2",category:"Coloring",title:"Layer 2 & Blending",parentId:"panel.gradient",content:`
Layer 2 adds surface complexity by overlaying a second pattern on top of the base layer.

### Blend Modes
- **Mix**: Linear interpolation. At 0.5 opacity, the result is 50% Layer 1 and 50% Layer 2.
- **Add**: Adds brightness. Useful for creating glowing veins or energy overlays.
- **Multiply**: Darkens the base color. Great for adding grime, shadows, or ambient occlusion style darkening.
- **Screen**: The opposite of Multiply — brightens by combining the inverse of both layers. Useful for soft glows, light leaks, and ethereal effects. Dark areas in Layer 2 have no effect; light areas brighten the result.
- **Overlay**: Increases contrast. Light parts get lighter, dark parts get darker. Preserves highlights and shadows.

For bumps, use a **Gradient Map** set to **Bump**.
`},"grad.maps":{id:"grad.maps",category:"Coloring",title:"Gradient Maps",parentId:"panel.gradient",content:`
A Map is one more gradient layer, with its own mapping and its own gradient. Instead of only adding colour, it can control a property of the surface. There are four. The next one appears when you use the last.

1. Open **Map 1** in the **Gradient** tab and pick what it **Drives**.
2. Pick a **Mapping**: what the gradient follows over the fractal. The range fits itself.
3. Shape the gradient. For anything but colour and light, only its brightness counts: **black is 0, white is 1**.

### What a Map can drive
- **Color**: blends over Layers 1 and 2, with its own **Blend Mode**.
- **Self-illumination**: the surface gives off the gradient's colour. Black gives none, so a mostly black gradient makes glowing veins. In path tracing it lights the scene.
- **Roughness**: black is polished, white is chalk.
- **Metallic**: white is metal, black is stone or plastic.
- **Reflectivity**: how much a surface that is not metal reflects.
- **Coat**: where the clear layer lies.
- **Thin Film Thickness**: black is 0 nm, white is 1200 nm. Needs **Thin Film** above 0 in the Shader tab.
- **Bump**: white stands out, black sinks in. **Height** sets how far, and below 0 turns it over. It looks the same at every zoom.

**Amount** fades between the property's own slider (0) and the gradient (1).

Bump, Metallic, Reflectivity and Coat compile for a few seconds when you pick them. The others are instant.

The ☰ on a Map's row can **copy**, **paste** or **delete** it. A copied Map can be pasted into any of the four. Deleting one also removes its keyframes, LFOs and audio links.

Drop a gradient on the row of a Map that is off, and the Map comes on as **Color** at half its **Amount**. Layer 2 comes on at half too.

### Good starting points
- **Polished ridges, dusty crevices**: Roughness, mapping **Cavity**, gradient white to black.
- **Glowing cracks**: Self-illumination, mapping **Orbit Trap**, black with one narrow bright stripe.
- **Metal inlay**: Metallic, mapping **Orbit Angle**, a hard step from black to white.
- **Engraved lines**: Bump, mapping **Angle** or **Orbit Trap**, **Repeats** at 10 or more.
- **Oil slick**: Thin Film Thickness, mapping **Noise**.

Bump needs a mapping that changes from point to point: **Facing**, **Cavity** and **Noise** give none. Noise has its own Bump.
`},"grad.texture":{id:"grad.texture",category:"Coloring",title:"Image Texturing",parentId:"panel.gradient",content:`
Instead of a 1D gradient, you can map a 2D image onto the fractal surface.

### UV Generation
Since fractals are infinite and generated procedurally, they have no native UV coordinates. We must generate them mathematically.
- **U Mapping**: Selects the property for the horizontal (X) texture coordinate.
- **V Mapping**: Selects the property for the vertical (Y) texture coordinate.

### Tips for Good Texturing
- **Decomposition** on U and **Iterations** on V often produces a mapping that follows the natural flow of the fractal structures (like uv-unwrapping).
- **Radial** mapping on both axes can create spherical projection effects.
- **Texture Scale**: Controls how many times the image repeats. High values create detailed surface grain; low values project the image across the whole object.
- **Seamless Textures**: Use tileable images to avoid visible seams.
`},"grad.noise":{id:"grad.noise",category:"Coloring",title:"Procedural Noise",parentId:"panel.gradient",content:`
Adds fine surface detail using a 3D Simplex Noise function calculated in real-time.

### Parameters
- **Scale**: The size of the noise grain.
  - High values (100+) create dusty, sandy, or metallic grain.
  - Low values (1-10) create large blobs or camouflage patterns.
- **Turbulence**: Distorts the noise coordinate space, creating marble-like swirls and fluid distortions.
- **Bump**: Uses the noise value to perturb the surface normals.
  - Positive values create bumps.
  - Negative values create pits/dents.
  - Essential for realistic rock, rust, or concrete surfaces.
- **Mix Strength**: Blends the noise color (single color) with the gradient colors.
`},"grad.editor":{id:"grad.editor",category:"Coloring",title:"Gradient Editor",parentId:"panel.gradient",content:`
The gradient editor lets you design custom color ramps by placing and adjusting color knots along a bar.

### Knots
Click on the gradient bar to add a new knot. Drag knots to reposition them. Select a knot and use the color picker to change its color, or delete it.

### Per-Knot Interpolation
Each knot can have its own interpolation mode, controlling how colors blend between that knot and the next:
- **Linear**: Smooth, even transition between colors (the default).
- **Step**: Hard cut — the color jumps instantly to the next knot with no blending. Great for flat-shaded or "poster" looks.
- **Smooth**: Eased transition that accelerates and decelerates, giving a softer, more natural blend than Linear.

### Bias Handles
Enable **Bias handles** from the context menu (right-click the gradient bar). Bias handles appear between knots and let you push the midpoint of a transition toward one side or the other — so you can make one color dominate more of the space between two knots without moving the knots themselves. Useful for fine-tuning subtle transitions.

### The four tabs
One tab is open at a time, right under the knots, and it stays open as you go from layer to layer. Click it again to close it.
- **Presets**: every gradient you can choose. A click colours this one. **Recent** holds the ones you replaced without keeping, **My Gradients** the ones you kept, and **Built-in** the rest. **Explorer ↗** has thousands more.
- **Curves**: draw the lightness, chroma and hue along the gradient.
- **Adjust**: hue, chroma, contrast, lightness, posterize, scale, phase and noise, for the whole gradient. **Apply** starts you fresh from the result.
- **Paint**: brush colours straight onto the bar.

Click a knot and its colour takes the tab's place. Click the knot again to go back.

### Keeping and sorting
The **♥** keeps the gradient you are on. Click it again to take it out.

In Presets, drag a gradient to move it, or onto **New group** to start a group. Click a group's name to change it, and right-click a gradient to rename or remove it. The **•••** menu shows names, imports files, and saves or exports everything.

You can also drag a gradient onto any other gradient on screen, or onto a layer's row.

### A bigger window
The button beside the ♥ opens the same panel in a window you can move and widen. The name at its top goes to another gradient. **System ▸ My Gradients** opens it too.
`}},p={"ui.graph":{id:"ui.graph",category:"Graph",title:"Modular Graph Editor",content:`
Build your own formula from blocks, without code. Pick **Modular** in the formula picker and the **Graph** panel opens on the left.

![The Amazing Box, built from four blocks.](help/node-graph.webp#360x564)

A point in space enters at **Input (Z)**, goes down through each block, and comes out at **Output (Distance)**. The whole chain is repeated for every iteration.

## Starting
Choose a finished chain under **Load**, change it, and press **COMPILE**. The button pulses while there are changes it has not built yet. Sliders work at once and need no compile.

## Adding a block
1. Pick it under **Add**, or right-click the empty background.
2. Click a **connection** to put the block into it, or click the background to place it loose.
3. **Esc** cancels.

- **Transforms**: scale, rotate, move, and repeat space.
- **Folds**: mirrors that make box, sponge and pyramid shapes.
- **Fractals**: the Mandelbulb's own step.
- **Primitives**: a plain sphere or box.
- **Distortion**: twist, bend and waves.
- **Combiners**: join two branches. They have two inputs, **A** and **B**, so they can't go into a connection: place them loose and wire them.
- **Add C**: adds the point's own position. Most fractals need it once, at the end.

## Wiring
- Drag from the dot under a block to the dot on top of another.
- Right-click a connection to remove it.
- The **✕** on a block removes it and joins its neighbours. **Delete** removes it and leaves the gap.
- The checkbox turns a block off without removing it.

## Two extras on each block
- **The small list beside a slider** ties it to one of the scene's sliders, **A** to **F**. That slider then appears in the Formula tab, where you can keyframe it.
- **Logic / Condition** runs the block only on some iterations. **Interval** 3 with **Starting Iteration** 1 runs on 1, 4, 7 and so on.

**Scroll** zooms, a drag on the background moves the view, and **Ctrl + Z** undoes.
`}},m={"panel.scene":{id:"panel.scene",category:"UI",title:"Scene Panel",content:`
The **Scene** tab: the camera's lens, the fog, the floor and the water, and the finish of the picture.

- **Camera Blur**: depth of field.
- **Projection** and **Field of View**: the lens.
- **Camera & Navigation** (Advanced mode): how the camera moves, and its exact position.
- **Distance Fog**: fades the distance into the sky, in both render modes.
- **Physical Fog**: fog that light shines through (path tracing only).
- **Exposure** and **Tone Mapping**: how bright the picture is, and how its brightest parts are held.
- **Color Correction**: saturation, black and white points, gamma.
- **Effects**: Bloom, Chromatic Aberration and Droste.
- **Water Plane**, once it is turned on.

The sky, the background and the **Floor** are not here: they are in the **Environment**, the square at the left of the light bar.
`},"scene.background":{id:"scene.background",category:"Lighting",title:"Environment",parentId:"panel.light",content:`
Everything around the fractal: the background you see, the light it gives, what glossy surfaces reflect, and the colour of Distance Fog. Click the **square at the left of the light bar** to open it. Drag it by its handle to keep it open.

![A Gradient, the Sky, and the Sky with Clouds.](help/environment.webp#480x158)

## The pad
The picture at the top shows what surrounds the fractal, the same way as a light's own pad: the **middle** is over your shoulder, the **ring** is straight to the side, above or below, and the **left and right ends** are what you see behind the fractal.

- **Drag a Sun** to move it. High is noon, near the horizon is sunset, below it is night. A **click** opens its settings.
- **Drag anywhere else** to take hold of the surroundings: sideways turns them, up and down tilts them. The Suns go with them.

## Looks
Click a picture to put that look on your scene. It replaces the environment and its Suns, and takes out the scene's starting lights if you have not moved them. Lights you placed stay. **Undo** brings back what you had.

## Brightness
- **Strength** (0 to 5, default 1): how bright it is, both as light on the fractal and as the background.
- **Visible** (0 to 4, default 1): how much of it shows behind the fractal. 0 gives a black background and leaves the light as it is.

For a background that does not light the fractal, set Strength to 0 and leave Visible up. For no environment, use a black Color.

## Color, Gradient, Image or Sky
- **Color**: one colour all round.
- **Gradient**: from straight down (left end) to straight up (right end).
- **Image**: a photograph of everything around. Click one of the four, or **Load…** your own panorama; yours stay in the row.
- **Sky**: a real sky. Your **Sun** lights make the time of day; with no Sun, it adds one.
- **Rotation**: turns the environment by numbers, and holds its keyframes. The Suns stay where they are. **Align** makes its up the view's up.

## Sky
- **Haze** (1 to 10, default 3): from crystal clear to milky.
- **Horizon** (−30° to 30°): raises or lowers the edge of the sky. A Sun sets at this line.
- **Clouds** (0 to 1): from none to overcast. **Size**, **Density** and **Drift** appear with them; keyframe Drift to make them move. Heavy cloud softens and dims the Sun.
- **Stars** (0 to 2): how bright the stars are at night. A Moon washes out the faint ones.
- **Ground**: what lies below the horizon: a Color, a Gradient or an Image.
- **Lit**: your Suns and the Sky light the Ground like real ground, so it changes with the time of day.

A Moon (a Sun light's **Shape**) lights the night blue.

## Floor
A real floor under the fractal, which takes its shadow.
`},"fog.settings":{id:"fog.settings",category:"UI",title:"Distance Fog",parentId:"panel.scene",content:`
Fades distant parts into the colour of the sky, in both render modes. It is cheap, and good for depth and scale.

![Distance Fog off (left) and on (right).](help/distance-fog.webp#480x238)

- **Distance Fog** (0 to 1, default 0): how much. The others appear above 0.
- **Fog Range**: where the fog starts, and where it is full.
- **Fog Tint** (0 to 1, default 0): 0 follows the sky. Higher moves to a **Fog Color** you choose. With a Color environment the fog simply takes its colour.
- **Fog Density** (default 0.01): thickens the fog right against surfaces.

The fog is as bright as the sky you see: it follows the environment's **Strength** and **Visible**. A **Fog Color** you choose stays as you picked it.

Distance Fog is a colour painted over the picture. For fog that lights shine through, use **Physical Fog**.
`},"render.volumetric":{id:"render.volumetric",category:"UI",title:"Physical Fog",parentId:"panel.scene",content:`
Real fog, in **path tracing only**. Your lights and the sky shine through it, so it shows beams, shadows in the air and glows around lights, and it dims what is behind it. Turn it on in the **Scene** tab, under Distance Fog. It compiles for a few seconds the first time.

![A light inside the fractal, without fog (left) and with it (right).](help/physical-fog.webp#480x238)

- **Density** (default 0.01): how thick the fog is.
- **Reach** (0.1 to 100, default 10): how far from the camera the fog goes. Beyond it the air is clear.
- **Anisotropy (g)** (−0.99 to 0.99, default 0.3): which way the fog sends light on. Above 0 it is brightest when you look toward a light, like mist. 0 is even. Below 0 it is brightest with the light behind you.
- **Color**: white fog passes all its light on. Darker fog soaks some up, like smoke.
- **Height Falloff** (0 to 10, default 0): thins the fog above and below **Height Origin**, for a layer of mist. 0 is even at every height.

## Tips
- Density and Reach work together: Density × Reach of 0.7 hides half of the sky's light. Above 1 the fog is thick and takes longer to clear.
- For clear beams, put a strong light with a small **Size** inside or behind the fractal.
- Direct ignores Physical Fog. **Distance Fog** and **Color Haze** work there.
`},"scene.groundPlane":{id:"scene.groundPlane",category:"UI",title:"Floor",parentId:"scene.background",content:`
A flat, endless floor under the fractal that takes its shadow, in Direct and in path tracing. It is the last row of the **Environment**, the square at the left of the light bar.

![A sponge without the Floor (left) and with it (right).](help/ground-plane.webp#480x238)

Turn it on and it places itself under the lowest part of the fractal in view. If the fractal fills the view there is no lowest part to find, so raise it by hand.

- **Height**: raise it until the fractal stands on it.
- **Color**: the floor's own colour. The gradient does not touch it.
- **Roughness** (default 0.6): low is polished, high is matte.

To see the shadow you need a light that casts one, or the **Environment** in path tracing. In Direct, **Ambient Occlusion** darkens the floor where the fractal touches it, and **Reflections** set to **Raymarched** shows the fractal in a polished floor.

- It is level with the **Environment**: turn that and the floor tilts with it.
- It is not there from below: put the camera under it and it disappears.
- A light under the floor that casts shadows does not reach what is above.
`},"water.settings":{id:"water.settings",category:"UI",title:"Water Plane",parentId:"panel.scene",content:`
An endless sheet of water with moving waves. In Advanced mode, turn on **Water Plane** in the **Shader Compiler** panel; it compiles for a moment, and these controls appear in the **Scene** tab.

- **Height (Y)**: the water's level. If you cannot see it, raise it toward the fractal.
- **Water Color**: its colour. Dark blues and greens look most like water.
- **Roughness**: 0 is a mirror, 1 is matte.
- **Wave Height**: 0 is perfectly flat. For a plain floor use the **Floor** in the Environment, which is much faster.
- **Wave Speed** and **Wave Freq**: how fast the waves move, and how close together they are.

In Direct, set **Reflections** to **Raymarched** in the Viewport Quality menu to see the fractal in the water. Path tracing always shows it.
`},"scene.grading":{id:"scene.grading",category:"UI",title:"Exposure and Color Correction",parentId:"panel.scene",content:`
The finish of the picture, in the **Scene** tab. None of it changes the scene's light.

- **Exposure** (−6 to 6, default 0): brightness in photographic stops. +1 doubles it, −1 halves it.
- **Tone Mapping**: how very bright parts are fitted to the screen. **Neutral** keeps colours as picked. **ACES** and **AgX** look like film, **Reinhard** is soft, and **None** cuts bright parts off at white.

Turn on **Color Correction** for the rest:
- **Saturation** (0 to 2, default 1): 0 is greyscale.
- **Black Point**: everything darker than this becomes black. Raise it for contrast.
- **White Point**: everything brighter than this becomes white. Lower it to brighten.
- **Gamma**: brightens or darkens the middle tones only.
`},"cam.mode":{id:"cam.mode",category:"UI",title:"Camera & Navigation",parentId:"panel.scene",content:`
> **REQUIRES ADVANCED MODE**

**Orbit** turns around the point under your cursor. **Fly** moves freely, with the keys. **Tab** switches between them at any time. All the keys are in **Moving Around**.

Below it are the camera's **Absolute Position** and **Rotation**, as numbers you can type and keyframe.
`},"cam.rotation":{id:"cam.rotation",category:"UI",title:"Camera Rotation",parentId:"cam.mode",content:`
Controls the orientation of the camera in 3D space.

## Mouse Controls
- **Fly Mode**: Click and drag in the viewport to look around freely (mouse-look).
- **Orbit Mode**: Click and drag to rotate around the current pivot point.

## Keyboard Controls
- **Q / E**: Roll the camera left or right (tilt your head). Useful for diagonal compositions or matching a fractal's natural symmetry.

## Rotation Display
The rotation values are shown as three angles (one per axis). You can **right-click** the rotation control to switch between **Degrees** (e.g. 45°) and **Radians** (e.g. 0.25π) — whichever you find easier to work with.
`},"cam.fov":{id:"cam.fov",category:"UI",title:"Projection and Field of View",parentId:"panel.scene",content:`
The camera's lens, in the **Scene** tab.

![The same view through each projection.](help/projections.webp#480x158)

- **Perspective**: what an eye or a camera sees. **Field of View** is how much fits in: 60° is natural, 90° and more feels vast and fast, 20° flattens the scene like a long lens.
- **Orthographic**: no perspective at all, like a drawing. **Ortho Scale** sets how much fits in, and so does the mouse wheel. Flying in or out does not zoom here: things are the same size from any distance.
- **360° Skybox**: everything around you in one picture, twice as wide as it is high. For VR and as an environment image.

**Dolly Link** moves the camera as you change the Field of View, so that the subject keeps its size and only the depth changes.
`},"cam.position":{id:"cam.position",category:"UI",title:"Absolute Position",parentId:"panel.scene",content:`
> **REQUIRES ADVANCED MODE**

The raw coordinate of the camera in fractal space.

## Precision Note
Due to the "Infinite Zoom" engine, this value combines the **Offset** (the position of the universe) and the **Local Camera** (relative position).
Editing these values directly allows for precise teleportation, but be careful: large jumps may land you inside solid geometry (black screen).
`},"dof.settings":{id:"dof.settings",category:"UI",title:"Camera Blur (Depth of Field)",parentId:"panel.scene",content:`
Blurs what is nearer or farther than the focus, as a camera lens does. At the top of the **Scene** tab.

![Camera Blur off (left) and on (right), focused on the near part.](help/camera-blur.webp#480x238)

- **Camera Blur** (0 to 1, default 0): how strong. Small values go a long way, and close-ups need less. The others appear above 0.
- **Focus Distance**: how far away the sharp part is.
- **Pick Focus**: click it, then click what should be sharp, or hold and drag to see the focus follow. Click the button again to cancel.
- **Focus Lock**: keeps the focus on the surface in the middle of the view as you move.

The blur builds up while the camera is still, so it looks a little grainy at first.
`}},g={"post.effects":{id:"post.effects",category:"Effects",title:"Effects",content:`
Changes to the finished picture, in the **Scene** tab. They cost almost nothing, and are in every picture and video you save.

![The same picture with each effect.](help/effects.webp#480x323)

- **Bloom**: bright parts glow.
- **Chromatic Aberration**: colours split toward the edges, like a cheap lens.
- **Droste Effect**: the picture inside itself, in an endless spiral.

**Exposure**, **Tone Mapping** and **Color Correction** are just above them.
`},"effect.bloom":{id:"effect.bloom",category:"Effects",title:"Bloom",content:`
Creates a soft glow around bright areas of the image, simulating how real camera lenses scatter intense light.

## Controls
- **Intensity**: Strength of the glow effect. Higher values produce a more dramatic, dreamy look.
- **Threshold**: Brightness cutoff — only pixels brighter than this value will bloom. Lower threshold = more of the image glows.
- **Spread**: How far the glow extends from bright areas. Higher values create a wider, softer halo.

## Tips
- Works especially well with **Self-Illumination** (emissive surfaces) and bright specular highlights.
- Bloom is a post-processing effect and runs after the main render, so it has minimal performance cost.
`},"effect.chromatic":{id:"effect.chromatic",category:"Effects",title:"Chromatic Aberration",content:`
Simulates the color fringing that occurs in real camera lenses, where red, green, and blue light bend slightly differently through glass.

The effect separates color channels at the edges of the frame, creating rainbow fringing that increases toward the corners — just like a wide-angle lens.

- **Center**: the point the colors split away from. It stays sharp. 0 is the middle of the picture, 1 its edge; past the edge, the whole picture splits one way.
- **Rotation**: turns the direction of the split. At 0 it goes outward, at 90 it runs around the center like a spin, at 180 red and blue swap sides.

## Tips
- Subtle amounts (low intensity) add a photographic quality.
- Higher amounts create a stylized, glitchy look.
- This is a post-processing effect with minimal performance cost.
`},"effect.droste":{id:"effect.droste",category:"Effects",title:"Escher Droste (Spiral)",content:`
The Droste effect recursively maps an image inside itself, creating infinite spirals or loops. This implementation is mathematically based on M.C. Escher's "Print Gallery".

**Reference:** [Wikipedia: Droste Effect](https://en.wikipedia.org/wiki/Droste_effect)
**Artistic Origin:** [M.C. Escher: Print Gallery](https://en.wikipedia.org/wiki/Print_Gallery_(M._C._Escher))

## How it works
It transforms the screen coordinates from **Cartesian** ($x, y$) to **Log-Polar** space. 
This turns scaling (zooming) into a linear shift, allowing us to repeat the image periodically as it shrinks towards the center.

## Key Controls
- **Inner/Outer Radius**: Defines the "Ring" (Annulus) where the image lives. The ratio between these determines how fast the spiral shrinks.
- **Periodicity**: How many times the image repeats per spiral loop.
- **Strands**: Number of separate spiral arms. Can be negative (range -12 to 12) — negative values reverse the spiral direction.
`},"droste.geometry":{id:"droste.geometry",category:"Effects",title:"Geometry & Tiling",parentId:"effect.droste",content:`
Controls the physical bounds of the spiral.

- **Inner Radius ($r_1$)**: The size of the "hole" in the center.
- **Outer Radius ($r_2$)**: The outer edge of the image.
- **Tiling**:
  - **Repeat**: Standard tile.
  - **Mirror**: Flips every other tile. Essential for seamless spirals if the image edges don't match.
  - **Clamp**: Stretches the edge pixels (Smear effect).
  - **Transparent**: Only draws the spiral ring, leaving the center/outside empty (or showing the background).
- **Center Shift**: Moves the vanishing point of the spiral.
- **Smooth Upscaling**: Softens the magnified recursion. At 0 you get the raw pixelated look; low values apply a crisp bicubic smoothing that removes the blocky texels; higher values progressively widen into a broad blur. Slide to taste.
`},"droste.structure":{id:"droste.structure",category:"Effects",title:"Spiral Structure",parentId:"effect.droste",content:`
Controls the math of the repetition.

- **Periodicity ($P_1$)**: The repetition frequency.
  - **1.0**: Image repeats once per full rotation.
  - **2.0**: Image repeats twice (180° symmetry).
- **Strands ($P_2$)**: The number of "arms" in the spiral. Can be negative (-12 to 12) — negative values reverse the spiral direction.
  - **1**: Single continuous tunnel.
  - **2**: Double helix structure.
- **Auto Period**: Mathematically calculates the perfect Periodicity based on the Radius ratio ($r_2/r_1$) to prevent distortion. Recommended to keep this **ON** unless you want artistic stretching.
- **Mirror Strand**: Alters the rotation logic to align strands seamlessly when using Mirror Tiling.
`},"droste.transform":{id:"droste.transform",category:"Effects",title:"Transform & Distortion",parentId:"effect.droste",content:`
- **Zoom**: Moves the camera *into* the spiral. Because the spiral is infinite, zooming eventually brings you back to the start (just deeper).

### Three Rotation Controls
The Droste effect has three separate rotation axes that each produce distinct visual results:
- **Spiral Rotate**: Rotates the spiral structure itself — the arms twist tighter or looser.
- **Image Spin**: Rotates the image content within the spiral frame, independently of the spiral geometry.
- **Polar Rotate**: Rotates around the polar axis in log-polar space, shifting the mapping angle.

- **Twist**: The core "Escher" switch.
  - **On**: Log-Polar mapping (Spiral).
  - **Off**: Standard Log mapping (Tunnel/Grid).
- **Hyper Droste**: Applies a complex sine function, turning the spiral into a Fractal-like shape.
- **Fractal Points**: When Hyper Droste is on, determines the number of branches/tips in the fractal structure.
`}},f={"panel.audio":{id:"panel.audio",category:"Audio",title:"Audio Engine",content:`
The Audio Engine analyzes sound frequencies in real-time to drive fractal parameters, allowing the visual to react to music or voice.

## How it works
1. **Source**: Select an audio input (Microphone, System Audio, or load a file).
2. **Spectrum**: The engine breaks the sound into frequencies (Bass on left, Treble on right).
3. **Links**: You create "Links" that map a specific frequency range (e.g., the kick drum) to a specific parameter (e.g., Scale).

## Volume and FFT Controls
- **FFT Smooth** (0–0.99): Smooths the frequency analysis over time. Higher values give a more stable, averaged reading.
- **Volume** (0–2): Monitoring level for loaded audio files. Does not affect a live input.
- **Input Trim** (0–8): Boost or cut a *live* input before it reaches the analyser. This is the one to reach for when a mic or line feed is too quiet to trigger anything — it changes what the visuals hear without changing what the room hears.
- **Auto Gain**: Tracks the input level and normalises it, so your thresholds keep working when the music gets quieter or louder. Worth leaving on for a live set, where you don't control the level — without it, a quieter track can stop triggering anything and a louder one pins everything at maximum.
  - It boosts up to ×8 and holds steady through silence, so a gap between tracks doesn't wind the gain up and detonate on the next downbeat.
  - Set the **Input Trim** first so the meter reads healthy, then switch Auto Gain on to ride out the rest.

## Reading the level meter
While a live input is running, a small meter sits beside the Input Trim slider.
- **Green**: healthy — peaks are using most of the range.
- **Amber**: too quiet. Thresholds will barely trigger; raise the trim.
- **Red**: clipping. The analysis is 8-bit, so a pinned signal loses the transient shape that Attack keys off — lower the trim (or the desk send).

## Analysis (collapsible section)
Set-once-per-venue controls for how the sound is measured. The header shows how
many bands you have and the analysis window.

- **Band Width**: how finely the spectrum is divided, in musical terms — 1/3, 1/6 or 1/12 of an octave. Bands are equal *musical* width, so the bass gets as many as the treble. (A raw FFT does the opposite: it would give the whole kick octave 3 slices and the top octave 683, which is why placing a kick band used to mean dragging a hairline.)
  - Narrower bands separate more, but need a finer **Detail** setting to stay honest down low. The panel tells you the frequency below which the current combination can no longer resolve, and those bands are drawn dimmed on the spectrum so you can see where analysis runs out rather than trusting a number that isn't really there.
- **Balance Bands**: lets every band self-calibrate against its own recent peak. Hi-hats sit far below a kick in absolute terms, so without this they barely move a parameter at settings that suit the kick. With it on, one set of thresholds keeps working across tracks — and it stays steady through gaps between tracks rather than winding up and detonating on the next downbeat.
  - It stacks safely with **Auto Gain**: that one tracks the overall level, this one tracks the balance between frequencies. Turning on both is not doubling up.
- **Detail**: the frequency-vs-time trade.
  - *Fast* (23 Hz bins, 43 ms) — snappiest attacks, but only ~3 bins across a kick band.
  - *Balanced* (12 Hz bins, 85 ms) — the default.
  - *Fine* (6 Hz bins, 171 ms) — separates bass notes best; softens how sharply Transient mode fires.
- **Floor / Ceiling**: the loudness window the spectrum maps onto. If everything looks like a solid flat wall, your material is louder than the ceiling and is saturating — raise it. If the bottom of the display is full of room noise, raise the floor.

## Why bands read the way they do
The bars you see *are* the analysis — one bar per band — and a link reads those
same numbers. So a band that looks strong will drive a parameter strongly; the
display can't overstate what you'll get.

## Performance
Audio analysis uses the WebAudio API which processes audio efficiently, but the visualization and modulation application run in the main rendering loop. Modulating complex geometry parameters (like Loop Iterations) every frame can impact GPU performance.
`},"audio.sources":{id:"audio.sources",category:"Audio",title:"Input Sources",parentId:"panel.audio",content:`
Select where the audio data comes from.

- **Mic / Line In**: Captures a hardware input. Use the dropdown underneath to pick *which* one — at a gig that means your audio interface's line input rather than the laptop's built-in mic. The list refreshes automatically when you plug something in.
  - Device names only appear after you have granted microphone permission once; before that they read "Input 1", "Input 2", and so on.
  - Echo cancellation, noise suppression and auto-gain are all requested **off**. Browsers turn these on by default, and on a music feed they duck the signal and flatten the spectrum — which looks exactly like broken modulation.
  - A live input is never routed to your speakers, so a room mic cannot feed back.
- **System Audio**: Listens to another browser tab, a window or the whole computer. The music keeps playing where it is; GMT does not play it again.
  - *Note*: When the browser dialog appears, you must check the **"Share System Audio"** box, otherwise only video is shared and nothing will react.
- **Stop**: Releases the input device and clears the browser's recording indicator.
- **Load File**: Loads a local audio file (MP3/WAV) and creates a playback deck with play/pause and seek controls.

## Live rig persistence
While the audio engine is switched on, loading a scene or changing the fractal leaves your input, links and settings exactly as they are — the rig is treated as performance equipment rather than part of the artwork. Scenes saved with an audio setup still restore it normally when you open them with the engine idle.

## Dual Deck / Crossfade
You can load two audio files into **Track A** and **Track B**. Each deck has its own play/pause and seek controls. Use the **Crossfade** slider to blend smoothly between the two tracks — fully left plays only Track A, fully right plays only Track B, and the middle mixes both.
`},"audio.links":{id:"audio.links",category:"Audio",title:"Modulation Links",parentId:"panel.audio",content:`
A **Link** connects a slice of the audio spectrum to a fractal parameter.

![One link and its settings.](help/audio-link.webp#480x423)

## Creating Links
- **Double-click** on the spectrum to create a new modulation box.
- Use the **"+ Add New Link"** button below the spectrum.

## Frequency Selection
The box on the spectrum defines which frequencies drive the parameter.
- **Drag** the box to move it across the frequency range.
- **Drag individual edges** (left, right, top, bottom) to resize the box. The top and bottom edges also control the threshold — signals below the bottom are ignored (noise gate) and signals above the top are clamped (ceiling).
- **Ctrl+Drag** on a box to adjust its gain visually.
- **Right-click** on the spectrum to change **Band Width**. The horizontal axis is logarithmic — one bar per analysis band — so the bass gets as much room as the treble. The 100 / 1k / 10k markers along the bottom show where you are.
- **Quick band buttons** set the box to a real frequency range:
  - **Kick** (40–120 Hz): just the kick fundamental. The tightest band for locking onto four-to-the-floor without the bassline bleeding in.
  - **Bass** (30–250 Hz): kick and bassline together.
  - **Mids** (250 Hz – 2 kHz): vocals, synths, guitar body.
  - **Highs** (4–16 kHz): hi-hats, cymbals, air.
  - **Full**: the whole spectrum — overall loudness.

Bands are shown and edited in **Hz**. A kick occupies well under 1% of the raw analysis range, so a percentage readout could not tell a kick band apart from a whole-bass band.

## Source Selector
Each link has a **Source** dropdown to choose what drives the modulation:
- **Audio Spectrum** (default): Uses the selected frequency range from the live audio.
- **LFO 1, 2, 3 and up**: Low-frequency oscillators that provide rhythmic modulation without any audio input — useful for automated, repeating animation.

## Target Parameter
Each link has a dropdown to choose which fractal parameter to modulate (e.g., Scale, Rotation, Fold Amount).

## Response: Level vs Transient
Each audio link chooses how the band becomes a signal.

- **Level** (default): follows the band's loudness. The parameter rises with the sound and stays high for as long as it lasts. Good for pads, swells and overall energy.
- **Transient**: fires on the *attack* only — how fast the band is getting louder. The parameter punches on each hit and falls back between them. This is what you want for kicks and snares: level-following always lags the attack and then holds through the sustain, which reads as mushy on a beat.

Transient uses SuperFlux onset detection, which compares each frame against the
loudest of its neighbouring bands rather than the same band alone. That means a
note that merely *moves* — vibrato, a bent note, a filter sweep — no longer
reads as a hit, which plain onset detection cannot tell apart from a real one.

Tips for Transient:
- Pair it with the **Kick** quick band and a low **Attack**; use **Decay** to set how long the punch trails.
- If hits feel soft, lower **FFT Smooth**. Heavy smoothing averages away the very transients this mode reads.

## Dynamics (Knobs)
Five knobs shape how the signal behaves before it reaches the parameter:
- **Attack** (Rise): How fast the value rises when a sound hits. Low = snappy, high = smooth.
- **Decay** (Fall): How fast the value falls after the sound stops. High decay creates a "trailing" effect.
- **Smooth** (Lerp): Blends between the previous value and the new value each frame, softening rapid changes.
- **Gain** (Mult): Multiplies the output signal. Increase this if the reaction is too subtle.
- **Offset** (Add): Adds a base value to the parameter, so it doesn't drop to zero when silent.

## Active Links
Below the spectrum, a collapsible list shows all your modulation rules. Each entry displays a color indicator, the frequency range, and a delete button for quick management.
`}},w={...t,...a,...o,...i,...r,...n,...s,...l,...h,...d,...c,...u,...p,...m,...g,...f};export{w as HELP_TOPICS};
