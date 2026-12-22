
import { HelpSection } from '../../../types/help';

export const RENDERING_TOPICS: Record<string, HelpSection> = {
    'panel.render': {
        id: 'panel.render',
        category: 'Rendering',
        title: 'Shading & Materials',
        content: `
The **Shader** tab: what the surface is made of, and the glow around it.

- **Surface**: Diffuse (Color), Metallic, Reflectivity, Roughness, Coat and Rim Light.
- **Glow** and **Color Haze**: light in the air around the fractal.
- **Self-illumination**: makes the surface itself shine.
- **Ambient Occlusion**: darkens crevices (Direct only).

The surface's colours come from the **Gradient** tab. The lights and the environment are in the light bar at the top of the window.
`
    },
    'mat.surface': {
        id: 'mat.surface',
        category: 'Rendering',
        title: 'Surface Material',
        parentId: 'panel.render',
        content: `
The first controls in the **Shader** tab decide what the fractal looks made of.

![The same shape as clay, polished plastic, brushed metal and lacquered metal.](help/materials.webp#479x158)

- **Matte** (clay, stone): Metallic 0, Roughness 0.8 or more, low Reflectivity.
- **Polished** (plastic, wet stone): Metallic 0, Roughness 0.1 to 0.3.
- **Metal**: Metallic 1. Roughness 0.05 is chrome, 0.4 is brushed.
- **Lacquered**: any of these with **Coat** turned up.

Glossy and metal surfaces look like what is around them, so give them a bright environment or a light with a **Size** to reflect.
`
    },
    'panel.quality': {
        id: 'panel.quality',
        category: 'Rendering',
        title: 'Quality & Performance',
        content: `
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
`
    },
    'render.engine': {
        id: 'render.engine',
        category: 'Rendering',
        title: 'Direct and Path Tracing',
        parentId: 'panel.quality',
        content: `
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
`
    },
    'pt.global': {
        id: 'pt.global',
        category: 'Rendering',
        title: 'Path Tracing Settings',
        parentId: 'panel.quality',
        content: `
These appear under **Render Engine** in the **Quality** tab while path tracing is on.

- **Max Bounces** (1 to 8, default 3): how many surfaces light can visit. 1 is light straight from the lights and the sky. Raise it for deep interiors and for mirrors facing each other; each bounce takes longer. Phones stop at 2.
- **GI Brightness** (0 to 5, default 1): how strong the bounced light is. 1 is natural. It is in the Viewport Quality menu too.

## Bright specks that will not clear
In Advanced mode, open the **Shader Compiler** panel and lower **Firefly Clamp** (default 2.5). Lower removes more specks and dims the brightest reflections a little.
`
    },
    'bucket.render': {
        id: 'bucket.render',
        category: 'Rendering',
        title: 'High Quality Render',
        parentId: 'panel.quality',
        content: `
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
`
    },
    'render.region': {
        id: 'render.region',
        category: 'Rendering',
        title: 'Render Region',
        content: `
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
`
    },
    'quality.detail': {
        id: 'quality.detail',
        category: 'Rendering',
        title: 'Ray Detail',
        parentId: 'panel.quality',
        content: `
**Ray detail** (0.1 to 10, default 1) sets how close a ray gets to the surface before it stops.

- **Below 1**: faster. Small details melt together and look puffy.
- **Above 1**: sharper fine detail, slower.

**Surface Refinement**, below it, moves each hit onto the surface more exactly. Turn it on if a hybrid or imported formula looks dusty. It compiles in, then **Refine Steps** sets how exact it is.
`
    },
    'quality.fudge': {
        id: 'quality.fudge',
        category: 'Rendering',
        title: 'Step Size',
        parentId: 'panel.quality',
        content: `
**Step Size** (0.01 to 1, default 1) scales how far a ray moves at each step.

- **1**: full steps, the fastest.
- **Lower**: smaller steps, slower. Use it when the surface has holes, dust or torn edges, which happens on hard hybrids and imported formulas.

Mandelbulb3D imports set it from the scene. They can also set **DE Sub** (Advanced mode), an extra safety margin for each step: leave it at 0 otherwise, as too much can empty the picture.
`
    },
    'quality.threshold': {
        id: 'quality.threshold',
        category: 'Rendering',
        title: 'Pixel Threshold',
        parentId: 'panel.quality',
        content: `
**Pixel threshold** (0.1 to 2, default 0.5) sets how fine the detail is compared with a pixel. The farther away a surface is, the larger a pixel is on it, so this mostly changes distant parts.

- **Higher**: faster, and softer in the distance.
- **Lower**: finer distant detail, slower. It can shimmer in animation.
`
    },
    'quality.steps': {
        id: 'quality.steps',
        category: 'Rendering',
        title: 'Max Ray Steps',
        parentId: 'panel.quality',
        content: `
**Max Ray Steps** (default 300) is how many steps a ray may take before it gives up and shows the background.

- **Too low**: deep holes, grazing edges and distant parts turn into background.
- **Higher**: fills them in, and is slower where rays travel far.
`
    },
    'quality.scale': {
        id: 'quality.scale',
        category: 'Rendering',
        title: 'Internal Scale',
        parentId: 'panel.quality',
        content: `
The size the picture is drawn at, compared with the size it is shown at.

- **0.25, 0.5, 0.75**: fewer pixels, faster and softer. Good for working on a slow GPU.
- **1.0**: one to one.
- **1.5, 2.0**: more pixels, scaled down. The smoothest edges; 2.0 is four times the work of 1.0.

A still picture smooths its own edges as it accumulates, so 1.0 is enough for most work.
`
    },
    'mat.diffuse': {
        id: 'mat.diffuse',
        category: 'Rendering',
        title: 'Diffuse (Color)',
        parentId: 'panel.render',
        content: `
How much of the surface's own colour shows (0 to 2, default 1). 0 leaves only reflections and glow. Above 1 brightens the colours past what a real surface returns.
`
    },
    'mat.metallic': {
        id: 'mat.metallic',
        category: 'Rendering',
        title: 'Metallic',
        parentId: 'panel.render',
        content: `
- **0**: plastic, stone, wood. The surface shows its own colour, and its reflections are white.
- **1**: metal. The surface shows only reflections, tinted by its colour.

A metal is as bright as what it reflects: with a dark environment it looks black. Turn up the environment, or give a light a **Size**. Values in between are for mixing the two looks.
`
    },
    'mat.specular': {
        id: 'mat.specular',
        category: 'Rendering',
        title: 'Reflectivity',
        parentId: 'panel.render',
        content: `
How strongly a surface that is not metal reflects (0 to 2, default 0.3). 0.5 is water, 1 is plastic or glass, 2 is sapphire; lower it for dry and dusty. At **Metallic** 1 the surface's colour sets the reflection instead, and this does nothing, except in the **Fastest** quality preset, where it still scales the reflection.
`
    },
    'mat.roughness': {
        id: 'mat.roughness',
        category: 'Rendering',
        title: 'Roughness',
        parentId: 'panel.render',
        content: `
How blurred reflections and highlights are (0.001 to 1, default 0.5).

- **Low**: a mirror, with small sharp highlights.
- **High**: chalk or concrete, with wide faint ones.
`
    },
    'mat.coat': {
        id: 'mat.coat',
        category: 'Rendering',
        title: 'Coat',
        parentId: 'panel.render',
        content: `
A clear layer over the surface, like lacquer, varnish or car paint. It reflects most at the edges, where you look along the surface.

![A rough red surface without a Coat (left) and with one (right).](help/coat.webp#480x238)

- **Coat** (0 to 1, default 0): how much of the layer there is. The other three appear above 0.
- **Roughness** (default 0): the coat's own. 0 is glossy, even over a rough surface.
- **IOR** (default 1.5): how strongly it reflects. 1.5 is lacquer or glass.
- **Color**: tints the surface under the coat, like coloured varnish. White is clear.

In Direct the coat reflects your lights and the environment, and the **Fastest** quality preset leaves it out. Path tracing also shows the fractal in it.
`
    },
    'mat.film': {
        id: 'mat.film',
        category: 'Rendering',
        title: 'Thin Film',
        parentId: 'panel.render',
        content: `
Colours the reflection the way a soap bubble, oil on water or heated metal does. The colours turn as the surface turns away from you.

![The same metal fractal with an even film (left) and one that varies by Layer 3 (right).](help/thin-film.webp#480x238)

- **Thin Film** (0 to 1, default 0): how much of the effect there is. The others appear above 0.
- **Thickness** (50 to 1200 nm, default 400): which colours you get. Drag it and watch them cycle. Past about 1000 they fade together.
- **Vary By** (default Nothing): makes the film thicker where a colour layer is bright, for rainbow bands across the surface. **Layer 1** and **Layer 2** follow their gradients, **Layer 3** the noise. The layer need not show: Layers 2 and 3 work with their opacity or strength at 0.
- **Variation** (0 to 2000 nm, default 600): how much thicker it gets. More gives more bands.
- **IOR** (default 1.8): how strong the colours are. 1.33 is soapy water, 1.5 is oil, 2 and up is the skin on heated metal.

It colours reflections, so it needs something to reflect: a light, or the **Environment**. It is strongest with **Reflectivity** at 1, and on dark surfaces. On a white matte surface you will hardly see it.

For an oil slick, set **Vary By** to **Layer 3** and **Noise Scale** in the Gradient panel to 1 or 2. Keyframes, LFOs and audio can move **Thickness** and **Variation**, so the bands flow.

It lies under the **Coat**. The **Fastest** quality preset leaves it out.
`
    },
    'mat.rim': {
        id: 'mat.rim',
        category: 'Rendering',
        title: 'Rim Light',
        parentId: 'panel.render',
        content: `
Lights the edges of the fractal, where its surface turns away from you. It separates the shape from a dark background, and needs no light in the scene.

- **Rim Light** (0 to 5, default 0): how bright.
- **Rim Sharpness** (1 to 16, default 4): higher is a thinner line.
- **Rim Color**: its colour.
`
    },
    'mat.emission': {
        id: 'mat.emission',
        category: 'Rendering',
        title: 'Self-Illumination',
        parentId: 'panel.render',
        content: `
Makes the surface shine by itself, with no light on it.

![A glowing layer in Direct (left) and path traced (right), where it lights what is around it.](help/self-illumination.webp#480x238)

- **Self-illumination** (0 to 5, default 0): how bright.
- **Emission Source**: what glows. **Full Surface** uses the finished colours. **Layer 1**, **Layer 2** or **Layer 3** glow with that gradient layer only, for bright veins in dark rock. **Solid Color** is one colour everywhere.
- **Illumination Power** (0 to 10, default 1, path tracing only): how much light the glow throws on other surfaces. It does not change how bright the glow itself looks, so raise it to light a room from thin veins.

In Direct a glowing surface looks bright but does not light anything else.
`
    },
    'mat.glow': {
        id: 'mat.glow',
        category: 'Rendering',
        title: 'Glow',
        parentId: 'panel.render',
        content: `
A glow in the air around the fractal, in both render modes. It is strongest where your view passes close to the surface. It does not light the fractal.

![No glow, a tight glow (Tightness 50) and a loose one (Tightness 5).](help/glow.webp#480x158)

- **Glow Strength** (0 to 5, default 0): how bright. The others appear above 0.
- **Tightness** (0.1 to 1000, default 50): high hugs the surface like a neon line, low spreads into a haze. Below about 1 it lifts off the surface and fills the air around it.
- **Glow Source**: **Color** is one colour, set by **Glow Color**. **Surface** takes the fractal's own colours.

No glow at all? **Atmosphere** in the **Viewport Quality** menu may be **Off**.
`
    },
    'mat.ao': {
        id: 'mat.ao',
        category: 'Rendering',
        title: 'Ambient Occlusion',
        parentId: 'panel.render',
        content: `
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
`
    },
    'render.reflections': {
        id: 'render.reflections',
        category: 'Rendering',
        title: 'Reflections',
        parentId: 'panel.render',
        content: `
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
`
    },
    'render.colorHaze': {
        id: 'render.colorHaze',
        category: 'Rendering',
        title: 'Color Haze',
        parentId: 'panel.render',
        content: `
Fills the air around the fractal with the gradient's own colours, in both render modes. Turn it on in the **Shader** tab; it compiles for a moment the first time.

![Color Haze off (left) and on (right).](help/color-haze.webp#480x238)

- **Strength** (0 to 20, default 1): how bright.
- **Falloff** (0 to 5, default 0): higher keeps the haze close to the surface.
- **Tint**: colours the haze. White leaves the gradient's colours as they are.
- **Quality** (0 to 1, default 0): higher clears sooner, and each frame is slower. The finished picture is the same.
- **Step Jitter** (0 to 1, default 1): 1 is smooth. 0 leaves visible slices through the haze, if you want that look.

**Glow** hugs the surface. Color Haze fills the space around it.
`
    },
    'quality.metric': {
        id: 'quality.metric',
        category: 'Rendering',
        title: 'Distance Metric',
        parentId: 'panel.quality',
        content: `
What shape "near" has. It changes the form of the fractal itself. It is beside the **Distance Estimator** in the **Formula** tab.

- **Euclidean (Sphere)**: the default, round and natural.
- **Chebyshev (Box)**: blocky.
- **Manhattan (Diamond)**: angular, with diamond facets.
- **Minkowski 4 (Rounded)**: between round and blocky.

It has little effect on formulas using the **Cutting Plane** estimator.
`
    },
    'quality.estimator': {
        id: 'quality.estimator',
        category: 'Rendering',
        title: 'Distance Estimator',
        parentId: 'panel.quality',
        content: `
How GMT works out how far away the surface is. Each formula comes with one that suits it, so change it only to fix a problem or to look for a different shape. It is in the **Formula** tab, and changing it recompiles.

- **Analytic (Log)**: smooth. For Mandelbulbs and other power formulas.
- **Linear (Unit 1.0)**: sharp. For box, Menger and other folding formulas.
- **Linear (Offset 2.0)**: the same, a little larger. For some Menger variants.
- **Pseudo (Raw)**: a rough guess. Try it when the others leave artifacts.
- **Dampened**: more cautious. Helps with holes and noise.
- **Cutting Plane**: true flat faces and sharp edges. Only for the formulas that support it: the polyhedra, the Menger sponges and the Sierpinski tetrahedron.
- **dIFS (Orbit Trap)**: only for some imported Mandelbulb3D shapes.
- **Numerical (Finite-Diff)**: measures the distance instead of calculating it, about four times slower. It works on any formula, and fixes ones that render as dust.
`
    },
    'quality.jitter': {
        id: 'quality.jitter',
        category: 'Rendering',
        title: 'Step Jitter',
        parentId: 'panel.quality',
        content: `
**Step Jitter** (0 to 1, default 0.15) varies each ray's steps a little at random, which hides banding on smooth surfaces.

- **0**: steady, but bands may show.
- **0.1 to 0.2**: right for most scenes.
- **Higher**: softer edges and more grain while moving. It settles when the camera is still.
`
    },
    'quality.adaptive': {
        id: 'quality.adaptive',
        category: 'Rendering',
        title: 'UI Responsiveness',
        parentId: 'panel.quality',
        content: `
**UI Responsiveness** is the frame rate GMT tries to hold while you move or change something (0 to 60, default 30). To reach it, the picture is drawn smaller for a moment and returns to full size when you stop.

- **Higher**: smoother to work with, blurrier while moving.
- **Lower**: sharper while moving, and slower.
- **0 (Off)**: always full size. Heavy scenes will feel stuck.

The button in the top bar turns it on and off. It never affects rendered images or video.
`
    },
    'export.video': {
        id: 'export.video',
        category: 'Export',
        title: 'Video & Image Sequence Export',
        content: `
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
`
    }
};
