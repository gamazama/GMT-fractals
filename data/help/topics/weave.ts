
import { HelpSection } from '../../../types/help';

export const WEAVE_TOPICS: Record<string, HelpSection> = {
    'weave.editor': {
        id: 'weave.editor',
        category: 'Formulas',
        title: 'Weave Editor',
        content: `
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
`
    },
};
