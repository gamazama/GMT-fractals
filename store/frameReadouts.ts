/**
 * frameReadouts — the numbers that change while a picture renders: how fast it draws, and how many
 * samples it has. Shown by the top bar (FPS counter, pause button) and the render dialog.
 *
 * NOT part of the engine store, on purpose. A write there wakes every component that subscribes to
 * the whole store: in GMT one readout cost the page 5 to 7 ms (dev build), three in a row, twice a
 * second. A write here redraws what shows the number.
 *
 * Written through the engine store's own actions: `reportFps`, `reportRenderFps`,
 * `reportAccumulation`. Read with `useFrameReadouts(selector)`, or `useViewportFps()` in apps.
 */
import { create } from 'zustand';

export interface FrameReadouts {
    /** The page's own refresh rate over the last window, and smoothed. NOT the picture's: a render
     *  worker can draw 5 frames a second behind a page that runs at 60. */
    fps: number;
    fpsSmoothed: number;
    /** Frames a second the renderer draws. 0 = it is drawing nothing, -1 = the app does not say. */
    renderFps: number;
    /** Whole-picture samples a second it adds. -1 = the app does not say. */
    sampleRate: number;
    /** Samples in the picture now. During an export, the export frame's (see `activeRenderSampleCap`). */
    accumulationCount: number;
}

export const useFrameReadouts = create<FrameReadouts>(() => ({
    fps: 60, fpsSmoothed: 60, renderFps: -1, sampleRate: -1, accumulationCount: 0,
}));
