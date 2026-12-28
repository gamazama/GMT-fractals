import { HelpSection } from '../../../types/help';

export const GENERAL_TOPICS: Record<string, HelpSection> = {
    'general.undo': {
        id: 'general.undo',
        category: 'General',
        title: 'Undo',
        content: `
There are three histories, so undoing one thing never undoes another.

- **Settings**: **Ctrl + Z** and **Ctrl + Y**, or the arrows in the top bar. Every slider, colour and switch.
- **Camera**: **Ctrl + Shift + Z** and **Ctrl + Shift + Y**, or the camera menu. Every move of the view.
- **Animation**: **Ctrl + Z** and **Ctrl + Y** while the mouse is over the **timeline**. Keys and tracks. When there is nothing left to undo there, the same keys undo your settings.
`
    },
    'general.shortcuts': {
        id: 'general.shortcuts',
        category: 'General',
        title: 'Keyboard Shortcuts',
        content: `
On a Mac, use **Cmd** where this says Ctrl for undo, redo and the camera slots.

## Everywhere
- **Tab**: Orbit or Fly
- **T**: timeline
- **Space**: play and pause. In Fly mode Space goes up instead, unless the mouse is over the timeline.
- **H**: hints in the panels
- **\` (Backtick)**: Advanced Mode
- **B**: hide the interface. **Esc** or **B** brings it back.
- **Esc**: close what is open, or cancel what you are picking
- **Alt + S**: save a PNG with the scene inside

## Undo
- **Ctrl + Z** and **Ctrl + Y**: settings, or the animation when the mouse is over the timeline
- **Ctrl + Shift + Z** and **Ctrl + Shift + Y**: camera moves

## Camera slots
- **Ctrl + 1** to **Ctrl + 9**: keep this view
- **1** to **9**: go back to it

## Orbit
- **Left drag**: turn. **Right drag**: slide. **Scroll** or **middle drag**: closer and farther.
- **Q** and **E**: roll

## Fly
- **W A S D**: move. **Space** and **C**: up and down. **Q** and **E**: roll.
- **Drag**: look around. **Scroll**: speed. **Shift**: 4 times faster.

## On a slider
- **Shift + drag**: 10 times faster. **Alt + drag**: 10 times finer.

## In the curve editor
- **A**: select all keys. **Alt + A**: select none. **F**: fit the view.
- **Ctrl + C** and **Ctrl + V**: copy and paste keys. **Delete**: remove them.
`
    },
    'general.disclaimer': {
        id: 'general.disclaimer',
        category: 'General',
        title: 'Disclaimer & Terms',
        content: `
## Usage & Safety
This software is provided as-is for educational and creative purposes. Young users should have parental guidance when using internet-connected features.

## AI & Human Verification
This application was created through a collaboration between Artificial Intelligence and Human Engineering.
While rigorous verification processes are in place:
- Both AI and Humans are fallible.
- The software may contain errors, bugs, or inaccuracies.
- Use at your own risk.
`
    },
    'general.files': {
        id: 'general.files',
        category: 'General',
        title: 'Files and Share Links',
        content: `
Saving, loading and sharing are in the **File** menu. See **Saving and Sharing** for how to use them. This page says what is in each file.

## PNG with the scene inside
**Save Scene (PNG)**, or **Alt + S**. An ordinary picture that also carries the whole scene: formula, camera, lights, colours, animation. Load it in GMT to go on working.

Many websites and chat apps shrink pictures, and the scene is lost. If someone can't load your PNG, send it as a file or use a share link.

## GMF
**Save Scene (GMF)**. The scene and the formula's own code as readable text. An imported or woven formula travels with it. You can also give it to an AI assistant to change the formula: see **Modify with AI…** in the **☰** menu beside the formula's name.

## Share link
**Copy Share Link** keeps a copy of the scene online and gives you its address. Later changes to your scene do not change the link. Copy a new one for the new version.

## Other programs
- **Mandelbulb3D scene (.m3p)** and **Fragmentarium formula (.frag)** are under **Import**.
- **Mesh Export…** (Advanced Mode, in the System menu) turns a fractal into a 3D model.
- The camera's movement can go to After Effects or a 3D program: see the menu in the **timeline**.
- Old **.json** presets still load.
`
    }
};
