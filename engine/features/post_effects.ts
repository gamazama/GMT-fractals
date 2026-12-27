
import * as THREE from 'three';
import { FeatureDefinition } from '../FeatureSystem';

export interface PostEffectsState {
    bloomIntensity: number;
    bloomThreshold: number;
    bloomRadius: number;
    caStrength: number;
    caCenter: THREE.Vector2;
    caRotation: number;
}

export const PostEffectsFeature: FeatureDefinition = {
    id: 'postEffects',
    shortId: 'pe',
    name: 'Post Effects',
    category: 'Post Process',
    params: {
        bloomIntensity: {
            type: 'float',
            default: 0.0,
            label: 'Bloom',
            shortId: 'bi',
            uniform: 'uBloomIntensity',
            min: 0.0, max: 5.0, step: 0.01,
            group: 'bloom',
            noAccumReset: true,
            format: (v) => {
                const n = v as number;
                if (n === 0) return '0.0 (off)';
                return n.toFixed(3);
            }
        },
        bloomThreshold: {
            type: 'float',
            default: 0.25,
            label: 'Threshold',
            shortId: 'bt',
            uniform: 'uBloomThreshold',
            min: 0.0, max: 2.0, step: 0.01,
            group: 'bloom',
            parentId: 'bloomIntensity',
            condition: { gt: 0.0 },
            noAccumReset: true
        },
        bloomRadius: {
            type: 'float',
            default: 7.0,
            label: 'Spread',
            shortId: 'br',
            uniform: 'uBloomRadius',
            min: 0.5, max: 7.0, step: 0.1,
            group: 'bloom',
            parentId: 'bloomIntensity',
            condition: { gt: 0.0 },
            noAccumReset: true
        },
        caStrength: {
            type: 'float',
            default: 0.0,
            label: 'Chromatic Aberration',
            shortId: 'ca',
            uniform: 'uCAStrength',
            min: 0.0, max: 10.0, step: 0.01,
            group: 'lens',
            helpId: 'effect.chromatic',
            noAccumReset: true,
            format: (v) => {
                const n = v as number;
                if (n === 0) return '0.0 (off)';
                return n.toFixed(3);
            }
        },
        // The point the colours split away from: 0 is the middle of the picture, 1 its edge.
        caCenter: {
            type: 'vec2',
            default: new THREE.Vector2(0, 0),
            label: 'Center',
            shortId: 'cc',
            uniform: 'uCACenter',
            min: -2.0, max: 2.0, step: 0.01,
            group: 'lens',
            parentId: 'caStrength',
            condition: { gt: 0.0 },
            helpId: 'effect.chromatic',
            description: 'The point the colors split away from. 0 is the middle of the picture, 1 its edge.',
            noAccumReset: true
        },
        caRotation: {
            type: 'float',
            default: 0.0,
            label: 'Rotation',
            shortId: 'cr',
            uniform: 'uCARotation',
            min: -180.0, max: 180.0, step: 1.0,
            group: 'lens',
            parentId: 'caStrength',
            condition: { gt: 0.0 },
            helpId: 'effect.chromatic',
            description: 'Turns the direction of the split, in degrees. 0 is outward, 90 is around the center, 180 swaps red and blue.',
            noAccumReset: true
        }
    },
    postShader: {
        uniforms: `uniform sampler2D uBloomTexture;`,
        functions: `
            // Barrel distortion — models how real lenses bend light more at edges: the shift, per
            // unit of strength, grows with the cube of the distance from Center, and is the same at
            // the farthest corner wherever Center is. Rotation turns it in pixels, so 90 degrees
            // runs round the center on a picture of any shape.
            vec2 caShift(vec2 coord) {
                vec2 cc = coord - 0.5 - 0.5 * uCACenter;
                vec2 corner = 0.5 + 0.5 * abs(uCACenter);
                float k = 0.5 / dot(corner, corner);
                vec2 shift = cc * dot(cc, cc) * k * sqrt(k);
                float a = radians(uCARotation), c = cos(a), s = sin(a);
                vec2 px = shift * uResolution;
                return vec2(c * px.x - s * px.y, s * px.x + c * px.y) / uResolution;
            }

            // Attempt to approximate visible spectrum as RGB
            // Maps t in [0,1] across the hue spectrum (YACA by Fu-Bama)
            vec3 caSpectrum(float t) {
                vec3 w = abs(t * 4.0 - vec3(1.0, 2.0, 1.0));
                w = clamp(1.5 - w, 0.0, 1.0);
                w.xz += clamp(t * 4.0 - 3.5, 0.0, 1.0);
                w.z = 1.0 - w.z;
                return w;
            }
        `,
        main: `
            // --- Spectral Chromatic Aberration ---
            // Per-wavelength barrel distortion (12 spectral samples)
            if (uCAStrength > 0.0001) {
                const int CA_SAMPLES = 12;
                float caMaxDistort = uCAStrength * 0.15;

                vec2 caDir = caShift(sampleUV);

                vec3 caSum = vec3(0.0);
                vec3 caWSum = vec3(0.0);
                for (int i = 0; i < CA_SAMPLES; i++) {
                    float t = float(i) / float(CA_SAMPLES - 1);
                    vec3 w = caSpectrum(t);
                    caWSum += w;
                    // pictureAt: the host's read of its picture, a few of its smoothing taps at a time
                    caSum += w * pictureAt(sampleUV + caDir * caMaxDistort * (t - 0.5), i * 4, 4).rgb;
                }
                col = caSum / caWSum;
            }

            // --- Multi-Pass Bloom (composited by BloomPass in worker) ---
            if (uBloomIntensity > 0.001) {
                col += texture(uBloomTexture, sampleUV).rgb * uBloomIntensity;
            }
        `
    }
};
