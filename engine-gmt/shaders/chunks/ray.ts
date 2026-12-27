

/**
 * The camera's projection, ONE source for every program that needs a camera ray: the main shader's
 * getCameraRay (below) and the environment's backdrop pass (chunks/envPasses.ts), which renders the
 * sky the main shader then looks up along the same rays (main.ts backdropAt). `cameraRayDir` maps a
 * point of the full output (ndc, -1..1; before jitter and lens) to its ray; `cameraNdcOf` is its
 * inverse for perspective and the 360 equirect (an orthographic view has one direction).
 */
export const CAMERA_PROJECTION_GLSL = `
vec3 cameraRayDir(vec2 uv, out vec3 ro) {
    vec3 forward = uCamForward;
    vec3 right = uCamBasisX;
    vec3 up = uCamBasisY;
    ro = vec3(0.0);
    if (uCamType > 1.5) {
        // EQUIRECTANGULAR (360 SKYBOX)
        float lambda = uv.x * PI;
        float phi = uv.y * 1.5707963268;
        float cPhi = cos(phi);
        vec3 localRd = vec3(
            sin(lambda) * cPhi,
            sin(phi),
            -cos(lambda) * cPhi
        );
        vec3 r = normalize(right);
        vec3 u = normalize(up);
        vec3 f = normalize(forward);
        return r * localRd.x + u * localRd.y + f * -localRd.z;
    }
    if (uCamType > 0.5) {
        // ORTHOGRAPHIC
        ro = uv.x * right + uv.y * up;
        return normalize(forward);
    }
    // PERSPECTIVE
    return normalize(forward + uv.x * right + uv.y * up);
}

// The full output's ndc a ray direction comes from (perspective, equirect; not orthographic).
vec2 cameraNdcOf(vec3 rd) {
    vec3 f = uCamForward, r = uCamBasisX, u = uCamBasisY;
    if (uCamType > 1.5) {
        float lx = dot(rd, normalize(r)), ly = dot(rd, normalize(u)), lf = dot(rd, normalize(f));
        return vec2(atan(lx, lf) / PI, asin(clamp(ly, -1.0, 1.0)) / 1.5707963268);
    }
    float k = max(dot(rd, f) / dot(f, f), 1.0e-6);
    return vec2(dot(rd, r) / (dot(r, r) * k), dot(rd, u) / (dot(u, u) * k));
}
`;

/**
 * The camera blur's radius at a depth, in pixels of the full output (the lens itself is in getCameraRay
 * below). main.ts keeps how sharp a pixel is by it, and the display smooths by that (post_process.ts pictureAt).
 */
const CAMERA_BLUR_PX_GLSL = `
float cameraBlurPx(float depth) {
    float px = uFullOutputResolution.y * uDOFStrength * (uCamType > 1.5 ? 0.318309886 : 0.5 / length(uCamBasisY));   // the 360 view is half a turn high
    return px * (uCamType > 0.5 && uCamType < 1.5 ? abs(1.0 - depth / uDOFFocus) : abs(1.0 / max(depth, 1.0e-9) - 1.0 / uDOFFocus));
}
`;

export const getRayGLSL = (renderMode: 'Direct' | 'PathTracing') => {
    
     // Both render modes now always seed the per-pixel stochasticSeed. Direct used
     // to gate this on isMoving + per-feature flags, which left the navigation frame
     // with a flat 0.5 seed and a DIFFERENT look from accumulation (un-dithered DE
     // march, sharp light-sphere edges). Seeding unconditionally makes navigation
     // render the same integrand as the final image; the stable-vs-animated select
     // below (getStableBlueNoise4 while moving) keeps nav frozen so nothing shimmers.
     // (renderMode retained for call-site clarity; both branches are now identical.)
     void renderMode;
     const noiseLogic = `needNoise = true;`;

    return `
// ------------------------------------------------------------------
// STAGE 1: RAY GENERATION
// Handles Camera Basis and Depth of Field
// ------------------------------------------------------------------
${CAMERA_PROJECTION_GLSL}${CAMERA_BLUR_PX_GLSL}
void getCameraRay(vec2 uvCoord, out vec3 ro, out vec3 rd, out float stochasticSeed, out vec3 roClean, out vec3 rdClean) {
    // IMAGE-TILE UV REMAP: map the fullscreen quad's UV (0..1 across this render surface)
    // into the full-output image's UV space. Default uImageTileOrigin=(0,0), uImageTileSize=(1,1)
    // makes this a no-op (uvFull == uvCoord). During tiled bucket export, each tile sets
    // origin/size to its slice so primary rays cover the correct sub-frame of the full image
    // while the camera basis stays configured for the full-output aspect.
    vec2 uvFull = uImageTileOrigin + uvCoord * uImageTileSize;
    vec2 uv = uvFull * 2.0 - 1.0;

    // Store original UV for stable noise lookup (before jitter)
    vec2 uvOriginal = uv;

    // --- TAA JITTER (Calculated on CPU) ---
    // Jitter behavior:
    // - During navigation (blendFactor >= 0.99): NO jitter (stable view)
    // - During accumulation (blendFactor < 0.99): Jitter applied for TAA anti-aliasing
    // isMoving = true means camera is moving (navigation), false means accumulating
    bool isMoving = uBlendFactor >= 0.99;
    if (!isMoving && uResolution.x > 0.5) {
        // Jitter magnitude = 1 render-surface pixel in NDC, then scaled to full-output NDC
        // by uImageTileSize so it corresponds to 1 output pixel regardless of tiling.
        vec2 pixelSize = 2.0 / uResolution * uImageTileSize;
        uv += uJitter * pixelSize * 0.5;
    }

    stochasticSeed = 0.5; // Default safe value
    
    // Cache blending factor locally to help compiler optimization
    float blendFactor = uBlendFactor;
    
    // --- STOCHASTIC SEED GENERATION ---
    bool needNoise = false;
    
    ${noiseLogic}
    
    // Use Blue Noise Red Channel as base seed
    // Use stable noise during navigation, animated during accumulation for better convergence
    if (needNoise) {
        vec2 noiseCoord = uvOriginal * 0.5 + 0.5; // Convert from NDC [-1,1] to [0,1] (full-output UV)
        // Use full-output resolution so the blue-noise LUT sampling is continuous across image tiles.
        // In single-image mode uFullOutputResolution == uResolution, so behavior is unchanged.
        vec2 noisePixel = noiseCoord * uFullOutputResolution;
        stochasticSeed = isMoving ? getStableBlueNoise4(noisePixel).r
                                 : getBlueNoise4(noisePixel).r;
    }
    
    vec3 right = uCamBasisX;
    vec3 up = uCamBasisY;

    // --- PROJECTION (perspective, orthographic, the 360 equirect): CAMERA_PROJECTION_GLSL ---
    rd = cameraRayDir(uv, ro);

    // Save clean ray before DoF jitter — used for stable depth readback
    roClean = ro;
    rdClean = rd;

    // --- DEPTH OF FIELD ---
    // DOF noise behavior:
    // - During navigation (isMoving): Stable per-pixel noise for blur preview
    // - During accumulation: Animated noise for Monte Carlo convergence
    if (uDOFStrength > 0.000001) {
        vec3 focalPoint = ro + rd * uDOFFocus;
        
        // Stable blue noise during navigation; while accumulating, the lens's own
        // QMC dimension (blue_noise.ts qmc2), stratified across samples and
        // independent of every shading decision.
        vec2 noiseCoord = uvOriginal * 0.5 + 0.5; // Convert from NDC [-1,1] to [0,1] (full-output UV)
        vec2 noisePixel = noiseCoord * uFullOutputResolution;
        vec2 lens = isMoving ? getStableBlueNoise4(noisePixel).rg
                             : qmc2(QMC_LENS);

        float r = sqrt(lens.x);
        float theta = lens.y * TAU;

        // Polygonal Bokeh Shape (Hexagon)
        float blades = 6.0;
        float segment = TAU / blades;
        float localTheta = mod(theta, segment) - (segment * 0.5);
        float polyRadius = cos(PI / blades) / cos(localTheta);
        r *= polyRadius;
        
        theta += 0.26; // Rotation offset
        
        vec2 offset = vec2(cos(theta), sin(theta)) * r * uDOFStrength;
        offset.y *= 1.3; // Anamorphic squash
        
        vec3 lensOffset = normalize(right) * offset.x + normalize(up) * offset.y; 
        ro += lensOffset;
        
        // Recalculate ray direction to converge at focal point
        // Works for both Perspective and Orthographic (Tilt-Shift effect)
        rd = normalize(focalPoint - ro);
    }
}
`;
};
