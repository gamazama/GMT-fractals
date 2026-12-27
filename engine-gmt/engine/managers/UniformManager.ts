
import * as THREE from 'three';
import { Uniforms } from '../UniformNames';
import { VirtualSpace } from '../PrecisionMath';
import { RenderPipeline } from '../RenderPipeline';
import { OpticsState } from '../../features/optics';
import { LightingState } from '../../features/lighting';
import { MAX_LIGHTS } from '../../../data/constants';
import { EngineRenderState } from '../FractalEngine';
import { sunIrradiance } from '../../features/sunsky/sunSky';
import { directionalTanHalf } from '../../features/lighting/lightSize';
import { sunShapeOf, sunHalfAngle, sunUpAxis, skySuns, moonLightOf, MOON_PHASE_DEFAULT, DIRECT_BAKED_SUN_MIN, DIRECT_BAKED_SUN_TYPE, DIRECT_BAKED_SUN_ROUGH, type EnvSun } from '../../features/sunsky/sunShapes';
import { roughnessVaries, syncColorLayers } from '../../features/coloring/layerUniforms';
import { envBackdropScale } from '../../features/envLevels';
import { GROUND_NORMAL_LENGTH, GROUND_OFF, GROUND_PLANE_UNIFORM, SHADOW_FIRST_STEP_UNIFORM, GROUND_SHADOW_FIRST_STEP } from '../../features/ground_plane';
import { SPHERE_LIGHT_COUNT, SPHERE_LIGHT_IDX } from '../../shaders/chunks/pathtracer';
import type { GeometryState } from '../../features/geometry';
import type { DerivedRotationSpec } from '../../types/fractal';
import { OFF_TICK_MS } from '../BandScheduler';
import { mb3dEulerToMat3, mb3dSixPlaneToMat4, sinCosDeg, DEG_TO_RAD } from '../../utils/rotationMath';
import {
    type AdaptiveResolutionState,
    createAdaptiveResolutionState,
    tickAdaptiveResolution,
} from '../../../engine/AdaptiveResolution';

// Read-only diagnostic: how many times the adaptive loop has actually resized
// the render target (each resize = a pipeline.resize + resetAccumulation, which
// momentarily clears the buffer). Surfaced to the main thread via the worker
// shadow state so the present-path workstream can classify the middle-drag
// hitch — (b) resize thrash shows this counter climbing during a dolly while
// orbit/pan leave it flat. NOT part of the render decision; pure observability.
let _adaptiveResizeCount = 0;
export function getAdaptiveResizeCount(): number { return _adaptiveResizeCount; }

export class UniformManager {
    private uniforms: { [key: string]: THREE.IUniform };
    private virtualSpace: VirtualSpace;
    private pipeline: RenderPipeline;

    // Cache to avoid GC
    private rotMatrix = new THREE.Matrix4();
    private camRight = new THREE.Vector3();
    private camUp = new THREE.Vector3();
    private camForward = new THREE.Vector3();
    
    // Light Calculation Cache
    private lightQuat = new THREE.Quaternion();
    private lightEuler = new THREE.Euler();
    /** The environment's Rotation, environment frame -> world (grep envFrame). */
    private envFrame = new THREE.Matrix4();
    private envEuler = new THREE.Euler();
    private envFrameKey = '';
    private groundUp = new THREE.Vector3();
    private groundOn = false;
    private lightDir = new THREE.Vector3();
    private defaultForward = new THREE.Vector3(0, 0, -1); 

    // Local Rotation Matrix Cache (3-stage: pre/post/world)
    private rotScratchX = new THREE.Matrix4();
    private rotScratchY = new THREE.Matrix4();
    private rotScratchZ = new THREE.Matrix4();
    private rotScratch4 = new THREE.Matrix4();
    private rotScratch3 = new THREE.Matrix3();
    private identityMat3 = new THREE.Matrix3(); // Cached identity for disabled state

    // Smart adaptive resolution: state lives in a generic engine-core
    // module so the same algorithm can drive any iterative renderer.
    // See engine/AdaptiveResolution.ts.
    private _adaptive: AdaptiveResolutionState = createAdaptiveResolutionState();

    /** Post-release grace before adaptive disengages and the frame settles to
     *  full res. GMT declares every gesture via the InteractionSession (which
     *  already carries a 200ms re-grab tail), so we DON'T need the shared
     *  module's FPS-scaled grace — that gave a 1fps scene a ~2s frozen low-res
     *  tail after release. A small constant settles the image immediately on
     *  gesture-end while still spanning the one-frame adaptive→full resize
     *  (FractalEngine's holdForAdaptive uses this + 50ms) so accumulation starts
     *  once at full res (no double-kick flicker). */
    private static readonly INTERACTION_SETTLE_GRACE_MS = 100;

    /** What the tick before this one drew (FractalEngine `lastDrawn`), set by the engine before syncFrame. */
    public drawnShare = 0;

    /** Adaptive grace (ms) the FractalEngine hold reads to keep accumulation
     *  frozen until resolution has settled at full res. */
    public getAdaptiveGrace(): number {
        return UniformManager.INTERACTION_SETTLE_GRACE_MS;
    }

    /** Scale-normalized EMA of one FULL-RES frame's trace cost in ms (0 until the
     *  first drawn frame populates it). BandPacer starts from it: more bands when a
     *  full frame is expensive, fewer when it's cheap. A band counts for its share of
     *  the picture (`drawnShare`). See engine/AdaptiveResolution.ts. */
    public getFullResFrameMs(): number {
        return this._adaptive.fullResFrameMs;
    }

    /** A new program, timed (FractalEngine `tryOut`): what a whole sample takes at the size drawn now. A
     *  gesture or an animation under way takes its resolution from it at the next tick. */
    public setFrameCost(ms: number): void {
        const a = this._adaptive;
        a.fullResFrameMs = ms * a.scale * a.scale;
        a.lastTickNow = 0; a.activeLast = 0;
    }

    constructor(
        uniforms: { [key: string]: THREE.IUniform }, 
        virtualSpace: VirtualSpace,
        pipeline: RenderPipeline
    ) {
        this.uniforms = uniforms;
        this.virtualSpace = virtualSpace;
        this.pipeline = pipeline;
    }

    /**
     * Single canonical per-frame uniform writeback. See ADR-0044.
     *
     * @assumption Step ordering is load-bearing: adaptive resize →
     *   image-tile sync → camera basis → uPixelSizeBase → virtual-space
     *   → time + env rotation → env backdrop scale → fog → lights → rotations.
     *   `uPixelSizeBase` derivation needs the POST-adaptive viewportY
     *   value; virtual-space update needs `uSceneOffsetHigh/Low` value
     *   handles wired before `updateShaderUniforms` runs.
     *   NOT an ordering constraint (audited 2026-07-28): the light block
     *   does not read `uCameraPosition`. It packs positions camera-
     *   relative itself via `VirtualSpace.getLightShaderVector`, which
     *   subtracts `camera.position` + the scene offset directly. The
     *   `uCameraPosition.set(0,0,0)` above may sit anywhere in this
     *   method. It is a viewport-path pin — ray space is camera-origin —
     *   and note `FractalEngine.syncCameraFromMatrix` writes a NON-zero
     *   `uCameraPosition` on the worker's boot camera sync, so "always
     *   zero" is not repo-wide either; per-frame `syncFrame` re-pins it.
     * @assumption `runtimeState.adaptiveSuppressed` (bucket dialog or
     *   export in flight) hard-forces full res. Without it, the FBO
     *   resizes mid-export and briefly displays the cleared buffer.
     * @assumption `uLightDir[i]` stores direction TOWARD the light —
     *   negated and normalized before write. Every shader consumer
     *   (NdotL, shadows, volumetrics) uses it without per-consumer
     *   negation. Reversing the convention forces touch-ups in every
     *   chunk.
     */
    /** SUN LIGHTS: the visible Sun lights in the environment's frame, for the environment overlay. */
    private envSuns: EnvSun[] = [];
    /** The light slot of each entry of envSuns. */
    private envSunSlots: number[] = [];
    private sunScratch = new THREE.Vector3();
    private sunColor = new THREE.Color();

    public syncFrame(
        camera: THREE.Camera,
        state: any,
        renderer: THREE.WebGLRenderer | null,
        runtimeState: EngineRenderState,
        optics: OpticsState,
        lighting: LightingState,
        modulations: Record<string, number>,
        materials: any,
        geometry: GeometryState | null
    ) {
        const cam = camera as THREE.PerspectiveCamera;
        
        // Auto-Resize Logic with Dynamic Scaling
        if (renderer && !runtimeState.isExporting && !runtimeState.isBucketRendering) {
            // Use domElement.width/height to get actual physical pixels of the GL context
            // Ensure integer values
            let w = Math.floor(renderer.domElement.width);
            let h = Math.floor(renderer.domElement.height);

            // SAFETY: Prevent 0x0 resolution crashes (happens on init/minimize)
            if (w < 1) w = 1;
            if (h < 1) h = 1;

            let targetW = w;
            let targetH = h;
            
            // Adaptive resolution: pure decision module in engine-core.
            // Returns the scale to apply; we translate it into target
            // pixel dimensions and gate on a 5% delta guard in smart
            // mode (EMA jitter would otherwise cause constant resizes).
            // Off (0), it still keeps one draw clear of the time after which Windows resets the card.
            const adaptiveTarget = runtimeState.quality?.adaptiveTarget || (this._adaptive.fullResFrameMs > OFF_TICK_MS ? 1000 / OFF_TICK_MS : 0);
            // ADR-0061 P5 — adaptive engages on the InteractionSession, the SOLE
            // activity signal (the per-consumer flag + the legacy
            // `isGizmoInteracting || cameraInUse` proxy are gone). The session
            // reaches adaptive INSTANTLY at gesture-start (vs the lagged buffered
            // useFrame) and — the bug it fixes — makes SLIDERS visible (they
            // previously only reached adaptive via the ~10-frame accum-drop).
            // UNFILTERED (every gesture downscales for responsiveness), composed
            // with isSceneAnimating so playback / active-LFO still engage (what
            // the legacy cameraInUse ORed in via isPlaying).
            //
            // SEED-ON-START (the latency lever): tickAdaptiveResolution already
            // seeds the downscale from fullResFrameMs on the idle→active edge
            // (`state.activeLast === 0`); feeding the instant session signal here
            // fires that seed on the FIRST engagement frame instead of waiting
            // ~10 frames for the accum-drop, so the first heavy frame is already
            // downscaled. No extra seeding code — the wiring IS the seed trigger.
            //
            // ignoreAccumDrop: the accum-drop activity inference is retired FOR
            // GMT (the session covers every continuous gesture; one-shot preset/
            // param changes converge under deep-accum protection). The shared
            // module keeps the accum-drop for sibling apps via gateOnAccumOnly.
            //
            // E2 export-safety: this whole block is already gated by
            // `!isExporting && !isBucketRendering` (above), so the gate is
            // preserved at the GMT consumer site, not baked into the core slice.
            // Adaptive must engage ONLY for buffer-invalidating activity, never for
            // display-only slider/picker drags (bloom, colour-mapping, post FX) — those
            // are noAccumReset and must re-grade without downscaling (a downscale resizes the
            // FBO → resetAccumulation → the fractal re-renders, which they must not).
            // `sessionHoldActive` is the camera/gizmo/scrub-filtered set (always engages).
            //
            // A SCENE-CHANGING slider drag (power, camera blur) is held (`interacting`) AND
            // pins accumulation at 0/1 (it invalidates the image every frame) — feed THAT
            // here so adaptive engages directly and STABLY. The old path (engage only via
            // the per-frame accum-drop activity signal) flickered: gaps between drops > the
            // ~100ms grace disengaged adaptive → scale snapped back to 1.0 → re-seeded from a
            // stale cost EMA → the scale oscillated 1↔2-3 and dropped 40+ full-res stall
            // frames per drag (measured: 22 scaleFlips on a power drag).
            // Engaging on `interacting && accumulationCount <= 1` holds the engagement for the
            // whole active gesture (no grace-gap flicker).
            //
            // The moment the user PAUSES, accumulation climbs past 1 → this goes false →
            // adaptive stands down and tiling (`accumulationCount > 1`, FractalEngine.compute)
            // takes over with cheap bands.
            // Display-only drags never pin accum (>1 throughout) → never downscale (correct).
            // Complementary with the tiling gate: active-move ⇒ adaptive, pause/static ⇒ bands.
            const sceneChangingMove = runtimeState.interacting && this.pipeline.accumulationCount <= 1;
            const adaptiveInteracting = runtimeState.sessionHoldActive || runtimeState.isSceneAnimating || sceneChangingMove;
            const adaptive = tickAdaptiveResolution(this._adaptive, {
                now: performance.now(),
                accumCount: this.pipeline.accumulationCount,
                isInteracting: adaptiveInteracting,
                // Re-enabled (was true): the accum-drop is how buffer-invalidating
                // slider/picker/drawing gestures (which DON'T set sessionHoldActive)
                // engage adaptive — they drop the accumulation count. Display-only
                // (noAccumReset) params drop nothing, so they correctly stay non-adaptive.
                // `selfResized` already excludes adaptive's own resize from this.
                ignoreAccumDrop: false,
                // Still, a tick draws a band or several samples: the estimate counts it
                // for what it was, so the next gesture starts at the right scale.
                drawnShare: this.drawnShare,
                // A deep picture is not kept from a gesture that redraws it: compute()
                // resets it this very tick, and the first frame came at full resolution.
                accumThreshold: adaptiveInteracting ? Infinity : undefined,
                // adaptiveTarget ("UI Responsiveness") is the single switch: 0 = off
                // (no adaptive resolution, no banding — full-res frames). >0 targets that
                // FPS. The Dynamic Scale toggle keeps adaptiveTarget in sync (off ⇒ 0), so
                // gating on `adaptiveTarget > 0` here also retires the old manual mode
                // (dynamicScaling=true + adaptiveTarget=0), which no longer exists.
                dynamicScaling: adaptiveTarget > 0,
                adaptiveTarget,
                interactionDownsample: runtimeState.quality?.interactionDownsample ?? 2.0,
                // Mobile gets a lower minQuality → a HIGHER max downscale so smart
                // adaptive can drop resolution further during interaction. A retina
                // phone renders at full DPR when settled (sharp, untouched here), but
                // its weak GPU can't sustain that DPR while moving — and the default
                // 4× ceiling (minQuality 0.25) only reaches full-DPR ÷ 4, which on a
                // 3× display is still ~0.75× CSS. 1/6 (≈6× ceiling) lets it reach
                // ~0.5× CSS, matching what heavy scenes needed manually. Desktop keeps
                // the 0.25 default (undefined → the module's default). Only the smart-
                // mode (adaptiveTarget>0) scale is bounded by this; manual-mode
                // interactionDownsample is unaffected. See ADR-0024.
                minQuality: runtimeState.isMobile ? (1 / 6) : undefined,
                // Hard-force full res when the bucket-render dialog or export flow
                // sets the store flag. Without this, the worker keeps adaptive-
                // scaling while the popup is open — each scale change resizes the
                // FBO, briefly displaying the cleared (black) buffer.
                suppressed: runtimeState.adaptiveSuppressed,
                // Explicit-gesture grace: GMT knows exactly when a gesture ends
                // (InteractionSession), so skip the FPS-scaled multi-second grace
                // and sharpen right after release. See INTERACTION_SETTLE_GRACE_MS.
                graceMs: UniformManager.INTERACTION_SETTLE_GRACE_MS,
            });

            if (adaptive.needsAdaptive) {
                const candidateW = Math.max(64, Math.floor(w / adaptive.scale));
                const candidateH = Math.max(64, Math.floor(h / adaptive.scale));
                if (adaptiveTarget > 0) {
                    // Smart mode: 5% delta guard against EMA jitter.
                    const currentW2 = this.uniforms[Uniforms.Resolution].value.x;
                    const currentH2 = this.uniforms[Uniforms.Resolution].value.y;
                    if (currentW2 > 0 && Math.abs(candidateW - currentW2) / currentW2 > 0.05) {
                        targetW = candidateW;
                        targetH = candidateH;
                    } else {
                        targetW = currentW2;
                        targetH = currentH2;
                    }
                } else {
                    // Manual mode: fixed downsample, no guard needed.
                    targetW = candidateW;
                    targetH = candidateH;
                }
            }
            
            // OPTIMIZATION: Track previous target resolution to avoid redundant resizes
            const currentW = this.uniforms[Uniforms.Resolution].value.x;
            const currentH = this.uniforms[Uniforms.Resolution].value.y;
            
            if (currentW !== targetW || currentH !== targetH) {
                this._adaptive.selfResized = true; // flag so we don't re-trigger activity from our own reset
                this.uniforms[Uniforms.Resolution].value.set(targetW, targetH);
                // Pass the renderer so resize() blits the previous frame into the new
                // targets — the accumulation buffer stays valid across the adaptive
                // low↔full resize, so the tiling handoff never flashes black.
                this.pipeline.resize(targetW, targetH, renderer);
                this.pipeline.resetAccumulation();
                _adaptiveResizeCount++; // diagnostic (present-path workstream) — see getAdaptiveResizeCount
                
                if (materials) {
                    materials.displayMaterial.uniforms.uResolution.value.set(targetW, targetH);
                    materials.exportMaterial.uniforms.uResolution.value.set(targetW, targetH);
                }
                
            }
            
            const canvasAspect = w / h;
            if (Number.isFinite(canvasAspect) && Math.abs(cam.aspect - canvasAspect) > 0.001) {
                cam.aspect = canvasAspect;
                cam.updateProjectionMatrix();
            }
        }

        // IMAGE-TILE EXPORT: when no tile is active (uImageTileSize == 1,1) the full
        // output equals the render target; sync so blue-noise lookups behave identically
        // to the pre-tiling code path. Bucket renderer overrides uFullOutputResolution
        // directly during tiled export.
        const tileSize = this.uniforms[Uniforms.ImageTileSize].value;
        if (tileSize.x > 0.9999 && tileSize.y > 0.9999) {
            const res = this.uniforms[Uniforms.Resolution].value;
            this.uniforms[Uniforms.FullOutputResolution].value.copy(res);
        }

        const isOrtho = optics ? optics.camType > 0.5 : false;
        const orthoScale = optics ? optics.orthoScale : 2.0;
        
        const rotModX = modulations['camera.rotation.x'] || 0;
        const rotModY = modulations['camera.rotation.y'] || 0;
        const rotModZ = modulations['camera.rotation.z'] || 0;

        let effectiveQuat = cam.quaternion;

         if (rotModX !== 0 || rotModY !== 0 || rotModZ !== 0) {
             this.lightEuler.set(rotModX, rotModY, rotModZ, 'XYZ');
             this.lightQuat.setFromEuler(this.lightEuler);
             effectiveQuat = cam.quaternion.clone().multiply(this.lightQuat);
         }

        this.rotMatrix.makeRotationFromQuaternion(effectiveQuat);
        const e = this.rotMatrix.elements;
        this.camRight.set(e[0], e[1], e[2]);
        this.camUp.set(e[4], e[5], e[6]);
        this.camForward.set(-e[8], -e[9], -e[10]);
        
        let width = 1.0; 
        let height = 1.0;
        if (isOrtho) { 
            height = orthoScale / 2.0; 
            width = height * cam.aspect; 
        } else { 
            const tanFov = Math.tan(THREE.MathUtils.degToRad(cam.fov) * 0.5); 
            height = tanFov; 
            width = height * cam.aspect; 
        }
        
        // Safety check for NaN basis
        if (!Number.isFinite(width)) width = 1.0;
        if (!Number.isFinite(height)) height = 1.0;

        this.uniforms[Uniforms.CamBasisX].value.copy(this.camRight).multiplyScalar(width);
        this.uniforms[Uniforms.CamBasisY].value.copy(this.camUp).multiplyScalar(height);
        this.uniforms[Uniforms.CamForward].value.copy(this.camForward);
        this.uniforms[Uniforms.CameraPosition].value.set(0, 0, 0);

        // CPU pre-compute: length(uCamBasisY) / viewportY * 2.0
        // viewportY = resolution.y * adaptive.scale — the pre-adaptive viewport resolution.
        // This makes uPixelSizeBase represent the VIEWPORT pixel size (invariant to adaptive
        // downscale), matching the intent of the SSAA bucket override (which forces viewport
        // value during upscale). Trace precision, normal epsilon, and shadow bias all stay
        // anchored to what the user sees on screen regardless of internal resolution scaling.
        const viewportY = this.uniforms[Uniforms.Resolution].value.y * this._adaptive.scale;
        this.uniforms[Uniforms.PixelSizeBase].value = height * 2.0 / viewportY;

        const camModX = modulations['camera.unified.x'] || 0;
        const camModY = modulations['camera.unified.y'] || 0;
        const camModZ = modulations['camera.unified.z'] || 0;

        const effectiveCamPos = cam.position.clone();
        effectiveCamPos.x += camModX;
        effectiveCamPos.y += camModY;
        effectiveCamPos.z += camModZ;
        
        this.virtualSpace.updateShaderUniforms(
            effectiveCamPos, 
            this.uniforms[Uniforms.SceneOffsetHigh].value, 
            this.uniforms[Uniforms.SceneOffsetLow].value
        );
        
        this.uniforms[Uniforms.Time].value = state.clock?.elapsedTime || performance.now() / 1000;

        // envFrame: the environment's Rotation (materials.envRotationX / envRotation / envRotationZ,
        // radians, Euler YXZ) turns the environment into the world; the shader wants the inverse,
        // world -> environment, which for a rotation is the transpose. Rotation (0, y, 0) is the
        // old spin around the vertical, unchanged.
        const envRotY = this.uniforms['uEnvRotation'];
        if (envRotY) {
            const rx = Number(this.uniforms['uEnvRotationX']?.value) || 0;
            const ry = Number(envRotY.value) || 0;
            const rz = Number(this.uniforms['uEnvRotationZ']?.value) || 0;
            const key = `${rx},${ry},${rz}`;
            if (key !== this.envFrameKey) {
                this.envFrameKey = key;
                this.envFrame.makeRotationFromEuler(this.envEuler.set(rx, ry, rz, 'YXZ'));
                (this.uniforms[Uniforms.EnvRotationMatrix].value as THREE.Matrix3).setFromMatrix4(this.envFrame).transpose();
            }
        }

        // The colour layers and the Gradient Maps, worked out for the shader; the Thin Film's thickness too.
        syncColorLayers(this.uniforms);

        // The Ground Plane (features/ground_plane.ts): its up is the environment's; the camera's height
        // above it from the two halves of the scene offset, which carry the camera (updateShaderUniforms above).
        // Off, or with the camera under it, there is no plane: up 0 and out of reach, so no ray meets it.
        const ground = this.uniforms[GROUND_PLANE_UNIFORM]?.value as THREE.Vector4 | undefined;
        this.groundOn = false;
        if (ground) {
            const up = this.groundUp.set(0, 1, 0).transformDirection(this.envFrame);
            const above = up.dot(this.uniforms[Uniforms.SceneOffsetHigh].value) + up.dot(this.uniforms[Uniforms.SceneOffsetLow].value)
                - (Number(this.uniforms['uGroundPlaneHeight']?.value) || 0);
            this.groundOn = Number(this.uniforms['uGroundPlaneOn']?.value) > 0.5 && above > 0;
            const k = GROUND_NORMAL_LENGTH;
            if (this.groundOn) ground.set(up.x * k, up.y * k, up.z * k, above * k); else ground.set(0, 0, 0, GROUND_OFF);
            this.uniforms[SHADOW_FIRST_STEP_UNIFORM].value = this.groundOn ? GROUND_SHADOW_FIRST_STEP : 1.0;
        }

        // The environment's backdrop scale from Strength and Visible (features/envLevels.ts, the
        // one place the Strength-0 rule is written); the lighting scale is Strength's own uniform.
        const backdrop = this.uniforms['uEnvBackgroundStrength'];
        if (backdrop) {
            backdrop.value = envBackdropScale(Number(this.uniforms['uEnvStrengthSlider']?.value) || 0,
                Number(this.uniforms['uEnvVisible']?.value) || 0);
        }

        // Derive linear fog color from sRGB fog color (InverseACESFilm on CPU)
        const fogColorUniform = this.uniforms['uFogColor'];
        if (fogColorUniform) {
            const fc = fogColorUniform.value;
            const fogLinear = this.uniforms[Uniforms.FogColorLinear].value;
            // InverseACESFilm: solve ACES tonemap quadratic per-channel
            const a = 2.51, b = 0.03, c2 = 2.43, d2 = 0.59, e = 0.14;
            const channels = [fc.r ?? fc.x ?? 0, fc.g ?? fc.y ?? 0, fc.b ?? fc.z ?? 0];
            for (let ch = 0; ch < 3; ch++) {
                const y = Math.min(Math.max(channels[ch], 0), 0.99);
                const A = c2 * y - a;
                const B = d2 * y - b;
                const C = e * y;
                const D = Math.sqrt(Math.max(0, B * B - 4 * A * C));
                const comp = ch === 0 ? 'x' : ch === 1 ? 'y' : 'z';
                fogLinear[comp] = (-B - D) / (2 * A);
            }

            // THE FOG'S MIX (env.ts fogRadiance): how much of the sky it takes (w) and the custom Fog
            // Color's part (xyz), by Fog Tint. Seen by the camera, the sky's part is at the backdrop's
            // scale, so a full fog is as bright as the sky it hides (the owner's call, 2026-12-26: it
            // used to stay at Strength 1), and the custom colour is as picked. On the light that
            // surfaces receive, both are at Strength. Over a Solid ground Fog Tint is hidden, so it is
            // not read. Fog off: neither, and the shader does not look the sky up for it.
            const num = (k: string) => Number(this.uniforms[k]?.value) || 0;
            const on = num('uFogIntensity') > 0, strength = num('uEnvStrengthSlider');
            const tint = !on || num('uEnvSource') > 1.5 ? 0 : num('uFogTint') > 0.999 ? 1 : num('uFogTint');
            const sky = on ? 1 - tint : 0, col = fogLinear;
            (this.uniforms['uFogSeen']?.value as THREE.Vector4 | undefined)?.set(col.x * tint, col.y * tint, col.z * tint, sky * num('uEnvBackgroundStrength'));
            (this.uniforms['uFogLit']?.value as THREE.Vector4 | undefined)?.set(col.x * tint * strength, col.y * tint * strength, col.z * tint * strength, sky * strength);
        }

        if (lighting && Array.isArray(lighting.lights)) {
            const typeArr = this.uniforms[Uniforms.LightType].value as Float32Array;
            const posArr = this.uniforms[Uniforms.LightPos].value;
            const dirArr = this.uniforms[Uniforms.LightDir].value;
            const colArr = this.uniforms[Uniforms.LightColor].value;
            const intArr = this.uniforms[Uniforms.LightIntensity].value as Float32Array;
            const falArr = this.uniforms[Uniforms.LightFalloff].value as Float32Array;
            const typArr = this.uniforms[Uniforms.LightFalloffType].value as Float32Array;
            const shaArr = this.uniforms[Uniforms.LightShadows].value as Float32Array;
            const radArr = this.uniforms[Uniforms.LightRadius].value as Float32Array;
            const sofArr = this.uniforms[Uniforms.LightSoftness].value as Float32Array;
            const hideArr = this.uniforms[Uniforms.LightHideEmitter].value as Float32Array;
    
            const count = Math.min(lighting.lights.length, MAX_LIGHTS);
            this.uniforms[Uniforms.LightCount].value = count;
            const uv = (k: string, d: number) => { const v = this.uniforms[k]?.value; return typeof v === 'number' ? v : d; };
            const pathTracing = (lighting.renderMode ?? 0) > 0.5;
            const skyOn = uv('uSkyEnabled', 0) > 0.5;
            const turbidity = uv('uSkyTurbidity', 3);
            const horizon = skyOn ? uv('uSkyHorizon', 0) : 0;
            const worldToEnv = this.uniforms[Uniforms.EnvRotationMatrix]?.value as THREE.Matrix3 | undefined;
            let firstSun: EnvSun | null = null;
            // DIRECT_BAKED_SUN: on a smooth surface the large Suns' highlight comes from the environment's
            // bake while it is live (the roughness the shader reads: materials.ts clamps uRoughness).
            // A Gradient Map on Roughness can make any point smooth: pbr.ts asks each one (grep specW).
            const sunsBaked = !pathTracing && (Math.max(uv('uRoughness', 0.5), 0.02) < DIRECT_BAKED_SUN_ROUGH || roughnessVaries(this.uniforms))
                && !!(materials as { directSunsBaked?: () => boolean } | null)?.directSunsBaked?.();
            this.envSuns.length = 0;
            this.envSunSlots.length = 0;

            for (let i = 0; i < count; i++) {
                const l = lighting.lights[i];
                
                const dIntensity = modulations[`lighting.light${i}_intensity`] || 0;
                const dFalloff = modulations[`lighting.light${i}_falloff`] || 0;
                const dX = modulations[`lighting.light${i}_posX`] || 0;
                const dY = modulations[`lighting.light${i}_posY`] || 0;
                const dZ = modulations[`lighting.light${i}_posZ`] || 0;
                const dRotX = modulations[`lighting.light${i}_rotX`] || 0;
                const dRotY = modulations[`lighting.light${i}_rotY`] || 0;
                const dRotZ = modulations[`lighting.light${i}_rotZ`] || 0;

                const isSun         = l.type === 'Sun';
                const isDirectional = l.type === 'Directional' || isSun;   // a Sun is aimed exactly as a Directional light
                // A Point with a Size is an area light of that radius (ADR-0153): type 2 to the
                // shaders (the path tracer's sized lights, Direct's penumbra from its size).
                const sized         = !isDirectional && (l.radius ?? 0) > 0.001;
                typeArr[i] = isDirectional ? 1.0 : (sized ? 2.0 : 0.0);
                // EV→linear conversion: 2^ev. Raw mode passes through unchanged.
                const baseIntensity = (l.intensityUnit === 'ev') ? Math.pow(2, l.intensity + dIntensity) : (l.intensity + dIntensity);
                intArr[i] = l.visible ? Math.max(0, baseIntensity) : 0.0;
                shaArr[i] = l.castShadow ? 1.0 : 0.0;

                if ((colArr[i] as any).isColor) {
                    (colArr[i] as THREE.Color).set(l.color);
                }

                // A Directional light's Size, an angle (ADR-0154), goes as a Sun's does: the tangent of
                // its half angle (pbr.ts shadow penumbra; the path tracer's cone of directions), 0 for
                // Size 0. A Sun's is set below from its shape.
                if (isDirectional) radArr[i] = isSun ? 0 : directionalTanHalf(l);

                // Point-light only uniforms — directional lights ignore these in shader
                if (!isDirectional) {
                    // Pack falloff into branchless polynomial coefficients:
                    // falArr = d² coefficient, typArr = d coefficient
                    // Power+Range model: if range > 0, compute k from range; else use raw falloff
                    // An LFO or link on Range (the `falloff` target) moves whichever of the two is in use.
                    const range = (l.range ?? 0) > 0.001 ? Math.max(0.01, l.range! + dFalloff) : 0;
                    const ft = l.falloffType;
                    if (ft === 'Linear') {
                        // att = 1/(1 + k·d) → k = 99/range for 1% at range
                        const k = range > 0.001 ? 99.0 / range : Math.max(0, l.falloff + dFalloff);
                        falArr[i] = 0;
                        typArr[i] = k;
                    } else {
                        // Quadratic: d² term — att = 1/(1 + k·d²) → k = 99/range² for 1% at range
                        const k = range > 0.001 ? 99.0 / (range * range) : Math.max(0, l.falloff + dFalloff);
                        falArr[i] = k;
                        typArr[i] = 0;
                    }
                    radArr[i] = l.radius ?? 0.0;
                    sofArr[i] = l.softness ?? 0.0;
                    hideArr[i] = l.hideSphere ? 1.0 : 0.0;

                    // Position / rotation may be omitted on legacy presets
                    // (e.g. older formulas with lights-array entries that
                    // predate the rotation field). Default-to-zero so the
                    // engine renders correctly instead of crashing.
                    const lp = l.position;
                    const effectivePos = {
                        x: (lp?.x ?? 0) + dX,
                        y: (lp?.y ?? 0) + dY,
                        z: (lp?.z ?? 0) + dZ
                    };

                    this.virtualSpace.getLightShaderVector(effectivePos, l.fixed, cam, (posArr[i] as THREE.Vector3));
                }

                // Calculate Direction
                // Base: (0, 0, -1) [Forward]
                const lr = l.rotation;
                this.lightEuler.set(
                    (lr?.x ?? 0) + dRotX,
                    (lr?.y ?? 0) + dRotY,
                    (lr?.z ?? 0) + dRotZ,
                    'YXZ' // Matches typical Yaw/Pitch order
                );
                this.lightQuat.setFromEuler(this.lightEuler);
                
                this.lightDir.copy(this.defaultForward).applyQuaternion(this.lightQuat);
                
                // If Fixed (Headlamp), transform direction by Camera Rotation. A Sun is always
                // world-anchored (ADR-0144): it is part of the environment.
                if (l.fixed && !isSun) {
                    this.lightDir.applyQuaternion(cam.quaternion);
                }
                
                // Negate: store "toward light" in uniform so shaders use it directly
                // without per-consumer negation (NdotL, shadows, volumetrics all need toward-light)
                (dirArr[i] as THREE.Vector3).copy(this.lightDir).negate().normalize();

                // SUN LIGHTS (ADR-0144). Path tracing has them in the environment (the overlay the
                // MaterialController bakes from envSuns), so they leave the analytic light list
                // (intensity 0: ptActiveLight skips them), except while its importance map lags them
                // (a drag; MaterialController, grep SUNS WHILE THE MAP LAGS), when it lights them as
                // Direct mode does and they leave the environment. Direct mode lights each as this
                // directional light, its angular size in uLightRadius (pbr.ts shadow penumbra; a large
                // one's highlight comes from the bake instead, sunShapes.ts DIRECT_BAKED_SUN_TYPE); the
                // Suns that light the atmosphere (skySuns, with the Sky on: all of them) have the real
                // sun's colour and strength at their height (sunIrradiance), and clouds in front of a
                // Sun dim it as the GPU drew them (MaterialController sunTransmittance), as in the path
                // tracer's bake. A Moon sends its phase's share (moonLightOf). Set after the loop.
                if (isSun && intArr[i] > 0) {
                    const shape = sunShapeOf(l);
                    const d = (dirArr[i] as THREE.Vector3);
                    const toEnv = (v: THREE.Vector3): [number, number, number] => { if (worldToEnv) v.applyMatrix3(worldToEnv); return [v.x, v.y, v.z]; };
                    const dirEnv = toEnv(this.sunScratch.copy(d));
                    const upWorld = sunUpAxis([d.x, d.y, d.z]);
                    const upEnv = toEnv(this.sunScratch.set(upWorld[0], upWorld[1], upWorld[2]));
                    const c = this.sunColor.set(l.color);
                    const rgb: [number, number, number] = [c.r * intArr[i], c.g * intArr[i], c.b * intArr[i]];
                    const sun: EnvSun = { dir: dirEnv, up: upEnv, shape: shape.shape, size: shape.size, aspect: shape.aspect, roll: shape.roll, softness: shape.softness, rgb, phase: 1, moonLight: null };
                    if (shape.shape === 'Sun' && !firstSun) firstSun = sun;
                    this.envSuns.push(sun);
                    this.envSunSlots.push(i);
                    radArr[i] = Math.tan(sunHalfAngle(shape));
                    if (sunsBaked && sunHalfAngle(shape) > DIRECT_BAKED_SUN_MIN) typeArr[i] = DIRECT_BAKED_SUN_TYPE;
                }
            }
            // A Moon: lit by the first Sun of shape Sun (Auto) or from its own Phase, sending the share
            // of its full light that phase gives (Lambert's phase law, as the path tracer's bake shows
            // its lit part; sunShapes.ts moonLightOf).
            this.envSuns.forEach((s, k) => {
                if (s.shape !== 'Moon') return;
                const l = lighting.lights[this.envSunSlots[k]];
                const m = moonLightOf(s, l.phaseAuto !== false, l.phase ?? MOON_PHASE_DEFAULT, firstSun ? (firstSun as EnvSun).dir : null);
                s.moonLight = m.light;
                s.phase = m.phase;
            });
            // The environment's suns (MaterialController, grep ENV OVERLAY): it rebakes only when
            // this changes, and says whether path tracing's importance map lags them; while it does,
            // path tracing lights them here and they leave the environment, both in this sync.
            const mats = materials as { setEnvSuns?: (s: EnvSun[]) => void; sunsLagging?: () => boolean; setSunsAnalytic?: (on: boolean) => void; sunTransmittance?: (k: number) => number } | null;
            mats?.setEnvSuns?.(this.envSuns);
            const sunsAnalytic = pathTracing && !!mats?.sunsLagging?.();
            mats?.setSunsAnalytic?.(sunsAnalytic);
            if (!pathTracing || sunsAnalytic) {
                const lit = skyOn ? skySuns(this.envSuns) : [];
                for (let k = 0; k < this.envSuns.length; k++) {
                    const s = this.envSuns[k], i = this.envSunSlots[k];
                    const e = sunIrradiance(s.rgb, s.dir, lit.includes(s), turbidity, horizon);
                    const peak = Math.max(e[0], e[1], e[2]);
                    intArr[i] = peak * (mats?.sunTransmittance?.(k) ?? 1) * s.phase;
                    if (peak > 0) (colArr[i] as THREE.Color).setRGB(e[0] / peak, e[1] / peak, e[2] / peak);
                }
            } else for (const i of this.envSunSlots) intArr[i] = 0;
            // A light under the Ground Plane lights nothing above it: out, here, so that no shadow ray has
            // to ask (as dark as the shadows are, if it casts them).
            if (this.groundOn && Number(this.uniforms['uShadows']?.value) > 0.5) {
                const up = this.groundUp, h = (this.uniforms[GROUND_PLANE_UNIFORM].value as THREE.Vector4).w;
                const through = 1 - Math.min(1, Math.max(0, Number(this.uniforms['uShadowIntensity']?.value ?? 1)));
                for (let i = 0; i < count; i++) {
                    const aimed = lighting.lights[i].type === 'Directional' || lighting.lights[i].type === 'Sun';
                    const under = aimed ? up.dot(dirArr[i] as THREE.Vector3) < 0 : up.dot(posArr[i] as THREE.Vector3) + h < 0;
                    if (under && shaArr[i] > 0.5) intArr[i] *= through;
                }
            }
            // Slots past the list would keep their last values, and the path tracer picks
            // lights by intensity: a deleted light went on lighting PT renders (2026-12-17).
            for (let i = count; i < MAX_LIGHTS; i++) intArr[i] = 0;
            // SPHERE_LIGHT_COUNT: the path tracer's list of its sized lights, the ones it samples
            // (intensity above 0.01, as ptActiveLight counts them). A bounce ray tests one of them,
            // picked from this list (pathtracer.ts, grep bounceLightT). @see docs/adr/0153
            const sphereIdx = this.uniforms[SPHERE_LIGHT_IDX]?.value as number[] | undefined;
            const sphereCount = this.uniforms[SPHERE_LIGHT_COUNT];
            if (sphereIdx && sphereCount) {
                let n = 0;
                for (let i = 0; i < count; i++) if (typeArr[i] > 1.5 && intArr[i] > 0.01) sphereIdx[n++] = i;
                for (let k = n; k < MAX_LIGHTS; k++) sphereIdx[k] = 0;
                sphereCount.value = n;
            }
        }

        // --- 3-STAGE ROTATION MATRIX UPDATE (Branchless via mix) ---
        // Each stage: mix(p, mat*p, amount). amount=0 → identity, no branch.
        // Amounts are DDFS-driven uniforms; we override to 0 when rotation is disabled.

        if (geometry && geometry.preRotMaster && geometry.preRotEnabled) {
            // Pre-rotation matrix
            this.buildRotMatrix(
                (geometry.preRotX ?? 0) + (modulations['geometry.preRotX'] || 0),
                (geometry.preRotY ?? 0) + (modulations['geometry.preRotY'] || 0),
                (geometry.preRotZ ?? 0) + (modulations['geometry.preRotZ'] || 0),
                Uniforms.PreRotMatrix
            );
            // Post-rotation matrix
            this.buildRotMatrix(
                (geometry.postRotX ?? 0) + (modulations['geometry.postRotX'] || 0),
                (geometry.postRotY ?? 0) + (modulations['geometry.postRotY'] || 0),
                (geometry.postRotZ ?? 0) + (modulations['geometry.postRotZ'] || 0),
                Uniforms.PostRotMatrix
            );
            // World-rotation matrix
            this.buildRotMatrix(
                (geometry.worldRotX ?? 0) + (modulations['geometry.worldRotX'] || 0),
                (geometry.worldRotY ?? 0) + (modulations['geometry.worldRotY'] || 0),
                (geometry.worldRotZ ?? 0) + (modulations['geometry.worldRotZ'] || 0),
                Uniforms.WorldRotMatrix
            );
        } else {
            // Rotation disabled — identity matrices (I*p = p, branchless)
            const preU = this.uniforms[Uniforms.PreRotMatrix];
            const postU = this.uniforms[Uniforms.PostRotMatrix];
            const worldU = this.uniforms[Uniforms.WorldRotMatrix];
            if (preU) preU.value.copy(this.identityMat3);
            if (postU) postU.value.copy(this.identityMat3);
            if (worldU) worldU.value.copy(this.identityMat3);
        }
    }

    /** Build a rotation matrix from euler angles (Z*X*Y order) and write to uniform */
    private buildRotMatrix(rx: number, ry: number, rz: number, uniformKey: string) {
        this.rotScratchX.makeRotationX(rx);
        this.rotScratchY.makeRotationY(ry);
        this.rotScratchZ.makeRotationZ(rz);

        this.rotScratch4.identity()
            .multiply(this.rotScratchZ)
            .multiply(this.rotScratchX)
            .multiply(this.rotScratchY);

        this.rotScratch3.setFromMatrix4(this.rotScratch4);

        const u = this.uniforms[uniformKey];
        if (u) u.value.copy(this.rotScratch3);
    }

    /** Read one scalar from a source-uniform accessor ('uVec3A.x', 'uParamC'). */
    private readUniformComponent(accessor: string): number {
        const dot = accessor.indexOf('.');
        if (dot < 0) return (this.uniforms[accessor]?.value as number) ?? 0;
        const u = this.uniforms[accessor.slice(0, dot)];
        return (u?.value?.[accessor.slice(dot + 1) as 'x' | 'y' | 'z' | 'w'] as number) ?? 0;
    }

    /**
     * CPU-side rotation conversion for the active formula's derived-rotation
     * bank (MB3D angle options — see FractalDefinition shader.derivedRotations).
     * Reads the SOURCE lane uniforms (uVec3A / uWs<k>Vec3A / scalar lanes) —
     * which at this point already carry config edits, UNIFORM events and
     * animation writes — converts via rotationMath, and writes the finished
     * mat3 / sin-cos / mat4 into the fixed uMb3dRot* bank. Called from
     * FractalEngine.syncFrame every frame; ≤14 specs × a few sin/cos = noise.
     * The shader consumes ONLY the derived uniforms — raw angles never reach
     * GLSL (and the old per-march-step mb3dRot() rebuild is gone).
     */
    public syncDerivedRotations(specs: readonly DerivedRotationSpec[] | undefined) {
        if (!specs?.length) return;
        for (const spec of specs) {
            const target = this.uniforms[spec.uniform];
            if (!target) continue;
            switch (spec.convert) {
                case 'mb3d-euler-deg-mat3': {
                    const m = mb3dEulerToMat3(
                        this.readUniformComponent(spec.sources[0]) * DEG_TO_RAD,
                        this.readUniformComponent(spec.sources[1]) * DEG_TO_RAD,
                        this.readUniformComponent(spec.sources[2]) * DEG_TO_RAD,
                    );
                    // rotationMath returns row-major; Matrix3.set takes row-major args.
                    (target.value as THREE.Matrix3).set(m[0], m[1], m[2], m[3], m[4], m[5], m[6], m[7], m[8]);
                    break;
                }
                case 'deg-sincos': {
                    const sc = sinCosDeg(this.readUniformComponent(spec.sources[0]));
                    (target.value as THREE.Vector2).set(sc.sin, sc.cos);
                    break;
                }
                case 'mb3d-6plane-deg-mat4': {
                    const m = mb3dSixPlaneToMat4(spec.sources.map((s) => this.readUniformComponent(s) * DEG_TO_RAD));
                    (target.value as THREE.Matrix4).set(
                        m[0], m[1], m[2], m[3], m[4], m[5], m[6], m[7],
                        m[8], m[9], m[10], m[11], m[12], m[13], m[14], m[15],
                    );
                    break;
                }
            }
        }
    }
}
