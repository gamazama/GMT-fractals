
export interface MappingDefinition {
    value: number;
    label: string;
    description?: string;
    // The GLSL code. Available vars: 
    // p (vec3 position), 
    // result (vec4: x=dist, y=trap, z=iter, w=decomp), 
    // n (vec3 normal)
    // trap: the log of this mapping's own `orbit` reading (result.y without one)
    // bearing: the direction of its own `turn` pair, in turns, -0.5 to 0.5
    // g_surface (vec4: the surface being shaded, material_eval.ts surfaceNormal;
    //   x=facing the camera, y=distance to it, z=how open it is, w=noise 0-1)
    glsl: string; 
    /** What `trap` is the log of, where it is not the orbit's closest approach. One log for all mappings,
     *  and one atan (`turn`): the function is compiled at every place a layer is looked up, and a call of
     *  each per mapping cost half a second of cold compile (2026-12-22). */
    orbit?: string;
    /** The two numbers `bearing` is the direction of, atan(y, x) as a vec2(y, x). */
    turn?: string;
}

/** The saved numbers of the mappings other code asks about. */
export const MAPPING = { potential: 8, cavity: 19, noise: 20, surfaceColor: 23 } as const;
export const DEFAULT_MAPPING = 0;
/** The mappings a rotation of the layer changes: they read a direction or an axis. */
export const TURNABLE_MAPPINGS: readonly number[] = [3, 4, 5, 15, 16];

export const MAPPING_MODES: MappingDefinition[] = [
    {
        value: 0.0,
        label: 'Orbit Trap',
        description: 'Colors based on how close the orbit came to the origin or geometric traps.',
        glsl: `v = trap;`
    },
    {
        value: 1.0,
        label: 'Iterations',
        description: 'Smooth gradients based on how long it took to escape. The classic look.',
        glsl: `
            // Standard Iterations
            v = result.z;
            
            // HYBRID FIX: For SDF fractals (Menger, Amazing Box) that don't "escape",
            // the iteration count is constant (1.0). This looks flat.
            // If we hit max iterations (approx 1.0), mix in Orbit Trap (y) to provide texture.
            if (v > 0.99) {
                // Modulate the 1.0 base with the trap value
                v = 0.95 + 0.05 * sin(trap * 10.0);
            }
        `
    },
    {
        value: 2.0,
        label: 'Radial',
        description: 'Distance from the center of the world.',
        glsl: `v = length(p) * 0.2;`
    },
    {
        value: 3.0,
        label: 'Z-Depth',
        description: 'Height map based on Z coordinate. Good for landscapes.',
        glsl: `v = p.z * 0.2;`
    },
    {
        value: 4.0,
        label: 'Angle',
        description: 'Polar angle around the Z axis. Creates spirals.',
        turn: 'p.yx',
        glsl: `v = bearing + 0.5;`
    },
    {
        value: 5.0,
        label: 'Normal',
        description: 'Based on surface slope (Up/Down).',
        glsl: `v = dot(n, vec3(0.0, 1.0, 0.0)) * 0.5 + 0.5;`
    },
    {
        value: 6.0,
        label: 'Decomposition',
        description: 'Analytic angle decomposition. Creates grid/chip patterns.',
        glsl: `
            // Removed aggressive zero-clamping that broke some metric modes
            v = result.w;
        `
    },
    {
        value: 7.0,
        label: 'Raw Iterations',
        description: 'Stepped bands showing exact iteration counts.',
        glsl: `v = floor(result.z * float(uIterations)) / float(uIterations);`
    },
    {
        value: 8.0,
        label: 'Potential (Log-Log)',
        description: 'Electric potential. Creates smooth bands near the set boundary.',
        glsl: `
            // Uses result.y (Trap) as magnitude holder if available
            // Optimized for R > 1.0
            float r = max(result.y, 1.0001); 
            v = log2(log2(r));
        `
    },
    {
        value: 9.0,
        label: "Flow (Angle + Iter)",
        description: 'Combines Decomposition (Angle) and Iterations to create spirals and grids.',
        glsl: `
            // Result.w = Decomposition (Angle 0-1)
            // Result.z = Smoothed Iterations (Count 0-N)
            // Adding them creates a diagonal slope in the mapping space.
            // When wrapped by the gradient, this creates spirals.
            v = result.w + result.z;
        `
    },
    {
        value: 10.0,
        label: 'Orbit X (YZ plane)',
        description: 'Per-component orbit trap: closest approach to the YZ plane (abs x).',
        orbit: 'g_orbitTrap.x',
        glsl: `v = trap;`
    },
    {
        value: 11.0,
        label: 'Orbit Y (XZ plane)',
        description: 'Per-component orbit trap: closest approach to the XZ plane (abs y).',
        orbit: 'g_orbitTrap.y',
        glsl: `v = trap;`
    },
    {
        value: 12.0,
        label: 'Orbit Z (XY plane)',
        description: 'Per-component orbit trap: closest approach to the XY plane (abs z).',
        orbit: 'g_orbitTrap.z',
        glsl: `v = trap;`
    },
    {
        value: 13.0,
        label: 'Orbit W (Origin)',
        description: 'Per-component orbit trap: closest squared distance to the origin.',
        orbit: 'g_orbitTrap.w',
        glsl: `v = trap;`
    },
    {
        value: 14.0,
        label: 'Geometric Orbit Trap',
        description: 'Closest approach to a geometric shape (Point, Sphere, Cross, or Plane) — set shape in the Geometric Orbit Trap section.',
        // Reads the side-channel `g_geomTrapFinal` written by map() at the
        // ray-hit point. mapDist() (normals / shadows / AO) overwrites
        // g_geomTrap with its own accumulation but never touches the Final
        // variable, so the uColorIter cap survives all the post-map work.
        orbit: 'g_geomTrapFinal',
        glsl: `v = trap;`
    },
    {
        value: 15.0,
        label: 'Height (Y)',
        description: 'How high up the point is. Rotation makes it any direction.',
        glsl: `v = p.y * 0.2;`
    },
    {
        value: 16.0,
        label: 'Normal Direction',
        description: 'Which way round the surface faces, as a compass bearing.',
        turn: 'n.zx',
        glsl: `v = bearing + 0.5;`
    },
    {
        value: 17.0,
        label: 'Facing',
        description: 'Where the surface faces the camera (1) and where it turns away (0).',
        glsl: `v = g_surface.x;`
    },
    {
        value: 18.0,
        label: 'Camera Distance',
        description: 'How far the point is from the camera.',
        glsl: `v = g_surface.y;`
    },
    {
        value: 19.0,
        label: 'Cavity',
        description: 'Crevices (0) against open surface (1): dirt, wear and polish.',
        glsl: `v = g_surface.z;`
    },
    {
        value: 20.0,
        label: 'Noise',
        description: 'The Noise section\'s pattern, at its Scale and Turbulence.',
        glsl: `v = g_surface.w;`
    },
    {
        value: 21.0,
        label: 'Orbit Angle',
        description: 'The balance of the closest approaches to two planes. Swirls inside the bands of Orbit X and Y.',
        turn: 'g_orbitTrap.yx',
        glsl: `v = bearing * 4.0;`
    },
    {
        value: 22.0,
        label: 'Nearest Plane',
        description: 'Which of the three planes the orbit came closest to: three flat areas.',
        glsl: `v = g_orbitTrap.x <= min(g_orbitTrap.y, g_orbitTrap.z) ? 0.16667 : g_orbitTrap.y <= g_orbitTrap.z ? 0.5 : 0.83333;`
    }
];

/** For the Gradient Maps only: the colour the layers have given the surface so far. */
export const SURFACE_COLOR_MAPPING = {
    value: MAPPING.surfaceColor,
    label: 'Surface Color',
    description: 'How bright the surface colour is, an image on Layer 1 included.',
};

/** The value of `key` for the mapping in use (int m), as a chain of ?:. */
const pick = (key: 'orbit' | 'turn', otherwise: string): string =>
    MAPPING_MODES.filter((mode) => mode[key]).map((mode) => `m == ${mode.value} ? ${mode[key]} : `).join('') + otherwise;

export const generateMappingShader = () => {
    let code = `
    // Legacy scale factor (-0.2) kept for save file / preset compatibility.
    // Arbitrary but baked into existing uColorScale values.
    float logTrap(float t) { return log(max(1.0e-5, t)) * -0.2; }

    float getMappingValue(float mode, vec3 p, vec4 result, vec3 n, float repeatScale) {
        float v = 0.0;
        int m = int(mode + 0.1);
        float trap = logTrap(${pick('orbit', 'result.y')});
        vec2 turn = ${pick('turn', 'vec2(0.0, 1.0)')};
        float bearing = atan(turn.x, turn.y) * 0.15915;

        // Mode Selection (switch for jump-table codegen).
        // Bench (2026-05-02) confirmed an if-chain fast-path for common modes
        // (0/1/2/3/7) was neutral — fxc already produces efficient dispatch.
        switch(m) {
    `;

    MAPPING_MODES.forEach((mode) => {
        code += `
        case ${Math.round(mode.value)}: { // ${mode.label}
            ${mode.glsl}
        } break;`;
    });

    code += `
        default: // Fallback
            v = result.z;
            break;
        }

        // Safety Clamp
        if (v < -1.0e10 || v > 1.0e10) return 0.0;
        return v;
    }
    `;

    return code;
};
