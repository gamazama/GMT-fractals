
import { HelpSection } from '../../../types/help';

export const UI_TOPICS: Record<string, HelpSection> = {
    'ui.controls': {
        id: 'ui.controls',
        category: 'UI',
        title: 'Panels and Tabs',
        content: `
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
`
    },
    'ui.viewport': {
        id: 'ui.viewport',
        category: 'UI',
        title: 'The Picture',
        content: `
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
`
    },
    'ui.colorpicker': {
        id: 'ui.colorpicker',
        category: 'UI',
        title: 'Color Picker',
        content: `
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
`
    },
    'ui.gradient_editor': {
        id: 'ui.gradient_editor',
        category: 'UI',
        title: 'Gradient Editor',
        content: `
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
`
    },
    'ui.histogram': {
        id: 'ui.histogram',
        category: 'UI',
        title: 'Histogram & Auto-Levels',
        content: `
The Histogram visualizes the distribution of values across the fractal surface.

## Why is it useful?
Fractal coloring is based on mapping a value (like Orbit Trap distance) to a gradient.
If the mapping range doesn't match the actual values in the fractal, the image will look flat (all one color) or washed out.

## Controls
- **Graph**: Shows frequency of values. Tall bars mean "lots of pixels have this value".
- **Range Handles**: Drag the left/right handles to define the start/end of the gradient.
- **Auto**: Automatically analyzes the frame and sets the range to cover the most interesting data (ignoring background noise).
- **Refresh**: Manually re-scan the frame (useful if Auto is off to save performance).
`
    },
    'ui.slider': {
        id: 'ui.slider',
        category: 'UI',
        title: 'Sliders',
        content: `
![A slider and its parts.](help/slider.webp#480x135)

- **Track**: drag it.
- **Number**: drag it for fine changes, or to go past the ends of the track. Click it to type.
- **Shift** while dragging is 10 times faster, **Alt** 10 times finer.
- The **bright line** is the value the formula or the preset gave it. The **right end** of the track resets to the default.
- The **diamond** adds a keyframe at the timeline's current frame. It is filled on a frame that has one. Right-click it for more.
- **Right-click** the slider for help and **Reset to Default**.

A line that moves on the track shows an LFO or an audio link at work.
`
    },
    'ui.vector': {
        id: 'ui.vector',
        category: 'UI',
        title: 'Vector3 & Vector2 Controls',
        content: `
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
`
    },
    'panel.drawing': {
        id: 'panel.drawing',
        category: 'UI',
        title: 'Drawing and Measuring',
        content: `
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
`
    },
    'panel.webcam': {
        id: 'panel.webcam',
        category: 'UI',
        title: 'Webcam Overlay',
        content: `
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
`
    },
    'panel.camera_manager': {
        id: 'panel.camera_manager',
        category: 'UI',
        title: 'Camera Manager',
        content: `
Keeps views, and helps you frame them. Open it with **View Camera Manager** in the camera menu.

![Quick views at the top, saved cameras below.](help/camera-manager.webp#480x324)

- **Quick views**: straight on from a side, **ISO** for a corner, and **RESET** for the formula's opening view. The straight ones switch to **Orthographic**; ISO and RESET switch back.
- **New Camera** keeps the view you have, with its lens. Click a saved camera to glide there.
- A name in **orange with a star** means you moved since. The **disk** saves the new view over it, and **Deselect** lets go of it.
- Double-click a name to change it. Drag to reorder: the first nine are the slots for the keys **1** to **9**.
Cameras are saved inside the scene.

## Composition Guide
Lines over the picture, to frame by: **Rule of Thirds**, **Golden Ratio**, **Grid**, **Center Mark**, **Diagonal**, **Spiral** and **Safe Areas**. Set their colour, opacity and thickness. They are never in the saved picture.
`
    },
    'ui.resolution': {
        id: 'ui.resolution',
        category: 'UI',
        title: 'Picture Size',
        content: `
Click **Fixed** at the top left of the picture to give it a size of its own, instead of filling the window. Use it to frame a picture for a certain shape, such as a square or an upright phone screen.

- The **size** opens a list of common formats, with **Custom…** for your own. Drag it up or left for larger.
- **0.25x** to **2x** draws fewer or more pixels at the same size. Less is faster; 2x is sharper.
- **Fill** goes back to the whole window.
- Where the size is larger than the window, the picture is scaled down to fit.

For one large picture you do not need this: use **High-res render** in the top bar.
`
    },
    'panel.engine': {
        id: 'panel.engine',
        category: 'UI',
        title: 'Shader Compiler',
        content: `
> **REQUIRES ADVANCED MODE**

Chooses what is built into the shader, the program your graphics card runs. Leave out what a scene does not use and it draws faster. Open it with **Shader Compiler Panel** in the **System** menu.

- **Green dot**: built in.
- **Yellow dot**: changed, and waits for **Apply**.
- **Blue dot**: works at once.

Changes wait until you press **Apply**, then compile together. The line at the bottom says about how long that takes.

For everyday use the **Viewport Quality** menu in the top bar does the same with one click.
`
    },
    'ui.settings': {
        id: 'ui.settings',
        category: 'UI',
        title: 'Settings',
        content: `
Open them with **Settings…** in the **System** menu. They are kept in this browser, not in your scenes.

- **Interface**: the colours of the window (**Dark**, **Grey**, **Light Grey**, **Light**, or your own), **High contrast**, and the phone or desktop **Layout**. **Invert look Y** turns the mouse around in Fly mode.
- **Files**: **Autosave**, and how often it runs. Below it is everything GMT keeps in this browser.
- **Hardware**: what GMT found out about your graphics card, and the precision it uses. Lower it only if pictures are broken or very slow. **Reset to Detected** puts it back.
`
    },
    'ui.new_scene': {
        id: 'ui.new_scene',
        category: 'UI',
        title: 'New Scene',
        content: `
**New Scene…** in the **File** menu puts a scene together in one go.

- **Formula**: the shape.
- **Geometry**: start with **Hybrid Box** or **Burning Mode**.
- **Interleave with second formula**: start with a weave of two.
- **Shading style**: take the lights, materials and colours from another formula, a gallery scene, or one of yours.

The **die** fills it in at random. **Create Scene** replaces what you have, so save first if you want to keep it.
`
    },
    'ui.performance': {
        id: 'ui.performance',
        category: 'UI',
        title: 'Slow While Moving',
        content: `
A warning appears when the picture updates fewer than 15 times a second while it moves (10 when path tracing), after a few seconds of movement. A picture that stands still never raises it.

It offers what helps in your scene:

- **Turn on Adaptive Resolution**: draws fewer pixels while the picture moves, and all of them once it stops.
- **Switch to a lighter quality**: the next preset down in **Viewport Quality** in the top bar. Not offered when path tracing, where the presets change little.
- **Lower the resolution by a third**: sets a fixed picture size, for about half the work. Untick **Fixed** at the top left of the picture to go back.

The warning goes away when the picture keeps up again. The **✕** hides it until GMT is reloaded.
`
    }
};
