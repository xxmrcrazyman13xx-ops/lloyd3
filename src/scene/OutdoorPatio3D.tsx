import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { createOutdoorSignTextures, getRoomTextures } from './textures';
import { createMoonHaloShaderMaterial } from './shaders';
import { clampDelta } from './animationUtils';
import { MOON_WORLD_POS, ROOM_LEFT_X, SNOW_GROUND_Y } from './constants';

interface OutdoorPatio3DProps {
  anisotropy?: number;
  snowEnabled?: boolean;
  signText?: string;
}

/**
 * Outdoor snowy porch & stargazing yard situated beyond the left architectural door & window.
 * Includes:
 * - Cedar porch deck, roof overhang, timber posts, railings & warm brass lantern
 * - Snowy terrain & silhouette winter pines visible through the see-through window
 * - Realistic cratered glowing moon with atmospheric halo shader (no flat white disc)
 * - Crisp twinkling winter starfield (no constellation lines)
 * - Customizable carved wood plaque (default "-lloyd was here") on the right porch post facing the viewer
 */
export function OutdoorPatio3D({
  anisotropy = 4,
  snowEnabled = true,
  signText = '-lloyd was here',
}: OutdoorPatio3DProps) {
  const { gl } = useThree();
  const maxAniso = Math.min(gl.capabilities.getMaxAnisotropy(), anisotropy);
  const textures = useMemo(() => getRoomTextures(maxAniso), [maxAniso]);
  const signTextures = useMemo(
    () => createOutdoorSignTextures(signText, maxAniso),
    [signText, maxAniso],
  );
  useEffect(() => {
    return () => {
      signTextures.dispose();
    };
  }, [signTextures]);
  const snowRef = useRef<THREE.Points>(null);
  const lanternLightRef = useRef<THREE.PointLight>(null);

  const haloMat = useMemo(() => createMoonHaloShaderMaterial(), []);

  // Crisp natural twinkling night starfield positioned across the outdoor sky dome
  const starGeo = useMemo(() => {
    const count = 620;
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const palette = ['#eef4ff', '#d4e4ff', '#fff4dc', '#cfd9f8', '#ffffff'];
    let seed = 777;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < count; i++) {
      const r = 41 + rand() * 15;
      const theta = (rand() - 0.5) * Math.PI * 1.4; // broad wrap around sky
      const phi = 0.06 + rand() * 1.05; // above horizon
      pos[i * 3] = -Math.cos(theta) * Math.cos(phi) * r - 6;
      pos[i * 3 + 1] = Math.sin(phi) * r + 1.2;
      pos[i * 3 + 2] = Math.sin(theta) * Math.cos(phi) * r;

      const c = new THREE.Color(palette[Math.floor(rand() * palette.length)]);
      const bright = 0.55 + Math.pow(rand(), 1.4) * 0.6;
      col[i * 3] = c.r * bright;
      col[i * 3 + 1] = c.g * bright;
      col[i * 3 + 2] = c.b * bright;
    }

    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    sGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return sGeo;
  }, []);

  // Gentle outdoor snowfall drifting across the yard & porch
  const snowData = useMemo(() => {
    const count = 240;
    const pos = new Float32Array(count * 3);
    const speeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = ROOM_LEFT_X - 0.5 - Math.random() * 14;
      pos[i * 3 + 1] = Math.random() * 7.5;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 14;
      speeds[i] = 0.28 + Math.random() * 0.42;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return { geo, speeds, count };
  }, []);

  // Distant winter yard silhouette evergreens (kept clear of the central snow path to the moon)
  const yardTrees = useMemo<Array<[number, number, number, number]>>(
    () => [
      [-12.5, -0.15, -7.2, 4.4],
      [-16.4, -0.15, -6.2, 5.2],
      [-13.8, -0.15, -5.6, 3.8],
      [-18.6, -0.15, -4.6, 4.6],
      [-20.8, -0.15, 1.4, 5.8],
      [-16.8, -0.15, 3.8, 4.5],
      [-12.4, -0.15, 5.4, 3.8],
      [-18.8, -0.15, 6.2, 5.0],
      [-9.2, -0.15, -6.4, 3.9],
      [-7.8, -0.15, 6.2, 4.2],
    ],
    [],
  );

  useEffect(() => {
    return () => {
      haloMat.dispose();
      starGeo.dispose();
      snowData.geo.dispose();
    };
  }, [haloMat, starGeo, snowData.geo]);

  useFrame((state, delta) => {
    const dt = clampDelta(delta);
    const t = state.clock.elapsedTime;

    if (lanternLightRef.current) {
      lanternLightRef.current.intensity = 2.6 + Math.sin(t * 5.1) * 0.18 + Math.sin(t * 11.2) * 0.08;
    }

    if (snowEnabled && snowRef.current) {
      const attr = snowRef.current.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < snowData.count; i++) {
        let y = attr.getY(i) - snowData.speeds[i] * dt;
        if (y < -0.1) y = 7.4;
        attr.setY(i, y);
      }
      attr.needsUpdate = true;
    }
  });

  return (
    <group name="outdoor-patio-yard">
      {/* === 1. DEEP NIGHT SKY BACKDROP & STARFIELD === */}
      <mesh position={[-12, 6, 0]} rotation={[0, Math.PI / 2, 0]} name="night-sky-backdrop">
        <sphereGeometry args={[52, 24, 18]} />
        <meshStandardMaterial
          color="#050914"
          emissive="#091326"
          emissiveIntensity={0.9}
          roughness={1}
          side={THREE.BackSide}
        />
      </mesh>

      <points geometry={starGeo} name="outdoor-starfield">
        <pointsMaterial
          size={0.24}
          vertexColors
          map={textures.snowSprite}
          transparent
          opacity={0.82}
          depthWrite={false}
        />
      </points>

      {/* === 2. ULTRA-DETAILED CRATERED MOON WITH CRISP LIMB CORONA (NO CONSTELLATION LINES) === */}
      <group position={MOON_WORLD_POS} rotation={[0, 0.36, 0]} name="outdoor-moon">
        <mesh rotation={[0.04, 0.14, 0.08]}>
          <sphereGeometry args={[3.15, 64, 48]} />
          <meshStandardMaterial
            map={textures.moonColor}
            bumpMap={textures.moonBump}
            bumpScale={0.24}
            emissiveMap={textures.moonColor}
            emissive="#dce8f8"
            emissiveIntensity={0.78}
            roughness={0.98}
            metalness={0}
          />
        </mesh>
        {/* Subtle atmospheric limb corona — center stays transparent so craters stay razor sharp */}
        <mesh position={[1.9, 0, 0]} rotation={[0, Math.PI / 2, 0]} material={haloMat}>
          <planeGeometry args={[10.8, 10.8]} />
        </mesh>
      </group>

      {/* Cool moonlight grazing the porch & snowfield */}
      <directionalLight
        position={[-18, 9, -4]}
        color="#a6c8f8"
        intensity={0.55}
      />

      {/* === 3. COVERED CEDAR PORCH DECK, POSTS, RAILING & OVERHANG === */}
      {/* Porch deck floor seated flush with indoor floor threshold (x = -4.6 to -8.4) */}
      <mesh position={[-6.5, -0.04, 0.0]} receiveShadow>
        <boxGeometry args={[3.9, 0.12, 6.8]} />
        <meshStandardMaterial
          map={textures.porchWoodColor}
          bumpMap={textures.porchWoodBump}
          bumpScale={0.02}
          roughness={0.86}
        />
      </mesh>
      {/* Porch front step */}
      <mesh position={[-8.6, -0.14, 0.92]} receiveShadow>
        <boxGeometry args={[0.45, 0.1, 2.2]} />
        <meshStandardMaterial
          map={textures.porchWoodColor}
          bumpMap={textures.porchWoodBump}
          bumpScale={0.02}
          roughness={0.86}
        />
      </mesh>

      {/* Covered porch roof overhang */}
      <mesh position={[-6.45, 2.95, 0.0]} rotation={[0, 0, 0.1]} castShadow>
        <boxGeometry args={[4.2, 0.18, 7.2]} />
        <meshStandardMaterial color="#2b2019" roughness={0.88} />
      </mesh>

      {/* Sturdy cedar support posts along outer porch edge */}
      {[-3.15, -0.55, 2.65].map((pz) => (
        <mesh key={pz} position={[-8.25, 1.45, pz]} castShadow receiveShadow>
          <boxGeometry args={[0.18, 2.9, 0.18]} />
          <meshStandardMaterial
            map={textures.porchWoodColor}
            bumpMap={textures.porchWoodBump}
            bumpScale={0.015}
            roughness={0.82}
          />
        </mesh>
      ))}

      {/* Porch railings (outer edge & north/south sides) */}
      <mesh position={[-8.25, 0.92, -1.85]} receiveShadow>
        <boxGeometry args={[0.14, 0.07, 2.65]} />
        <meshStandardMaterial map={textures.porchWoodColor} bumpMap={textures.porchWoodBump} roughness={0.84} />
      </mesh>
      <mesh position={[-8.25, 0.92, 2.08]} receiveShadow>
        <boxGeometry args={[0.14, 0.07, 1.25]} />
        <meshStandardMaterial map={textures.porchWoodColor} bumpMap={textures.porchWoodBump} roughness={0.84} />
      </mesh>
      {/* North/South side railings */}
      {[-3.15, 3.15].map((rz) => (
        <mesh key={rz} position={[-6.45, 0.92, rz]} receiveShadow>
          <boxGeometry args={[3.7, 0.07, 0.14]} />
          <meshStandardMaterial map={textures.porchWoodColor} bumpMap={textures.porchWoodBump} roughness={0.84} />
        </mesh>
      ))}
      {/* Thin vertical balusters */}
      {[-2.85, -2.4, -1.95, -1.5, -1.05, 1.85, 2.3].map((bz) => (
        <mesh key={bz} position={[-8.25, 0.48, bz]}>
          <boxGeometry args={[0.045, 0.86, 0.045]} />
          <meshStandardMaterial color="#3a2a20" roughness={0.85} />
        </mesh>
      ))}

      {/* === 4. RIGHT-SIDE CARVED WOOD MESSAGE PLAQUE ("-lloyd was here") === */}
      {/* Mounted right beside the right porch support post facing the stargazer at CAMERA_PATIO_POS */}
      <group
        position={[-7.92, 1.48, -0.58]}
        rotation={[0, 1.05, -0.02]}
        name="lloyd-was-here-plaque"
      >
        {/* Solid carved cedar backing board */}
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.96, 0.34, 0.045]} />
          <meshStandardMaterial color="#332318" bumpMap={textures.porchWoodBump} roughness={0.88} />
        </mesh>
        {/* Engraved wood face reading custom outdoor sign text */}
        <mesh position={[0, 0, 0.024]}>
          <planeGeometry args={[0.9, 0.29]} />
          <meshStandardMaterial
            map={signTextures.color}
            bumpMap={signTextures.bump}
            bumpScale={0.018}
            roughness={0.82}
            metalness={0.02}
          />
        </mesh>
        {/* Subtle frost dusting on top edge */}
        <mesh position={[0, 0.174, 0.01]}>
          <boxGeometry args={[0.94, 0.02, 0.06]} />
          <meshStandardMaterial color="#e4edf7" roughness={0.92} />
        </mesh>
      </group>

      {/* Warm brass porch wall lantern right outside the door frame */}
      <group position={[ROOM_LEFT_X - 0.16, 1.98, 1.72]} name="porch-lantern">
        <mesh>
          <boxGeometry args={[0.14, 0.26, 0.14]} />
          <meshStandardMaterial color="#231c18" metalness={0.86} roughness={0.34} />
        </mesh>
        <mesh>
          <boxGeometry args={[0.09, 0.17, 0.09]} />
          <meshStandardMaterial
            color="#ffdf9f"
            emissive="#ffae42"
            emissiveIntensity={2.0}
            roughness={0.2}
            toneMapped={false}
          />
        </mesh>
        <pointLight
          ref={lanternLightRef}
          position={[-0.25, -0.05, 0]}
          color="#ffba6b"
          intensity={2.6}
          distance={7.5}
          decay={2}
        />
      </group>

      {/* === 5. SNOWY WINTER YARD & DISTANT EVERGREEN PINES === */}
      {/* Open flat snowy clearing at exact SNOW_GROUND_Y so the cat & paw prints sit flush with zero sinking */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-18, SNOW_GROUND_Y, 0]} receiveShadow name="snow-ground">
        <planeGeometry args={[36, 38]} />
        <meshStandardMaterial
          color="#d2deec"
          bumpMap={textures.matteGrainBump}
          bumpScale={0.025}
          roughness={0.94}
        />
      </mesh>
      {/* Decorative snow drifts positioned well clear of the cat's snow walking lane */}
      <mesh position={[-16.8, SNOW_GROUND_Y - 0.04, -7.2]} scale={[4.2, 0.44, 3.8]} receiveShadow>
        <sphereGeometry args={[1, 18, 14]} />
        <meshStandardMaterial color="#d8e3f0" roughness={0.94} />
      </mesh>
      <mesh position={[-17.4, SNOW_GROUND_Y - 0.02, 5.8]} scale={[4.4, 0.52, 3.6]} receiveShadow>
        <sphereGeometry args={[1, 18, 14]} />
        <meshStandardMaterial color="#d6e1ee" roughness={0.94} />
      </mesh>

      {/* Distant snow-dusted pines outside window & yard */}
      {yardTrees.map(([tx, ty, tz, th], i) => (
        <group key={i} position={[tx, ty, tz]}>
          <mesh position={[0, th * 0.25, 0]}>
            <cylinderGeometry args={[0.12, 0.18, th * 0.5, 8]} />
            <meshStandardMaterial color="#2b1e16" roughness={0.95} />
          </mesh>
          <mesh position={[0, th * 0.48, 0]}>
            <coneGeometry args={[th * 0.34, th * 0.58, 9]} />
            <meshStandardMaterial color="#142923" roughness={0.9} />
          </mesh>
          <mesh position={[0, th * 0.72, 0]}>
            <coneGeometry args={[th * 0.25, th * 0.48, 9]} />
            <meshStandardMaterial color="#1a342c" roughness={0.9} />
          </mesh>
          <mesh position={[0, th * 0.9, 0]}>
            <coneGeometry args={[th * 0.14, th * 0.28, 9]} />
            <meshStandardMaterial color="#dce6f2" roughness={0.92} />
          </mesh>
        </group>
      ))}

      {/* Falling outdoor winter snowfall */}
      {snowEnabled && (
        <points ref={snowRef} geometry={snowData.geo} name="outdoor-snowfall">
          <pointsMaterial
            map={textures.snowSprite}
            size={0.09}
            transparent
            opacity={0.78}
            color="#e9f2fc"
            depthWrite={false}
          />
        </points>
      )}
    </group>
  );
}
