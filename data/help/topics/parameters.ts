import { HelpSection } from '../../../types/help';

export const PARAM_TOPICS: Record<string, HelpSection> = {
    'panel.formula': {
        id: 'panel.formula',
        category: 'Parameters',
        title: 'Formula Parameters',
        content: `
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
`
    },
    'hybrid.mode': {
        id: 'hybrid.mode',
        category: 'Formulas',
        title: 'Hybrid Box',
        content: `
Folds space like a Mandelbox before, or in between, the steps of another formula. It gives organic shapes a built, architectural look.

It is part of the weave editor: open **Weave formulas** in the **Formula** tab and choose from **Hybrid Box**. The fold becomes a card like any other, so you can set when it runs and change its sliders. The single **Box Folds** are also in the list behind **Add formula**.

**New Scene…** in the File menu can start a scene with it, under **Geometry**.

Scenes made with the old Hybrid Box open as weaves and look the same.
`
    },
    'julia.mode': {
        id: 'julia.mode',
        category: 'Formulas',
        title: 'Julia Mode',
        content: `
Normally every point in space puts its own position into the formula. In Julia mode they all use **one** position, the one you choose. Each choice gives a different shape.

![A Mandelbulb and one of its Julia sets.](help/julia.webp#480x200)

1. Turn on **Julia** in the **Formula** tab.
2. Click **Pick Coordinate**, then drag over the fractal. The shape follows.
3. Fine-tune it with **X**, **Y** and **Z**.

Points near the edge of the normal shape give the most interesting ones. Animating X, Y and Z gives smooth, living movement.

Named after Gaston Julia. More: [Julia set](https://en.wikipedia.org/wiki/Julia_set) on Wikipedia.
`
    }
};
