
import { HelpSection } from '../../../types/help';

export const LIGHTING_TOPICS: Record<string, HelpSection> = {
    'panel.light': {
        id: 'panel.light',
        category: 'Lighting',
        title: 'Light Studio',
        content: `
The engine utilizes a sophisticated **Physically Based Rendering (PBR)** approximation to simulate how light interacts with the infinite surfaces of the fractal.

## Light Types
- **Point**: A light at a position, with falloff. Give it a **Size** and it becomes an area light: soft shadows from its size, and a real highlight on glossy surfaces. See *Light Size*.
- **Directional**: Parallel rays from infinity. Has rotation only. No falloff.
- **Sun**: A light at infinity with a shape you can see, aimed like a Directional light.

## Top Bar Interaction
- **Environment**: The square at the left of the light orbs opens the Ground and the Sky around the fractal (see *Environment*).
- **Light Orbs**: Click an orb to toggle that light on/off.
- **Hover Popup**: Hover over any orb to open its settings popup — Power, Range, Size, Color/Temperature, Cast Shadows, and a direction control for Directional and Sun lights.
- **Anchor Icon**: In the popup header, the anchor icon toggles between **World** (cyan) and **Headlamp** (orange) mode. See *Attachment Mode* below.
- **☰ Menu**: Opens options for Light Type, Intensity Unit, Falloff Curve, Duplicate, and Delete.
- **Right-click**: Opens the quick context menu (same options as ☰, plus a help section).
- **Drag & Drop**: Drag a light orb onto the 3D viewport to place it near the visible surface. Automatically enables shadows and gizmos on drop.
- **Add (+)**: An empty slot's **+** asks what to add: Point, Directional or Sun. Drag it onto the viewport instead to place a Point light where you let go. A new Point or Directional light comes with a Size, so its shadow is a little soft; drag Size to 0 for a crisp one.
- **Expand (↓)**: The small chevron at the right of the light orbs expands the studio to show all 8 light slots.

## Lights
You can enable up to **8 independent light sources** to sculpt the 3D form. The default setup uses a classic 3-point arrangement:
- **Light 1 (Key)**: The primary illumination.
- **Light 2 (Fill)**: Usually placed opposite the Key light. Use a lower intensity and a cool color.
- **Light 3 (Rim)**: Placed behind the object. Creates a glowing outline.

You can add more lights beyond these three for complex multi-light setups.

## Gizmos
When **Show 3D helpers** is enabled (in the Advanced Light panel), Point lights appear as draggable glowing sprites in the viewport with X/Y/Z axis handles.
`
    },
    'light.type': {
        id: 'light.type',
        category: 'Lighting',
        title: 'Light Type (Point / Directional / Sun)',
        parentId: 'panel.light',
        content: `
### Point Light
Emits light from a specific point in space radiating outwards.
- **Position**: X, Y, Z coordinates define the origin.
- **Falloff**: Light gets dimmer with distance (Inverse Square Law).
- **Shadows**: Perspective shadows that grow larger/softer with distance from the object.
- **Size**: 0 (the slider's far left) is a point. Above 0 the light is a glowing ball of that radius and lights as one: an area light, with shadows that soften with its size and a highlight you can see in glossy surfaces. See *Light Size*.
- **Visible Sphere**: With a Size, shows or hides the ball. It lights the same either way. **Edge Softness** gives the ball a sharp or hazy edge.

### Directional Light
Emits parallel light rays from infinity.
- **Position**: Irrelevant. Only **Rotation** matters.
- **Falloff**: Disabled (Infinite range). The light creates a constant wall of illumination.
- **Shadows**: Orthographic (Parallel) shadows. Ideally suited for "Sunlight" effects.
- **Size**: the angle the light spans, in degrees, as a Sun's. 0 (the slider's far left) gives crisp shadows; the larger the angle, the softer they are, in both render modes. Nothing is drawn in the sky: for a light you can see, use a Sun.
- **Visuals**: Indicated by a Sun icon (Rayed Circle) in the top bar.

### Sun
A light at infinity with a shape you can see behind the fractal, aimed like a Directional light. Add one with the **+** in the light bar, or pick **Sun** in a light's Light Type menu.
- **Shape**: Sun, Moon, Softbox, Strip or Ring. **Size** is its angular size in degrees, and a bigger shape casts softer shadows. A Softbox or Strip has an **Aspect** and a **Roll**, a Ring a **Thickness**, and **Edge Softness** softens any edge.
- **In the background** every shape is drawn crisp at any render size, in both render modes: the Sun with its darker rim, a Softbox, Strip or Ring as soft as its Edge Softness. With the Sky on, a Sun near the horizon looks flattened, as the air bends its light: about four fifths of its height on the horizon, round again about 10° up.
- **Moon**: shows its face, from NASA's map of the Moon (north up; **Roll** turns it), lit by its phase, with a faint glow of earthshine on its dark part. With **Auto Phase** on, your first Sun light lights it, as the real Moon is lit (full when there is no Sun). Turn it off to set the **Phase** yourself: 0 is new, 0.25 first quarter (lit on the right), 0.5 full, 0.75 last quarter (lit on the left). Its light follows its phase: a crescent Moon lights the scene and the sky less than a full one.

`
    },
    'light.sphere': {
        id: 'light.sphere',
        category: 'Lighting',
        title: 'Light Size (Area Lights)',
        parentId: 'panel.light',
        content: `
**A Point light with a Size is an area light**, in both render modes. A real lamp has a size: its shadows are sharp where the shadow-caster is close and soften with distance, and polished surfaces show a highlight the shape of the lamp. A point light can do neither.

## How to use it
Open a Point light's popup and drag **Size** up from 0. That is all: no setting to enable, no recompile.
- **Size** is the light's radius in scene units. 0 is a point light.
- **Visible Sphere** shows or hides the glowing ball. The light lights the same either way, so you can hide the ball for invisible studio lighting.
- **Edge Softness** shapes the visible ball's edge only, not the shadows.

## What it does
- **Path Tracing**: the light is a sphere. Shadows soften with its size and with the distance from what casts them; glossy and mirror surfaces show its reflection. The path tracer finds it two ways, from the surface and from the bounce rays that hit it, and weights the two (Multiple Importance Sampling), so the highlight cleans up quickly.
- **Direct**: the shadow's softness comes from the light's size as seen from the surface, as a Sun's does. The light is a point at the ball's centre for everything else.

## Brightness
A sized light fades with distance exactly as its **Falloff Curve** and **Range** say, from its centre, the same as a light of Size 0. Size changes how soft the shadows are, not how bright the light is. Very close up (nearer than two radii) the light counts as no wider than a 60° disc, so a large light next to a surface still lights it.

## Older scenes
- Shadows had one **Hardness** for every light until December 2026. A scene saved in Direct, or path traced with Shadow Jitter on, opens with each shadow-casting light given the Size that Hardness gave its shadow (measured at the point the camera orbits), its ball hidden, so it looks as it did. One saved path traced with Jitter off keeps Size 0: its shadows stay crisp, in Direct too now.
- A **Sphere** light (the light type before Size) opens as a Point with that Size. It looks as it did in Path Tracing; in Direct its shadows now soften with its size. With **True Area Lights** off it used to path trace as a point; now it lights as its size.
- A Point that showed a ball now lights as that ball: its shadows are softer, by the ball's size.
- A Point whose ball was hidden opens at Size 0, as it lit before.
- Older path-traced Sphere lights had an extra inverse-square fade built in. When one is opened, it is rewritten with a Quadratic falloff, a Range and a Power that keep the look, so its numbers will have changed.

## Size 0
A light of Size 0 casts crisp shadows in both render modes. There is no other softness setting: a light's Size is its shadow's softness.

## Performance
No compile switch and no cost per frame. With several sized lights, each bounce ray tests one of them, picked at random.
`
    },
    'light.rot': {
        id: 'light.rot',
        category: 'Lighting',
        title: 'Heliotrope (Direction)',
        parentId: 'panel.light',
        content: `
The **Heliotrope** is a specialized control for setting the angle of Directional and Sun lights. It maps the 3D sky dome onto a 2D circle.

### How to use
- **Center**: Light comes from directly "Forward" (relative to Camera or World, depending on Mode).
- **Edge**: Light comes from the Horizon (90 degrees).
- **Drag Dot**: Sets the specific angle.

### Parameters
- **Pitch**: Elevation angle (Up/Down). 90° is directly overhead.
- **Yaw**: Compass angle (North/South/East/West).

### Backlighting
If the dot enters the "Backlight Zone" (indicated by red/warning colors), the light is shining from *behind* the target. This creates Rim Lighting but leaves the front face dark.
`
    },
    'light.intensity': {
        id: 'light.intensity',
        category: 'Lighting',
        title: 'Light Intensity & Color',
        parentId: 'panel.light',
        content: `
## Intensity
Controls the energy output of the light source.
- **0.0**: Light is off.
- **1.0**: Standard physical brightness.
- **> 2.0**: High energy. Can cause **Bloom/Glow** artifacts if the surface becomes brighter than 1.0 (pure white).

### Intensity Units
You can choose between two intensity modes:
- **Raw**: A simple multiplier (the default). Good for quick adjustments.
- **Exposure (EV)**: Uses a photographic exposure scale from **-4 to +10 EV**. Each step doubles or halves the brightness. Great when you want precise, predictable control — especially for balancing multiple lights.

**Keyframable**: Yes. Use the diamond icon in the popup menu.

## Color
Light color interacts with the **Surface Material** color via multiplication.
- A **Red Light** on a **White Surface** looks Red.
- A **Red Light** on a **Blue Surface** looks Black (physics correct).
- **Tip**: Use saturation sparingly. Pale lights often look more realistic than deep, saturated lights.

### Color Temperature Mode
Instead of picking a color manually, you can switch to **Color Temperature** mode and use a Kelvin slider (**1000 K – 10000 K**).
- **Low values (1000–3000 K)**: Warm candlelight / golden hour tones.
- **Mid values (5000–6500 K)**: Neutral daylight.
- **High values (8000–10000 K)**: Cool, overcast / blue-sky tones.

This is a quick way to get natural-looking light colors without fiddling with the color picker.
`
    },
    'light.mode': {
        id: 'light.mode',
        category: 'Lighting',
        title: 'Attachment Mode (Headlamp vs World)',
        parentId: 'panel.light',
        content: `
Every light can be anchored in two different coordinate spaces. Toggle between them using the **anchor icon** in the top-left of the light's popup (or the Attachment Mode toggle in the Advanced Light panel).

- **Cyan anchor icon** = World anchored. Click to switch to Headlamp.
- **Orange crossed-anchor icon** = Attached to Camera (Headlamp). Click to switch to World.

When switching modes the light's position is automatically converted so it stays in the same visual location.

### Headlamp (Camera-attached)
The light is parented to the **Camera**.
- **Behavior**: Moves with you as you fly.
- **Coordinates**: $(0,0,0)$ places the light exactly at the camera lens.
- **Use Case**: Flashlights, exploration, ensuring a surface is always lit while navigating.

### World (Scene-anchored)
The light is parented to the **Fractal Universe**.
- **Behavior**: The light exists at a fixed coordinate. You can fly past it, orbit around it, or leave it behind.
- **Use Case**: Suns, glowing artifacts, establishing a "sense of place" in a scene.
- **Note**: If you reset the camera position, World lights might end up far away. Enable **Show 3D helpers** to locate them via their gizmo.
`
    },
    'light.falloff': {
        id: 'light.falloff',
        category: 'Lighting',
        title: 'Falloff (Inverse Square Law)',
        parentId: 'panel.light',
        content: `
In the real world, light creates a sphere of influence that decays over distance. This setting controls that decay curve.
*Note: This setting is ignored for Directional Lights.*

### Falloff Type
- **Quadratic ($1/d^2$)**: Physically accurate. Light is blindingly bright near the source but fades very quickly. Use this for realistic lamps or fires.
- **Linear ($1/d$)**: Artificial decay. Light travels much further before fading. Useful for abstract scenes where you want to illuminate deep structures without over-exposing the foreground.

### Range
- **0.0**: **Infinite reach**. The light does not decay. It shines with equal intensity at distance $0$ and distance $1,000,000$.
- **> 0.0**: The distance at which the light intensity fades to near-zero. Higher values mean the light reaches **further** before fading out — a larger sphere of influence.

**Keyframable**: Yes. Use the diamond icon.
`
    },
    'shadows': {
        id: 'shadows',
        category: 'Lighting',
        title: 'Raymarched Soft Shadows',
        parentId: 'panel.light',
        content: `
Shadows are essential for depth perception. Without them, it is impossible to tell if a structure is floating or attached.
Each light has its own **Cast Shadow** checkbox, so you can choose exactly which lights produce shadows.

## The Tech: SDF Shadows
We do not use Shadow Maps (rasterization) or BVH Raytracing. We march a ray from the surface *towards* the light.

## Softness: each light's Size
How soft a shadow is comes from the size of the light that casts it, as with a real lamp, in both render modes: a Point's **Size** (its radius), a Directional light's or a Sun's **Size** (an angle). **Size 0 casts crisp shadows.** A shadow is sharp where the object casting it is close and widens with distance. Set it in each light's popup (see *Light Size*).

## Parameters
- **Intensity**: The opacity of the shadow. Lower this to simulate ambient light filling in the dark spots.
- **Bias**: **Critical Setting**.
  - Pushes the shadow start point away from the surface.
  - **Too Low**: "Shadow Acne" (Black noise/speckles on the surface).
  - **Too High**: "Peter Panning" (Shadow detaches from the object).

## Shadow Jitter (Direct mode)
The **Jitter** button in the shadow panel, in Direct mode. Direct draws a sized light's soft shadow edge with an estimate from one shadow ray; with Jitter on, each frame aims the ray at a different point of the light instead, and the edge forms as the image accumulates: noisier at first, truer once it settles. A light of Size 0 stays crisp either way. No recompile.

Path tracing has no Jitter button: it always traces a sized light's shadow this way.

The **HQ** button beside it picks the more accurate of Direct's two soft-shadow estimates (slower).

### How it looks
- Shadows may appear noisy or grainy while the camera is moving.
- They converge to a clean, high-quality result when the camera stops (via Temporal Accumulation).
- This technique is essential for accurate shadowing on complex sponge/box fractals where traditional methods fail.
- **Shadows hold up at any zoom.** The shadow march is scaled to what the camera can actually resolve, so shadows no longer quietly disappear when you zoom deep into fine detail — the same lighting reads correctly at every magnification.
`
    },
    'light.pos': {
        id: 'light.pos',
        category: 'Lighting',
        title: 'Light Positioning',
        parentId: 'panel.light',
        content: `
> **REQUIRES ADVANCED MODE**

Precise coordinate control for lights. 
- **Headlamp Mode**: Coordinates are relative to the camera view.
- **World Mode**: Coordinates are absolute in the fractal universe.

**Keyframing**: Use the **Key Icon** in the top bar popup to keyframe the X, Y, and Z coordinates simultaneously.
`
    }
};
