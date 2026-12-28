/**
 * RIEMANNBROT — the Mandelbrot set lifted to 3D by acting on the SPHERE OF DIRECTIONS.
 *
 *     p(x) = |x|^d · R( x/|x| ) + c        R = a rational map of the Riemann sphere
 *
 * z² does two things: it squares the length and it doubles the angle. In 3D the angle is a
 * direction, a point of the Riemann sphere, and the maps of that sphere which stretch equally
 * in every direction (what makes the 2D set's bulbs round and its spirals true) are exactly
 * the rational functions. So the angle doubling becomes a rational map R, read in the
 * stereographic coordinate w (|w| = 1 is the XY plane, w = 0 the +Z pole). There are no polar
 * angles, so none of the pinched poles or smeared rings of the triplex formulas.
 *
 * ── THE MANDELBROT FORM (Form 0) ────────────────────────────────────────────────────────
 *     R(w) = w^p · (1 + λ w^-k) / (1 + λ̄ w^k),   then z is mirrored
 *
 *  - Crown 0 (λ = 0): R = w^p. The XY slice IS the Mandelbrot set (z^p + c), exactly.
 *  - THE MIRROR makes it a body. On the plane the out-of-plane multiplier of an orbit is
 *    ±Π(p|z|). With + (R alone) it reaches 1 all along the rim, so the set closes to a
 *    lens-thin edge; mirrored it reaches -1, and the heart is round, with one cusp.
 *  - MINIBROTS ARE BODIES TOO. On the plane the stretch out of plane equals the stretch in
 *    plane, so the map returning to a minibrot is a similarity: a mini is a turned, scaled
 *    copy of the whole 3D set, not a smear. Odd periods give the round body, even ones the
 *    lens, because the mirrors cancel (measured on the needle at periods 3, 4, 5: height over
 *    width 1.30, 0.32, 1.42, and widths within 2% of the scaled parent).
 *  - THE CROWN is what grows filaments in the third dimension. w^2 covers the sphere only
 *    twice, too little to be rough off the plane. λ turns a cap of radius |λ|^(1/k) around
 *    each pole inside out (McMullen's singular perturbation, made symmetric so the plane
 *    stays a plane), which raises the degree to 2k - p. The slice then differs from the true
 *    set by an angle of at most ~2|λ|: 0.2° at the default. The
 *    real axis stays exact while Crown Turn is 0.
 *
 * ── THE POLYHEDRAL FORMS (1-4, and 5-8 as Arms = the same map negated) ─────────────────
 * z^n in 2D has an (n-1)-fold symmetric set. The 3D counterparts are the rational maps that
 * commute with a Platonic solid's rotations. They come from Klein's invariant forms F(u,v) as
 * (u,v) -> (-F_v, F_u) (P. Doyle & C. McMullen, "Solving the quintic by iteration", 1989):
 * degree 3 tetrahedron, 5 octahedron, 7 cube, 11 icosahedron. The set takes the symmetry
 * of the solid.
 *
 * ── DERIVATIVE ──────────────────────────────────────────────────────────────────────────
 * The usual scalar `dr = |p'|·dr + 1` adds lengths where the true derivative adds VECTORS
 * that partly cancel (around a bulb 1 + λ + λ² + ... stays small). It fattens every neck until
 * the Mandelbrot outline melts. So the gradients of z.x, z.y and z.z are carried whole (`rb_K`),
 * and `dr` is handed the length of the gradient of |z|, the exact one. Every estimator works on it.
 *
 * Pitfalls:
 *  - The derivative must see whatever else turns z. The formula's own Rotation and the engine's
 *    pre/post rotation are folded into matrices once per sample, in loopInit (turning the
 *    derivative inside the loop cost 19% of the frame), and a weave partner that scales `dr`
 *    scales it by the ratio to `rb_dr`.
 *  - Between whole Powers the Mandelbrot form has a seam on the needle's half-plane, as the
 *    Mandelbulb has. Power 2 takes a path of its own: exact on the axis, and 9% faster.
 *  - Both hemispheres go through the |w| <= 1 chart, using a symmetry `rb_fold` of R (a
 *    mirror or a half turn). A new form needs its own.
 *  - Slow escape near the smooth heart needs iterations: below ~40 it shows terraces.
 *
 * Relatives: Julia3DLattes and Julia3DZorich also act on directions (one degree-2 Lattes map;
 * one bi-Lipschitz pillowcase map).
 */
import { FractalDefinition } from '../types';
import type { Capability } from '../types/capabilities';

export const Riemannbrot: FractalDefinition = {
    id: 'Riemannbrot',
    name: 'Riemannbrot',
    shortDescription: 'The Mandelbrot set as a solid: heart, head, needle and minibrots, with filaments in every direction.',
    description: 'Squares the length and turns the direction with a rational map of the Riemann sphere. The front slice is the Mandelbrot set, and the minibrots along its needle are whole 3D bodies. The Crown turns the poles inside out and grows filaments into depth; at 0 the slice is exact. The other Forms take the symmetry of a Platonic solid.',
    juliaType: 'julia',
    tags: ['mandelbrot', 'julia', 'riemann', 'conformal', 'polyhedral'],

    shader: {
        preamble: `
    mat3 rb_K;        // gradients of z.x, z.y, z.z by position, in the frame the next pass reads z in
    mat3 rb_R;        // the formula's Rotation
    mat3 rb_Qt;       // engine post-rotation then the next pass's pre-rotation, transposed
    mat3 rb_Tt;       // rb_R followed by those two, transposed
    float rb_dr;      // the dr this formula last wrote (a weave partner may scale it)
    float rb_form;    // 0 Mandelbrot, 1-4 tetra / octa / cube / icosa
    float rb_m;       // Mandelbrot form: order of the pole inside the crown
    float rb_k;       // Mandelbrot form: points of the crown, rb_m + Power
    vec2 rb_lam;      // Mandelbrot form: lambda
    float rb_flat;    // Mandelbrot form: flattening along Z
    vec3 rb_fold;     // symmetry of R that swaps the two hemispheres
    vec3 rb_sgn;      // mirror (Mandelbrot) or negation (Arms) after the map

    vec2 rb_mul(vec2 a, vec2 b) { return vec2(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x); }

    void Riemannbrot_precalc() {
        rb_dr = 1.0;
        float form = floor(uParamB + 0.5);
        bool arms = form > 4.5;
        rb_form = arms ? form - 4.0 : form;
        bool mandel = rb_form < 0.5;

        rb_k = max(floor(uParamE + 0.5), uParamA + 1.0);
        rb_m = rb_k - uParamA;
        // A zero of R sits at radius uParamC, turned by uParamD: w^k = -lambda.
        float a = rb_k * uParamD;
        rb_lam = -pow(clamp(uParamC, 0.0, 0.95), rb_k) * vec2(cos(a), sin(a));

        rb_flat = mandel ? uParamF : 0.0;
        rb_fold = mandel ? vec3(1.0, 1.0, -1.0) : (rb_form > 3.5 ? vec3(-1.0, 1.0, -1.0) : vec3(1.0, -1.0, -1.0));
        rb_sgn = mandel ? vec3(1.0, 1.0, -1.0) : vec3(arms ? -1.0 : 1.0);
    }

    // R = A/B and its Wronskian W = A'B - AB' (so R' = W/B^2), for |w| <= 1.
    void Riemannbrot_map(vec2 w, out vec2 A, out vec2 B, out vec2 W) {
        if (rb_form < 0.5) {
            vec2 w1, wm, q;                        // w^(m-1), w^m, w^k
            if (abs(uParamA - 2.0) < 1.0e-5) {
                vec2 w2 = rb_mul(w, w);
                w1 = rb_m < 1.5 ? vec2(1.0, 0.0) : w;
                for (float i = 2.0; i < rb_m; i += 1.0) w1 = rb_mul(w1, w);
                wm = rb_mul(w1, w);
                q = rb_mul(wm, w2);
            } else {
                float th = atan(w.y, w.x);
                float ll = 0.5 * log2(max(dot(w, w), 1.0e-24));
                float m1 = rb_m - 1.0;
                w1 = exp2(ll * m1) * vec2(cos(m1 * th), sin(m1 * th));
                wm = rb_mul(w1, w);
                q = exp2(ll * rb_k) * vec2(cos(rb_k * th), sin(rb_k * th));
            }
            vec2 lq = rb_mul(vec2(rb_lam.x, -rb_lam.y), q);
            vec2 e = vec2(1.0, 0.0) + lq;
            A = q + rb_lam;
            B = rb_mul(wm, e);
            W = rb_mul(w1, rb_k * rb_mul(q, e) - rb_mul(A, rb_m * e + rb_k * lq));
        } else {
            vec2 w2 = rb_mul(w, w);
            if (rb_form < 1.5) {
                vec2 s = w2 + vec2(0.0, 1.7320508);
                A = vec2(1.7320508 * w2.y - 1.0, -1.7320508 * w2.x);
                B = rb_mul(w, s);
                vec2 v = rb_mul(w2, w2) + vec2(3.4641016 * w2.y + 1.0, -3.4641016 * w2.x);
                W = 1.7320508 * vec2(-v.y, v.x);
            } else {
                vec2 w4 = rb_mul(w2, w2);
                if (rb_form < 2.5) {
                    A = rb_mul(w, vec2(5.0, 0.0) - w4);
                    B = 5.0 * w4 - vec2(1.0, 0.0);
                    W = -5.0 * (rb_mul(w4, w4 + vec2(14.0, 0.0)) + vec2(1.0, 0.0));
                } else if (rb_form < 3.5) {
                    vec2 s = vec2(1.0, 0.0) - w4;
                    A = -vec2(1.0, 0.0) - 7.0 * w4;
                    B = rb_mul(rb_mul(w2, w), w4 + vec2(7.0, 0.0));
                    W = 21.0 * rb_mul(w2, rb_mul(s, s));
                } else {
                    vec2 t = rb_mul(w4, w);
                    vec2 t2 = rb_mul(t, t);
                    A = rb_mul(w, vec2(11.0, 0.0) - 66.0 * t - t2);
                    B = vec2(-1.0, 0.0) + 66.0 * t + 11.0 * t2;
                    W = -11.0 * (vec2(1.0, 0.0) + 228.0 * t + 494.0 * t2 + rb_mul(t2, t2 - 228.0 * t));
                }
            }
        }
    }`,

        function: `
    void formula_Riemannbrot(inout vec4 z, inout float dr, inout float trap, vec4 c) {
        // Fold into the upper hemisphere and read the direction as a complex number w.
        vec3 f = z.z < 0.0 ? rb_fold : vec3(1.0);
        vec3 x = z.xyz * f;
        float r = max(length(x), 1.0e-12);
        vec3 u = x / r;
        float q = 1.0 / (r * (1.0 + u.z));
        vec2 w = x.xy * q;

        vec2 A, B, W;
        Riemannbrot_map(w, A, B, W);

        // The image point, read as s = R or s = 1/R, whichever is inside the unit disc.
        bool far = dot(A, A) > dot(B, B);
        vec2 den = far ? A : B;
        vec2 inv = vec2(den.x, -den.y) / max(dot(den, den), 1.0e-30);
        vec2 s = rb_mul(far ? B : A, inv);
        vec2 ds = rb_mul(rb_mul(W, inv), inv) * (far ? -1.0 : 1.0);
        float e = far ? -1.0 : 1.0;
        float n = 1.0 / (1.0 + dot(s, s));
        vec3 P = n * vec3(2.0 * s.x, 2.0 * e * s.y, e * (1.0 - dot(s, s)));

        // Length: r^d, flattened towards the poles (even in z, so the XY plane keeps its scale).
        float fl = 1.0 + rb_flat * u.z * u.z;
        vec3 o = pow(r, uParamA) * fl * f * rb_sgn;
        vec3 v = rb_R * (o * P) + c.xyz;
        z.xyz = v;

        // The same steps on the gradients: x, r, w, s (complex, so two numbers do), then P and the length.
        float k = dr / rb_dr;                      // a weave partner's scale
        vec3 gx = (k * f.x) * rb_K[0], gy = (k * f.y) * rb_K[1], gz = (k * f.z) * rb_K[2];
        vec3 gr = u.x * gx + u.y * gy + u.z * gz;
        vec3 wx = q * (gx - w.x * (gr + gz));
        vec3 wy = q * (gy - w.y * (gr + gz));
        vec3 sx = 2.0 * n * (ds.x * wx - ds.y * wy);
        vec3 sy = 2.0 * n * (ds.y * wx + ds.x * wy);
        vec3 m = s.x * sx + s.y * sy;
        vec3 g = (uParamA * gr + (2.0 * rb_flat * u.z / fl) * (gz - u.z * gr)) / r - m;
        rb_K = mat3(o.x * (sx + P.x * g), o.y * (e * sy + P.y * g), o.z * (P.z * g - e * m)) * rb_Tt
             + (1.0 - uJuliaMode) * rb_Qt;

        float l = max(length(v), 1.0e-12);
        dr = max(length(rb_K * ((v / l) * rb_Qt)), 1.0e-20);
        rb_dr = dr;
        trap = min(trap, l);
    }`,

        loopBody: `formula_Riemannbrot(z, dr, trap, c);`,
        loopInit: `
    Riemannbrot_precalc();
    gmt_precalcRodrigues(uVec3B);
    rb_R = mat3(1.0);
    gmt_applyRodrigues(rb_R[0]); gmt_applyRodrigues(rb_R[1]); gmt_applyRodrigues(rb_R[2]);
    {   // a block: a weave may hold this formula twice
        mat3 pre = mat3(1.0), post = mat3(1.0);
        applyPreRotation(pre[0]); applyPreRotation(pre[1]); applyPreRotation(pre[2]);
        applyPostRotation(post[0]); applyPostRotation(post[1]); applyPostRotation(post[2]);
        rb_K = transpose(pre);
        rb_Qt = transpose(pre * post);
        rb_Tt = transpose(rb_R) * rb_Qt;
    }`,
        preambleVars: ['rb_K', 'rb_R', 'rb_Qt', 'rb_Tt', 'rb_dr', 'rb_form', 'rb_m', 'rb_k', 'rb_lam', 'rb_flat', 'rb_fold', 'rb_sgn'],
        capabilities: new Set(['shape:per-iteration', 'iter:c-constant', 'iter:shared-rotation', 'render:writes-trap', 'render:writes-iter'] satisfies Capability[]),
    },

    parameters: [
        { label: 'Power', id: 'paramA', min: 1.5, max: 8.0, step: 0.001, default: 2.0 },
        { label: 'Form', id: 'paramB', min: 0, max: 8, step: 1, default: 0, options: [
            { label: 'Mandelbrot', value: 0 },
            { label: 'Tetrahedron', value: 1 },
            { label: 'Octahedron', value: 2 },
            { label: 'Cube', value: 3 },
            { label: 'Icosahedron', value: 4 },
            { label: 'Tetrahedron Arms', value: 5 },
            { label: 'Octahedron Arms', value: 6 },
            { label: 'Cube Arms', value: 7 },
            { label: 'Icosahedron Arms', value: 8 },
        ] },
        { label: 'Crown', id: 'paramC', min: 0.0, max: 0.7, step: 0.001, default: 0.21 },
        { label: 'Crown Turn', id: 'paramD', min: -3.14159, max: 3.14159, step: 0.001, default: 0.0, scale: 'pi' },
        { label: 'Crown Points', id: 'paramE', min: 3, max: 8, step: 1, default: 4 },
        { label: 'Flatten', id: 'paramF', min: 0.0, max: 2.0, step: 0.001, default: 0.7 },
        { label: 'Rotation', id: 'vec3B', type: 'vec3', min: -6.28, max: 6.28, step: 0.01, default: { x: 1.5708, y: 0, z: 0 }, mode: 'rotation' },
    ],

    defaultPreset: {
        formula: 'Riemannbrot',
        features: {
            coreMath: { iterations: 70, paramA: 2, paramB: 0, paramC: 0.21, paramD: 0, paramE: 4, paramF: 0.7, vec3B: { x: 1.5708, y: 0, z: 0 } },
            geometry: { juliaMode: false, juliaX: -0.75, juliaY: 0.12, juliaZ: 0.05 },
            coloring: {
                // Iterations, as the 2D set is coloured: the smooth heart is at the far end, the filaments at the near one.
                mode: 1, repeats: 1, phase: 0, scale: 1, offset: 0, bias: 1, twist: 0, escape: 4,
                mode2: 4, repeats2: 1, phase2: 0, blendMode: 0, blendOpacity: 0, twist2: 0,
                layer3Color: '#ffffff', layer3Scale: 2, layer3Strength: 0, layer3Bump: 0, layer3Turbulence: 0,
                gradient: { stops: [
                    { id: '1', position: 0, color: '#0F3BB8', bias: 0.5, interpolation: 'linear' },
                    { id: '2', position: 0.045, color: '#4DA0F2', bias: 0.5, interpolation: 'linear' },
                    { id: '3', position: 0.09, color: '#F7FBFF', bias: 0.5, interpolation: 'linear' },
                    { id: '4', position: 0.135, color: '#FFC247', bias: 0.5, interpolation: 'linear' },
                    { id: '5', position: 0.18, color: '#C9560F', bias: 0.5, interpolation: 'linear' },
                    { id: '6', position: 0.235, color: '#5A0F2E', bias: 0.5, interpolation: 'linear' },
                    { id: '7', position: 0.33, color: '#1D1040', bias: 0.5, interpolation: 'linear' },
                    { id: '8', position: 1, color: '#0C1238', bias: 0.5, interpolation: 'linear' },
                ], colorSpace: 'linear', blendSpace: 'oklab' },
                gradient2: { stops: [
                    { id: '1', position: 0, color: '#000000', bias: 0.5, interpolation: 'linear' },
                    { id: '2', position: 1, color: '#FFFFFF', bias: 0.5, interpolation: 'linear' },
                ], colorSpace: 'linear' },
            },
            atmosphere: {
                fogNear: 0, fogFar: 10, fogColor: '#000000', fogDensity: 0,
                glowIntensity: 0.003, glowSharpness: 70, glowColor: '#3F8CFF', glowMode: true,
            },
            ao: { aoIntensity: 0.6, aoSpread: 0.3, aoSamples: 5, aoEnabled: true, aoMode: false },
            materials: {
                diffuse: 1.1, reflection: 0.35, specular: 0.8, roughness: 0.3, rim: 0, rimExponent: 4,
                emission: 0, emissionMode: 0, emissionColor: '#ffffff',
                envIntensity: 1.8, envVisible: 0, envSource: 1, useEnvMap: true, envRotation: 0,
                envGradientStops: [
                    { id: '1', position: 0, color: '#0A0F1C', bias: 0.5, interpolation: 'linear' },
                    { id: '2', position: 0.4, color: '#22304A', bias: 0.5, interpolation: 'linear' },
                    { id: '3', position: 0.6, color: '#7F9CC4', bias: 0.5, interpolation: 'linear' },
                    { id: '4', position: 0.8, color: '#DFEAFF', bias: 0.5, interpolation: 'linear' },
                    { id: '5', position: 1, color: '#FFFFFF', bias: 0.5, interpolation: 'linear' },
                ],
            },
            lighting: { specularModel: 1, shadows: true, shadowIntensity: 1, shadowBias: 0.001 },
            quality: { detail: 1, fudgeFactor: 1, pixelThreshold: 0.5, maxSteps: 400, distanceMetric: 0, estimator: 0 },
            optics: { camFov: 40, dofStrength: 0, dofFocus: 4.3 },
        },
        cameraPos: { x: 0, y: 0, z: 0 },
        cameraRot: { x: -0.12718, y: -0.22303, z: -0.02936, w: 0.96603 },
        cameraFov: 40,
        sceneOffset: { x: -2.46077, y: 1.11292, z: 3.73312, xL: 0, yL: 0, zL: 0 },
        targetDistance: 4.3,
        cameraMode: 'Orbit',
        lights: [
            { type: 'Point', position: { x: -3.4, y: 3.2, z: 4.4 }, rotation: { x: 0, y: 0, z: 0 }, color: '#FFF1DD', intensity: 200, falloff: 1, falloffType: 'Quadratic', fixed: false, visible: true, castShadow: true, radius: 0.1, hideSphere: true },
            { type: 'Point', position: { x: 3.4, y: -0.6, z: 3.2 }, rotation: { x: 0, y: 0, z: 0 }, color: '#7FA8FF', intensity: 80, falloff: 1, falloffType: 'Quadratic', fixed: false, visible: true, castShadow: false, radius: 0.1, hideSphere: true },
            { type: 'Point', position: { x: 0.4, y: 2.6, z: -3.0 }, rotation: { x: 0, y: 0, z: 0 }, color: '#FFCF98', intensity: 130, falloff: 1, falloffType: 'Quadratic', fixed: false, visible: true, castShadow: false, radius: 0.1, hideSphere: true },
        ],
    },
};
