# ADR-0161: A still tick draws what fits, a band or several samples

**Date:** 2026-12-23
**Status:** Accepted
**Scope:** `engine-gmt/engine/BandScheduler.ts` (`BandPacer`), `engine-gmt/engine/FractalEngine.ts`, `engine/AdaptiveResolution.ts`

## Context

A still view refines in ticks the page asks for, 60 a second. A heavy scene draws a band of the picture in
each, so the page stays smooth. How many bands was steered by the frame rate the page measured, twice a second:

- The reading was up to a second old, so it often described a band count already changed. In a model of a
  200 ms scene the count went 7, 11, 8, 5, 4, 6, 10.
- At a target of 60 on a 60 Hz screen nothing shows there is time to spare, so extra bands never went away.
- One whole sample a tick was the most there was. The default scene takes 2 ms in Balanced: the card sat idle.
- A new view started at 4 bands until measured, also on such a scene.

## Decision

1. **The worker paces itself** by the time between its own ticks (`BandPacer`), one decision per pass, on
   ticks that all drew the same share.
2. **A share can be more than one picture.** While a tick stays within the page's rhythm it tries more, up to
   16 samples. What proves too much is not tried again for that view, and it settles at four fifths of the
   rhythm, so the page keeps its 60. Past 1024 samples (`SEVERAL_UNTIL`) a tick adds one: without a sample
   cap the card would otherwise stay busy for a difference nobody sees.
3. **What a full picture costs is learned from still ticks too**, each counted for its share (`drawnShare`).
   A band used to be left out, or taken for a whole picture on the first tick of a gesture.
4. UI Responsiveness at 0 is one whole sample a tick, as before: the benches time single draws that way.

Also in the gesture: the first window counted one frame too many, and a deep picture was protected from the
very gesture that reset it, so its first frame came at full resolution.

## Result

RTX 5070 Ti, 1280 x 720, the app before and after:

| | Before | After |
|---|---|---|
| Balanced, 64 samples | 2.87 s | 0.5 to 1.0 s |
| Path tracing, 256 samples | 5.2 to 6.0 s | 2.0 to 2.6 s |
| kleinsideoutside (52 ms a sample), samples in 5 s | 89 to 110 | 92, 93 |
| The page meanwhile | 60 fps | 60 fps |

Finished pictures of five saved scenes differ from the build before by as much as that build differs from itself.
Guard: `npm run test:band-pacer`, the real modules against a modelled card.

## Not done

- A band's own fixed cost (history copy, blit) is counted as picture, so a gesture after bands starts about
  5% too small and corrects itself in 0.2 s.
