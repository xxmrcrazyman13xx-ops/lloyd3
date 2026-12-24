import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { GiftConfig } from '../shared/giftConfig';
import { getRoomTextures } from './textures';
import { SCRATCH_COLOR_A, SCRATCH_DUMMY, clampDelta } from './animationUtils';

interface HolidayTree3DProps {
  config: GiftConfig;
  anisotropy?: number;
  onClickTree?: () => void;
}

/**
 * Realistic layered branching conifer holiday tree:
 * - Tapered bark trunk + dark inner shadow core for real depth between boughs
 * - ~420 instanced alpha-cutout pine needle branch clusters fanned across 14 whorls
 * - Helical dark-green insulated light wire
 * - Subtle warm filament fairy bulbs + multi-part glass baubles with brass hanger caps
 * - Clickable to inspect closely and click again to return to the table!
 */
export function HolidayTree3D({ config, anisotropy = 4, onClickTree }: HolidayTree3DProps) {
  const { gl } = useThree();
  const maxAniso = Math.min(gl.capabilities.getMaxAnisotropy(), anisotropy);
  const textures = useMemo(() => getRoomTextures(maxAniso), [maxAniso]);
  const [hovered, setHovered] = useState(false);

  useEffect(() => {
    if (hovered) document.body.style.cursor = 'pointer';
    return () => {
      if (hovered) document.body.style.cursor = 'auto';
    };
  }, [hovered]);

  const boughsRef = useRef<THREE.InstancedMesh>(null);
  const ornamentsRef = useRef<THREE.InstancedMesh>(null);
  const ornamentCapsRef = useRef<THREE.InstancedMesh>(null);
  const lightsRef = useRef<THREE.InstancedMesh>(null);
  const treeGlowA = useRef<THREE.PointLight>(null);
  const treeGlowB = useRef<THREE.PointLight>(null);

  const boughCount = 420;
  const ornamentCount = 54;
  const lightCount = 86;

  // Deterministic pseudo-random layout
  const seedRand = (seed: number) => {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  // Helical dark insulated wire cord winding around outer boughs
  const wireGeo = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    const turns = 5.4;
    const steps = 160;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const angle = t * Math.PI * 2 * turns;
      const y = 0.56 + t * 2.08;
      const baseR = 1.04 * (1 - t * 0.85) + 0.05;
      const sag = Math.sin(angle * 4.5) * 0.03;
      pts.push(new THREE.Vector3(Math.cos(angle) * baseR, y + sag, Math.sin(angle) * baseR));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 150, 0.008, 5, false);
  }, []);

  // Bethlehem star topper geometry
  const starGeo = useMemo(() => {
    const shape = new THREE.Shape();
    const spikes = 5;
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? 0.21 : 0.088;
      const a = (i * Math.PI) / spikes + Math.PI / 2;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    shape.closePath();
    const g = new THREE.ExtrudeGeometry(shape, {
      depth: 0.04,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.014,
      bevelSegments: 2,
    });
    g.center();
    return g;
  }, []);

  // Precomputed bulb coordinates positioned right along the helical wire
  const lightPositions = useMemo(() => {
    const pts: Array<[number, number, number]> = [];
    const turns = 5.4;
    for (let i = 0; i < lightCount; i++) {
      const t = i / (lightCount - 1);
      const angle = t * Math.PI * 2 * turns;
      const y = 0.56 + t * 2.08;
      const baseR = 1.05 * (1 - t * 0.85) + 0.06;
      const sag = Math.sin(angle * 4.5) * 0.03;
      pts.push([Math.cos(angle) * baseR, y + sag - 0.012, Math.sin(angle) * baseR]);
    }
    return pts;
  }, []);

  // Realistic glass mini-bulb material with restrained subtle warmth (no neon glare)
  const fairyFilamentMat = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.18,
      metalness: 0.08,
      toneMapped: true,
    });
    const uniform = { value: 0.65 };
    mat.userData.uEmissiveGain = uniform;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uEmissiveGain = uniform;
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform float uEmissiveGain;`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
           totalEmissiveRadiance += diffuseColor.rgb * uEmissiveGain;`,
        );
    };
    mat.customProgramCacheKey = () => 'tree-filament-bulb-v4';
    return mat;
  }, []);

  // Populate layered pine needle branch cluster cards around 14 tapered conifer whorls
  useEffect(() => {
    const mesh = boughsRef.current;
    if (!mesh) return;
    const rand = seedRand(2026);
    const baseColor = new THREE.Color(config.treeFoliageColor);

    const whorls = 14;
    let idx = 0;
    for (let w = 0; w < whorls; w++) {
      const wt = w / (whorls - 1);
      const y = 0.52 + wt * 2.18;
      const maxR = 1.08 * (1 - wt * 0.84) + 0.08;
      const countInWhorl = Math.max(10, Math.round(boughCount / whorls * (1.55 - wt * 1.15)));

      for (let k = 0; k < countInWhorl && idx < boughCount; k++, idx++) {
        const angle = (k / countInWhorl) * Math.PI * 2 + w * 0.57 + (rand() - 0.5) * 0.28;
        const r = maxR * (0.48 + rand() * 0.52);
        const cardScale = (0.58 - wt * 0.34) * (0.85 + rand() * 0.36);

        SCRATCH_DUMMY.position.set(
          Math.cos(angle) * r,
          y + (rand() - 0.5) * 0.14,
          Math.sin(angle) * r,
        );
        // Fan outward with realistic downward pine droop & gentle roll jitter
        SCRATCH_DUMMY.rotation.set(
          -0.95 - (1 - wt) * 0.34 + (rand() - 0.5) * 0.25,
          -angle + Math.PI / 2,
          (rand() - 0.5) * 0.38,
        );
        SCRATCH_DUMMY.scale.set(cardScale * 1.18, cardScale * 1.12, cardScale);
        SCRATCH_DUMMY.updateMatrix();
        mesh.setMatrixAt(idx, SCRATCH_DUMMY.matrix);

        // Rich tonal depth: darker inside near trunk, brighter frosted green on outer tips
        const tipShade = 0.62 + (r / maxR) * 0.45 + wt * 0.12 + (rand() - 0.5) * 0.12;
        SCRATCH_COLOR_A.copy(baseColor).multiplyScalar(tipShade);
        mesh.setColorAt(idx, SCRATCH_COLOR_A);
      }
    }

    // Fill any remaining instances near upper crown
    while (idx < boughCount) {
      const a = rand() * Math.PI * 2;
      const y = 2.4 + rand() * 0.36;
      const r = 0.08 + rand() * 0.16;
      SCRATCH_DUMMY.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
      SCRATCH_DUMMY.rotation.set(-0.65, -a + Math.PI / 2, (rand() - 0.5) * 0.25);
      SCRATCH_DUMMY.scale.setScalar(0.24 + rand() * 0.12);
      SCRATCH_DUMMY.updateMatrix();
      mesh.setMatrixAt(idx, SCRATCH_DUMMY.matrix);
      SCRATCH_COLOR_A.copy(baseColor).multiplyScalar(1.08 + rand() * 0.15);
      mesh.setColorAt(idx, SCRATCH_COLOR_A);
      idx++;
    }

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [config.treeFoliageColor]);

  // Populate multi-part glossy glass baubles + brushed brass hanger caps
  useEffect(() => {
    const baubles = ornamentsRef.current;
    const caps = ornamentCapsRef.current;
    if (!baubles || !caps) return;
    const palette = [
      config.treeOrnamentColorA,
      config.treeOrnamentColorB,
      '#d8b66c',
      '#e2e8f0',
    ];
    for (let i = 0; i < ornamentCount; i++) {
      const t = (i + 0.5) / ornamentCount;
      const angle = i * 2.39996 + 0.3;
      const y = 0.62 + t * 1.92;
      const r = 0.98 * (1 - t * 0.82) + 0.04;
      const s = 0.8 + ((i * 29) % 7) * 0.055;
      const x = Math.cos(angle) * r;
      const z = Math.sin(angle) * r;

      SCRATCH_DUMMY.position.set(x, y, z);
      SCRATCH_DUMMY.scale.setScalar(s);
      SCRATCH_DUMMY.rotation.set(0, angle, 0);
      SCRATCH_DUMMY.updateMatrix();
      baubles.setMatrixAt(i, SCRATCH_DUMMY.matrix);
      SCRATCH_COLOR_A.set(palette[i % palette.length]);
      baubles.setColorAt(i, SCRATCH_COLOR_A);

      SCRATCH_DUMMY.position.set(x, y + 0.058 * s, z);
      SCRATCH_DUMMY.scale.setScalar(s);
      SCRATCH_DUMMY.rotation.set(0, angle, 0);
      SCRATCH_DUMMY.updateMatrix();
      caps.setMatrixAt(i, SCRATCH_DUMMY.matrix);
    }
    baubles.instanceMatrix.needsUpdate = true;
    if (baubles.instanceColor) baubles.instanceColor.needsUpdate = true;
    baubles.computeBoundingSphere();
    caps.instanceMatrix.needsUpdate = true;
    caps.computeBoundingSphere();
  }, [config.treeOrnamentColorA, config.treeOrnamentColorB]);

  // Populate steady teardrop filament fairy bulbs (never bubble-scaled!)
  useEffect(() => {
    const mesh = lightsRef.current;
    if (!mesh) return;
    const cA = new THREE.Color(config.treeLightColorA);
    const cB = new THREE.Color(config.treeLightColorB);
    for (let i = 0; i < lightCount; i++) {
      const [x, y, z] = lightPositions[i];
      SCRATCH_DUMMY.position.set(x, y, z);
      SCRATCH_DUMMY.scale.set(1, 1.45, 1); // delicate teardrop mini bulb
      SCRATCH_DUMMY.rotation.set(0.2, i * 0.7, 0);
      SCRATCH_DUMMY.updateMatrix();
      mesh.setMatrixAt(i, SCRATCH_DUMMY.matrix);
      SCRATCH_COLOR_A.copy(i % 2 === 0 ? cA : cB);
      mesh.setColorAt(i, SCRATCH_COLOR_A);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [config.treeLightColorA, config.treeLightColorB, lightPositions]);

  useEffect(() => {
    return () => {
      wireGeo.dispose();
      starGeo.dispose();
      fairyFilamentMat.dispose();
    };
  }, [wireGeo, starGeo, fairyFilamentMat]);

  // Subtle electrical shimmer in intensity only — zero neon wash
  useFrame((state, delta) => {
    void clampDelta(delta);
    const t = state.clock.elapsedTime;
    const gainUniform = fairyFilamentMat.userData.uEmissiveGain as { value: number };
    gainUniform.value = 0.62 + Math.sin(t * 2.1) * 0.08;

    if (treeGlowA.current) {
      treeGlowA.current.intensity = 0.45 + Math.sin(t * 1.9) * 0.05;
    }
    if (treeGlowB.current) {
      treeGlowB.current.intensity = 0.45 + Math.cos(t * 2.1 + 1.0) * 0.05;
    }
  });

  return (
    <group
      position={[2.62, 0, -2.35]}
      name="christmas-tree"
      onClick={(e) => {
        e.stopPropagation();
        onClickTree?.();
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
      }}
      onPointerOut={() => setHovered(false)}
    >
      {/* Woven crimson tree skirt flush on floor */}
      <mesh position={[0, 0.014, 0]} receiveShadow>
        <cylinderGeometry args={[1.18, 1.24, 0.028, 36]} />
        <meshPhysicalMaterial
          color="#7d1f26"
          roughness={0.94}
          sheen={0.45}
          sheenColor="#c95e66"
          bumpMap={textures.rugBump}
          bumpScale={0.008}
        />
      </mesh>
      <mesh position={[0, 0.029, 0]}>
        <torusGeometry args={[1.17, 0.022, 10, 36]} />
        <meshStandardMaterial
          color="#d4a24e"
          metalness={0.84}
          roughnessMap={textures.brushedMetalRoughness}
          roughness={1}
        />
      </mesh>

      {/* Textured wooden trunk */}
      <mesh position={[0, 0.38, 0]} castShadow>
        <cylinderGeometry args={[0.1, 0.16, 0.76, 12]} />
        <meshStandardMaterial color="#3c2618" bumpMap={textures.woodBump} bumpScale={0.02} roughness={0.94} />
      </mesh>

      {/* Recessed dark inner foliage shadow core for deep realistic volume between needle clusters */}
      <mesh position={[0, 1.56, 0]}>
        <coneGeometry args={[0.56, 2.02, 10]} />
        <meshStandardMaterial color="#0c1e16" roughness={0.96} />
      </mesh>

      {/* ~420 Layered Instanced Pine Needle Branch Cluster Cards */}
      <instancedMesh
        ref={boughsRef}
        args={[undefined, undefined, boughCount]}
        castShadow
        receiveShadow
        name="tree-needle-clusters"
      >
        <planeGeometry args={[1.0, 1.0]} />
        <meshStandardMaterial
          color="#ffffff"
          map={textures.pineNeedleColor}
          alphaMap={textures.pineNeedleAlpha}
          alphaTest={0.38}
          roughness={0.82}
          metalness={0.02}
          side={THREE.DoubleSide}
        />
      </instancedMesh>

      {/* Dark insulated helical fairy light wire */}
      <mesh geometry={wireGeo} name="tree-light-wire">
        <meshStandardMaterial color="#102218" roughness={0.78} metalness={0.1} />
      </mesh>

      {/* True filament glowing teardrop fairy bulbs (steady HDR glow, zero bubble scaling) */}
      <instancedMesh
        ref={lightsRef}
        args={[undefined, undefined, lightCount]}
        material={fairyFilamentMat}
        name="tree-filament-lights"
      >
        <sphereGeometry args={[0.022, 8, 8]} />
      </instancedMesh>

      {/* Multi-part glass ornaments + brushed brass hanger caps */}
      <instancedMesh ref={ornamentsRef} args={[undefined, undefined, ornamentCount]} castShadow>
        <sphereGeometry args={[0.056, 16, 16]} />
        <meshPhysicalMaterial
          metalness={0.88}
          roughness={0.14}
          clearcoat={1}
          clearcoatRoughness={0.04}
        />
      </instancedMesh>
      <instancedMesh ref={ornamentCapsRef} args={[undefined, undefined, ornamentCount]}>
        <cylinderGeometry args={[0.014, 0.018, 0.022, 8]} />
        <meshStandardMaterial color="#d4a24e" metalness={0.94} roughness={0.2} />
      </instancedMesh>

      {/* Subtle natural tinted bounce light from tree mini-bulbs */}
      <pointLight
        ref={treeGlowA}
        position={[-0.72, 1.48, 0.85]}
        color={config.treeLightColorA}
        intensity={0.45}
        distance={3.6}
        decay={2}
      />
      <pointLight
        ref={treeGlowB}
        position={[0.68, 1.85, 0.78]}
        color={config.treeLightColorB}
        intensity={0.45}
        distance={3.6}
        decay={2}
      />

      {/* Realistic brushed metallic star topper */}
      <group position={[0, 2.86, 0]}>
        <mesh geometry={starGeo}>
          <meshStandardMaterial
            color={config.treeStarColor}
            emissive={config.treeStarColor}
            emissiveIntensity={0.22}
            metalness={0.88}
            roughness={0.22}
          />
        </mesh>
      </group>

      {/* Grounded contact shadow decal beneath tree skirt */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]} name="contact-shadow-tree">
        <planeGeometry args={[3.2, 3.2]} />
        <meshBasicMaterial
          map={textures.contactShadow}
          transparent
          opacity={0.62}
          depthWrite={false}
          polygonOffset
          polygonOffsetFactor={-1}
          polygonOffsetUnits={-1}
        />
      </mesh>

      {/* Harmonized wrapped gifts tucked beneath the branching boughs */}
      {[
        { p: [-0.62, 0.14, 0.46] as [number, number, number], s: [0.34, 0.28, 0.34] as [number, number, number], c: config.treeOrnamentColorB, r: config.ribbonColor, ry: 0.35 },
        { p: [0.58, 0.11, 0.42] as [number, number, number], s: [0.3, 0.22, 0.26] as [number, number, number], c: '#f0e5d2', r: config.boxColor, ry: -0.45 },
        { p: [-0.14, 0.1, 0.72] as [number, number, number], s: [0.28, 0.2, 0.28] as [number, number, number], c: config.boxColor, r: config.ropeColor, ry: 0.18 },
        { p: [0.28, 0.15, -0.58] as [number, number, number], s: [0.32, 0.3, 0.32] as [number, number, number], c: config.treeOrnamentColorA, r: config.ribbonColor, ry: 0.6 },
      ].map((g, i) => (
        <group key={i} position={g.p} rotation={[0, g.ry, 0]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={g.s} />
            <meshStandardMaterial
              color={g.c}
              bumpMap={textures.paperBump}
              roughnessMap={textures.paperRoughness}
              roughness={1}
            />
          </mesh>
          <mesh>
            <boxGeometry args={[g.s[0] + 0.015, g.s[1] + 0.015, 0.045]} />
            <meshPhysicalMaterial color={g.r} roughness={0.32} metalness={0.28} clearcoat={0.4} sheen={0.4} />
          </mesh>
          <mesh>
            <boxGeometry args={[0.045, g.s[1] + 0.015, g.s[2] + 0.015]} />
            <meshPhysicalMaterial color={g.r} roughness={0.32} metalness={0.28} clearcoat={0.4} sheen={0.4} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
