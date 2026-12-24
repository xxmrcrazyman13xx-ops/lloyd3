import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { clampDelta, stepSpring, type SpringState } from './animationUtils';
import { getRoomTextures } from './textures';

interface Letter3DProps {
  opened: boolean;
  isHovered?: boolean;
}

export function Letter3D({ opened, isHovered = false }: Letter3DProps) {
  const textures = useMemo(() => getRoomTextures(4), []);
  const flapRef = useRef<THREE.Group>(null);
  const sheetRef = useRef<THREE.Mesh>(null);
  const floatRef = useRef<THREE.Group>(null);

  // Critically damped second-order springs for organic parchment flap & lift settle
  const flapSpring = useRef<SpringState>({ value: 0, velocity: 0 });
  const sheetSpring = useRef<SpringState>({ value: 0.015, velocity: 0 });
  const liftSpring = useRef<SpringState>({ value: 0, velocity: 0 });

  useFrame((state, delta) => {
    const dt = clampDelta(delta);
    const t = state.clock.elapsedTime;

    const targetFlapRot = opened ? -2.35 : 0;
    if (flapRef.current) {
      flapRef.current.rotation.x = stepSpring(flapSpring.current, targetFlapRot, 34, 8.2, dt);
    }

    const targetSheetY = opened ? (isHovered ? 0.168 : 0.122) : 0.015;
    if (sheetRef.current) {
      sheetRef.current.position.y = stepSpring(sheetSpring.current, targetSheetY, 38, 9.0, dt);
    }

    if (floatRef.current) {
      const targetLift = isHovered ? 0.045 + Math.sin(t * 3) * 0.008 : 0;
      floatRef.current.position.y = stepSpring(liftSpring.current, targetLift, 68, 12.0, dt);
    }
  });

  return (
    <group ref={floatRef} name="keepsake-letter" rotation={[0, -0.06, 0]}>
      {/* Brushed brass letter holder stand resting flush at local y = 0 */}
      <mesh position={[0, 0.016, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.42, 0.032, 0.11]} />
        <meshStandardMaterial
          color="#b88a3e"
          metalness={0.92}
          roughnessMap={textures.brushedMetalRoughness}
          bumpMap={textures.brushedMetalBump}
          bumpScale={0.004}
          roughness={1}
        />
      </mesh>

      {/* Upright tilted parchment envelope */}
      <group position={[0, 0.15, 0]} rotation={[-0.24, 0, 0]}>
        {/* Envelope back panel */}
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.46, 0.28, 0.022]} />
          <meshStandardMaterial
            color="#f2e6cf"
            bumpMap={textures.paperBump}
            bumpScale={0.004}
            roughnessMap={textures.paperRoughness}
            roughness={1}
          />
        </mesh>

        {/* Cream folded letter sheet sliding out from inside */}
        <mesh ref={sheetRef} position={[0, 0.015, 0.008]} castShadow>
          <boxGeometry args={[0.39, 0.24, 0.008]} />
          <meshStandardMaterial
            color="#fffaf0"
            bumpMap={textures.paperBump}
            bumpScale={0.003}
            emissive={isHovered ? '#ffdfa3' : '#000000'}
            emissiveIntensity={isHovered ? 0.22 : 0}
            roughness={0.84}
          />
        </mesh>

        {/* Envelope front pocket */}
        <mesh position={[0, -0.025, 0.016]} receiveShadow>
          <boxGeometry args={[0.458, 0.225, 0.008]} />
          <meshStandardMaterial
            color="#eadbc0"
            bumpMap={textures.paperBump}
            bumpScale={0.004}
            roughnessMap={textures.paperRoughness}
            roughness={1}
          />
        </mesh>

        {/* Hinged top envelope flap */}
        <group ref={flapRef} position={[0, 0.135, 0.016]}>
          <mesh position={[0, -0.06, 0.004]} rotation={[0, 0, Math.PI / 4]} scale={[1.38, 0.72, 1]}>
            <boxGeometry args={[0.21, 0.21, 0.007]} />
            <meshStandardMaterial
              color="#e6d4b3"
              bumpMap={textures.paperBump}
              bumpScale={0.004}
              roughnessMap={textures.paperRoughness}
              roughness={1}
            />
          </mesh>
          {/* Embossed crimson glossy wax seal */}
          <mesh position={[0, -0.105, 0.013]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.04, 0.044, 0.014, 20]} />
            <meshPhysicalMaterial
              color="#8f1c26"
              roughness={0.32}
              metalness={0.08}
              clearcoat={0.62}
              clearcoatRoughness={0.18}
            />
          </mesh>
          {/* Tiny gold seal star */}
          <mesh position={[0, -0.105, 0.022]}>
            <octahedronGeometry args={[0.016, 0]} />
            <meshStandardMaterial
              color="#e3b659"
              metalness={0.94}
              roughness={0.16}
            />
          </mesh>
        </group>
      </group>
    </group>
  );
}
