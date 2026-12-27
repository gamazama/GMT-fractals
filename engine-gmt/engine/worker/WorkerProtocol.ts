/**
 * WorkerProtocol — Typed message contract between main thread and render worker.
 *
 * All messages are plain objects with a `type` discriminator.
 * Values must be serializable (no THREE.js objects — use plain numbers/arrays).
 */

import type { ShaderConfig } from '../ShaderFactory';
import type { WorkerPerfStats } from './framePerf';
import type { EngineRenderState } from '../FractalEngine';
import type { VideoExportConfig } from '../../../engine/codec/VideoExportTypes';
import type { BucketRenderConfig } from '../BucketRenderer';
import type { DerivedRotationSpec } from '../../types/fractal';

// ─── Serializable camera/offset data ─────────────────────────────────────

export interface SerializedCamera {
    position: [number, number, number];
    quaternion: [number, number, number, number];
    fov: number;
    aspect: number;
}

export interface SerializedOffset {
    x: number; y: number; z: number;
    xL: number; yL: number; zL: number;
}

// ─── Shadow state: worker → main thread (piggybacked on FRAME_READY) ────

export interface WorkerShadowState {
    isBooted: boolean;
    isCompiling: boolean;
    hasCompiledShader: boolean;
    isPaused: boolean;
    dirty: boolean;
    lastCompileDuration: number;
    lastMeasuredDistance: number;
    centerIsSky: boolean;
    accumulationCount: number;
    convergenceValue: number;
    frameCount: number;
    sceneOffset: SerializedOffset;
    /** Read-only diagnostic (present-path workstream): cumulative adaptive
     *  render-target resizes. Optional — only the engine-backed shadow sets it. */
    fboResizes?: number;
    /** Running totals of what was drawn (handleRenderTick.ts, grep `_drawn`): frames, the ms they
     *  took, the whole-picture samples they add up to. `busy`: the last tick drew, so a frame is
     *  still to be counted. Absent from an export's frames. */
    drawn?: { frames: number; ms: number; samples: number; busy: boolean };
}

// ─── Main Thread → Worker ───────────────────────────────────────────────

export type MainToWorkerMessage =
    | { type: 'INIT'; canvas: OffscreenCanvas; width: number; height: number; dpr: number; isMobile: boolean; initialConfig: ShaderConfig; initialCamera?: { position: [number, number, number]; quaternion: [number, number, number, number]; fov: number };
        /** Present-path engagement-floor experiment (NOT ADR-0061; see plan
         *  "Present-path engagement floor"). When true, create the offscreen
         *  WebGL context with `desynchronized: true` (low-latency present —
         *  bypasses the compositor double/triple-buffer + DWM sync the rAF gap
         *  waits on). Default OFF; opt in via the page URL `?lowlatency=1` so it's
         *  a no-rebuild A/B that ships no behaviour change until validated. */
        desynchronized?: boolean }
    | { type: 'RESIZE'; width: number; height: number; dpr: number }
    | { type: 'CONFIG'; config: Partial<ShaderConfig> }
    | { type: 'BOOT'; config: ShaderConfig; camera?: { position: [number, number, number]; quaternion: [number, number, number, number]; fov: number } }
    | { type: 'UNIFORM'; key: string; value: unknown; noAccumReset?: boolean }
    /** `modulations` carries the offsets that reach the shader through
     *  `UniformManager.syncFrame` rather than through a uniform write —
     *  geometry pre/post/world rotation, camera position/rotation, and the
     *  light array. Same dict `EXPORT_RENDER_FRAME` carries, so the live
     *  preview and a render export resolve those targets identically.
     *  `resumed` marks the first tick after a stretch in which none was asked for.
     *  @see docs/adr/0107-live-modulation-transport.md */
    | { type: 'RENDER_TICK'; camera: SerializedCamera; offset: SerializedOffset; delta: number; timestamp: number; renderState: Partial<EngineRenderState>; syncOffset?: boolean; resumed?: boolean; modulations?: Record<string, number> }
    | { type: 'RESET_ACCUM' }
    | { type: 'OFFSET_SET'; offset: SerializedOffset; noAccumReset?: boolean }
    | { type: 'OFFSET_SHIFT'; x: number; y: number; z: number }
    | { type: 'SET_SAMPLE_CAP'; n: number }
    /** Opt-in frame-cost probe. While enabled the worker posts one
     *  `PERF_STATS` per second. @see ./framePerf.ts */
    | { type: 'PERF_PROBE'; enabled: boolean }
    | { type: 'PAUSE'; paused: boolean }
    | { type: 'SET_DIRTY' }
    | { type: 'MARK_INTERACTION' }
    | { type: 'SNAP_CAMERA' }
    | { type: 'CAPTURE_SNAPSHOT'; id: string }
    | { type: 'CAPTURE_ENV_MAP'; id: string; maxEdge?: number }
    | { type: 'CAPTURE_LINEAR'; id: string; maxEdge?: number }
    | { type: 'CAPTURE_ENVIRONMENT'; id: string }
    /** While on, an ENV_PICTURE comes back now and at every change of the surroundings (the light pads). */
    | { type: 'WATCH_ENV_PICTURE'; on: boolean }
    | { type: 'TEXTURE'; textureType: 'color' | 'env'; bitmap: ImageBitmap | null }
    | { type: 'TEXTURE_HDR'; textureType: 'color' | 'env'; buffer: ArrayBuffer }
    | { type: 'PICK_WORLD_POSITION'; id: string; x: number; y: number; fast?: boolean }
    | { type: 'FOCUS_PICK'; id: string; x: number; y: number }
    | { type: 'HISTOGRAM_READBACK'; id: string; source: 'geometry' | 'color' }
    | { type: 'GET_GPU_INFO' }
    | { type: 'GET_RENDER_INFO'; id: string }
    | { type: 'SET_CONVERGENCE_NEEDED'; needed: boolean }
    // ─── Video Export ───
    | { type: 'EXPORT_START'; config: VideoExportConfig; stream: WritableStream | null; dirHandle?: FileSystemDirectoryHandle;
        audio?: { pcm: Float32Array; sampleRate: number; numFrames: number; durationSec: number } }
    | { type: 'EXPORT_RENDER_FRAME'; frameIndex: number; time: number;
        camera: SerializedCamera; offset: SerializedOffset;
        renderState: Partial<EngineRenderState>;
        modulations: Record<string, number>;
      }
    | { type: 'EXPORT_CANCEL' }
    | { type: 'EXPORT_FINISH' }
    // ─── Bucket Render ───
    | { type: 'BUCKET_START'; exportImage: boolean; config: BucketRenderConfig;
        exportData?: { preset: string; name: string; version: number } }
    | { type: 'BUCKET_STOP' }
    // ─── Preview Region (uniform-only zoom; no render lock) ───
    | { type: 'PREVIEW_REGION_SET';
        region: { minX: number; minY: number; maxX: number; maxY: number };
        outputWidth: number; outputHeight: number; sampleCap: number }
    | { type: 'PREVIEW_REGION_CLEAR' }
    // ─── Dynamic Formula Registration ───
    // `capabilities` rides postMessage's structured clone (Sets survive) — the
    // compile gates in the worker's core_math read tokens (shape:self-contained,
    // estimator:cutting-plane, estimator:difs). Emitters pass `def.shader`
    // whole, so extra fields also arrive; renderWorker self-heals cp/difs
    // tokens from the body as belt-and-braces. `derivedRotations` (CPU-computed
    // rotation uniforms, plain data) is likewise formal wire contract — the
    // worker's syncDerivedRotations reads it off its registry entry.
    | { type: 'REGISTER_FORMULA'; id: string; shader: { function: string; loopBody: string; loopInit?: string; getDist?: string; preamble?: string; preambleVars?: string[]; capabilities?: ReadonlySet<string>; derivedRotations?: DerivedRotationSpec[] } }
    // ─── Shader Debug ───
    | { type: 'GET_SHADER_SOURCE'; id: string; variant: 'compiled' | 'translated' }
    | { type: 'GET_UNIFORMS_SNAPSHOT'; id: string }
    | { type: 'CONFIG_DONE' };

// ─── Worker → Main Thread ───────────────────────────────────────────────

export type WorkerToMainMessage =
    | { type: 'READY' }
    | { type: 'FRAME_READY'; bitmap: ImageBitmap | null; state: WorkerShadowState }
    | { type: 'COMPILING'; status: boolean | string }
    | { type: 'COMPILE_TIME'; duration: number }
    | { type: 'SHADER_CODE'; code: string }
    | { type: 'SNAPSHOT_RESULT'; id: string; blob: Blob }
    | { type: 'ENV_MAP_RESULT'; id: string; blob: Blob | null }
    | { type: 'LINEAR_RESULT'; id: string; result: { width: number; height: number; data: Float32Array } | null }
    | { type: 'ENVIRONMENT_RESULT'; id: string; result: { width: number; height: number; data: Float32Array } | null }
    | { type: 'ENV_PICTURE'; width: number; height: number; data: Float32Array }
    | { type: 'BOOTED'; gpuInfo?: string; halfFloatAlphaSupport?: boolean }
    | { type: 'PICK_RESULT'; id: string; position: [number, number, number] | null }
    | { type: 'FOCUS_RESULT'; id: string; distance: number }
    | { type: 'HISTOGRAM_RESULT'; id: string; data: Float32Array }
    | { type: 'GPU_INFO'; info: string }
    | { type: 'PERF_STATS'; stats: WorkerPerfStats }
    | { type: 'RENDER_INFO'; id: string; info: {
        calls: number; triangles: number; points: number; lines: number; frame: number;
        geometries: number; textures: number; programs: number;
        readRenderTargetPixels: number; setRenderTargetSwitches: number;
      } }
    | { type: 'ERROR'; message: string }
    // WebGL context lost/restored (GPU watchdog reset — heavy frame on a weak
    // GPU). The worker stops rendering; the main thread surfaces recovery.
    | { type: 'CONTEXT_LOST' }
    | { type: 'CONTEXT_RESTORED' }
    // ─── Video Export ───
    | { type: 'EXPORT_READY' }
    | { type: 'EXPORT_FRAME_DONE'; frameIndex: number; progress: number; measuredDistance: number }
    // Liveness pulse posted from INSIDE the export sample loop, about once per
    // second of GPU time after a pipeline drain (`EXPORT_HEARTBEAT_MS` in
    // WorkerExporter). Carries no result — the proxy's per-frame stall watchdog
    // re-arms on it. `sample` = samples finished so far (1-based) of `samples`.
    | { type: 'EXPORT_HEARTBEAT'; frameIndex: number; sample: number; samples: number }
    | { type: 'EXPORT_COMPLETE'; blob: ArrayBuffer | null }
    | { type: 'EXPORT_ERROR'; message: string }
    // ─── Bucket Render ───
    | { type: 'BUCKET_STATUS'; isRendering: boolean; progress: number; totalBuckets?: number; currentBucket?: number }
    | { type: 'BUCKET_IMAGE'; pixels: Uint8ClampedArray; width: number; height: number;
        presetJson: string; filename: string; multiTile?: boolean }
    // ─── Shader Debug ───
    | { type: 'SHADER_SOURCE_RESULT'; id: string; code: string | null }
    | { type: 'UNIFORMS_SNAPSHOT_RESULT'; id: string; uniforms: Record<string, any> | null };
