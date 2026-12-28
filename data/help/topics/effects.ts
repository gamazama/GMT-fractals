
import { HelpSection } from '../../../types/help';

export const EFFECTS_TOPICS: Record<string, HelpSection> = {
    'post.effects': {
        id: 'post.effects',
        category: 'Effects',
        title: 'Effects',
        content: `
Changes to the finished picture, in the **Scene** tab. They cost almost nothing, and are in every picture and video you save.

![The same picture with each effect.](help/effects.webp#480x323)

- **Bloom**: bright parts glow.
- **Chromatic Aberration**: colours split toward the edges, like a cheap lens.
- **Droste Effect**: the picture inside itself, in an endless spiral.

**Exposure**, **Tone Mapping** and **Color Correction** are just above them.
`
    },
    'effect.bloom': {
        id: 'effect.bloom',
        category: 'Effects',
        title: 'Bloom',
        content: `
Creates a soft glow around bright areas of the image, simulating how real camera lenses scatter intense light.

## Controls
- **Intensity**: Strength of the glow effect. Higher values produce a more dramatic, dreamy look.
- **Threshold**: Brightness cutoff — only pixels brighter than this value will bloom. Lower threshold = more of the image glows.
- **Spread**: How far the glow extends from bright areas. Higher values create a wider, softer halo.

## Tips
- Works especially well with **Self-Illumination** (emissive surfaces) and bright specular highlights.
- Bloom is a post-processing effect and runs after the main render, so it has minimal performance cost.
`
    },
    'effect.chromatic': {
        id: 'effect.chromatic',
        category: 'Effects',
        title: 'Chromatic Aberration',
        content: `
Simulates the color fringing that occurs in real camera lenses, where red, green, and blue light bend slightly differently through glass.

The effect separates color channels at the edges of the frame, creating rainbow fringing that increases toward the corners — just like a wide-angle lens.

- **Center**: the point the colors split away from. It stays sharp. 0 is the middle of the picture, 1 its edge; past the edge, the whole picture splits one way.
- **Rotation**: turns the direction of the split. At 0 it goes outward, at 90 it runs around the center like a spin, at 180 red and blue swap sides.

## Tips
- Subtle amounts (low intensity) add a photographic quality.
- Higher amounts create a stylized, glitchy look.
- This is a post-processing effect with minimal performance cost.
`
    },
    'effect.droste': {
        id: 'effect.droste',
        category: 'Effects',
        title: 'Escher Droste (Spiral)',
        content: `
The Droste effect recursively maps an image inside itself, creating infinite spirals or loops. This implementation is mathematically based on M.C. Escher's "Print Gallery".

**Reference:** [Wikipedia: Droste Effect](https://en.wikipedia.org/wiki/Droste_effect)
**Artistic Origin:** [M.C. Escher: Print Gallery](https://en.wikipedia.org/wiki/Print_Gallery_(M._C._Escher))

## How it works
It transforms the screen coordinates from **Cartesian** ($x, y$) to **Log-Polar** space. 
This turns scaling (zooming) into a linear shift, allowing us to repeat the image periodically as it shrinks towards the center.

## Key Controls
- **Inner/Outer Radius**: Defines the "Ring" (Annulus) where the image lives. The ratio between these determines how fast the spiral shrinks.
- **Periodicity**: How many times the image repeats per spiral loop.
- **Strands**: Number of separate spiral arms. Can be negative (range -12 to 12) — negative values reverse the spiral direction.
`
    },
    'droste.geometry': {
        id: 'droste.geometry',
        category: 'Effects',
        title: 'Geometry & Tiling',
        parentId: 'effect.droste',
        content: `
Controls the physical bounds of the spiral.

- **Inner Radius ($r_1$)**: The size of the "hole" in the center.
- **Outer Radius ($r_2$)**: The outer edge of the image.
- **Tiling**:
  - **Repeat**: Standard tile.
  - **Mirror**: Flips every other tile. Essential for seamless spirals if the image edges don't match.
  - **Clamp**: Stretches the edge pixels (Smear effect).
  - **Transparent**: Only draws the spiral ring, leaving the center/outside empty (or showing the background).
- **Center Shift**: Moves the vanishing point of the spiral.
- **Smooth Upscaling**: Softens the magnified recursion. At 0 you get the raw pixelated look; low values apply a crisp bicubic smoothing that removes the blocky texels; higher values progressively widen into a broad blur. Slide to taste.
`
    },
    'droste.structure': {
        id: 'droste.structure',
        category: 'Effects',
        title: 'Spiral Structure',
        parentId: 'effect.droste',
        content: `
Controls the math of the repetition.

- **Periodicity ($P_1$)**: The repetition frequency.
  - **1.0**: Image repeats once per full rotation.
  - **2.0**: Image repeats twice (180° symmetry).
- **Strands ($P_2$)**: The number of "arms" in the spiral. Can be negative (-12 to 12) — negative values reverse the spiral direction.
  - **1**: Single continuous tunnel.
  - **2**: Double helix structure.
- **Auto Period**: Mathematically calculates the perfect Periodicity based on the Radius ratio ($r_2/r_1$) to prevent distortion. Recommended to keep this **ON** unless you want artistic stretching.
- **Mirror Strand**: Alters the rotation logic to align strands seamlessly when using Mirror Tiling.
`
    },
    'droste.transform': {
        id: 'droste.transform',
        category: 'Effects',
        title: 'Transform & Distortion',
        parentId: 'effect.droste',
        content: `
- **Zoom**: Moves the camera *into* the spiral. Because the spiral is infinite, zooming eventually brings you back to the start (just deeper).

### Three Rotation Controls
The Droste effect has three separate rotation axes that each produce distinct visual results:
- **Spiral Rotate**: Rotates the spiral structure itself — the arms twist tighter or looser.
- **Image Spin**: Rotates the image content within the spiral frame, independently of the spiral geometry.
- **Polar Rotate**: Rotates around the polar axis in log-polar space, shifting the mapping angle.

- **Twist**: The core "Escher" switch.
  - **On**: Log-Polar mapping (Spiral).
  - **Off**: Standard Log mapping (Tunnel/Grid).
- **Hyper Droste**: Applies a complex sine function, turning the spiral into a Fractal-like shape.
- **Fractal Points**: When Hyper Droste is on, determines the number of branches/tips in the fractal structure.
`
    }
};
