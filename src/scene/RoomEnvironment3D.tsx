import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { getRoomTextures, resolvePaintingDataUrl } from './textures';
import { createFlameShaderMaterial } from './shaders';
import {
  DOOR_CENTER_Z,
  DOOR_HEIGHT,
  DOOR_WIDTH,
  ROOM_BACK_Z,
  ROOM_FRONT_Z,
  ROOM_HEIGHT,
  ROOM_LEFT_X,
  ROOM_RIGHT_X,
  RUG_TOP_Y,
  TABLE_CENTER_Z,
  TABLE_DEPTH,
  TABLE_TOP_Y,
  TABLE_WIDTH,
  WINDOW_CENTER_Y,
  WINDOW_CENTER_Z,
  WINDOW_HEIGHT,
  WINDOW_WIDTH,
} from './constants';
import { clampDelta, dampExp } from './animationUtils';
import { HolidayTree3D } from './HolidayTree3D';
import { OutdoorPatio3D } from './OutdoorPatio3D';
import type { GiftConfig } from '../shared/giftConfig';

interface RoomEnvironment3DProps {
  snowEnabled: boolean;
  config: GiftConfig;
  doorOpen: boolean;
  isSoftwareGl?: boolean;
  anisotropy?: number;
  onToggleDoor: () => void;
  onClickTree?: () => void;
  onClickFireplace?: () => void;
  onClickPainting?: () => void;
}

export function RoomEnvironment3D({
  snowEnabled,
  config,
  doorOpen,
  isSoftwareGl = false,
  anisotropy = 4,
  onToggleDoor,
  onClickTree,
  onClickFireplace,
  onClickPainting,
}: RoomEnvironment3DProps) {
  const { gl } = useThree();
  const maxAniso = Math.min(gl.capabilities.getMaxAnisotropy(), anisotropy);
  const textures = useMemo(() => getRoomTextures(maxAniso), [maxAniso]);

  const fireLightRef = useRef<THREE.PointLight>(null);
  const emberPointsRef = useRef<THREE.Points>(null);
  const snowIndoorRef = useRef<THREE.Points>(null);
  const candleFlameRefs = useRef<Array<THREE.Mesh | null>>([null, null]);
  const stockingRefs = useRef<Array<THREE.Group | null>>([null, null, null]);
  const doorPivotRef = useRef<THREE.Group>(null);
  const [doorHovered, setDoorHovered] = useState(false);
  const [fireplaceHovered, setFireplaceHovered] = useState(false);
  const [paintingHovered, setPaintingHovered] = useState(false);

  // Track loaded custom painting texture for proper disposal
  const [paintingTexture, setPaintingTexture] = useState<THREE.Texture>(textures.paintingColor);

  useEffect(() => {
    const resolved = resolvePaintingDataUrl(config.paintingUrl);
    if (!resolved) {
      setPaintingTexture(textures.paintingColor);
      return;
    }
    let cancelled = false;
    let created: THREE.Texture | null = null;
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');
    loader.load(
      resolved,
      (tex) => {
        if (cancelled) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = maxAniso;
        tex.needsUpdate = true;
        created = tex;
        setPaintingTexture(tex);
      },
      undefined,
      () => {
        if (!cancelled) setPaintingTexture(textures.paintingColor);
      },
    );
    return () => {
      cancelled = true;
      if (created) created.dispose();
    };
  }, [config.paintingUrl, maxAniso, textures.paintingColor]);

  useEffect(() => {
    if (doorHovered || fireplaceHovered || paintingHovered) {
      document.body.style.cursor = 'pointer';
    }
    return () => {
      if (doorHovered || fireplaceHovered || paintingHovered) {
        document.body.style.cursor = 'auto';
      }
    };
  }, [doorHovered, fireplaceHovered, paintingHovered]);

  // Organic layered GLSL fireplace flame shader materials
  const flameMats = useMemo(
    () => [
      createFlameShaderMaterial(0.0),
      createFlameShaderMaterial(1.9),
      createFlameShaderMaterial(3.7),
      createFlameShaderMaterial(5.4),
      createFlameShaderMaterial(7.1),
    ],
    [],
  );

  // Draped fireplace mantle garland curve
  const mantleGarlandGeo = useMemo(() => {
    const pts = [
      new THREE.Vector3(-1.28, 1.98, 0.48),
      new THREE.Vector3(-0.78, 1.88, 0.54),
      new THREE.Vector3(-0.36, 1.98, 0.5),
      new THREE.Vector3(0.0, 1.86, 0.55),
      new THREE.Vector3(0.36, 1.98, 0.5),
      new THREE.Vector3(0.78, 1.88, 0.54),
      new THREE.Vector3(1.28, 1.98, 0.48),
    ];
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.085, 7, false);
  }, []);

  // Ember spark particle buffer
  const emberData = useMemo(() => {
    const count = 34;
    const positions = new Float32Array(count * 3);
    const speeds = new Float32Array(count);
    const phases = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 0.72;
      positions[i * 3 + 1] = 0.25 + Math.random() * 0.9;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 0.26;
      speeds[i] = 0.34 + Math.random() * 0.58;
      phases[i] = Math.random() * Math.PI * 2;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return { geo, speeds, phases, count };
  }, []);

  // Soft indoor floating holiday dust/snow particles
  const indoorSnow = useMemo(() => {
    const count = 95;
    const positions = new Float32Array(count * 3);
    const speeds = new Float32Array(count);
    const drift = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 8.6;
      positions[i * 3 + 1] = Math.random() * 4.5;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 7.6 + 0.35;
      speeds[i] = 0.14 + Math.random() * 0.22;
      drift[i] = Math.random() * Math.PI * 2;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return { geo, speeds, drift, count };
  }, []);

  useEffect(() => {
    return () => {
      flameMats.forEach((m) => m.dispose());
      mantleGarlandGeo.dispose();
      emberData.geo.dispose();
      indoorSnow.geo.dispose();
    };
  }, [flameMats, mantleGarlandGeo, emberData.geo, indoorSnow.geo]);

  useFrame((state, delta) => {
    const dt = clampDelta(delta);
    const t = state.clock.elapsedTime;

    // 1. Update organic fireplace flame shader uniforms
    for (let i = 0; i < flameMats.length; i++) {
      flameMats[i].uniforms.uTime.value = t;
    }

    // 2. Subtle natural hearth light bounce
    if (fireLightRef.current) {
      const f =
        Math.sin(t * 6.8) * 0.16 +
        Math.sin(t * 13.1 + 1.1) * 0.08 +
        Math.sin(t * 2.9) * 0.08;
      fireLightRef.current.intensity = 3.2 + f * 0.7;
      fireLightRef.current.position.x = Math.sin(t * 4.2) * 0.05;
    }

    // 3. Smooth damped swing on left hinged patio door (opens outward toward porch -X)
    if (doorPivotRef.current) {
      const targetAngle = doorOpen ? 1.52 : 0.0;
      doorPivotRef.current.rotation.y = dampExp(doorPivotRef.current.rotation.y, targetAngle, 5.2, dt);
    }

    // 4. Candle flames & hanging stockings sway
    candleFlameRefs.current.forEach((mesh, idx) => {
      if (!mesh) return;
      const p = idx * 2.1;
      mesh.scale.y = 0.9 + Math.sin(t * 9.5 + p) * 0.15;
      mesh.rotation.z = Math.sin(t * 6.3 + p) * 0.1;
    });
    stockingRefs.current.forEach((sg, idx) => {
      if (!sg) return;
      const baseRot = idx === 2 ? -0.05 : 0.06;
      sg.rotation.z = baseRot + Math.sin(t * 0.72 + idx * 1.4) * 0.018;
    });

    // 5. Rising glowing embers
    if (emberPointsRef.current) {
      const attr = emberPointsRef.current.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < emberData.count; i++) {
        let y = attr.getY(i) + emberData.speeds[i] * dt;
        let x = attr.getX(i) + Math.sin(t * 2.4 + emberData.phases[i]) * 0.08 * dt;
        if (y > 1.38) {
          y = 0.26 + Math.random() * 0.14;
          x = (Math.random() - 0.5) * 0.68;
        }
        attr.setXY(i, x, y);
      }
      attr.needsUpdate = true;
    }

    // 6. Gentle floating indoor snow motes
    if (snowEnabled && snowIndoorRef.current) {
      const attr = snowIndoorRef.current.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < indoorSnow.count; i++) {
        let y = attr.getY(i) - indoorSnow.speeds[i] * dt;
        let x = attr.getX(i) + Math.sin(t * 0.9 + indoorSnow.drift[i]) * 0.08 * dt;
        if (y < 0.08) {
          y = 4.4;
          x = (Math.random() - 0.5) * 8.6;
        }
        attr.setXY(i, x, y);
      }
      attr.needsUpdate = true;
    }
  });

  // Left wall exact cutout segments around real see-through window & patio door
  const winMinZ = WINDOW_CENTER_Z - WINDOW_WIDTH / 2;
  const winMaxZ = WINDOW_CENTER_Z + WINDOW_WIDTH / 2;
  const winMinY = WINDOW_CENTER_Y - WINDOW_HEIGHT / 2;
  const winMaxY = WINDOW_CENTER_Y + WINDOW_HEIGHT / 2;
  const doorMinZ = DOOR_CENTER_Z - DOOR_WIDTH / 2;
  const doorMaxZ = DOOR_CENTER_Z + DOOR_WIDTH / 2;
  const wallT = 0.2;
  const wallSpanStart = ROOM_BACK_Z - 0.1;
  const wallSpanEnd = ROOM_FRONT_Z + 0.1;

  const segBackLen = winMinZ - wallSpanStart;
  const segMidLen = doorMinZ - winMaxZ;
  const segFrontLen = wallSpanEnd - doorMaxZ;
  const roomDepth = ROOM_FRONT_Z - ROOM_BACK_Z;
  const roomWidth = ROOM_RIGHT_X - ROOM_LEFT_X;
  const roomCenterZ = (ROOM_FRONT_Z + ROOM_BACK_Z) / 2;

  const stockings: Array<[number, string]> = [
    [-0.78, '#8d1e29'],
    [-0.44, '#244634'],
    [0.74, '#94212d'],
  ];

  const flameCards: Array<{ pos: [number, number, number]; rotY: number; size: [number, number]; matIdx: number }> = [
    { pos: [0, 0.68, 0.12], rotY: 0, size: [0.56, 0.86], matIdx: 0 },
    { pos: [-0.04, 0.62, 0.1], rotY: Math.PI / 3.4, size: [0.46, 0.72], matIdx: 1 },
    { pos: [0.05, 0.64, 0.11], rotY: -Math.PI / 3.4, size: [0.48, 0.76], matIdx: 2 },
    { pos: [-0.18, 0.56, 0.14], rotY: 0.28, size: [0.34, 0.6], matIdx: 3 },
    { pos: [0.19, 0.56, 0.13], rotY: -0.26, size: [0.36, 0.62], matIdx: 4 },
  ];

  return (
    <group name="cozy-living-room">
      {/* === 1. HARDWOOD FLOOR & AREA RUG === */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, roomCenterZ]} receiveShadow name="floor">
        <planeGeometry args={[roomWidth + 0.4, roomDepth + 0.4]} />
        <meshStandardMaterial
          map={textures.woodColor}
          bumpMap={textures.woodBump}
          bumpScale={0.016}
          roughnessMap={textures.woodRoughness}
          roughness={1}
          metalness={0.05}
        />
      </mesh>

      <mesh position={[0, RUG_TOP_Y - 0.01, -0.95]} receiveShadow name="area-rug">
        <boxGeometry args={[5.4, 0.02, 3.8]} />
        <meshStandardMaterial
          map={textures.rugColor}
          bumpMap={textures.rugBump}
          bumpScale={0.01}
          roughness={0.94}
          metalness={0}
        />
      </mesh>

      {/* === 2. ENCLOSED 360° ROOM WALLS, WAINSCOTING & CEILING === */}
      {/* Back wall */}
      <mesh position={[0, ROOM_HEIGHT / 2, ROOM_BACK_Z]} receiveShadow>
        <boxGeometry args={[roomWidth + 0.4, ROOM_HEIGHT, wallT]} />
        <meshStandardMaterial color={config.wallColor} roughness={0.88} metalness={0.02} />
      </mesh>
      <mesh position={[0, 0.56, ROOM_BACK_Z + 0.11]} receiveShadow>
        <boxGeometry args={[roomWidth, 1.12, 0.05]} />
        <meshStandardMaterial color="#2b211b" roughness={0.78} metalness={0.04} />
      </mesh>
      {[-3.6, -2.5, 2.5, 3.6].map((wx) => (
        <group key={wx} position={[wx, 0.62, ROOM_BACK_Z + 0.145]}>
          <mesh receiveShadow castShadow>
            <boxGeometry args={[0.88, 0.68, 0.025]} />
            <meshStandardMaterial color="#34271f" roughness={0.72} />
          </mesh>
          <mesh position={[0, 0, 0.008]} receiveShadow>
            <boxGeometry args={[0.76, 0.56, 0.02]} />
            <meshStandardMaterial color="#271d17" roughness={0.82} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 1.14, ROOM_BACK_Z + 0.14]}>
        <boxGeometry args={[roomWidth, 0.07, 0.09]} />
        <meshStandardMaterial color="#423025" roughness={0.56} />
      </mesh>
      <mesh position={[0, 0.09, ROOM_BACK_Z + 0.14]}>
        <boxGeometry args={[roomWidth, 0.18, 0.07]} />
        <meshStandardMaterial color="#241812" roughness={0.62} />
      </mesh>

      {/* Finished Rear/Entry Wall (so 360° orbit behind the viewer looks complete) */}
      <mesh position={[0, ROOM_HEIGHT / 2, ROOM_FRONT_Z]} receiveShadow>
        <boxGeometry args={[roomWidth + 0.4, ROOM_HEIGHT, wallT]} />
        <meshStandardMaterial color={config.wallColor} roughness={0.9} metalness={0.02} />
      </mesh>
      <mesh position={[0, 0.56, ROOM_FRONT_Z - 0.11]} receiveShadow>
        <boxGeometry args={[roomWidth, 1.12, 0.05]} />
        <meshStandardMaterial color="#2a1f19" roughness={0.78} />
      </mesh>
      <mesh position={[0, 1.14, ROOM_FRONT_Z - 0.14]}>
        <boxGeometry args={[roomWidth, 0.07, 0.09]} />
        <meshStandardMaterial color="#402e22" roughness={0.56} />
      </mesh>
      {/* Decorative console shelf & wreath on rear wall */}
      <group position={[0, 2.35, ROOM_FRONT_Z - 0.18]}>
        <mesh rotation={[0, Math.PI, 0]}>
          <torusGeometry args={[0.42, 0.11, 10, 28]} />
          <meshStandardMaterial color="#1d442d" roughness={0.86} />
        </mesh>
        <mesh position={[0, -0.42, 0.04]}>
          <boxGeometry args={[0.24, 0.14, 0.06]} />
          <meshStandardMaterial color="#8d1e29" roughness={0.72} />
        </mesh>
      </group>

      {/* Right wall with subtle wainscoting */}
      <mesh position={[ROOM_RIGHT_X, ROOM_HEIGHT / 2, roomCenterZ]} receiveShadow>
        <boxGeometry args={[wallT, ROOM_HEIGHT, roomDepth + 0.4]} />
        <meshStandardMaterial color={config.wallColor} roughness={0.9} />
      </mesh>
      <mesh position={[ROOM_RIGHT_X - 0.11, 0.56, roomCenterZ]} receiveShadow>
        <boxGeometry args={[0.05, 1.12, roomDepth]} />
        <meshStandardMaterial color="#2a1f19" roughness={0.78} />
      </mesh>

      {/* === LEFT WALL WITH REAL ARCHITECTURAL WINDOW & PATIO DOOR OPENINGS === */}
      {/* Segment 1: Back corner -> Window left edge */}
      <mesh position={[ROOM_LEFT_X, ROOM_HEIGHT / 2, wallSpanStart + segBackLen / 2]} receiveShadow castShadow>
        <boxGeometry args={[wallT, ROOM_HEIGHT, segBackLen]} />
        <meshStandardMaterial color={config.wallColor} roughness={0.9} />
      </mesh>
      {/* Segment 2: Window header */}
      <mesh position={[ROOM_LEFT_X, winMaxY + (ROOM_HEIGHT - winMaxY) / 2, WINDOW_CENTER_Z]} receiveShadow castShadow>
        <boxGeometry args={[wallT, ROOM_HEIGHT - winMaxY, WINDOW_WIDTH]} />
        <meshStandardMaterial color={config.wallColor} roughness={0.9} />
      </mesh>
      {/* Segment 3: Window sill wall */}
      <mesh position={[ROOM_LEFT_X, winMinY / 2, WINDOW_CENTER_Z]} receiveShadow castShadow>
        <boxGeometry args={[wallT, winMinY, WINDOW_WIDTH]} />
        <meshStandardMaterial color={config.wallColor} roughness={0.9} />
      </mesh>
      {/* Segment 4: Center pier between window and door */}
      <mesh position={[ROOM_LEFT_X, ROOM_HEIGHT / 2, winMaxZ + segMidLen / 2]} receiveShadow castShadow>
        <boxGeometry args={[wallT, ROOM_HEIGHT, segMidLen]} />
        <meshStandardMaterial color={config.wallColor} roughness={0.9} />
      </mesh>
      {/* Segment 5: Door header */}
      <mesh position={[ROOM_LEFT_X, DOOR_HEIGHT + (ROOM_HEIGHT - DOOR_HEIGHT) / 2, DOOR_CENTER_Z]} receiveShadow castShadow>
        <boxGeometry args={[wallT, ROOM_HEIGHT - DOOR_HEIGHT, DOOR_WIDTH]} />
        <meshStandardMaterial color={config.wallColor} roughness={0.9} />
      </mesh>
      {/* Segment 6: Door right edge -> Front wall */}
      <mesh position={[ROOM_LEFT_X, ROOM_HEIGHT / 2, doorMaxZ + segFrontLen / 2]} receiveShadow castShadow>
        <boxGeometry args={[wallT, ROOM_HEIGHT, segFrontLen]} />
        <meshStandardMaterial color={config.wallColor} roughness={0.9} />
      </mesh>

      {/* Ceiling, crown molding & beams */}
      <mesh position={[0, ROOM_HEIGHT, roomCenterZ]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[roomWidth + 0.4, roomDepth + 0.4]} />
        <meshStandardMaterial color="#17120e" roughness={0.95} />
      </mesh>
      <mesh position={[0, ROOM_HEIGHT - 0.11, ROOM_BACK_Z + 0.14]}>
        <boxGeometry args={[roomWidth + 0.2, 0.18, 0.18]} />
        <meshStandardMaterial color="#38281f" roughness={0.64} />
      </mesh>
      <mesh position={[0, ROOM_HEIGHT - 0.18, -1.65]}>
        <boxGeometry args={[roomWidth + 0.2, 0.22, 0.26]} />
        <meshStandardMaterial color="#281a12" roughness={0.72} />
      </mesh>
      <mesh position={[0, ROOM_HEIGHT - 0.18, 1.45]}>
        <boxGeometry args={[roomWidth + 0.2, 0.22, 0.26]} />
        <meshStandardMaterial color="#281a12" roughness={0.72} />
      </mesh>

      {/* === 3. TRUE SEE-THROUGH ARCHITECTURAL WINDOW (Left Wall) === */}
      <group position={[ROOM_LEFT_X, WINDOW_CENTER_Y, WINDOW_CENTER_Z]} rotation={[0, Math.PI / 2, 0]} name="winter-window">
        {/* Clear window glass looking directly out onto OutdoorPatio3D pines, snow, stars & cratered moon */}
        <mesh position={[0, 0, 0]}>
          <planeGeometry args={[WINDOW_WIDTH, WINDOW_HEIGHT]} />
          {isSoftwareGl ? (
            <meshStandardMaterial
              color="#d8ebff"
              transparent
              opacity={0.12}
              roughness={0.08}
              metalness={0.1}
              depthWrite={false}
            />
          ) : (
            <meshPhysicalMaterial
              color="#e6f2ff"
              transparent
              opacity={0.18}
              roughness={0.06}
              metalness={0.05}
              ior={1.48}
              reflectivity={0.65}
              clearcoat={1}
              clearcoatRoughness={0.04}
              depthWrite={false}
            />
          )}
        </mesh>

        {/* Exterior/interior walnut window casing & deep sill */}
        <mesh position={[0, WINDOW_HEIGHT / 2 + 0.05, 0.02]}>
          <boxGeometry args={[WINDOW_WIDTH + 0.24, 0.12, 0.28]} />
          <meshStandardMaterial color="#3b291e" roughness={0.6} />
        </mesh>
        <mesh position={[0, -WINDOW_HEIGHT / 2 - 0.05, 0.08]}>
          <boxGeometry args={[WINDOW_WIDTH + 0.34, 0.12, 0.36]} />
          <meshStandardMaterial color="#422e22" roughness={0.54} />
        </mesh>
        <mesh position={[-WINDOW_WIDTH / 2 - 0.05, 0, 0.02]}>
          <boxGeometry args={[0.12, WINDOW_HEIGHT + 0.2, 0.28]} />
          <meshStandardMaterial color="#3b291e" roughness={0.6} />
        </mesh>
        <mesh position={[WINDOW_WIDTH / 2 + 0.05, 0, 0.02]}>
          <boxGeometry args={[0.12, WINDOW_HEIGHT + 0.2, 0.28]} />
          <meshStandardMaterial color="#3b291e" roughness={0.6} />
        </mesh>

        {/* Delicate cross mullions */}
        <mesh position={[0, 0, 0.01]}>
          <boxGeometry args={[0.048, WINDOW_HEIGHT, 0.055]} />
          <meshStandardMaterial color="#473224" roughness={0.56} />
        </mesh>
        <mesh position={[0, 0.24, 0.01]}>
          <boxGeometry args={[WINDOW_WIDTH, 0.048, 0.055]} />
          <meshStandardMaterial color="#473224" roughness={0.56} />
        </mesh>
        <mesh position={[0, -0.44, 0.01]}>
          <boxGeometry args={[WINDOW_WIDTH, 0.048, 0.055]} />
          <meshStandardMaterial color="#473224" roughness={0.56} />
        </mesh>

        {/* Curtain rod & brass finials */}
        <mesh position={[0, WINDOW_HEIGHT / 2 + 0.24, 0.2]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.024, 0.024, 2.75, 12]} />
          <meshStandardMaterial color="#3d271a" roughness={0.48} />
        </mesh>
        {[-1.4, 1.4].map((fx) => (
          <mesh key={fx} position={[fx, WINDOW_HEIGHT / 2 + 0.24, 0.2]}>
            <sphereGeometry args={[0.05, 16, 16]} />
            <meshStandardMaterial
              color="#cfa04d"
              metalness={0.92}
              roughnessMap={textures.brushedMetalRoughness}
              bumpMap={textures.brushedMetalBump}
              bumpScale={0.004}
              roughness={1}
            />
          </mesh>
        ))}

        {/* Heavy pleated velvet curtains flanking the see-through window */}
        {[-1.14, 1.14].map((cx) => (
          <mesh key={cx} position={[cx, -0.32, 0.19]} castShadow receiveShadow>
            <boxGeometry args={[0.38, 3.18, 0.08]} />
            <meshPhysicalMaterial
              color={config.curtainColor}
              roughness={0.92}
              sheen={0.55}
              sheenColor={config.ribbonColor}
              sheenRoughness={0.65}
              bumpMap={textures.matteGrainBump}
              bumpScale={0.005}
            />
          </mesh>
        ))}
      </group>

      {/* === 4. INTERACTIVE HINGED PATIO DOOR (Left Wall -> Outdoor Porch & Stargazing) === */}
      <group position={[ROOM_LEFT_X, 0, DOOR_CENTER_Z]} name="patio-door-frame">
        {/* Door jamb trim */}
        <mesh position={[0, DOOR_HEIGHT + 0.05, 0]}>
          <boxGeometry args={[0.28, 0.1, DOOR_WIDTH + 0.24]} />
          <meshStandardMaterial color="#3a261a" roughness={0.56} />
        </mesh>
        <mesh position={[0, DOOR_HEIGHT / 2, -DOOR_WIDTH / 2 - 0.05]}>
          <boxGeometry args={[0.28, DOOR_HEIGHT, 0.1]} />
          <meshStandardMaterial color="#3a261a" roughness={0.56} />
        </mesh>
        <mesh position={[0, DOOR_HEIGHT / 2, DOOR_WIDTH / 2 + 0.05]}>
          <boxGeometry args={[0.28, DOOR_HEIGHT, 0.1]} />
          <meshStandardMaterial color="#3a261a" roughness={0.56} />
        </mesh>
        {/* Oak threshold */}
        <mesh position={[0, 0.015, 0]} receiveShadow>
          <boxGeometry args={[0.28, 0.03, DOOR_WIDTH + 0.04]} />
          <meshStandardMaterial color="#4b3222" roughness={0.55} />
        </mesh>

        {/* Hinged swinging door leaf */}
        <group
          ref={doorPivotRef}
          position={[0, 0, -DOOR_WIDTH / 2]}
          onClick={(e) => {
            e.stopPropagation();
            onToggleDoor();
          }}
          onPointerOver={(e) => {
            e.stopPropagation();
            setDoorHovered(true);
          }}
          onPointerOut={() => setDoorHovered(false)}
          name="patio-door-leaf"
        >
          {/* Lower solid walnut panel */}
          <mesh position={[0, 0.54, DOOR_WIDTH / 2]} castShadow receiveShadow>
            <boxGeometry args={[0.065, 1.06, DOOR_WIDTH - 0.02]} />
            <meshStandardMaterial
              map={textures.walnutColor}
              bumpMap={textures.walnutBump}
              bumpScale={0.008}
              roughness={0.58}
            />
          </mesh>
          {/* Upper side stiles & top rail framing frosted-clear French pane */}
          <mesh position={[0, 1.66, 0.09]} castShadow>
            <boxGeometry args={[0.065, 1.18, 0.18]} />
            <meshStandardMaterial map={textures.walnutColor} roughness={0.56} />
          </mesh>
          <mesh position={[0, 1.66, DOOR_WIDTH - 0.09]} castShadow>
            <boxGeometry args={[0.065, 1.18, 0.18]} />
            <meshStandardMaterial map={textures.walnutColor} roughness={0.56} />
          </mesh>
          <mesh position={[0, DOOR_HEIGHT - 0.08, DOOR_WIDTH / 2]} castShadow>
            <boxGeometry args={[0.065, 0.16, DOOR_WIDTH - 0.02]} />
            <meshStandardMaterial map={textures.walnutColor} roughness={0.56} />
          </mesh>
          {/* Door glass lite */}
          <mesh position={[0, 1.62, DOOR_WIDTH / 2]} rotation={[0, Math.PI / 2, 0]}>
            <planeGeometry args={[DOOR_WIDTH - 0.36, 1.0]} />
            <meshPhysicalMaterial
              color="#dcecff"
              transparent
              opacity={0.18}
              roughness={0.08}
              depthWrite={false}
            />
          </mesh>
          {/* Cross mullions inside door glass */}
          <mesh position={[0, 1.62, DOOR_WIDTH / 2]}>
            <boxGeometry args={[0.04, 1.0, 0.036]} />
            <meshStandardMaterial color="#3c2618" roughness={0.55} />
          </mesh>
          <mesh position={[0, 1.62, DOOR_WIDTH / 2]}>
            <boxGeometry args={[0.04, 0.036, DOOR_WIDTH - 0.36]} />
            <meshStandardMaterial color="#3c2618" roughness={0.55} />
          </mesh>
          {/* Brass lever handles (interior & exterior) */}
          {[-0.075, 0.075].map((hx) => (
            <group key={hx} position={[hx, 1.02, DOOR_WIDTH - 0.14]}>
              <mesh rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.026, 0.026, 0.02, 12]} />
                <meshStandardMaterial color="#cfa04d" metalness={0.92} roughness={0.22} />
              </mesh>
              <mesh position={[hx < 0 ? -0.04 : 0.04, 0, -0.045]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.012, 0.012, 0.11, 10]} />
                <meshStandardMaterial color="#d8ab5a" metalness={0.92} roughness={0.2} />
              </mesh>
            </group>
          ))}
        </group>
      </group>

      {/* === 5. CLICKABLE BRICK & STONE FIREPLACE WITH LAYERED GLSL FLAMES & CUSTOMIZABLE PAINTING === */}
      <group
        position={[0, 0, -3.32]}
        name="fireplace"
        onClick={(e) => {
          if (!onClickFireplace) return;
          e.stopPropagation();
          onClickFireplace();
        }}
        onPointerOver={(e) => {
          if (!onClickFireplace) return;
          e.stopPropagation();
          setFireplaceHovered(true);
        }}
        onPointerOut={() => setFireplaceHovered(false)}
      >
        <mesh position={[0, 0.11, 0.56]} receiveShadow castShadow>
          <boxGeometry args={[3.1, 0.22, 1.15]} />
          <meshStandardMaterial color="#4c433c" roughness={0.84} metalness={0.05} />
        </mesh>
        <mesh position={[0, 0.21, 1.13]} receiveShadow>
          <boxGeometry args={[3.16, 0.05, 0.06]} />
          <meshStandardMaterial color="#5c5148" roughness={0.78} />
        </mesh>

        {/* Brick chimney breast & surround */}
        <mesh position={[0, 3.25, 0.05]} castShadow receiveShadow>
          <boxGeometry args={[2.15, 2.65, 0.72]} />
          <meshStandardMaterial
            map={textures.brickColor}
            bumpMap={textures.brickBump}
            bumpScale={0.032}
            roughnessMap={textures.brickRoughness}
            roughness={1}
          />
        </mesh>
        <mesh position={[-0.92, 1.06, 0.12]} castShadow receiveShadow>
          <boxGeometry args={[0.76, 1.72, 0.66]} />
          <meshStandardMaterial
            map={textures.brickColor}
            bumpMap={textures.brickBump}
            bumpScale={0.028}
            roughnessMap={textures.brickRoughness}
            roughness={1}
          />
        </mesh>
        <mesh position={[0.92, 1.06, 0.12]} castShadow receiveShadow>
          <boxGeometry args={[0.76, 1.72, 0.66]} />
          <meshStandardMaterial
            map={textures.brickColor}
            bumpMap={textures.brickBump}
            bumpScale={0.028}
            roughnessMap={textures.brickRoughness}
            roughness={1}
          />
        </mesh>
        <mesh position={[0, 1.66, 0.12]} castShadow receiveShadow>
          <boxGeometry args={[1.22, 0.52, 0.66]} />
          <meshStandardMaterial
            map={textures.brickColor}
            bumpMap={textures.brickBump}
            bumpScale={0.028}
            roughnessMap={textures.brickRoughness}
            roughness={1}
          />
        </mesh>

        {/* Dark soot-lined firebox */}
        <mesh position={[0, 0.85, -0.14]}>
          <boxGeometry args={[1.18, 1.24, 0.24]} />
          <meshStandardMaterial color="#181210" roughness={0.96} />
        </mesh>

        {/* Walnut mantel surround */}
        <mesh position={[-1.34, 1.06, 0.28]} castShadow receiveShadow>
          <boxGeometry args={[0.2, 1.76, 0.36]} />
          <meshStandardMaterial color="#3c2416" roughness={0.52} />
        </mesh>
        <mesh position={[1.34, 1.06, 0.28]} castShadow receiveShadow>
          <boxGeometry args={[0.2, 1.76, 0.36]} />
          <meshStandardMaterial color="#3c2416" roughness={0.52} />
        </mesh>
        <mesh position={[0, 1.88, 0.34]} castShadow receiveShadow>
          <boxGeometry args={[2.92, 0.22, 0.3]} />
          <meshStandardMaterial color="#3c2416" roughness={0.52} />
        </mesh>
        <mesh position={[0, 2.04, 0.42]} castShadow receiveShadow>
          <boxGeometry args={[3.16, 0.11, 0.54]} />
          <meshStandardMaterial color="#4a2e1d" roughness={0.44} />
        </mesh>

        {/* Forged iron log grate */}
        <group position={[0, 0.27, 0.14]}>
          {[-0.36, -0.12, 0.12, 0.36].map((gx) => (
            <mesh key={gx} position={[gx, 0.06, 0]}>
              <boxGeometry args={[0.03, 0.12, 0.34]} />
              <meshStandardMaterial color="#1c1918" metalness={0.82} roughness={0.42} />
            </mesh>
          ))}
          <mesh position={[0, 0.08, 0.15]}>
            <boxGeometry args={[0.88, 0.035, 0.03]} />
            <meshStandardMaterial color="#1c1918" metalness={0.82} roughness={0.42} />
          </mesh>
        </group>

        {/* Charred split logs with bark bump & subtle glowing ember crevices */}
        <mesh position={[-0.14, 0.38, 0.12]} rotation={[0, 0.22, Math.PI / 2]}>
          <cylinderGeometry args={[0.075, 0.082, 0.68, 10]} />
          <meshStandardMaterial
            color="#2e1b10"
            bumpMap={textures.woodBump}
            bumpScale={0.018}
            emissive="#8a2604"
            emissiveIntensity={0.35}
            roughness={0.95}
          />
        </mesh>
        <mesh position={[0.16, 0.37, 0.06]} rotation={[0, -0.25, Math.PI / 2]}>
          <cylinderGeometry args={[0.07, 0.078, 0.62, 10]} />
          <meshStandardMaterial
            color="#24150c"
            bumpMap={textures.woodBump}
            bumpScale={0.018}
            emissive="#a83006"
            emissiveIntensity={0.42}
            roughness={0.95}
          />
        </mesh>
        <mesh position={[0.02, 0.47, 0.08]} rotation={[0.12, 0.08, Math.PI / 2 + 0.18]}>
          <cylinderGeometry args={[0.065, 0.072, 0.56, 10]} />
          <meshStandardMaterial
            color="#351f12"
            bumpMap={textures.woodBump}
            bumpScale={0.016}
            roughness={0.94}
          />
        </mesh>

        {/* Realistic smoldering coal bed */}
        <mesh position={[0, 0.26, 0.12]}>
          <boxGeometry args={[0.72, 0.07, 0.32]} />
          <meshStandardMaterial
            color="#2a0f06"
            emissive="#c93e0c"
            emissiveIntensity={0.85}
            roughness={0.94}
          />
        </mesh>

        {/* Layered organic GLSL flame cards */}
        {flameCards.map((fc, idx) => (
          <mesh
            key={idx}
            position={fc.pos}
            rotation={[0, fc.rotY, 0]}
            material={flameMats[fc.matIdx]}
          >
            <planeGeometry args={[fc.size[0], fc.size[1], 4, 8]} />
          </mesh>
        ))}

        {/* Restrained subtle rising ember specks */}
        <points ref={emberPointsRef} geometry={emberData.geo} position={[0, 0.2, 0.14]}>
          <pointsMaterial
            color="#e88234"
            size={0.026}
            map={textures.snowSprite}
            transparent
            opacity={0.55}
            depthWrite={false}
          />
        </points>

        <pointLight
          ref={fireLightRef}
          position={[0, 0.72, 0.65]}
          color="#ff9d5c"
          intensity={3.2}
          distance={8.5}
          decay={2}
        />

        {/* Evergreen garland & berries */}
        <mesh geometry={mantleGarlandGeo} castShadow>
          <meshStandardMaterial color="#1f4730" roughness={0.86} />
        </mesh>
        {[-0.95, -0.58, -0.18, 0.2, 0.6, 0.98].map((bx, idx) => (
          <mesh key={idx} position={[bx, 1.92 - Math.abs(Math.sin(idx)) * 0.04, 0.58]}>
            <sphereGeometry args={[0.036, 10, 10]} />
            <meshStandardMaterial color="#b11c26" roughness={0.28} metalness={0.08} />
          </mesh>
        ))}

        {/* Hanging knit stockings */}
        {stockings.map(([sx, col], idx) => (
          <group
            key={sx}
            ref={(el) => {
              stockingRefs.current[idx] = el;
            }}
            position={[sx, 1.99, 0.6]}
            rotation={[0, 0, sx < 0 ? 0.06 : -0.05]}
          >
            <mesh position={[0, 0.05, -0.02]}>
              <cylinderGeometry args={[0.015, 0.015, 0.1, 8]} />
              <meshStandardMaterial color="#d4a24e" metalness={0.9} roughness={0.22} />
            </mesh>
            <mesh position={[0, -0.08, 0]}>
              <boxGeometry args={[0.2, 0.09, 0.08]} />
              <meshStandardMaterial color="#f1e7d6" roughness={0.96} />
            </mesh>
            <mesh position={[0, -0.29, 0]}>
              <boxGeometry args={[0.17, 0.34, 0.065]} />
              <meshStandardMaterial color={col} roughness={0.9} />
            </mesh>
            <mesh position={[0.075, -0.44, 0]}>
              <capsuleGeometry args={[0.07, 0.11, 6, 10]} />
              <meshStandardMaterial color={col} roughness={0.9} />
            </mesh>
          </group>
        ))}

        {/* Brass candlesticks */}
        {[-1.18, 1.18].map((cx, idx) => (
          <group key={cx} position={[cx, 2.09, 0.42]}>
            <mesh position={[0, 0.03, 0]}>
              <cylinderGeometry args={[0.07, 0.09, 0.06, 14]} />
              <meshStandardMaterial color="#cfa04d" metalness={0.9} roughness={0.22} />
            </mesh>
            <mesh position={[0, 0.16, 0]}>
              <cylinderGeometry args={[0.018, 0.03, 0.22, 10]} />
              <meshStandardMaterial color="#cfa04d" metalness={0.9} roughness={0.22} />
            </mesh>
            <mesh position={[0, 0.36, 0]}>
              <cylinderGeometry args={[0.024, 0.026, 0.22, 10]} />
              <meshStandardMaterial color="#f5ecdc" roughness={0.62} />
            </mesh>
            <mesh
              ref={(el) => {
                candleFlameRefs.current[idx] = el;
              }}
              position={[0, 0.51, 0]}
            >
              <coneGeometry args={[0.018, 0.07, 8]} />
              <meshStandardMaterial
                color="#f5d288"
                emissive="#e68a24"
                emissiveIntensity={0.85}
                roughness={0.9}
              />
            </mesh>
          </group>
        ))}

        {/* Clickable Customizable Framed Canvas Painting above mantle */}
        <group
          position={[0, 2.96, 0.42]}
          name="chimney-painting"
          onClick={(e) => {
            if (!onClickPainting) return;
            e.stopPropagation();
            onClickPainting();
          }}
          onPointerOver={(e) => {
            if (!onClickPainting) return;
            e.stopPropagation();
            setPaintingHovered(true);
          }}
          onPointerOut={() => setPaintingHovered(false)}
        >
          <mesh castShadow>
            <boxGeometry args={[1.68, 1.16, 0.08]} />
            <meshStandardMaterial
              color="#9e7434"
              metalness={0.8}
              roughnessMap={textures.brushedMetalRoughness}
              bumpMap={textures.brushedMetalBump}
              bumpScale={0.005}
              roughness={1}
            />
          </mesh>
          {/* Inner cream mat lip */}
          <mesh position={[0, 0, 0.041]}>
            <boxGeometry args={[1.54, 1.02, 0.012]} />
            <meshStandardMaterial color="#2b2016" roughness={0.78} />
          </mesh>
          {/* Canvas with subtle oil weave bump */}
          <mesh position={[0, 0, 0.049]}>
            <planeGeometry args={[1.46, 0.94]} />
            <meshStandardMaterial
              map={paintingTexture}
              bumpMap={textures.canvasWeaveBump}
              bumpScale={0.006}
              roughness={0.56}
              metalness={0.02}
            />
          </mesh>
        </group>
      </group>

      {/* === 6. REALISTIC BRANCHING CONIFER HOLIDAY TREE === */}
      <HolidayTree3D config={config} anisotropy={maxAniso} onClickTree={onClickTree} />

      {/* === 7. COZY LEFT NOOK: FLOOR LAMP, SIDE TABLE & ARMCHAIR === */}
      <group position={[-2.62, 0, -2.55]} name="cozy-nook">
        <mesh position={[0, 0.03, 0]} receiveShadow>
          <cylinderGeometry args={[0.24, 0.27, 0.06, 20]} />
          <meshStandardMaterial color="#b48a40" metalness={0.86} roughness={0.28} />
        </mesh>
        <mesh position={[0, 0.92, 0]} castShadow>
          <cylinderGeometry args={[0.025, 0.032, 1.76, 12]} />
          <meshStandardMaterial color="#b48a40" metalness={0.86} roughness={0.28} />
        </mesh>
        <mesh position={[0, 1.76, 0]}>
          <cylinderGeometry args={[0.22, 0.34, 0.42, 24, 1, true]} />
          <meshStandardMaterial
            color="#f5e7ce"
            emissive="#ffbd6b"
            emissiveIntensity={0.85}
            roughness={0.86}
            side={THREE.DoubleSide}
          />
        </mesh>
        <pointLight position={[0, 1.65, 0.2]} color="#ffd294" intensity={2.6} distance={6.0} decay={2} />

        <group position={[0.62, 0, 0.34]}>
          <mesh position={[0, 0.56, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.34, 0.34, 0.04, 24]} />
            <meshStandardMaterial color="#3c2416" roughness={0.48} />
          </mesh>
          <mesh position={[0, 0.28, 0]} castShadow>
            <cylinderGeometry args={[0.04, 0.055, 0.54, 12]} />
            <meshStandardMaterial color="#2f1c11" roughness={0.56} />
          </mesh>
          <mesh position={[0, 0.02, 0]} receiveShadow>
            <cylinderGeometry args={[0.2, 0.22, 0.04, 16]} />
            <meshStandardMaterial color="#2f1c11" roughness={0.56} />
          </mesh>
          <mesh position={[-0.08, 0.6, 0.04]} rotation={[0, 0.3, 0]}>
            <boxGeometry args={[0.22, 0.045, 0.16]} />
            <meshStandardMaterial color="#6e2028" roughness={0.78} />
          </mesh>
          <mesh position={[0, 0.642, 0.02]} rotation={[0, -0.15, 0]}>
            <boxGeometry args={[0.19, 0.04, 0.14]} />
            <meshStandardMaterial color="#244234" roughness={0.78} />
          </mesh>
        </group>

        <group position={[-0.78, 0, 0.85]} rotation={[0, 0.85, 0]} castShadow>
          {[
            [-0.28, -0.26],
            [0.28, -0.26],
            [-0.28, 0.26],
            [0.28, 0.26],
          ].map(([ax, az], idx) => (
            <mesh key={idx} position={[ax, 0.11, az]} castShadow>
              <cylinderGeometry args={[0.032, 0.022, 0.22, 10]} />
              <meshStandardMaterial color="#362115" roughness={0.55} />
            </mesh>
          ))}
          <mesh position={[0, 0.31, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.72, 0.2, 0.68]} />
            <meshStandardMaterial color="#382529" roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.68, -0.28]} rotation={[-0.12, 0, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.72, 0.66, 0.16]} />
            <meshStandardMaterial color="#332125" roughness={0.9} />
          </mesh>
          {[-0.36, 0.36].map((rx) => (
            <mesh key={rx} position={[rx, 0.45, 0.02]} castShadow receiveShadow>
              <boxGeometry args={[0.12, 0.28, 0.62]} />
              <meshStandardMaterial color="#2e1d21" roughness={0.9} />
            </mesh>
          ))}
          <mesh position={[0.08, 0.48, -0.14]} rotation={[-0.35, -0.22, 0.08]} castShadow>
            <boxGeometry args={[0.3, 0.28, 0.1]} />
            <meshStandardMaterial color="#4b2a58" roughness={0.88} />
          </mesh>
        </group>
      </group>

      {/* === 8. LOW WALNUT HEARTH COFFEE TABLE === */}
      <group position={[0, 0, TABLE_CENTER_Z]} name="hearth-table">
        <mesh position={[0, TABLE_TOP_Y - 0.035, 0]} castShadow receiveShadow>
          <boxGeometry args={[TABLE_WIDTH, 0.07, TABLE_DEPTH]} />
          <meshPhysicalMaterial
            map={textures.walnutColor}
            bumpMap={textures.walnutBump}
            bumpScale={0.008}
            roughnessMap={textures.walnutRoughness}
            roughness={0.92}
            metalness={0.06}
            clearcoat={0.28}
            clearcoatRoughness={0.32}
          />
        </mesh>
        <mesh position={[0, TABLE_TOP_Y - 0.062, TABLE_DEPTH / 2 - 0.008]}>
          <boxGeometry args={[TABLE_WIDTH - 0.02, 0.016, 0.018]} />
          <meshStandardMaterial
            color="#c99a4a"
            metalness={0.9}
            roughnessMap={textures.brushedMetalRoughness}
            bumpMap={textures.brushedMetalBump}
            bumpScale={0.004}
            roughness={1}
          />
        </mesh>

        {[
          [-TABLE_WIDTH / 2 + 0.18, -TABLE_DEPTH / 2 + 0.16],
          [TABLE_WIDTH / 2 - 0.18, -TABLE_DEPTH / 2 + 0.16],
          [-TABLE_WIDTH / 2 + 0.18, TABLE_DEPTH / 2 - 0.16],
          [TABLE_WIDTH / 2 - 0.18, TABLE_DEPTH / 2 - 0.16],
        ].map(([lx, lz], i) => (
          <group key={i} position={[lx, 0, lz]}>
            <mesh position={[0, 0.19, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[0.048, 0.032, 0.33, 14]} />
              <meshStandardMaterial color="#2f1c11" bumpMap={textures.walnutBump} bumpScale={0.005} roughness={0.48} />
            </mesh>
            <mesh position={[0, RUG_TOP_Y + 0.028, 0]}>
              <cylinderGeometry args={[0.035, 0.031, 0.056, 14]} />
              <meshStandardMaterial
                color="#c99a4a"
                metalness={0.92}
                roughnessMap={textures.brushedMetalRoughness}
                bumpMap={textures.brushedMetalBump}
                bumpScale={0.004}
                roughness={1}
              />
            </mesh>
          </group>
        ))}

        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, RUG_TOP_Y + 0.003, 0]} name="contact-shadow-table">
          <planeGeometry args={[TABLE_WIDTH + 0.55, TABLE_DEPTH + 0.55]} />
          <meshBasicMaterial
            map={textures.contactShadow}
            transparent
            opacity={0.55}
            depthWrite={false}
            polygonOffset
            polygonOffsetFactor={-1}
            polygonOffsetUnits={-1}
          />
        </mesh>

        <mesh position={[0, 0.14, 0]} receiveShadow>
          <boxGeometry args={[TABLE_WIDTH - 0.42, 0.03, TABLE_DEPTH - 0.38]} />
          <meshStandardMaterial color="#2f1c11" roughness={0.58} />
        </mesh>
      </group>

      {/* === 9. OUTDOOR SNOWY PATIO, CONSTELLATIONS, CRATERED MOON & CUSTOMIZABLE PLAQUE === */}
      <OutdoorPatio3D
        anisotropy={maxAniso}
        snowEnabled={snowEnabled}
        signText={config.outdoorSignText}
      />

      {/* Gentle indoor holiday snow motes */}
      {snowEnabled && (
        <points ref={snowIndoorRef} geometry={indoorSnow.geo}>
          <pointsMaterial
            color="#f5ecd8"
            size={0.036}
            map={textures.snowSprite}
            transparent
            opacity={0.55}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </points>
      )}
    </group>
  );
}
