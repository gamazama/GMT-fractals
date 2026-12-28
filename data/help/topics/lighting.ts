
import { HelpSection } from '../../../types/help';

export const LIGHTING_TOPICS: Record<string, HelpSection> = {
    'panel.light': {
        id: 'panel.light',
        category: 'Lighting',
        title: 'Light Studio',
        content: `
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
`
    },
    'light.type': {
        id: 'light.type',
        category: 'Lighting',
        title: 'Light Types',
        parentId: 'panel.light',
        content: `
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
`
    },
    'light.sphere': {
        id: 'light.sphere',
        category: 'Lighting',
        title: 'Light Size',
        parentId: 'panel.light',
        content: `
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
`
    },
    'light.rot': {
        id: 'light.rot',
        category: 'Lighting',
        title: 'Light Direction',
        parentId: 'panel.light',
        content: `
The round pad in a Directional light's or a Sun's settings aims it. **The dot is where the light comes from, as you look at the fractal.**

![Where the dot is, and what it does.](help/light-direction.webp#480x259)

- **Centre**: from behind you, lighting the front of the fractal.
- **Up, down, left, right**: from that side.
- **On the ring**: exactly from the side.
- **Outside the ring**: from behind the fractal. The frame turns red. Only the edges are lit, which is good for outlines and for fog.

The pad shows the environment behind the dot, so you can see which part of the sky the light comes from. The **Environment** has the same pad with all your Suns on it.

**Pitch** and **Yaw** under the pad are the same direction as angles. Pitch −90° shines straight down, 90° straight up.

You can also drag the light's orb from the light bar into the view.
`
    },
    'light.intensity': {
        id: 'light.intensity',
        category: 'Lighting',
        title: 'Power and Color',
        parentId: 'panel.light',
        content: `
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
`
    },
    'light.mode': {
        id: 'light.mode',
        category: 'Lighting',
        title: 'World or Camera Light',
        parentId: 'panel.light',
        content: `
The **anchor** button, on the right of a light's header, chooses what the light is attached to.

- **Cyan, World**: the light stays where it is in the scene, and you can fly past it. Use it for most lights.
- **Orange, Camera**: the light moves with you like a headlamp, so whatever you fly to is lit. Position 0, 0, 0 is at the camera.

Switching keeps the light where it is now. A Sun is always in the world, so it has no anchor.

The Light tab (Advanced mode) has the same choice as **Attachment Mode**: Headlamp or World.
`
    },
    'light.falloff': {
        id: 'light.falloff',
        category: 'Lighting',
        title: 'Range and Falloff',
        parentId: 'panel.light',
        content: `
How a Point light fades with distance. Directional lights and Suns do not fade.

- **Range**: how far the light reaches. At this distance almost nothing is left. All the way left is **Infinite**: the light does not fade at all.
- **Falloff Curve** (in the **☰** menu): **Quadratic (Smooth)** fades like a real lamp, bright close by and quickly dim. **Linear (Artistic)** fades more evenly, so it reaches deeper without burning out what is close.
`
    },
    'shadows': {
        id: 'shadows',
        category: 'Lighting',
        title: 'Shadows',
        parentId: 'panel.light',
        content: `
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
`
    },
    'light.pos': {
        id: 'light.pos',
        category: 'Lighting',
        title: 'Light Position',
        parentId: 'panel.light',
        content: `
Three ways to move a Point light:
- Drag its orb from the light bar into the view. It lands halfway to the surface under the cursor, with its shadow on.
- Turn on the handles, with the last button in the light bar, and drag them in the view.
- Drag the light's popup out by its header and type numbers under **World Position**. For a light attached to the camera it is **Offset XYZ**, measured from the camera.

To animate the position, click the diamond at the left of the popup's header. It keys X, Y and Z together.
`
    }
};
