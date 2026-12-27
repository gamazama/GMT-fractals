
import * as THREE from 'three';
import { MaterialController } from '../MaterialController';
import { SceneController } from '../SceneController';
import { VirtualSpace } from '../PrecisionMath';
import { RenderPipeline } from '../RenderPipeline';
import { Uniforms } from '../UniformNames';

export class PickingController {
    private materials: MaterialController;
    private sceneCtrl: SceneController;
    private virtualSpace: VirtualSpace;
    private pipeline: RenderPipeline;
    private probe: THREE.WebGLRenderTarget | null = null;

    constructor(materials: MaterialController, sceneCtrl: SceneController, virtualSpace: VirtualSpace, pipeline: RenderPipeline) {
        this.materials = materials;
        this.sceneCtrl = sceneCtrl;
        this.virtualSpace = virtualSpace;
        this.pipeline = pipeline;
    }

    private getRay(x: number, y: number, camera: THREE.Camera): THREE.Ray {
        const camType = this.materials.mainUniforms.uCamType.value;
        const cam = camera as THREE.PerspectiveCamera;
        
        if (camType > 1.5) {
            // Equirectangular (Skybox)
            // x, y are NDC [-1, 1]
            const lambda = x * Math.PI; 
            const phi = y * (Math.PI / 2);
            const cPhi = Math.cos(phi);
            
            // Match shader logic:
            // vec3 localRd = vec3(sin(lambda) * cPhi, sin(phi), -cos(lambda) * cPhi);
            const localDir = new THREE.Vector3(
                Math.sin(lambda) * cPhi,
                Math.sin(phi),
                -Math.cos(lambda) * cPhi
            );
            
            // Rotate by camera orientation
            localDir.applyQuaternion(cam.quaternion);
            
            return new THREE.Ray(cam.position.clone(), localDir.normalize());
        } else {
            // Perspective / Orthographic (Handled by Raycaster)
            const raycaster = new THREE.Raycaster();
            raycaster.setFromCamera(new THREE.Vector2(x, y), cam);
            return raycaster.ray;
        }
    }

    /**
     * Where the depth at a point of the picture (NDC) can be read: a target and its pixel, distance in alpha.
     *
     * Without camera blur that is the picture itself. With it, the picture's alpha says how blurred a pixel
     * is (main.ts), and until 2026-12-27 held where the last sample's random lens ray landed: one spot picked
     * twice gave two focus distances, and Focus Lock chased its own blur, restarting the picture 20 times a
     * second. So that one pixel is drawn here with the lens closed.
     */
    public depthSource(x: number, y: number, renderer: THREE.WebGLRenderer, picture: THREE.WebGLRenderTarget | null = this.pipeline.getPreviousRenderTarget()): { target: THREE.WebGLRenderTarget; px: number; py: number } | null {
        if (!picture || picture.width <= 0 || picture.height <= 0) return null;
        const w = picture.width, h = picture.height;
        const px = Math.min(Math.max(Math.floor((x + 1) * 0.5 * w), 0), w - 1), py = Math.min(Math.max(Math.floor((y + 1) * 0.5 * h), 0), h - 1);
        if (!this.lensOpen) return { target: picture, px, py };

        if (this.probe && this.probe.texture.type !== picture.texture.type) { this.probe.dispose(); this.probe = null; }
        this.probe ??= new THREE.WebGLRenderTarget(1, 1, {
            type: picture.texture.type, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false,
        });
        this.drawLensClosed(renderer, this.probe, new THREE.Vector2(px / w, py / h), new THREE.Vector2(1 / w, 1 / h));
        return { target: this.probe, px: 0, py: 0 };
    }

    /** The camera blur is on: the picture's alpha is no distance (main.ts alphaOut). */
    public get lensOpen(): boolean { return (this.materials.mainUniforms.uDOFStrength?.value ?? 0) > 0; }

    /** One sample of a part of the picture (origin and size in its UV) without the camera blur, distance in
     *  alpha: the main program, as an image tile. */
    public drawLensClosed(renderer: THREE.WebGLRenderer, target: THREE.WebGLRenderTarget, origin: THREE.Vector2, size: THREE.Vector2): void {
        const u = this.materials.mainUniforms;
        const set: [string, unknown][] = [
            ['uDOFStrength', 0], [Uniforms.BlendFactor, 1], ['uOutputPass', 0],   // blend 1: no jitter, no history
            [Uniforms.RegionMin, new THREE.Vector2(0, 0)], [Uniforms.RegionMax, new THREE.Vector2(1, 1)],
            [Uniforms.ImageTileOrigin, origin], [Uniforms.ImageTileSize, size],
        ];
        const was = set.map(([k]) => u[k].value), wasTarget = renderer.getRenderTarget();
        for (const [k, v] of set) u[k].value = v;
        renderer.setRenderTarget(target);
        renderer.render(this.sceneCtrl.mainScene, this.sceneCtrl.mainCamera);
        renderer.setRenderTarget(wasTarget);
        set.forEach(([k], i) => { u[k].value = was[i]; });
    }

    /**
     * Reads depth from the alpha channel at a specific screen coordinate.
     * Returns distance in world units, or -1 if no hit.
     * Averages depth values from a small neighborhood to reduce noise.
     */
    public measureDistance(x: number, y: number, renderer: THREE.WebGLRenderer, camera: THREE.Camera): number {
        // Convert NDC [-1, 1] to pixel coordinates OF THE READBACK TARGET.
        // readPixels() reads from the pipeline's previous MRT target, whose
        // size tracks adaptive resolution (UniformManager resizes the
        // pipeline, not the canvas) — so the canvas dimensions are wrong
        // whenever adaptive scaling is engaged: cursor picks past the scale
        // fraction landed out of bounds and every pick missed.
        const target = this.pipeline.getPreviousRenderTarget();
        if (!target || target.width <= 0 || target.height <= 0) return -1;
        const width = target.width;
        const height = target.height;
        const exact = this.depthSource(x, y, renderer);
        if (exact && exact.target !== target) return this.readDepth(exact, renderer);   // camera blur: one exact ray
        const px = Math.floor((x + 1) * 0.5 * width);
        const py = Math.floor((y + 1) * 0.5 * height); // GL y=0 is bottom, NDC y=-1 is bottom — no flip needed
        
        const sampleSize = 3; // 3x3 neighborhood for averaging
        const halfSize = Math.floor(sampleSize / 2);
        let validDepthSum = 0;
        let validCount = 0;
        
        // Read pixels from the neighborhood
        for (let dx = -halfSize; dx <= halfSize; dx++) {
            for (let dy = -halfSize; dy <= halfSize; dy++) {
                const sampleX = px + dx;
                const sampleY = py + dy;
                
                // Ensure sample coordinates are within bounds
                if (sampleX >= 0 && sampleX < width && sampleY >= 0 && sampleY < height) {
                    const pixelBuffer = new Float32Array(4);
                    if (this.pipeline.readPixels(renderer, sampleX, sampleY, 1, 1, pixelBuffer)) {
                        const depth = pixelBuffer[3];
                        
                        // With HalfFloat16 buffers, the alpha channel may have precision issues
                        // Check if depth is valid (positive, finite, and not sky)
                        if (isFinite(depth) && depth > 0 && depth < 1000.0) {
                            validDepthSum += depth;
                            validCount++;
                        }
                    }
                }
            }
        }
        
        // Return average of valid depth values or -1 if no valid samples
        return validCount > 0 ? validDepthSum / validCount : -1;
    }
    
    /**
     * converts a 2D screen point (NDC) into a 3D Unified World Coordinate.
     */
    /**
     * Single-pixel depth read — faster variant for continuous drag operations.
     * Skips the 3x3 averaging neighborhood (9 readPixels → 1).
     */
    public measureDistanceFast(x: number, y: number, renderer: THREE.WebGLRenderer, _camera: THREE.Camera): number {
        if (x < -1 || x >= 1 || y < -1 || y >= 1) return -1;
        const source = this.depthSource(x, y, renderer);
        return source ? this.readDepth(source, renderer) : -1;
    }

    private readDepth({ target, px, py }: { target: THREE.WebGLRenderTarget; px: number; py: number }, renderer: THREE.WebGLRenderer): number {
        const pixel = new Float32Array(4);
        if (!this.pipeline.readPixels(renderer, px, py, 1, 1, pixel, target)) return -1;
        const depth = pixel[3];
        return isFinite(depth) && depth > 0 && depth < 1000.0 ? depth : -1;
    }

    private _pickFromDist(x: number, y: number, dist: number, camera: THREE.Camera): THREE.Vector3 | null {
        if (dist <= 0 || dist >= 1000.0) return null;

        const ray = this.getRay(x, y, camera);
        const localPos = new THREE.Vector3()
            .copy(ray.origin)
            .add(ray.direction.multiplyScalar(dist));

        const offset = this.virtualSpace.state;
        return new THREE.Vector3(
            offset.x + offset.xL + localPos.x,
            offset.y + offset.yL + localPos.y,
            offset.z + offset.zL + localPos.z
        );
    }

    public pickWorldPosition(x: number, y: number, renderer: THREE.WebGLRenderer, activeCamera: THREE.Camera): THREE.Vector3 | null {
        return this._pickFromDist(x, y, this.measureDistance(x, y, renderer, activeCamera), activeCamera);
    }

    /** Fast variant — single-pixel read, suitable for continuous drag. */
    public pickWorldPositionFast(x: number, y: number, renderer: THREE.WebGLRenderer, activeCamera: THREE.Camera): THREE.Vector3 | null {
        return this._pickFromDist(x, y, this.measureDistanceFast(x, y, renderer, activeCamera), activeCamera);
    }
}
