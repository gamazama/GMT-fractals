/**
 * ONE CALL SITE IN AN OPAQUE LOOP: how the path tracer keeps its cold compile down.
 *
 * The cost (measured 2026-12-18 on ANGLE D3D11 -> fxc, the boot scene; the numbers are in
 * docs/policy/shader-compile-optimization.md, Session 6): fxc inlines every function call, and it
 * does NOT unroll the path tracer's loops (the DXBC keeps them; a `[loop]` attribute changes
 * nothing). But code INSIDE the bounce loop costs fxc about 2.5x the same code outside it, and
 * 5-14x what the same block costs in Direct mode, where most code sits outside any loop. So in the
 * path tracer the unit of compile cost is one inline inside the bounce loop: a function called four
 * times there is compiled four times, at about a second per inline for the bigger bodies.
 *
 * The pattern: route the repeated calls through ONE call site, inside a small loop whose trip
 * count fxc cannot fold, `for (int k = 0; k < 4 + uOpaqueZero; k++)`, picking each call's
 * arguments by k. fxc compiles the body once. A literal bound (`k < 4`) does NOT do it: fxc folds
 * the count and unrolls the loop back into four inlines. Each call keeps the arguments and the
 * order it had, so the output is unchanged. Calls that never run in the same pass (a miss ray's
 * environment light and the env-NEE sample's) need no loop: each path sets the arguments and the
 * call is made once where the paths join. Two reads of one value on different branches (a miss
 * ray's fog radiance) are read once before the branches and shared. Two marches in one pass
 * (a light's shadow ray and the env-NEE ray) share one march loop: one ray's steps, then the
 * other's.
 *
 * uOpaqueZero is an int uniform that is ALWAYS 0. Its backing is created at 0 (OPAQUE_ZERO_UNIFORM,
 * in the lighting feature's extraUniforms) and nothing ever writes it; path-tracing programs declare
 * it (the lighting feature's inject). Its only job is to be a number the compiler cannot see. Do not
 * replace it with 0, a #define or a const, and do not "simplify" a loop that uses it back into
 * straight-line calls: either brings back one inline per call, seconds of cold compile per site.
 *
 * Runtime: a loop of four costs a counter and a few selects, and drawing all of a bounce's random
 * numbers up front draws some it does not read; both at the noise floor of PT ms/spp. The shared
 * march is FASTER (-12% ms/spp at the boot scene): a lane done with one ray starts the next
 * instead of idling while its neighbours finish.
 *
 * Sites (grep uOpaqueZero; each @sees the ADR): the Layer 3 noise value and bump taps
 * (material_eval.ts getSurfaceMaterial); the tetrahedron normal's four taps (material_eval.ts
 * GetNormal); a bounce's QMC samples (pathtracer.ts); a bounce's environment-light read
 * (pathtracer.ts, envLRead); a miss ray's fog radiance (pathtracer.ts, read once for
 * ShaderBuilder.buildMissHandler's sampleMissOver); NEE's visibility marches (pathtracer.ts
 * neeVisibility).
 *
 * PINNED UNIFORMS (pinUniformsGLSL, below) are the same zero put to another use: registers. fxc moves every
 * sum that depends on uniforms alone (`uSpecular * 0.04`, `uColorMode + 0.1`, `uFogDensity > 0.001`) out of
 * the bounce loop and keeps its result in a register for the whole path: 166 values in the boot scene, and
 * the program then took all 255 registers NVIDIA's hardware has. So a path-tracing program reads each
 * scalar and vector uniform as `(uX + g_zero)`, with g_zero set to 0 afresh, where the compiler cannot see
 * it, at each stage of a bounce (pathtracer.ts, grep PT_FRESH_ZERO): the sum is worked out where it is read
 * and its register is free again. @see docs/adr/0159-path-tracing-programs-pin-their-uniforms.md
 *
 * One use is not a loop: the cone extent of a light of Size 0 (pathtracer.ts neeLightSetup) starts at
 * float(uOpaqueZero), for frame time and not compile time. @see docs/adr/0154
 * @see docs/adr/0149-one-call-site-in-an-opaque-loop.md
 */
import type { UniformDefinition } from '../../../engine/UniformSchema';

export const OPAQUE_ZERO = 'uOpaqueZero';

/** The pinned reads of every scalar and vector uniform declared in `declarations` (GLSL text; arrays,
 *  matrices, bools and samplers are left alone), to follow them in a path-tracing program. A macro does not
 *  expand inside itself, so `uX` in its own body is the uniform. */
export const pinUniformsGLSL = (declarations: string): string => {
    const pins: string[] = [];
    for (const m of declarations.matchAll(/^\s*uniform\s+(?:(?:lowp|mediump|highp)\s+)?(float|int|vec[234])\s+(\w+)\s*;/gm)) {
        if (m[2] !== OPAQUE_ZERO) pins.push(`#define ${m[2]} (${m[2]} + ${m[1] === 'int' ? 'g_zeroI' : 'g_zero'})`);
    }
    return `
// PINNED UNIFORMS (chunks/opaque_loop.ts): + 0, set where the compiler cannot see it is 0.
float g_zero = 0.0;
int g_zeroI = 0;
// A new 0 for the code that follows; k: any number that sets this place apart from the others.
#define PT_FRESH_ZERO(k) g_zeroI = (k) * ${OPAQUE_ZERO}; g_zero = float(g_zeroI)
${[...new Set(pins)].join('\n')}
`;
};

/** The backing: 0, written by nobody. backingOnly, so only programs that use it declare it. */
export const OPAQUE_ZERO_UNIFORM: UniformDefinition = { name: OPAQUE_ZERO, type: 'int', default: 0, backingOnly: true };
