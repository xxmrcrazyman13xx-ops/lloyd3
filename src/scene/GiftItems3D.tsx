import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { GiftItemType } from '../shared/giftConfig';
import { createCustomLabelTexture, getRoomTextures } from './textures';
import { clampDelta, stepSpring, type SpringState } from './animationUtils';

interface GiftItem3DProps {
  type: GiftItemType;
  customLabel: string;
  isSoftwareGl: boolean;
  anisotropy?: number;
  isHovered?: boolean;
}

export function GiftItem3D({
  type,
  customLabel,
  isSoftwareGl,
  anisotropy = 4,
  isHovered = false,
}: GiftItem3DProps) {
  const textures = useMemo(() => getRoomTextures(anisotropy), [anisotropy]);
  const spinRef = useRef<THREE.Group>(null);
  const globeSnowRef = useRef<THREE.Points>(null);
  const hoverSpring = useRef<SpringState>({ value: 1, velocity: 0 });

  // Subtle turntable rotation + smooth hover spring & clamped globe snowfall
  useFrame((state, delta) => {
    const dt = clampDelta(delta);
    const t = state.clock.elapsedTime;
    if (spinRef.current) {
      const targetSpeed = isHovered ? 0.9 : 0.22;
      spinRef.current.rotation.y += targetSpeed * dt;
      spinRef.current.scale.setScalar(
        stepSpring(hoverSpring.current, isHovered ? 1.06 : 1.0, 95, 13, dt),
      );
    }
    if (globeSnowRef.current) {
      const attr = globeSnowRef.current.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < attr.count; i++) {
        let y = attr.getY(i) - dt * 0.055;
        if (y < 0.02) y = 0.26;
        attr.setY(i, y);
      }
      attr.needsUpdate = true;
      globeSnowRef.current.rotation.y = t * 0.25;
    }
  });

  // Procedural custom engraved brass plaque texture
  const labelTexture = useMemo(() => {
    if (type !== 'custom') return null;
    return createCustomLabelTexture(customLabel, anisotropy);
  }, [type, customLabel, anisotropy]);

  useEffect(() => {
    return () => {
      labelTexture?.dispose();
    };
  }, [labelTexture]);

  // Procedural LatheGeometry for ceramic Hot Cocoa mug
  const mugGeo = useMemo(() => {
    const pts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.115, 0.0),
      new THREE.Vector2(0.132, 0.04),
      new THREE.Vector2(0.136, 0.21),
      new THREE.Vector2(0.128, 0.245),
      new THREE.Vector2(0.11, 0.245),
      new THREE.Vector2(0.108, 0.19),
      new THREE.Vector2(0.0, 0.19),
    ];
    return new THREE.LatheGeometry(pts, 28);
  }, []);

  // Faceted 5-point Star Ornament geometry
  const ornamentStarGeo = useMemo(() => {
    const shape = new THREE.Shape();
    const spikes = 5;
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? 0.175 : 0.072;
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
      bevelThickness: 0.022,
      bevelSize: 0.014,
      bevelSegments: 2,
    });
    g.center();
    return g;
  }, []);

  // Snow globe miniature snow specks
  const globeSnowGeo = useMemo(() => {
    const count = 42;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = Math.random() * 0.12;
      const a = Math.random() * Math.PI * 2;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = 0.03 + Math.random() * 0.22;
      pos[i * 3 + 2] = Math.sin(a) * r;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return g;
  }, []);

  useEffect(() => {
    return () => {
      mugGeo.dispose();
      ornamentStarGeo.dispose();
      globeSnowGeo.dispose();
    };
  }, [mugGeo, ornamentStarGeo, globeSnowGeo]);

  return (
    <group name={`keepsake-${type}`}>
      {/* Brushed brass display coaster seated flush at local y = 0 */}
      <mesh position={[0, 0.012, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.25, 0.27, 0.024, 36]} />
        <meshStandardMaterial
          color="#b98a3f"
          metalness={0.92}
          roughnessMap={textures.brushedMetalRoughness}
          bumpMap={textures.brushedMetalBump}
          bumpScale={0.004}
          roughness={1}
        />
      </mesh>
      <mesh position={[0, 0.026, 0]} receiveShadow>
        <cylinderGeometry args={[0.22, 0.22, 0.008, 36]} />
        <meshPhysicalMaterial
          color="#2b1b15"
          roughness={0.9}
          sheen={0.42}
          sheenColor="#6e4b3c"
          bumpMap={textures.matteGrainBump}
          bumpScale={0.004}
        />
      </mesh>

      {/* Item group perched flush on coaster top (y = 0.03) */}
      <group ref={spinRef} position={[0, 0.03, 0]}>
        {type === 'teddy' && (
          <group name="teddy-bear">
            {/* Sitting torso */}
            <mesh position={[0, 0.145, 0]} castShadow receiveShadow>
              <sphereGeometry args={[0.132, 20, 20]} />
              <meshStandardMaterial color="#9b6a43" roughness={0.94} />
            </mesh>
            {/* Cream belly patch */}
            <mesh position={[0, 0.14, 0.095]} scale={[0.78, 0.92, 0.45]}>
              <sphereGeometry args={[0.09, 16, 16]} />
              <meshStandardMaterial color="#d8b994" roughness={0.96} />
            </mesh>
            {/* Head */}
            <mesh position={[0, 0.315, 0.01]} castShadow>
              <sphereGeometry args={[0.115, 22, 22]} />
              <meshStandardMaterial color="#a67248" roughness={0.94} />
            </mesh>
            {/* Ears + inner tan pads */}
            {[-0.088, 0.088].map((ex) => (
              <group key={ex} position={[ex, 0.405, 0.0]}>
                <mesh castShadow>
                  <sphereGeometry args={[0.044, 14, 14]} />
                  <meshStandardMaterial color="#96633c" roughness={0.94} />
                </mesh>
                <mesh position={[0, 0, 0.024]}>
                  <sphereGeometry args={[0.024, 12, 12]} />
                  <meshStandardMaterial color="#d8b994" roughness={0.96} />
                </mesh>
              </group>
            ))}
            {/* Snout */}
            <mesh position={[0, 0.295, 0.102]} scale={[1.1, 0.85, 0.8]}>
              <sphereGeometry args={[0.046, 14, 14]} />
              <meshStandardMaterial color="#dec29d" roughness={0.95} />
            </mesh>
            {/* Glossy button nose */}
            <mesh position={[0, 0.305, 0.139]}>
              <sphereGeometry args={[0.016, 10, 10]} />
              <meshStandardMaterial color="#1c1410" roughness={0.18} metalness={0.2} />
            </mesh>
            {/* Button eyes */}
            {[-0.042, 0.042].map((ex) => (
              <mesh key={ex} position={[ex, 0.335, 0.105]}>
                <sphereGeometry args={[0.014, 10, 10]} />
                <meshStandardMaterial color="#18120e" roughness={0.14} metalness={0.25} />
              </mesh>
            ))}
            {/* Arms */}
            {[-0.145, 0.145].map((ax, i) => (
              <mesh
                key={ax}
                position={[ax, 0.175, 0.035]}
                rotation={[0.45, 0, i === 0 ? 0.55 : -0.55]}
                castShadow
              >
                <capsuleGeometry args={[0.042, 0.095, 8, 12]} />
                <meshStandardMaterial color="#9b6a43" roughness={0.94} />
              </mesh>
            ))}
            {/* Sitting legs with tan paw pads */}
            {[-0.088, 0.088].map((lx) => (
              <group key={lx} position={[lx, 0.055, 0.1]}>
                <mesh rotation={[Math.PI / 2, 0, lx < 0 ? 0.2 : -0.2]} castShadow>
                  <capsuleGeometry args={[0.048, 0.075, 8, 12]} />
                  <meshStandardMaterial color="#9b6a43" roughness={0.94} />
                </mesh>
                <mesh position={[lx < 0 ? -0.01 : 0.01, 0, 0.076]}>
                  <sphereGeometry args={[0.032, 10, 10]} />
                  <meshStandardMaterial color="#d8b994" roughness={0.95} />
                </mesh>
              </group>
            ))}
            {/* Knitted crimson scarf + tail */}
            <mesh position={[0, 0.228, 0.01]} rotation={[Math.PI / 2 + 0.08, 0, 0]}>
              <torusGeometry args={[0.095, 0.028, 10, 24]} />
              <meshStandardMaterial color="#92202a" roughness={0.88} />
            </mesh>
            <mesh position={[0.068, 0.155, 0.115]} rotation={[-0.25, 0.1, -0.22]}>
              <boxGeometry args={[0.042, 0.14, 0.022]} />
              <meshStandardMaterial color="#92202a" roughness={0.88} />
            </mesh>
          </group>
        )}

        {type === 'flower' && (
          <group name="winter-rose-bouquet">
            {/* Fluted kraft wrap cone */}
            <mesh position={[0, 0.16, 0]} castShadow>
              <cylinderGeometry args={[0.145, 0.042, 0.3, 18, 1, false]} />
              <meshStandardMaterial color="#c9a578" roughness={0.9} />
            </mesh>
            {/* Inner cream tissue collar */}
            <mesh position={[0, 0.28, 0]}>
              <cylinderGeometry args={[0.162, 0.125, 0.08, 14]} />
              <meshStandardMaterial color="#f5ecdd" roughness={0.92} />
            </mesh>
            {/* Crimson satin waist ribbon */}
            <mesh position={[0, 0.15, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.092, 0.016, 8, 24]} />
              <meshStandardMaterial color="#8e1f2b" roughness={0.32} metalness={0.18} />
            </mesh>
            {/* Three sculpted layered winter roses */}
            {[
              [0, 0.365, 0.02, '#a81e2c', 0.075],
              [-0.085, 0.34, -0.025, '#c42e3b', 0.065],
              [0.082, 0.345, -0.015, '#e8dcc8', 0.065],
            ].map(([rx, ry, rz, col, rad], idx) => (
              <group key={idx} position={[rx as number, ry as number, rz as number]}>
                <mesh castShadow>
                  <dodecahedronGeometry args={[rad as number, 1]} />
                  <meshStandardMaterial color={col as string} roughness={0.62} />
                </mesh>
                <mesh position={[0, 0.032, 0]}>
                  <sphereGeometry args={[(rad as number) * 0.42, 10, 10]} />
                  <meshStandardMaterial color="#f0c869" roughness={0.45} />
                </mesh>
              </group>
            ))}
            {/* Emerald holly leaves & berries */}
            {[0, 1.3, 2.5, 3.8, 5.0].map((ang, i) => (
              <mesh
                key={i}
                position={[Math.cos(ang) * 0.11, 0.305, Math.sin(ang) * 0.11]}
                rotation={[0.7, ang, 0]}
              >
                <boxGeometry args={[0.095, 0.012, 0.048]} />
                <meshStandardMaterial color="#1f4d35" roughness={0.66} />
              </mesh>
            ))}
          </group>
        )}

        {type === 'gingerbread' && (
          <group name="gingerbread-man" position={[0, 0.02, 0]}>
            {/* Body */}
            <mesh position={[0, 0.18, 0]} castShadow>
              <capsuleGeometry args={[0.078, 0.11, 8, 16]} />
              <meshStandardMaterial color="#a66432" roughness={0.92} />
            </mesh>
            {/* Head */}
            <mesh position={[0, 0.335, 0]} scale={[1, 0.96, 0.56]} castShadow>
              <sphereGeometry args={[0.092, 20, 20]} />
              <meshStandardMaterial color="#a66432" roughness={0.92} />
            </mesh>
            {/* Arms */}
            {[-0.125, 0.125].map((ax, i) => (
              <mesh
                key={ax}
                position={[ax, 0.215, 0]}
                rotation={[0, 0, i === 0 ? 1.1 : -1.1]}
                scale={[1, 1, 0.58]}
                castShadow
              >
                <capsuleGeometry args={[0.036, 0.09, 6, 12]} />
                <meshStandardMaterial color="#a66432" roughness={0.92} />
              </mesh>
            ))}
            {/* Legs */}
            {[-0.056, 0.056].map((lx, i) => (
              <mesh
                key={lx}
                position={[lx, 0.06, 0]}
                rotation={[0, 0, i === 0 ? 0.28 : -0.28]}
                scale={[1, 1, 0.58]}
                castShadow
              >
                <capsuleGeometry args={[0.038, 0.075, 6, 12]} />
                <meshStandardMaterial color="#a66432" roughness={0.92} />
              </mesh>
            ))}
            {/* White icing eyes & bow tie */}
            {[-0.032, 0.032].map((ex) => (
              <mesh key={ex} position={[ex, 0.352, 0.048]}>
                <sphereGeometry args={[0.014, 10, 10]} />
                <meshStandardMaterial color="#fff8ee" roughness={0.35} />
              </mesh>
            ))}
            {/* Icing smile arc */}
            <mesh position={[0, 0.312, 0.05]} rotation={[0, 0, Math.PI]}>
              <torusGeometry args={[0.028, 0.007, 6, 12, Math.PI]} />
              <meshStandardMaterial color="#fff8ee" roughness={0.38} />
            </mesh>
            {/* Gumdrop candy buttons */}
            <mesh position={[0, 0.215, 0.068]}>
              <sphereGeometry args={[0.02, 12, 12]} />
              <meshStandardMaterial color="#b3202a" roughness={0.28} />
            </mesh>
            <mesh position={[0, 0.145, 0.07]}>
              <sphereGeometry args={[0.02, 12, 12]} />
              <meshStandardMaterial color="#1f6343" roughness={0.28} />
            </mesh>
            {/* Icing cuff bands */}
            {[-0.145, 0.145].map((wx) => (
              <mesh key={wx} position={[wx, 0.205, 0.026]}>
                <sphereGeometry args={[0.014, 8, 8]} />
                <meshStandardMaterial color="#fff8ee" roughness={0.36} />
              </mesh>
            ))}
          </group>
        )}

        {type === 'cocoa' && (
          <group name="hot-cocoa-mug">
            {/* Turned ceramic stoneware mug with glossy glaze clearcoat */}
            <mesh geometry={mugGeo} castShadow receiveShadow>
              <meshPhysicalMaterial
                color="#f2e6d5"
                roughness={0.24}
                metalness={0.04}
                clearcoat={0.72}
                clearcoatRoughness={0.12}
              />
            </mesh>
            {/* Crimson festive painted stripe */}
            <mesh position={[0, 0.125, 0]}>
              <cylinderGeometry args={[0.136, 0.135, 0.052, 28, 1, true]} />
              <meshPhysicalMaterial color="#8f242c" roughness={0.26} clearcoat={0.72} clearcoatRoughness={0.12} />
            </mesh>
            {/* Handle */}
            <mesh position={[0.135, 0.13, 0]} rotation={[0, 0, -Math.PI / 2]}>
              <torusGeometry args={[0.068, 0.017, 10, 20, Math.PI]} />
              <meshPhysicalMaterial color="#f2e6d5" roughness={0.24} clearcoat={0.72} clearcoatRoughness={0.12} />
            </mesh>
            {/* Rich glossy hot cocoa liquid */}
            <mesh position={[0, 0.215, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[0.112, 24]} />
              <meshPhysicalMaterial color="#422214" roughness={0.08} metalness={0.05} clearcoat={0.9} clearcoatRoughness={0.06} />
            </mesh>
            {/* Floating puffed mini marshmallows */}
            {[
              [-0.04, 0.228, 0.02, 0.3],
              [0.025, 0.226, 0.038, -0.4],
              [-0.015, 0.229, -0.042, 0.9],
              [0.042, 0.227, -0.012, 0.2],
            ].map(([mx, my, mz, ry], i) => (
              <mesh key={i} position={[mx, my, mz]} rotation={[0.12, ry, 0]}>
                <boxGeometry args={[0.042, 0.034, 0.042]} />
                <meshStandardMaterial color="#fff9ef" roughness={0.9} />
              </mesh>
            ))}
            {/* Diagonal candy cane */}
            <group position={[0.05, 0.24, -0.02]} rotation={[0.15, 0, -0.35]}>
              <mesh position={[0, 0.07, 0]}>
                <cylinderGeometry args={[0.012, 0.012, 0.2, 10]} />
                <meshStandardMaterial color="#fff5f2" roughness={0.25} />
              </mesh>
              <mesh position={[0, 0.09, 0]}>
                <cylinderGeometry args={[0.0126, 0.0126, 0.026, 10]} />
                <meshStandardMaterial color="#b41e28" roughness={0.25} />
              </mesh>
              <mesh position={[0, 0.04, 0]}>
                <cylinderGeometry args={[0.0126, 0.0126, 0.026, 10]} />
                <meshStandardMaterial color="#b41e28" roughness={0.25} />
              </mesh>
              <mesh position={[0.028, 0.165, 0]}>
                <torusGeometry args={[0.028, 0.012, 8, 16, Math.PI]} />
                <meshStandardMaterial color="#b41e28" roughness={0.25} />
              </mesh>
            </group>
          </group>
        )}

        {type === 'snowglobe' && (
          <group name="snow-globe">
            {/* Walnut pedestal base */}
            <mesh position={[0, 0.055, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[0.135, 0.162, 0.11, 32]} />
              <meshPhysicalMaterial
                color="#3c2315"
                bumpMap={textures.walnutBump}
                bumpScale={0.005}
                roughnessMap={textures.walnutRoughness}
                roughness={0.92}
                clearcoat={0.28}
              />
            </mesh>
            <mesh position={[0, 0.105, 0]}>
              <torusGeometry args={[0.135, 0.01, 10, 32]} />
              <meshStandardMaterial color="#d4a24e" metalness={0.94} roughness={0.18} />
            </mesh>
            {/* Inner snow mound */}
            <mesh position={[0, 0.13, 0]}>
              <cylinderGeometry args={[0.125, 0.128, 0.045, 22]} />
              <meshStandardMaterial color="#edf2f7" roughness={0.9} bumpMap={textures.matteGrainBump} bumpScale={0.004} />
            </mesh>
            {/* Miniature snowy pine tree inside */}
            <mesh position={[-0.04, 0.21, -0.02]}>
              <coneGeometry args={[0.048, 0.14, 9]} />
              <meshStandardMaterial color="#1f4c36" roughness={0.85} />
            </mesh>
            {/* Miniature cozy red cabin inside */}
            <mesh position={[0.045, 0.175, 0.01]}>
              <boxGeometry args={[0.068, 0.052, 0.056]} />
              <meshStandardMaterial color="#8f242c" roughness={0.7} />
            </mesh>
            <mesh position={[0.045, 0.215, 0.01]} rotation={[0, Math.PI / 4, 0]}>
              <coneGeometry args={[0.056, 0.04, 4]} />
              <meshStandardMaterial color="#f2f5f9" roughness={0.85} />
            </mesh>
            {/* Swirling snow specks inside dome */}
            <points ref={globeSnowRef} geometry={globeSnowGeo} position={[0, 0.11, 0]}>
              <pointsMaterial color="#ffffff" size={0.016} transparent opacity={0.9} />
            </points>
            {/* Outer optical glass dome (true transmission on High tier, safe fallback transparency otherwise) */}
            <mesh position={[0, 0.235, 0]} renderOrder={3}>
              <sphereGeometry args={[0.165, 32, 28]} />
              <meshPhysicalMaterial
                color="#eef6ff"
                roughness={0.04}
                metalness={0.0}
                transmission={isSoftwareGl ? 0 : 0.92}
                thickness={isSoftwareGl ? 0 : 0.35}
                attenuationColor="#d8ecff"
                attenuationDistance={0.9}
                ior={1.5}
                clearcoat={1}
                clearcoatRoughness={0.03}
                transparent={isSoftwareGl}
                opacity={isSoftwareGl ? 0.28 : 1}
                depthWrite={false}
              />
            </mesh>
          </group>
        )}

        {type === 'star' && (
          <group name="star-ornament">
            {/* Wire display base */}
            <mesh position={[0, 0.075, 0]}>
              <cylinderGeometry args={[0.012, 0.016, 0.15, 10]} />
              <meshStandardMaterial color="#c99b4a" metalness={0.92} roughness={0.22} />
            </mesh>
            {/* Beveled faceted gold star */}
            <mesh position={[0, 0.285, 0]} geometry={ornamentStarGeo} castShadow>
              <meshStandardMaterial
                color="#e9c164"
                metalness={0.92}
                roughness={0.18}
                emissive="#a86f18"
                emissiveIntensity={0.35}
              />
            </mesh>
            {/* Center ruby cabochon */}
            <mesh position={[0, 0.285, 0.042]}>
              <sphereGeometry args={[0.036, 14, 14]} />
              <meshStandardMaterial color="#b01f2d" metalness={0.4} roughness={0.12} />
            </mesh>
            {/* Top ribbon bail ring */}
            <mesh position={[0, 0.455, 0]}>
              <torusGeometry args={[0.032, 0.008, 8, 16]} />
              <meshStandardMaterial color="#d4a24e" metalness={0.92} roughness={0.2} />
            </mesh>
          </group>
        )}

        {type === 'custom' && (
          <group name="custom-label-plaque">
            {/* Walnut stand base */}
            <mesh position={[0, 0.045, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.38, 0.09, 0.14]} />
              <meshPhysicalMaterial
                color="#3c2315"
                bumpMap={textures.walnutBump}
                bumpScale={0.005}
                roughnessMap={textures.walnutRoughness}
                roughness={0.95}
                clearcoat={0.25}
              />
            </mesh>
            {/* Angled heirloom walnut plaque frame */}
            <group position={[0, 0.18, -0.01]} rotation={[-0.22, 0, 0]}>
              <mesh castShadow>
                <boxGeometry args={[0.42, 0.22, 0.036]} />
                <meshPhysicalMaterial
                  color="#422618"
                  bumpMap={textures.walnutBump}
                  bumpScale={0.005}
                  roughnessMap={textures.walnutRoughness}
                  roughness={0.95}
                  clearcoat={0.28}
                />
              </mesh>
              {/* Engraved brushed brass nameplate */}
              <mesh position={[0, 0, 0.02]}>
                <planeGeometry args={[0.38, 0.185]} />
                {labelTexture ? (
                  <meshStandardMaterial
                    map={labelTexture}
                    metalness={0.86}
                    roughnessMap={textures.brushedMetalRoughness}
                    bumpMap={textures.brushedMetalBump}
                    bumpScale={0.003}
                    roughness={1}
                  />
                ) : (
                  <meshStandardMaterial
                    color="#d4a24e"
                    metalness={0.9}
                    roughnessMap={textures.brushedMetalRoughness}
                    roughness={1}
                  />
                )}
              </mesh>
            </group>
          </group>
        )}
      </group>
    </group>
  );
}
