
import { FractalDefinition } from '../types';
import type { Capability } from '../types/capabilities';

export const Mandelbulb: FractalDefinition = {
    id: 'Mandelbulb',
    name: 'Mandelbulb',
    shortDescription: 'The classic 3D extension of the Mandelbrot set. Features organic, broccoli-like recursive structures.',
    description: 'The classic 3D extension of the Mandelbrot set. Features standard Power controls plus the "Radiolaria" mutation for skeletal/hollow effects.',
    juliaType: 'julia',
    
    shader: {
        function: `
        void formula_Mandelbulb(inout vec4 z, inout float dr, inout float trap, vec4 c) {
            vec3 z3 = z.xyz;
            float r = length(z3);

            // Standard derivative — reuse pow(r, power-1) for both dr and zr
            float power = uParamA;
            float rp1 = pow(r, power - 1.0);
            dr = rp1 * power * dr + 1.0;

            // Spherical exponentiation. Fast-math substitutes (Lagae acosFast +
            // Padé atan2Fast) were tried 2026-05-02: NEUTRAL on this stack
            // (ANGLE/D3D11 already lowers hardware acos/atan2 efficiently)
            // and incurred MAE drift of 0.03 vs reference. Keep the hardware
            // calls — the polynomials only help on stacks where the hardware
            // intrinsic is genuinely slow.
            float theta = acos(clamp(z3.z / r, -1.0, 1.0));
            float phi = atan(z3.y, z3.x);

            // Apply Power & Phase Shifts
            theta = theta * power + uVec2A.x;
            phi = phi * power + uVec2A.y;

            float zr = rp1 * r;
            // Cache trig terms — sin(theta) was computed twice. Audit T1#3.
            float st = sin(theta);
            float ct = cos(theta);
            float sp = sin(phi);
            float cp = cos(phi);
            z3 = zr * vec3(st * cp, sp * st, ct);

            // Optional Z-Twist (Param D). Tried wrapping this body in
            // a user function (mandelbulb_zTwist) to test whether fxc would
            // dispatch the call dynamically (skipping sin/cos when paramD=0)
            // instead of predicating the inline body. Result was NEUTRAL —
            // fxc auto-inlines short user functions and predicates the result
            // identically. See BENCH_SHADER_HANDOFF.md "What didn't work".
            if (abs(uParamD) > 0.001) {
                float twist = z3.z * uParamD;
                float s = sin(twist);
                float c_ = cos(twist);
                z3.xy = mat2(c_, -s, s, c_) * z3.xy;
            }

            z3 += c.xyz;
            
            // --- RADIOLARIA MUTATION (Tom Beddard) ---
            // Applied AFTER iteration to affect the triplex structure, not the world bounding box.
            // vec2B.x = toggle (on/off), vec2B.y = limit value
            if (uVec2B.x > 0.5) {
                z3.y = min(z3.y, uVec2B.y);
            }
            
            z.xyz = z3;
            trap = min(trap, length(z3));
        }`,
        loopBody: `formula_Mandelbulb(z, dr, trap, c);`,
        capabilities: new Set(['shape:per-iteration', 'iter:c-constant', 'render:writes-trap', 'render:writes-iter'] satisfies Capability[]),
    },

    parameters: [
        { label: 'Power', id: 'paramA', min: 2.0, max: 16.0, step: 0.001, default: 8.0 },
        { label: 'Phase (θ, φ)', id: 'vec2A', type: 'vec2', min: -6.28, max: 6.28, step: 0.1, default: { x: 0.0, y: 0.0 }, scale: 'pi' },
        { label: 'Z Twist', id: 'paramD', min: -2.0, max: 2.0, step: 0.01, default: 0.0 },
        { label: 'Radiolaria', id: 'vec2B', type: 'vec2', min: -2.0, max: 2.0, step: 0.01, default: { x: 0, y: 0.5 }, mode: 'mixed' },
    ],

    defaultPreset: {
        formula: "Mandelbulb",
        features: {
            coreMath: { iterations: 16, paramA: 8, paramD: 0, vec2A: { x: 0, y: 0 }, vec2B: { x: 0, y: 0.5 } },
            geometry: { hybridMode: false, hybridIter: 0, hybridScale: 2, hybridMinR: 0.5, hybridFixedR: 1, hybridFoldLimit: 1, hybridSkip: 1, hybridSwap: false, juliaMode: false, juliaX: 0, juliaY: 0, juliaZ: 0 },
            coloring: {
                mode: 0, repeats: 2, phase: 0, scale: 18.6916, offset: 0.82243, bias: 1, twist: 0, escape: 1.2,
                mode2: 4, repeats2: 7, phase2: 0, blendMode: 0, blendOpacity: 0, twist2: 0,
                layer3Color: "#ffffff", layer3Scale: 20, layer3Strength: 0, layer3Bump: 0, layer3Turbulence: 0,
                gradient: { stops: [
                    { id: "1", position: 0, color: "#3A2216", bias: 0.5, interpolation: "linear" },
                    { id: "2", position: 0.3333, color: "#B5673A", bias: 0.5, interpolation: "linear" },
                    { id: "3", position: 0.6667, color: "#F0D6B2", bias: 0.5, interpolation: "linear" },
                    { id: "4", position: 1, color: "#FFF9EC", bias: 0.5, interpolation: "linear" }
                ], colorSpace: "linear", blendSpace: "oklab" },
                gradient2: { stops: [
                    { id: "1767363622003", position: 0, color: "#FFFFFF", bias: 0.5, interpolation: "linear" },
                    { id: "1", position: 0.5, color: "#000000", bias: 0.5, interpolation: "linear" },
                    { id: "1767363615540", position: 1, color: "#FFFFFF", bias: 0.5, interpolation: "linear" }
                ], colorSpace: "linear" }
            },
            texturing: { active: false, scaleX: 1, scaleY: 1, offset: {x:0,y:0}, mapU: 6, mapV: 1, layer1Data: null },
            atmosphere: {
                fogNear: 0, fogFar: 5, fogColor: "#000000", fogDensity: 0,
                glowIntensity: 0.00, glowSharpness: 50, glowColor: "#ffffff", glowMode: false
            },
            ao: {
                aoIntensity: 0.28, aoSpread: 0.5, aoMode: false,
                aoEnabled: true, aoSamples: 5, aoStochasticCp: true
            },
            materials: {
                reflection: 0.2, specular: 0.6, roughness: 0.75, diffuse: 1, envIntensity: 0.099, envVisible: 0,
                rim: 0, rimExponent: 3, emission: 0, emissionMode: 0, emissionColor: "#ffffff",
                envMapVisible: false, useEnvMap: true, envSource: 1,
                envGradientStops: [
                    { id: "hor", position: 0, color: "#223344", bias: 0.5, interpolation: "smooth" },
                    { id: "zen", position: 1, color: "#88ccff", bias: 0.5, interpolation: "smooth" }
                ]
            },
            lighting: { specularModel: 1, shadows: true, shadowIntensity: 1, shadowBias: 0.001 },
            quality: { detail: 1, fudgeFactor: 1, pixelThreshold: 0.2, maxSteps: 300, distanceMetric: 0.0, estimator: 0.0 },
            optics: { dofStrength: 0, dofFocus: 2 },
            colorGrading: { saturation: 1, levelsMin: 0, levelsMax: 1, levelsGamma: 1 }
        },
        cameraPos: { x: 0, y: 0, z: 2.157 },
        cameraRot: { x: 0, y: 0, z: 0, w: 1 },
        sceneOffset: { x: 0, y: 0, z: 1, xL: 0, yL: 0, zL: -0.157 },
        targetDistance: 2.157,
        cameraMode: "Orbit",
        lights: [
            { type: 'Point', position: { x: -0.7, y: 0.37, z: 1.4 }, rotation: { x: 0, y: 0, z: 0 }, color: "#ffffff", intensity: 4.41, falloff: 0.22, falloffType: "Quadratic", fixed: false, visible: true, castShadow: true, radius: 0.121, hideSphere: true },
            { type: 'Point', position: { x: 0.6, y: -0.5, z: 1.4 }, rotation: { x: 0, y: 0, z: 0 }, color: "#ff8800", intensity: 0.735, falloff: 0, falloffType: "Quadratic", fixed: false, visible: true, castShadow: true, radius: 0.1199, hideSphere: true },
            { type: 'Point', position: { x: 0, y: -5, z: 2 }, rotation: { x: 0, y: 0, z: 0 }, color: "#0088ff", intensity: 0.367, falloff: 0, falloffType: "Quadratic", fixed: true, visible: true, castShadow: false }
        ]
    }
};
