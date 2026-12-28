
import { HelpSection } from '../../../types/help';

export const GRAPH_TOPICS: Record<string, HelpSection> = {
    'ui.graph': {
        id: 'ui.graph',
        category: 'Graph',
        title: 'Modular Graph Editor',
        content: `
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
`
    }
};
