import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { PolaroidPhoto } from '../shared/giftConfig';
import {
  createFallbackPolaroidCanvasTexture,
  getRoomTextures,
  resolvePolaroidDataUrl,
} from './textures';
import { clampDelta, stepSpring, type SpringState } from './animationUtils';

interface PolaroidCardProps {
  photo: PolaroidPhoto;
  position: [number, number, number];
  rotation: [number, number, number];
  anisotropy: number;
}

function PolaroidFrame({ photo, position, rotation, anisotropy }: PolaroidCardProps) {
  const roomTextures = useMemo(() => getRoomTextures(anisotropy), [anisotropy]);
  const [texture, setTexture] = useState<THREE.Texture | null>(null);

  const fallbackTex = useMemo(
    () => createFallbackPolaroidCanvasTexture(photo.caption),
    [photo.caption],
  );

  // Load photo texture safely and strictly dispose any replaced/unmounted GPU texture
  useEffect(() => {
    let active = true;
    let loadedTex: THREE.Texture | null = null;
    const resolved = resolvePolaroidDataUrl(photo.url);
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');

    loader.load(
      resolved,
      (loaded) => {
        if (!active) {
          loaded.dispose();
          return;
        }
        loaded.colorSpace = THREE.SRGBColorSpace;
        loaded.anisotropy = Math.max(1, anisotropy);
        loaded.needsUpdate = true;
        loadedTex = loaded;
        setTexture(loaded);
      },
      undefined,
      () => {
        if (active) setTexture(fallbackTex);
      },
    );

    return () => {
      active = false;
      if (loadedTex) {
        loadedTex.dispose();
      }
    };
  }, [photo.url, fallbackTex, anisotropy]);

  useEffect(() => {
    return () => {
      fallbackTex.dispose();
    };
  }, [fallbackTex]);

  const activeMap = texture || fallbackTex;

  return (
    <group position={position} rotation={rotation}>
      {/* Thick cream Polaroid cardstock border */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[0.285, 0.345, 0.012]} />
        <meshStandardMaterial
          color="#f6efe2"
          bumpMap={roomTextures.paperBump}
          bumpScale={0.003}
          roughnessMap={roomTextures.paperRoughness}
          roughness={1}
        />
      </mesh>
      {/* Glossy photo plane with clearcoat emulsion sheen */}
      <mesh position={[0, 0.025, 0.008]}>
        <planeGeometry args={[0.242, 0.242]} />
        <meshPhysicalMaterial
          map={activeMap}
          roughness={0.2}
          metalness={0.03}
          clearcoat={0.85}
          clearcoatRoughness={0.08}
        />
      </mesh>
      {/* Back cardstock face */}
      <mesh position={[0, 0, -0.007]}>
        <planeGeometry args={[0.285, 0.345]} />
        <meshStandardMaterial color="#e6dac4" roughness={0.86} />
      </mesh>
    </group>
  );
}

interface PolaroidStrip3DProps {
  photos: PolaroidPhoto[];
  isHovered?: boolean;
  anisotropy?: number;
}

export function PolaroidStrip3D({
  photos,
  isHovered = false,
  anisotropy = 4,
}: PolaroidStrip3DProps) {
  const { gl } = useThree();
  const maxAniso = Math.min(gl.capabilities.getMaxAnisotropy(), anisotropy);
  const textures = useMemo(() => getRoomTextures(maxAniso), [maxAniso]);
  const swayRef = useRef<THREE.Group>(null);
  const scaleSpring = useRef<SpringState>({ value: 1, velocity: 0 });

  useFrame((state, delta) => {
    const dt = clampDelta(delta);
    const t = state.clock.elapsedTime;
    if (swayRef.current) {
      const targetScale = isHovered ? 1.07 : 1.0;
      swayRef.current.scale.setScalar(
        stepSpring(scaleSpring.current, targetScale, 80, 12.5, dt),
      );
      swayRef.current.rotation.z =
        Math.sin(t * 1.15) * 0.024 + Math.sin(t * 2.3 + 0.8) * 0.005;
      swayRef.current.rotation.y =
        -0.28 + Math.cos(t * 0.85) * 0.035 + Math.sin(t * 1.7) * 0.007;
    }
  });

  // Show up to 3 layered Polaroid frames in the 3D showcase strip (viewer shows all!)
  const visiblePhotos: PolaroidPhoto[] =
    photos.length > 0
      ? photos.slice(0, 3)
      : [{ id: 'empty-fallback', url: 'procedural:fireside', caption: 'Holiday Memory' }];

  return (
    <group name="keepsake-polaroid-strip">
      {/* Weighted walnut & brass photo holder base seated flush at local y = 0 */}
      <mesh position={[0, 0.022, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.13, 0.145, 0.044, 24]} />
        <meshPhysicalMaterial
          color="#3b2315"
          bumpMap={textures.walnutBump}
          bumpScale={0.005}
          roughnessMap={textures.walnutRoughness}
          roughness={0.95}
          clearcoat={0.22}
        />
      </mesh>
      <mesh position={[0, 0.048, 0]}>
        <cylinderGeometry args={[0.02, 0.02, 0.03, 14]} />
        <meshStandardMaterial
          color="#cfa04d"
          metalness={0.92}
          roughnessMap={textures.brushedMetalRoughness}
          bumpMap={textures.brushedMetalBump}
          bumpScale={0.004}
          roughness={1}
        />
      </mesh>
      {/* Brushed brass wire stem */}
      <mesh position={[0, 0.34, 0]}>
        <cylinderGeometry args={[0.008, 0.008, 0.58, 12]} />
        <meshStandardMaterial color="#cfa04d" metalness={0.94} roughness={0.2} />
      </mesh>

      {/* Gently swaying 3D Polaroid frames */}
      <group ref={swayRef} position={[0, 0.06, 0]}>
        {visiblePhotos.length === 1 && (
          <PolaroidFrame
            photo={visiblePhotos[0]}
            position={[0, 0.28, 0.02]}
            rotation={[-0.08, 0, 0]}
            anisotropy={maxAniso}
          />
        )}

        {visiblePhotos.length === 2 && (
          <>
            <PolaroidFrame
              photo={visiblePhotos[1]}
              position={[0.09, 0.26, -0.015]}
              rotation={[-0.06, -0.1, -0.14]}
              anisotropy={maxAniso}
            />
            <PolaroidFrame
              photo={visiblePhotos[0]}
              position={[-0.07, 0.34, 0.025]}
              rotation={[-0.08, 0.08, 0.1]}
              anisotropy={maxAniso}
            />
          </>
        )}

        {visiblePhotos.length >= 3 && (
          <>
            <PolaroidFrame
              photo={visiblePhotos[2]}
              position={[0.12, 0.24, -0.025]}
              rotation={[-0.05, -0.14, -0.22]}
              anisotropy={maxAniso}
            />
            <PolaroidFrame
              photo={visiblePhotos[0]}
              position={[-0.12, 0.26, -0.005]}
              rotation={[-0.06, 0.12, 0.18]}
              anisotropy={maxAniso}
            />
            <PolaroidFrame
              photo={visiblePhotos[1]}
              position={[0, 0.42, 0.028]}
              rotation={[-0.08, 0.0, -0.03]}
              anisotropy={maxAniso}
            />
          </>
        )}

        {/* Brass alligator clip detail */}
        <mesh position={[0, visiblePhotos.length >= 3 ? 0.58 : 0.44, 0.035]}>
          <boxGeometry args={[0.048, 0.032, 0.032]} />
          <meshStandardMaterial color="#d4a24e" metalness={0.94} roughness={0.18} />
        </mesh>
      </group>
    </group>
  );
}
