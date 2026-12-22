
import * as THREE from 'three';
import { FeatureDefinition } from '../../engine/FeatureSystem';
import { getAOGLSL } from './shader';

export interface AOState {
    aoIntensity: number;
    aoSpread: number;
    aoSamples: number;
    aoMaxSamples: number;
    aoStochasticCp: boolean;
    aoMode: boolean;
    aoEnabled: boolean;
    aoColor: THREE.Color;
    /** AO on lights, reflections and Self-illumination too, not only the environment's light. */
    aoAllLight: boolean;
}

export const AOFeature: FeatureDefinition = {
    id: 'ao',
    shortId: 'ao',
    name: 'Ambient Occlusion',
    category: 'Lighting',
    engineConfig: {
        toggleParam: 'aoEnabled',
        mode: 'compile',
        label: 'Ambient Occlusion',
        groupFilter: 'engine_settings'
    },
    groups: {
        shading: {
            label: 'Ambient Occlusion',
            description: 'Darkens crevices where surfaces close in on themselves.',
            helpId: 'mat.ao',
        },
    },
    params: {
        // --- SHADING PARAMETERS (Runtime, in Shading Panel) ---
        aoIntensity: {
            type: 'float', default: 0.2, label: 'Ambient Occlusion', shortId: 'ai', uniform: 'uAOIntensity',
            min: 0.0, max: 1.5, step: 0.001, group: 'shading',
            condition: { param: 'aoEnabled', bool: true }
        },
        aoSpread: {
            type: 'float', default: 0.5, label: 'Spread', shortId: 'as', uniform: 'uAOSpread',
            min: 0.0003, max: 1.5, step: 0.01, group: 'shading', scale: 'log',
            parentId: 'aoIntensity',
            condition: [{ param: 'aoEnabled', bool: true }, { param: 'aoIntensity', gt: 0.0 }]
        },
        aoSamples: {
            type: 'int', default: 5, label: 'Samples', shortId: 'ap',
            min: 2, max: 32, step: 1, 
            group: 'shading',
            uniform: 'uAOSamples', 
            ui: 'numeric',
            parentId: 'aoIntensity',
            description: "Iterations per pixel. Runtime controlled.",
            condition: [{ param: 'aoEnabled', bool: true }, { param: 'aoIntensity', gt: 0.0 }]
        },
        aoMode: {
            type: 'boolean', default: true, label: 'Stochastic Mode', shortId: 'am', uniform: 'uAOMode',
            group: 'shading',
            parentId: 'aoIntensity',
            condition: [
                { param: 'aoEnabled', bool: true },
                { param: 'aoIntensity', gt: 0.0 },
                { param: 'aoStochasticCp', bool: true }
            ],
            description: "Switches between Fixed and Stochastic sampling at runtime."
        },
        aoColor: {
            type: 'color', default: new THREE.Color(0, 0, 0), label: 'AO Tint', shortId: 'ac', uniform: 'uAOColor',
            group: 'shading', parentId: 'aoIntensity',
            condition: [{ param: 'aoEnabled', bool: true }, { param: 'aoIntensity', gt: 0.0 }],
            description: "Black = classic darkening. Custom color = tinted occlusion in shadowed areas."
        },

        // AO as it was until 2026-12-19: on the whole pixel, lights, reflections, Rim and Self-illumination
        // included, and with its old reading (shader.ts, freeCos). Migration v11 (app-gmt/migrations.ts)
        // turns it on for a scene made in Direct before then, so the scene keeps its look.
        aoAllLight: {
            type: 'boolean', default: false, label: 'Darken All Light', shortId: 'al', uniform: 'uAOAllLight',
            group: 'shading', parentId: 'aoIntensity',
            condition: [{ param: 'aoEnabled', bool: true }, { param: 'aoIntensity', gt: 0.0 }],
            description: 'Also darkens your lights, reflections and Self-illumination, as GMT always did. Off: only the Environment\'s light.',
        },

        // --- ENGINE PARAMETERS (Engine Panel) ---
        aoMaxSamples: {
             type: 'int', default: 32, label: 'Max Samples (Hard Cap)', shortId: 'amx',
             min: 16, max: 256, step: 16,
             group: 'engine_settings',
             ui: 'numeric',
             description: "Compile-time limit. Increasing this allows higher runtime samples but compiles slower.",
             onUpdate: 'compile',
             noAccumReset: true,
             condition: [{ param: 'aoEnabled', bool: true }]
        },
        aoStochasticCp: {
            type: 'boolean', default: true, label: 'Load Stochastic Sampling', shortId: 'sc', 
            group: 'engine_settings',
            ui: 'checkbox', 
            description: "Compiles High-Quality noise logic into the shader.",
            onUpdate: 'compile', 
            noAccumReset: true
        },
        
        // Master Switch (Kernel)
        aoEnabled: {
            type: 'boolean', default: true, label: 'Enable AO', shortId: 'ae', group: 'main',
            hidden: true, noAccumReset: true,
            onUpdate: 'compile',
            estCompileMs: 200
        }
    },
    inject: (builder, config, variant) => {
        // OPTIMIZATION: Only inject AO code for Main render
        // Physics/Histogram do not need AO
        if (variant !== 'Main') {
            builder.addPostDEFunction(`float GetAO(vec3 p, vec3 n, float seed) { return 1.0; }`);
            return;
        }

        const state = config.ao as AOState;
        
        // CONDITIONAL COMPILATION:
        const enabled = state?.aoEnabled !== false;
        
        // Pass the 'enabled' flag to the shader generator. 
        // If false, it returns a stub: float GetAO(...) { return 1.0; }
        const stochastic = state?.aoStochasticCp !== false;
        const maxSamples = state?.aoMaxSamples || 32;
        
        builder.addPostDEFunction(getAOGLSL(enabled, stochastic, maxSamples));
    }
};
