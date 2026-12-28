import { HelpSection } from '../../../types/help';

export const GETTING_STARTED_TOPICS: Record<string, HelpSection> = {
    'gs.welcome': {
        id: 'gs.welcome',
        category: 'Getting Started',
        title: 'Welcome to GMT',
        content: `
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
`
    },
    'gs.navigation': {
        id: 'gs.navigation',
        category: 'Getting Started',
        title: 'Moving Around',
        parentId: 'gs.welcome',
        content: `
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
`
    },
    'gs.ui_layout': {
        id: 'gs.ui_layout',
        category: 'Getting Started',
        title: 'What Is Where',
        parentId: 'gs.welcome',
        content: `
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
`
    },
    'gs.formulas': {
        id: 'gs.formulas',
        category: 'Getting Started',
        title: 'Choosing a Formula',
        parentId: 'gs.welcome',
        content: `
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
`
    },
    'gs.saving': {
        id: 'gs.saving',
        category: 'Getting Started',
        title: 'Saving and Sharing',
        parentId: 'gs.welcome',
        content: `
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
`
    }
};
