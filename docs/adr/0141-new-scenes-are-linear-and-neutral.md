# ADR-0141: New scenes render picked colours as picked — Linear gradient output and Neutral tone mapping

**Status:** Accepted — 2026-12-17. Owner's call ("new scenes get: Linear + Neutral", then
"Neutral" after weighing AgX).

## Context

The path tracer overhaul began from "our path tracing renders always come out looking like old
renders". Two defaults in the colour pipeline turned out to be a large part of that, measured in the
PT Lab (`npm run lab:pt`, scene `chart`): the 24 ColorChecker patches on a flat panel, path traced in
a uniform white sky, default material (Specular 1), 0 EV. With no tone mapping every patch would show
exactly its picked colour, so each option is scored by how far it moves them (mean CIEDE2000; about
2 is the threshold of a visible difference):

| Gradient output | Tone mapping | Mean ΔE2000 | Worst |
|---|---|---|---|
| sRGB (the old default: picked values used as albedo) | ACES (Narkowicz fit) | 25.2 | 41.0 |
| Linear (Physical) | ACES | 9.1 | 12.7 |
| Linear | AgX | 8.9 | 14.3 |
| Linear | Khronos PBR Neutral | 1.4 | 1.8 |

The old pair washes every picked colour toward pastel: an sRGB-encoded value used as a linear albedo
is far brighter than the colour it names, and ACES then shifts hue and adds contrast.

The owner noted AgX looked better on some gallery scenes, which were authored under ACES (an unfair
comparison by his own account). The patches pushed +1 to +4 EV, as glows or sunlit saturated surfaces
are, still favour Neutral: at +4 EV it keeps hue within 4° and half the chroma with no channel clipped,
where AgX drifts up to 31° and keeps 29%, with 17% of channels clipped. AgX's case is a film-like
path to white on very bright light; that stays one click away.

Field norms for reference: Blender's default view transform has been AgX since 4.0 (with Khronos PBR
Neutral added in 4.2); three.js, model-viewer and the glTF ecosystem use Khronos PBR Neutral where
material colour must be faithful.

## Decision

1. `colorGrading.toneMapping` defaults to Neutral (3) (`engine/features/color_grading.ts`).
2. The coloring gradients default to Output Mode Linear (`engine-gmt/features/coloring/index.ts`),
   and every built-in formula preset's coloring gradients (layers 1 and 2) are Linear; the six that
   named ACES name Neutral. Sky gradients are untouched (the gradient seam forces them to sRGB).
   Library palettes already arrived Linear (`palette/core/gradientSeam.ts`, its invariant).
3. Saved scenes are not migrated. They carry their own tone mapping, and a gradient saved without an
   Output Mode reads as sRGB, so old scenes render as they did. No pin is needed (the owner's rule:
   pin only where convenient, never branch for an old look).

## Consequences

- Built-in presets open with deeper, more saturated colour and more contrast; a preset whose palette
  was chosen under the old pair can come out darker (Apollonian most) and may want Exposure.
- The Sky Color picker still converts through inverse ACES whatever the tone mapper, so under Neutral
  a solid sky does not display exactly the picked colour. Following the active tone mapper would make
  a display setting change the scene's lighting; left as is.
- The lab's `chart` scene re-measures any future change to tone mapping or gradient output.
