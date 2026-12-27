
import { HelpSection } from '../../../types/help';

export const SCENE_TOPICS: Record<string, HelpSection> = {
    'panel.scene': {
        id: 'panel.scene',
        category: 'UI',
        title: 'Scene Panel',
        content: `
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
`
    },
    'scene.background': {
        id: 'scene.background',
        category: 'Lighting',
        title: 'Environment',
        parentId: 'panel.light',
        content: `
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
`
    },
    'fog.settings': {
        id: 'fog.settings',
        category: 'UI',
        title: 'Distance Fog',
        parentId: 'panel.scene',
        content: `
Fades distant parts into the colour of the sky, in both render modes. It is cheap, and good for depth and scale.

![Distance Fog off (left) and on (right).](help/distance-fog.webp#480x238)

- **Distance Fog** (0 to 1, default 0): how much. The others appear above 0.
- **Fog Range**: where the fog starts, and where it is full.
- **Fog Tint** (0 to 1, default 0): 0 follows the sky. Higher moves to a **Fog Color** you choose. With a Color environment the fog simply takes its colour.
- **Fog Density** (default 0.01): thickens the fog right against surfaces.

The fog is as bright as the sky you see: it follows the environment's **Strength** and **Visible**. A **Fog Color** you choose stays as you picked it.

Distance Fog is a colour painted over the picture. For fog that lights shine through, use **Physical Fog**.
`
    },
    'render.volumetric': {
        id: 'render.volumetric',
        category: 'UI',
        title: 'Physical Fog',
        parentId: 'panel.scene',
        content: `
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
`
    },
    'scene.groundPlane': {
        id: 'scene.groundPlane',
        category: 'UI',
        title: 'Floor',
        parentId: 'scene.background',
        content: `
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
`
    },
    'water.settings': {
        id: 'water.settings',
        category: 'UI',
        title: 'Water Plane',
        parentId: 'panel.scene',
        content: `
An endless sheet of water with moving waves. In Advanced mode, turn on **Water Plane** in the **Shader Compiler** panel; it compiles for a moment, and these controls appear in the **Scene** tab.

- **Height (Y)**: the water's level. If you cannot see it, raise it toward the fractal.
- **Water Color**: its colour. Dark blues and greens look most like water.
- **Roughness**: 0 is a mirror, 1 is matte.
- **Wave Height**: 0 is perfectly flat. For a plain floor use the **Floor** in the Environment, which is much faster.
- **Wave Speed** and **Wave Freq**: how fast the waves move, and how close together they are.

In Direct, set **Reflections** to **Raymarched** in the Viewport Quality menu to see the fractal in the water. Path tracing always shows it.
`
    },
    'scene.grading': {
        id: 'scene.grading',
        category: 'UI',
        title: 'Exposure and Color Correction',
        parentId: 'panel.scene',
        content: `
The finish of the picture, in the **Scene** tab. None of it changes the scene's light.

- **Exposure** (−6 to 6, default 0): brightness in photographic stops. +1 doubles it, −1 halves it.
- **Tone Mapping**: how very bright parts are fitted to the screen. **Neutral** keeps colours as picked. **ACES** and **AgX** look like film, **Reinhard** is soft, and **None** cuts bright parts off at white.

Turn on **Color Correction** for the rest:
- **Saturation** (0 to 2, default 1): 0 is greyscale.
- **Black Point**: everything darker than this becomes black. Raise it for contrast.
- **White Point**: everything brighter than this becomes white. Lower it to brighten.
- **Gamma**: brightens or darkens the middle tones only.
`
    },
    'cam.mode': {
        id: 'cam.mode',
        category: 'UI',
        title: 'Camera Mode',
        parentId: 'panel.scene',
        content: `
> **REQUIRES ADVANCED MODE**

Determines how the camera moves through the fractal.

## Orbit Mode
The camera rotates around a pivot point.
- **Left Click**: Rotate around target.
- **Right Click**: Pan target.
- **Scroll**: Zoom in/out.
- **Precision**: When you release the mouse, the engine automatically re-centers the coordinate system around your new pivot point. This ensures you can zoom infinitely into details without losing floating-point precision.

## Fly Mode
First-person free flight, similar to a drone or spacecraft.
- **Left Click Drag**: Mouse look (rotate camera).
- **WASD**: Move horizontally.
- **Space/C**: Move Up/Down.
- **Q/E**: Roll.
- **Shift**: Speed Boost (4x).
- **Best For**: Exploration, cinematic fly-throughs, and navigating inside tunnels.

> **Note**: In Fly mode with the timeline open, the Space key only triggers play/pause when hovering over the timeline. Otherwise it moves the camera up.
`
    },
    'cam.rotation': {
        id: 'cam.rotation',
        category: 'UI',
        title: 'Camera Rotation',
        parentId: 'cam.mode',
        content: `
Controls the orientation of the camera in 3D space.

## Mouse Controls
- **Fly Mode**: Click and drag in the viewport to look around freely (mouse-look).
- **Orbit Mode**: Click and drag to rotate around the current pivot point.

## Keyboard Controls
- **Q / E**: Roll the camera left or right (tilt your head). Useful for diagonal compositions or matching a fractal's natural symmetry.

## Rotation Display
The rotation values are shown as three angles (one per axis). You can **right-click** the rotation control to switch between **Degrees** (e.g. 45°) and **Radians** (e.g. 0.25π) — whichever you find easier to work with.
`
    },
    'cam.fov': {
        id: 'cam.fov',
        category: 'UI',
        title: 'Field of View (FOV)',
        parentId: 'panel.scene',
        content: `
Controls the zoom angle of the camera lens (in degrees).

- **High FOV (90°+)**: "Fish-eye" look. Increases sense of speed and scale. Great for flying inside tunnels.
- **Low FOV (10°-30°)**: "Telephoto" look. Flattens depth. Great for macro photography of small details.
- **Standard (60°)**: Natural human vision balance.

## Projection Modes
- **Perspective (Default)**: Standard 3D perspective projection using FOV.
- **Orthographic**: Parallel projection with no perspective distortion. Uses **Ortho Scale** instead of FOV to control the visible area.
- **360 Skybox**: Renders a full 360° equirectangular panorama. Useful for VR content or environment maps.
`
    },
    'cam.position': {
        id: 'cam.position',
        category: 'UI',
        title: 'Absolute Position',
        parentId: 'panel.scene',
        content: `
> **REQUIRES ADVANCED MODE**

The raw coordinate of the camera in fractal space.

## Precision Note
Due to the "Infinite Zoom" engine, this value combines the **Offset** (the position of the universe) and the **Local Camera** (relative position).
Editing these values directly allows for precise teleportation, but be careful: large jumps may land you inside solid geometry (black screen).
`
    },
    'scene.geometry': {
        id: 'scene.geometry',
        category: 'UI',
        title: 'Geometry & Transforms',
        parentId: 'panel.formula',
        content: `
Controls the spatial transformations and geometric modifications applied to the fractal before or during iteration.

## Julia Mode
Switches from **Mandelbrot** mode (where C = position) to **Julia** mode (where C = constant).
- **Julia X/Y/Z**: The 3D Julia constant. Changing these morphs the fractal shape smoothly.
- **Tip**: Find an interesting area in Mandelbrot mode, then toggle Julia and adjust the constant to "freeze" that region.

## Pre-Rotation
Rotates the entire coordinate space before the fractal iteration begins.
- **Rot X / Y / Z**: Euler angles (degrees). Creates tilted, diagonal versions of the fractal.
- **Master Toggle**: Enables/disables all pre-rotation at once.

## Burning Mode
Applies absolute value (\`abs()\`) to coordinates before iteration, creating the "Burning Ship" variant of any formula. Produces sharp, angular structures.

## Hybrid Box (Fold System)
Injects a geometric folding operation into the fractal iteration loop. The fold runs *before* the main formula step each iteration.

### Fold Types
- **Standard**: Classic Mandelbox box fold + sphere fold.
- **Half**: One-sided fold (reflects only positive side).
- **Tetra**: Tetrahedral reflection folds (Sierpinski-like).
- **Octa**: Octahedral reflection folds.
- **Icosa**: Icosahedral/dodecahedral folds (golden ratio reflections).
- **Menger**: Axis-sorting Menger sponge fold.
- **Mirror**: Simple axis-aligned mirror.
- **Decoupled**: Independent per-axis fold limits.
- **Kali**: Kali's abs-inversion fold.

### Hybrid Controls
- **Fold Iterations**: How many fold passes per formula iteration.
- **Scale / MinR / FixedR**: Standard Mandelbox-type fold parameters.
- **Skip / Swap**: Skip the first N iterations, or swap fold/formula order.
- **Add C**: Whether to add the constant C after folding (affects convergence).
- **Shift / Rotation**: Per-fold spatial offsets and rotations.
`
    },
    'dof.settings': {
        id: 'dof.settings',
        category: 'UI',
        title: 'Camera Blur (Depth of Field)',
        parentId: 'panel.scene',
        content: `
Blurs what is nearer or farther than the focus, as a camera lens does. At the top of the **Scene** tab.

![Camera Blur off (left) and on (right), focused on the near part.](help/camera-blur.webp#480x238)

- **Camera Blur** (0 to 1, default 0): how strong. Small values go a long way, and close-ups need less. The others appear above 0.
- **Focus Distance**: how far away the sharp part is.
- **Pick Focus**: click it, then click what should be sharp, or hold and drag to see the focus follow. Click the button again to cancel.
- **Focus Lock**: keeps the focus on the surface in the middle of the view as you move.

The blur builds up while the camera is still, so it looks a little grainy at first.
`
    }
};
