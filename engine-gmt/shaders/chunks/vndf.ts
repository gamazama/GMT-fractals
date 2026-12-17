/**
 * Shared GGX VNDF importance sampler — single source of truth for both the
 * path tracer's bounce direction and the raymarched reflection direction.
 *
 * Method: bounded spherical-cap VNDF sampling — Dupuy & Benyoub 2023
 * ("Sampling Visible GGX Normals with Spherical Caps") with the bounded cap of
 * Eto & Tokuyoshi 2024 ("Bounded VNDF Sampling for the Smith-GGX BRDF"). Cheaper
 * than Heitz 2018, never samples below the horizon, and the bound tightens the
 * cap so fewer occluded normals are drawn on rough surfaces. Reduces exactly to
 * the unbounded spherical cap when k = 1.
 *
 * Returns a WORLD-space half-vector (microfacet normal) drawn from the VNDF
 * conditioned on viewDir. Emitted with it, under the same prefix:
 *   <fn>G1(NdotX, alpha)  exact Smith-GGX masking (the BRDF's G2 = G1(V) G1(L))
 *   <fn>Pdf(n, v, l, r)   solid-angle pdf of a reflection l drawn this way (for MIS)
 *   <fn>Weight(n, v, l, r) the sample's specular weight f·cosθl / pdf, Fresnel aside:
 *                         G1(V) G1(L) (k·NdotV + t) / (2·NdotV)
 * Use these, never the textbook VNDF forms. The weight is F·G1(L) only for the
 * UNBOUNDED cap (k = 1); until 2026-12-17 both callers used that form (with
 * Schlick's G1 besides), which overstated rough specular by up to ~90% at
 * roughness 1 (Monte Carlo vs quadrature; PT Lab).
 *
 * @assumption Self-contained: inlines a branchless Duff 2017 ONB and uses no
 *   external helpers (no buildTangentBasis, no TAU define), so it can be emitted
 *   under any function name into either the PT chunk or the Direct shading chunk
 *   — which are mutually exclusive shaders — without symbol collisions.
 * @see docs/adr/0068-raymarched-reflection-importance-sampling.md
 */
export const getVNDFSamplerGLSL = (fnName: string) => `
vec3 ${fnName}(vec3 n, vec3 viewDir, float roughness, vec2 u) {
    float alpha = roughness * roughness;  // perceptual roughness → GGX alpha

    // Branchless orthonormal basis around n (Duff et al. 2017).
    float sgn = n.z >= 0.0 ? 1.0 : -1.0;
    float aOnb = -1.0 / (sgn + n.z);
    float cOnb = n.x * n.y * aOnb;
    vec3 t = vec3(1.0 + sgn * n.x * n.x * aOnb, sgn * cOnb, -sgn * n.x);
    vec3 b = vec3(cOnb, sgn + n.y * n.y * aOnb, -n.y);

    // View direction in tangent space (z-up = surface normal).
    vec3 wi = vec3(dot(viewDir, t), dot(viewDir, b), dot(viewDir, n));
    // Warp to the hemisphere configuration.
    vec3 wiStd = normalize(vec3(alpha * wi.x, alpha * wi.y, wi.z));

    // Bounded spherical cap: lower z bound -bnd instead of -wiStd.z.
    float phi = 6.28318530718 * u.x;
    float a2 = alpha * alpha;
    float s = 1.0 + length(wi.xy);  // isotropic; sgn omitted since alpha <= 1
    float s2 = s * s;
    float k = (1.0 - a2) * s2 / (s2 + a2 * wi.z * wi.z);
    float bnd = wi.z > 0.0 ? k * wiStd.z : wiStd.z;
    float z = (1.0 - u.y) * (1.0 + bnd) - bnd;
    float sinTheta = sqrt(clamp(1.0 - z * z, 0.0, 1.0));
    vec3 c = vec3(sinTheta * cos(phi), sinTheta * sin(phi), z);

    // Microfacet normal in hemisphere config → unwarp to ellipsoid → world.
    vec3 wmStd = c + wiStd;
    vec3 wm = normalize(vec3(alpha * wmStd.x, alpha * wmStd.y, wmStd.z));
    return normalize(t * wm.x + b * wm.y + n * wm.z);
}

float ${fnName}G1(float NdotX, float alpha) {
    float a2 = alpha * alpha;
    return 2.0 * NdotX / (NdotX + sqrt(a2 + (1.0 - a2) * NdotX * NdotX));
}

// The cap bound k and the stretched view length t of the sampler above, for a
// view at NdotV (isotropic: they depend on the view's elevation only).
vec2 ${fnName}Bound(float NdotV, float alpha) {
    float a2 = alpha * alpha;
    float sin2 = max(0.0, 1.0 - NdotV * NdotV);
    float s = 1.0 + sqrt(sin2);
    float k = (1.0 - a2) * s * s / (s * s + a2 * NdotV * NdotV);
    return vec2(k, sqrt(a2 * sin2 + NdotV * NdotV));
}

// Eto & Tokuyoshi 2024 eq. 8 times |dh/dl|: D / (2 (k·NdotV + t)).
float ${fnName}Pdf(vec3 n, vec3 v, vec3 l, float roughness) {
    float alpha = roughness * roughness;
    float a2 = alpha * alpha;
    vec3 h = v + l;
    float len2 = dot(h, h);
    if (len2 < 1.0e-12) return 0.0;
    float NdotH = max(0.0, dot(n, h) * inversesqrt(len2));
    float d = NdotH * NdotH * (a2 - 1.0) + 1.0;
    float D = a2 / max(3.14159265359 * d * d, 1.0e-30);
    float NdotV = clamp(dot(n, v), 1.0e-4, 1.0);
    vec2 kt = ${fnName}Bound(NdotV, alpha);
    return D / (2.0 * (kt.x * NdotV + kt.y));
}

float ${fnName}Weight(vec3 n, vec3 v, vec3 l, float roughness) {
    float alpha = roughness * roughness;
    float NdotV = clamp(dot(n, v), 1.0e-4, 1.0);
    float NdotL = max(0.0, dot(n, l));
    vec2 kt = ${fnName}Bound(NdotV, alpha);
    return ${fnName}G1(NdotV, alpha) * ${fnName}G1(NdotL, alpha) * (kt.x * NdotV + kt.y) / (2.0 * NdotV);
}
`;
