/** Fluid Toy's help: the shared pages, and one of its own for the picture. */
import type { HelpSection } from '../../types/help';
import { HELP_TOPICS } from '../../data/help/topics-bundle';
import { FLUID_CANVAS_TOPIC } from './topicIds';

export const FLUID_HELP_TOPICS: Record<string, HelpSection> = {
    [FLUID_CANVAS_TOPIC]: {
        id: FLUID_CANVAS_TOPIC,
        category: 'General',
        title: 'Fluid Toy: the picture',
        content: `
- **Drag** pushes the fluid and drops colour into it.
- Hold **B** and drag to change the size of the brush.
- Hold **C** and drag to pick the Julia **c** right on the picture.
- **Right-drag** moves the view, the **wheel** zooms, and so does a **middle-drag**, smoothly. **Home** centres it.
- **Shift** makes any drag faster and **Alt** makes it finer.
- **Space** pauses the fluid, **R** clears it and **H** hides the hints.

A **right-click** without moving opens a menu: copy the Julia **c**, pause, recenter the view, or clear the fluid.
`,
    },
    ...HELP_TOPICS,
};
