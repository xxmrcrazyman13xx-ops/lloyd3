import * as THREE from 'three';

/**
 * Creates a layered organic GLSL fireplace flame shader material with turbulent noise,
 * white-hot inner core, rich amber mid-flame, and soft fading ember tips.
 */
export function createFlameShaderMaterial(seedOffset = 0): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSeed: { value: seedOffset },
      uIntensity: { value: 0.92 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uTime;
      uniform float uSeed;
      void main() {
        vUv = uv;
        vec3 p = position;
        float sway = sin(uTime * 5.2 + uSeed + uv.y * 4.5) * 0.055 * uv.y * uv.y;
        float flutter = sin(uTime * 11.4 + uSeed * 1.7 + uv.y * 9.0) * 0.022 * uv.y;
        p.x += sway + flutter;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uTime;
      uniform float uSeed;
      uniform float uIntensity;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        vec2 uv = vUv;
        float cx = (uv.x - 0.5) * 2.0;

        // Rising multi-octave turbulence
        float n1 = noise(vec2(uv.x * 3.8 + uSeed, uv.y * 4.5 - uTime * 3.4));
        float n2 = noise(vec2(uv.x * 7.6 - uSeed * 0.5, uv.y * 9.0 - uTime * 6.2));
        float turb = (n1 * 0.65 + n2 * 0.35) - 0.48;

        // Sculpted teardrop flame silhouette
        float width = mix(0.76, 0.08, pow(uv.y, 0.85));
        float dist = abs(cx + turb * 0.48 * uv.y) / max(width, 0.05);
        float mask = 1.0 - smoothstep(0.45, 1.0, dist);
        mask *= smoothstep(0.0, 0.14, uv.y) * (1.0 - smoothstep(0.68, 1.0, uv.y));

        // Temperature color ramp: crimson tips -> rich orange -> golden amber -> white-hot base core
        vec3 deepRed = vec3(0.85, 0.16, 0.02);
        vec3 orange = vec3(1.0, 0.42, 0.06);
        vec3 gold = vec3(1.0, 0.78, 0.25);
        vec3 hotCore = vec3(1.0, 0.96, 0.76);

        float core = (1.0 - smoothstep(0.0, 0.65, dist)) * (1.0 - smoothstep(0.05, 0.62, uv.y));
        vec3 col = mix(deepRed, orange, smoothstep(0.95, 0.35, uv.y));
        col = mix(col, gold, smoothstep(0.65, 0.18, uv.y) * (1.0 - dist * 0.5));
        col = mix(col, hotCore, core * 0.92);

        float alpha = mask * 0.92;
        if (alpha < 0.02) discard;

        gl_FragColor = vec4(col * uIntensity, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: true,
  });
}

/**
 * Soft atmospheric glow halo shader rendered around the outdoor cratered moon.
 */
export function createMoonHaloShaderMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color('#b8d4ff') },
      uCoreColor: { value: new THREE.Color('#eef5ff') },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform vec3 uColor;
      uniform vec3 uCoreColor;
      void main() {
        float d = length((vUv - 0.5) * 2.0);
        // Keep the center transparent/subtle so craters never wash out; concentrate glow around the limb
        float limb = exp(-pow((d - 0.36) * 4.5, 2.0)) * 0.26;
        float outer = exp(-d * 3.1) * 0.16;
        float fade = smoothstep(1.0, 0.32, d);
        float alpha = (limb + outer) * fade;
        vec3 col = mix(uColor, uCoreColor, smoothstep(0.62, 0.28, d));
        gl_FragColor = vec4(col * 0.82, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: true,
  });
}
