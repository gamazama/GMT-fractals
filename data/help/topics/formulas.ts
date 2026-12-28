
import { HelpSection } from '../../../types/help';

export const FORMULA_TOPICS: Record<string, HelpSection> = {
    'formula.active': {
        id: 'formula.active',
        category: 'Formulas',
        title: 'Active Formula',
        content: `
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
`
    },
    'panel.workshop': {
        id: 'panel.workshop',
        category: 'Formulas',
        title: 'Formula Workshop',
        content: `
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
`
    },
    'formula.transform': {
        id: 'formula.transform',
        category: 'Formulas',
        title: 'Local Rotation',
        content: `
Turns space inside the formula, instead of turning the camera. In the **Formula** tab.

- **Pre Rotation**: before each step of the formula. Small angles already change the shape a lot, most of all on box and sponge fractals, whose folds then cut at a slant.
- **Post Rotation**: after each step.
- **World Rotation**: turns the finished fractal, without changing its shape. Use it to set the fractal straight against the light or the floor.

Right-click the control for degrees or radians.
`
    }
};
