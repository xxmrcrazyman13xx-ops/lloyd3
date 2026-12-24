import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { clampDelta } from './animationUtils';
import type { QualityPresetConfig } from './constants';

/**
 * Combined subtle film grain (anti-banding dither) and warm soft cinematic vignette pass.
 * Keeps highlights clean while smoothing 8-bit dark wood & shadow gradients.
 */
const FilmGrainVignetteShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uTime: { value: 0 },
    uGrainIntensity: { value: 0.024 },
    uVignetteOffset: { value: 1.05 },
    uVignetteDarkness: { value: 0.38 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uGrainIntensity;
    uniform float uVignetteOffset;
    uniform float uVignetteDarkness;
    varying vec2 vUv;

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    void main() {
      vec4 texel = texture2D(tDiffuse, vUv);
      vec2 centered = (vUv - 0.5) * 2.0;
      float dist = length(centered);
      float vig = smoothstep(uVignetteOffset * 1.45, uVignetteOffset * 0.42, dist);
      vec3 color = texel.rgb * mix(1.0 - uVignetteDarkness, 1.0, vig);

      // Subtle animated luminance dither to suppress 8-bit shadow banding
      float noise = hash12(gl_FragCoord.xy + fract(uTime * 17.3) * 191.7) - 0.5;
      color += noise * uGrainIntensity;

      gl_FragColor = vec4(max(color, 0.0), texel.a);
    }
  `,
};

interface PostFXProps {
  preset: QualityPresetConfig;
  dofEnabled: boolean;
  focusDistance: number;
  exposure: number;
}

export function PostFX({ preset, dofEnabled, focusDistance, exposure }: PostFXProps) {
  const { gl, scene, camera, size } = useThree();
  const composerRef = useRef<EffectComposer | null>(null);
  const grainPassRef = useRef<ShaderPass | null>(null);
  const bokehPassRef = useRef<BokehPass | null>(null);
  const bloomPassRef = useRef<UnrealBloomPass | null>(null);

  const active = preset.enablePostFX;
  const useDof = active && dofEnabled;

  // Build composer pipeline cleanly using HalfFloat HDR buffer for physically accurate selective bloom
  const composerBundle = useMemo(() => {
    if (!active) return null;

    const w = Math.max(1, size.width);
    const h = Math.max(1, size.height);
    const pr = gl.getPixelRatio();

    const target = new THREE.WebGLRenderTarget(
      Math.floor(w * pr),
      Math.floor(h * pr),
      {
        type: THREE.HalfFloatType,
        colorSpace: THREE.LinearSRGBColorSpace,
        samples: preset.antialias && !useDof ? 2 : 0,
      },
    );

    const composer = new EffectComposer(gl, target);
    composer.setPixelRatio(pr);
    composer.setSize(w, h);

    const renderPass = new RenderPass(scene, camera);
    composer.addPass(renderPass);

    let bloomPass: UnrealBloomPass | null = null;
    if (preset.enableBloom) {
      // Very restrained natural film halation only on the brightest highlights — zero neon glow
      bloomPass = new UnrealBloomPass(
        new THREE.Vector2(Math.max(1, Math.floor(w / 2)), Math.max(1, Math.floor(h / 2))),
        0.045,
        0.14,
        1.85,
      );
      composer.addPass(bloomPass);
    }

    let bokehPass: BokehPass | null = null;
    if (useDof) {
      bokehPass = new BokehPass(scene, camera, {
        focus: focusDistance,
        aperture: 0.00028,
        maxblur: 0.0045,
      });
      composer.addPass(bokehPass);
    }

    const grainPass = new ShaderPass(FilmGrainVignetteShader);
    composer.addPass(grainPass);

    const outputPass = new OutputPass();
    composer.addPass(outputPass);

    return { composer, target, renderPass, bloomPass, bokehPass, grainPass, outputPass };
  }, [active, useDof, gl, scene, camera, preset.enableBloom, preset.antialias]);

  useEffect(() => {
    composerRef.current = composerBundle?.composer ?? null;
    grainPassRef.current = composerBundle?.grainPass ?? null;
    bokehPassRef.current = composerBundle?.bokehPass ?? null;
    bloomPassRef.current = composerBundle?.bloomPass ?? null;

    return () => {
      if (!composerBundle) return;
      composerBundle.bloomPass?.dispose();
      composerBundle.bokehPass?.dispose();
      composerBundle.grainPass.dispose();
      composerBundle.outputPass.dispose();
      composerBundle.renderPass.dispose();
      composerBundle.composer.dispose();
      composerBundle.target.dispose();
      composerRef.current = null;
      grainPassRef.current = null;
      bokehPassRef.current = null;
      bloomPassRef.current = null;
    };
  }, [composerBundle]);

  // Keep renderer exposure synchronized smoothly
  useEffect(() => {
    gl.toneMappingExposure = exposure;
  }, [gl, exposure]);

  // Handle responsive viewport & DPR resize without recreating the composer
  useEffect(() => {
    const composer = composerRef.current;
    if (!composer) return;
    const w = Math.max(1, size.width);
    const h = Math.max(1, size.height);
    const pr = gl.getPixelRatio();
    composer.setPixelRatio(pr);
    composer.setSize(w, h);
    if (bloomPassRef.current) {
      bloomPassRef.current.resolution.set(Math.max(1, Math.floor(w / 2)), Math.max(1, Math.floor(h / 2)));
    }
  }, [size.width, size.height, gl, preset.dprCap]);

  // Take over rendering priority (1) only when composer is active
  useFrame((state, delta) => {
    const composer = composerRef.current;
    if (!composer) return;
    const dt = clampDelta(delta);

    if (grainPassRef.current) {
      grainPassRef.current.uniforms.uTime.value =
        (grainPassRef.current.uniforms.uTime.value + dt) % 1000;
    }
    if (bokehPassRef.current) {
      const uniforms = bokehPassRef.current.uniforms as Record<string, { value: number }>;
      if (uniforms.focus) {
        uniforms.focus.value = THREE.MathUtils.damp(uniforms.focus.value, focusDistance, 4, dt);
      }
    }
    void state;
    composer.render();
  }, active ? 1 : 0);

  return null;
}
