import { Component, useEffect, useMemo, useRef, useState, type MutableRefObject, type ReactNode } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
import type { GiftConfig } from '../shared/giftConfig';
import {
  CAMERA_BOX_INSPECT_POS,
  CAMERA_BOX_INSPECT_TARGET,
  CAMERA_CAT_SLEEP_POS,
  CAMERA_CAT_SLEEP_TARGET,
  CAMERA_DOOR_POS,
  CAMERA_DOOR_TARGET,
  CAMERA_FAR,
  CAMERA_FIREPLACE_POS,
  CAMERA_FIREPLACE_TARGET,
  CAMERA_FOV,
  CAMERA_GIFT_INSPECT_POS,
  CAMERA_GIFT_INSPECT_TARGET,
  CAMERA_HERO_POS,
  CAMERA_HERO_TARGET,
  CAMERA_NEAR,
  CAMERA_OPEN_POS,
  CAMERA_OPEN_TARGET,
  CAMERA_PAINTING_POS,
  CAMERA_PAINTING_TARGET,
  CAMERA_PATIO_CAT_POS,
  CAMERA_PATIO_CAT_TARGET,
  CAMERA_PATIO_POS,
  CAMERA_PATIO_SIGN_POS,
  CAMERA_PATIO_SIGN_TARGET,
  CAMERA_PATIO_STANDING_POS,
  CAMERA_PATIO_STANDING_TARGET,
  CAMERA_PATIO_TARGET,
  CAMERA_TABLE_WIDE_POS,
  CAMERA_TABLE_WIDE_TARGET,
  CAMERA_TREE_POS,
  CAMERA_TREE_TARGET,
  CAMERA_WINDOW_POS,
  CAMERA_WINDOW_TARGET,
  DEFAULT_EXPOSURE,
  QUALITY_PRESETS,
  ROOM_BACK_Z,
  ROOM_FRONT_Z,
  ROOM_HEIGHT,
  ROOM_LEFT_X,
  ROOM_RIGHT_X,
  type RenderQuality,
  type UnwrapStage,
} from './constants';
import { SCRATCH_VEC3_A, SCRATCH_VEC3_B, clampDelta, dampExp } from './animationUtils';
import { hasWebGLSupport, isSoftwareWebGL } from './glDetect';
import { disposeRoomTextures } from './textures';
import { RoomEnvironment3D } from './RoomEnvironment3D';
import { GiftBox3D, type ExtractedState, type KeepsakeId } from './GiftBox3D';
import { CatPet3D, type CatStateMode } from './CatPet3D';
import { PostFX } from './PostFX';
import { auditScene } from './sceneAudit';

export type CameraPreset =
  | 'hero'
  | 'open'
  | 'table_wide'
  | 'gift'
  | 'box'
  | 'cat_sleep'
  | 'fireplace'
  | 'painting'
  | 'tree'
  | 'window'
  | 'door'
  | 'patio'
  | 'patio_moon'
  | 'patio_cat';

interface ChristmasSceneProps {
  config: GiftConfig;
  unwrapStage: UnwrapStage;
  extracted: ExtractedState;
  doorOpen: boolean;
  patioWalkToSnow?: boolean;
  cameraPreset: CameraPreset;
  quality: RenderQuality;
  exposure?: number;
  dofEnabled?: boolean;
  autoTrackCat: boolean;
  onAdvanceUnwrap: (nextStage?: UnwrapStage) => void;
  onExtractItem: (item: KeepsakeId) => void;
  onToggleDoor: () => void;
  onClickTree: () => void;
  onClickFireplace: () => void;
  onClickPainting: () => void;
  onPetCat: (mode: CatStateMode) => void;
  onCatFocusRequest: (mode: CatStateMode) => void;
  onPatioMoonReady?: () => void;
  onInspectBox: () => void;
  onInspectLetter: () => void;
  onInspectPhotos: () => void;
  onInspectGift: () => void;
}

function clampCameraToBounds(pos: THREE.Vector3, isPatio: boolean): void {
  if (isPatio) {
    // Generous snowy yard envelope so orbiting 360° around the cat deep in the snow never clips or stalls
    pos.x = THREE.MathUtils.clamp(pos.x, -18.8, ROOM_LEFT_X - 0.32);
    pos.z = THREE.MathUtils.clamp(pos.z, -8.8, 8.8);
    pos.y = THREE.MathUtils.clamp(pos.y, 0.16, 6.5);
  } else {
    // Hard concrete room walls, floor, and ceiling — camera view can NEVER pass through!
    pos.x = THREE.MathUtils.clamp(pos.x, ROOM_LEFT_X + 0.38, ROOM_RIGHT_X - 0.38);
    pos.z = THREE.MathUtils.clamp(pos.z, ROOM_BACK_Z + 0.42, ROOM_FRONT_Z - 0.38);
    pos.y = THREE.MathUtils.clamp(pos.y, 0.24, ROOM_HEIGHT - 0.28);
  }
}

function getPresetPose(preset: CameraPreset): {
  pos: [number, number, number];
  target: [number, number, number];
  focusDist: number;
  maxDist: number;
} {
  // Comfortable zoom-in AND zoom-out distances inside the concrete walls (and outside on porch)
  const indoorMax = 4.25;
  switch (preset) {
    case 'open':
      return {
        pos: CAMERA_OPEN_POS,
        target: CAMERA_OPEN_TARGET,
        focusDist: 2.15,
        maxDist: indoorMax,
      };
    case 'table_wide':
      return {
        pos: CAMERA_TABLE_WIDE_POS,
        target: CAMERA_TABLE_WIDE_TARGET,
        focusDist: 3.15,
        maxDist: 4.85,
      };
    case 'gift':
      return {
        pos: CAMERA_GIFT_INSPECT_POS,
        target: CAMERA_GIFT_INSPECT_TARGET,
        focusDist: 1.15,
        maxDist: indoorMax,
      };
    case 'box':
      return {
        pos: CAMERA_BOX_INSPECT_POS,
        target: CAMERA_BOX_INSPECT_TARGET,
        focusDist: 1.25,
        maxDist: indoorMax,
      };
    case 'cat_sleep':
      return {
        pos: CAMERA_CAT_SLEEP_POS,
        target: CAMERA_CAT_SLEEP_TARGET,
        focusDist: 1.0,
        maxDist: indoorMax,
      };
    case 'fireplace':
      return {
        pos: CAMERA_FIREPLACE_POS,
        target: CAMERA_FIREPLACE_TARGET,
        focusDist: 4.1,
        maxDist: 5.2,
      };
    case 'painting':
      return {
        pos: CAMERA_PAINTING_POS,
        target: CAMERA_PAINTING_TARGET,
        focusDist: 2.3,
        maxDist: 4.8,
      };
    case 'tree':
      return {
        pos: CAMERA_TREE_POS,
        target: CAMERA_TREE_TARGET,
        focusDist: 3.9,
        maxDist: 5.2,
      };
    case 'window':
      return {
        pos: CAMERA_WINDOW_POS,
        target: CAMERA_WINDOW_TARGET,
        focusDist: 4.1,
        maxDist: 5.4,
      };
    case 'door':
      return {
        pos: CAMERA_DOOR_POS,
        target: CAMERA_DOOR_TARGET,
        focusDist: 2.65,
        maxDist: 4.6,
      };
    case 'patio':
      return {
        pos: CAMERA_PATIO_POS,
        target: CAMERA_PATIO_TARGET,
        focusDist: 3.5,
        maxDist: 10.5,
      };
    case 'patio_moon':
      return {
        pos: CAMERA_PATIO_STANDING_POS,
        target: CAMERA_PATIO_STANDING_TARGET,
        focusDist: 5.4,
        maxDist: 10.5,
      };
    case 'patio_cat':
      return {
        pos: CAMERA_PATIO_CAT_POS,
        target: CAMERA_PATIO_CAT_TARGET,
        focusDist: 1.55,
        maxDist: 6.5,
      };
    case 'hero':
    default:
      return {
        pos: CAMERA_HERO_POS,
        target: CAMERA_HERO_TARGET,
        focusDist: 2.25,
        maxDist: indoorMax,
      };
  }
}

function ProceduralStudioIBL() {
  const { gl, scene } = useThree();

  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    pmrem.compileEquirectangularShader();

    const envScene = new RoomEnvironment();
    const warmPanelGeo = new THREE.PlaneGeometry(5.5, 3.0);
    const warmPanelMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#e6b885').multiplyScalar(1.0) });
    const warmPanel = new THREE.Mesh(warmPanelGeo, warmPanelMat);
    warmPanel.position.set(0, 1.2, -7.2);
    envScene.add(warmPanel);

    const coolPanelGeo = new THREE.PlaneGeometry(4.5, 4.0);
    const coolPanelMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#8cb6ee').multiplyScalar(0.85) });
    const coolPanel = new THREE.Mesh(coolPanelGeo, coolPanelMat);
    coolPanel.position.set(-7.2, 2.4, -0.8);
    coolPanel.rotation.y = Math.PI / 2;
    envScene.add(coolPanel);

    const keyPanelGeo = new THREE.PlaneGeometry(6.0, 4.0);
    const keyPanelMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#f7ebd8').multiplyScalar(0.95) });
    const keyPanel = new THREE.Mesh(keyPanelGeo, keyPanelMat);
    keyPanel.position.set(3.0, 6.2, 4.5);
    keyPanel.rotation.x = Math.PI / 2;
    envScene.add(keyPanel);

    const envRT = pmrem.fromScene(envScene, 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.72;

    warmPanelGeo.dispose();
    warmPanelMat.dispose();
    coolPanelGeo.dispose();
    coolPanelMat.dispose();
    keyPanelGeo.dispose();
    keyPanelMat.dispose();
    envScene.dispose();
    pmrem.dispose();

    return () => {
      scene.environment = null;
      envRT.dispose();
    };
  }, [gl, scene]);

  return null;
}

function SceneAuditor({ triggerKey }: { triggerKey: string }) {
  const { scene } = useThree();
  useEffect(() => {
    const id = window.setTimeout(() => {
      auditScene(scene);
    }, 350);
    return () => window.clearTimeout(id);
  }, [scene, triggerKey]);
  return null;
}

function RendererConfigSync({
  dprCap,
  exposure,
  shadowType,
}: {
  dprCap: number;
  exposure: number;
  shadowType: boolean;
}) {
  const { gl } = useThree();

  useEffect(() => {
    gl.outputColorSpace = THREE.SRGBColorSpace;
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = exposure;
    gl.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
    gl.shadowMap.enabled = shadowType;
    gl.shadowMap.type = THREE.PCFSoftShadowMap;
    gl.shadowMap.needsUpdate = true;
  }, [gl, dprCap, exposure, shadowType]);

  return null;
}

interface CameraRigProps {
  preset: CameraPreset;
  isSoftwareGl: boolean;
  catWorldPosRef: MutableRefObject<THREE.Vector3>;
  autoTrackCat: boolean;
  onPatioMoonReady?: () => void;
}

/**
 * Camera rig:
 * - Full 360° horizontal + wide vertical rotation (never goes beneath the floor)
 * - Both zoom IN and zoom OUT smoothly inside the room and on the porch/snow yard
 * - Hard concrete wall/floor/ceiling collision clamp every frame so view can never clip through walls
 * - Smoothly auto-rotates & always looks at the pet cat whenever it hops into the box or walks outside
 */
function CameraRig({
  preset,
  isSoftwareGl,
  catWorldPosRef,
  autoTrackCat,
  onPatioMoonReady,
}: CameraRigProps) {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera } = useThree();
  const isTransitioning = useRef(true);
  const userInteracted = useRef(false);
  const idleDriftStrength = useRef(0);
  const patioElapsedRef = useRef(0);
  const patioTourDoneRef = useRef(false);
  const moonReadyFiredRef = useRef(false);
  const isPatio = preset === 'patio' || preset === 'patio_moon' || preset === 'patio_cat';
  const isPatioTour = preset === 'patio';

  useEffect(() => {
    isTransitioning.current = true;
    userInteracted.current = false;
    idleDriftStrength.current = 0;
    if (preset === 'patio') {
      patioElapsedRef.current = 0;
      patioTourDoneRef.current = false;
      moonReadyFiredRef.current = false;
    }
  }, [preset]);

  // Whenever the cat jumps to the box or walks outside, gently re-enable cat look-at
  useEffect(() => {
    if (autoTrackCat) {
      userInteracted.current = false;
    }
  }, [autoTrackCat]);

  const pose = getPresetPose(preset);

  useFrame((state, delta) => {
    const dt = clampDelta(delta);
    const controls = controlsRef.current;
    if (!controls) return;

    const p = pose.pos;
    const t = pose.target;
    const elapsed = state.clock.elapsedTime;

    // 4-step outdoor patio tour:
    // 1) follow cat out doorway -> 2) view customizable sign -> 3) follow cat walking off step deep into the snow leaving paw prints -> 4) settle RIGHT BEHIND the cat looking over its back at the moon & stars!
    if (isPatioTour && !patioTourDoneRef.current && !userInteracted.current) {
      patioElapsedRef.current += dt;
      const pe = patioElapsedRef.current;

      if (pe < 3.0) {
        // Phase 1: Watch and follow the cat walking out through the open door
        camera.position.x = dampExp(camera.position.x, CAMERA_PATIO_POS[0], 3.0, dt);
        camera.position.y = dampExp(camera.position.y, CAMERA_PATIO_POS[1], 3.0, dt);
        camera.position.z = dampExp(camera.position.z, CAMERA_PATIO_POS[2], 3.0, dt);
        controls.target.x = dampExp(controls.target.x, catWorldPosRef.current.x, 3.8, dt);
        controls.target.y = dampExp(controls.target.y, catWorldPosRef.current.y, 3.8, dt);
        controls.target.z = dampExp(controls.target.z, catWorldPosRef.current.z, 3.8, dt);
      } else if (pe < 6.0) {
        // Phase 2: Glide cleanly up to the customizable carved wood sign ("-lloyd was here")
        camera.position.x = dampExp(camera.position.x, CAMERA_PATIO_SIGN_POS[0], 2.8, dt);
        camera.position.y = dampExp(camera.position.y, CAMERA_PATIO_SIGN_POS[1], 2.8, dt);
        camera.position.z = dampExp(camera.position.z, CAMERA_PATIO_SIGN_POS[2], 2.8, dt);
        controls.target.x = dampExp(controls.target.x, CAMERA_PATIO_SIGN_TARGET[0], 3.2, dt);
        controls.target.y = dampExp(controls.target.y, CAMERA_PATIO_SIGN_TARGET[1], 3.2, dt);
        controls.target.z = dampExp(controls.target.z, CAMERA_PATIO_SIGN_TARGET[2], 3.2, dt);
      } else if (pe < 10.6) {
        // Phase 3: Return behind the cat and follow as it walks deep into the snow leaving paw prints
        camera.position.x = dampExp(camera.position.x, CAMERA_PATIO_STANDING_POS[0], 2.1, dt);
        camera.position.y = dampExp(camera.position.y, CAMERA_PATIO_STANDING_POS[1], 2.1, dt);
        camera.position.z = dampExp(camera.position.z, CAMERA_PATIO_STANDING_POS[2], 2.1, dt);
        controls.target.x = dampExp(controls.target.x, catWorldPosRef.current.x, 3.2, dt);
        controls.target.y = dampExp(controls.target.y, catWorldPosRef.current.y + 0.08, 3.2, dt);
        controls.target.z = dampExp(controls.target.z, catWorldPosRef.current.z, 3.2, dt);
      } else if (pe < 13.4) {
        // Phase 4: Settle smoothly behind the cat framing its back, footprints, detailed moon & twinkling stars!
        camera.position.x = dampExp(camera.position.x, CAMERA_PATIO_STANDING_POS[0], 2.6, dt);
        camera.position.y = dampExp(camera.position.y, CAMERA_PATIO_STANDING_POS[1], 2.6, dt);
        camera.position.z = dampExp(camera.position.z, CAMERA_PATIO_STANDING_POS[2], 2.6, dt);
        controls.target.x = dampExp(controls.target.x, CAMERA_PATIO_STANDING_TARGET[0], 2.5, dt);
        controls.target.y = dampExp(controls.target.y, CAMERA_PATIO_STANDING_TARGET[1], 2.5, dt);
        controls.target.z = dampExp(controls.target.z, CAMERA_PATIO_STANDING_TARGET[2], 2.5, dt);
        if (!moonReadyFiredRef.current && pe >= 11.4) {
          moonReadyFiredRef.current = true;
          onPatioMoonReady?.();
        }
      } else {
        patioTourDoneRef.current = true;
        if (!moonReadyFiredRef.current) {
          moonReadyFiredRef.current = true;
          onPatioMoonReady?.();
        }
      }

      controls.update();
      clampCameraToBounds(camera.position, true);
      return;
    }

    if (autoTrackCat && !userInteracted.current) {
      // Smoothly keep focused right on the cat when hopping onto the box or being petted
      controls.target.x = dampExp(controls.target.x, catWorldPosRef.current.x, 3.6, dt);
      controls.target.y = dampExp(controls.target.y, catWorldPosRef.current.y, 3.6, dt);
      controls.target.z = dampExp(controls.target.z, catWorldPosRef.current.z, 3.6, dt);
      controls.update();
      clampCameraToBounds(camera.position, isPatio);
      return;
    }

    const targetDrift = userInteracted.current ? 0 : 1;
    idleDriftStrength.current = dampExp(idleDriftStrength.current, targetDrift, 2.5, dt);
    const breatheX = Math.sin(elapsed * 0.34) * 0.02 * idleDriftStrength.current;
    const breatheY = Math.cos(elapsed * 0.43) * 0.014 * idleDriftStrength.current;

    if (isTransitioning.current) {
      SCRATCH_VEC3_A.set(p[0] + breatheX, p[1] + breatheY, p[2]);
      SCRATCH_VEC3_B.set(t[0], t[1], t[2]);

      camera.position.x = dampExp(camera.position.x, SCRATCH_VEC3_A.x, 3.8, dt);
      camera.position.y = dampExp(camera.position.y, SCRATCH_VEC3_A.y, 3.8, dt);
      camera.position.z = dampExp(camera.position.z, SCRATCH_VEC3_A.z, 3.8, dt);

      controls.target.x = dampExp(controls.target.x, SCRATCH_VEC3_B.x, 4.1, dt);
      controls.target.y = dampExp(controls.target.y, SCRATCH_VEC3_B.y, 4.1, dt);
      controls.target.z = dampExp(controls.target.z, SCRATCH_VEC3_B.z, 4.1, dt);
      controls.update();

      if (
        camera.position.distanceTo(SCRATCH_VEC3_A) < 0.015 &&
        controls.target.distanceTo(SCRATCH_VEC3_B) < 0.015
      ) {
        isTransitioning.current = false;
      }
    } else if (!userInteracted.current && !isSoftwareGl) {
      controls.target.x = dampExp(controls.target.x, t[0] + breatheX * 0.14, 2.0, dt);
      controls.target.y = dampExp(controls.target.y, t[1] + breatheY * 0.14, 2.0, dt);
      controls.update();
    } else {
      controls.update();
    }

    // Always enforce solid wall/floor/ceiling collision every single frame
    clampCameraToBounds(camera.position, isPatio);
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping={!isSoftwareGl}
      dampingFactor={0.055}
      enablePan={false}
      enableZoom={true}
      minDistance={0.25}
      maxDistance={pose.maxDist}
      minPolarAngle={0.08}
      maxPolarAngle={Math.PI * 0.56}
      autoRotate={autoTrackCat && !userInteracted.current && !isPatio}
      autoRotateSpeed={1.15}
      onStart={() => {
        isTransitioning.current = false;
        userInteracted.current = true;
        patioTourDoneRef.current = true;
      }}
    />
  );
}

class SceneErrorBoundary extends Component<
  { children: ReactNode; fallback: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

function StaticFallback({
  title,
  onAdvanceUnwrap,
  isWrapped,
}: {
  title: string;
  onAdvanceUnwrap: () => void;
  isWrapped: boolean;
}) {
  return (
    <div className="w-full h-full flex flex-col items-center justify-center bg-[#18110d] text-[#faf4ea] p-8 text-center">
      {title.trim() && <h2 className="font-display text-3xl mb-3">{title.trim()}</h2>}
      <p className="text-sm text-[#d9cbb8] max-w-md mb-6">
        Your browser paused 3D rendering. You can still unwrap your gift keepsake, read the letter,
        and inspect the Polaroid photo strip below.
      </p>
      <button
        type="button"
        onClick={onAdvanceUnwrap}
        className="px-6 py-2.5 rounded-lg bg-[#8f242c] text-[#faf4ea] text-sm font-medium hover:bg-[#a62c35] transition-colors"
      >
        {isWrapped ? 'Unwrap Gift' : 'Reset Gift'}
      </button>
    </div>
  );
}

export function ChristmasScene(props: ChristmasSceneProps) {
  const isSoftwareGl = useMemo(() => isSoftwareWebGL(), []);
  const webglAvailable = useMemo(() => hasWebGLSupport(), []);
  const [contextLost, setContextLost] = useState(false);
  const cleanupRef = useRef<(() => void) | null>(null);
  const catWorldPosRef = useRef(new THREE.Vector3(-1.82, 0.2, 0.56));

  const effectiveQuality: RenderQuality = isSoftwareGl ? 'low' : props.quality;
  const preset = QUALITY_PRESETS[effectiveQuality];
  const exposure = props.exposure ?? DEFAULT_EXPOSURE;
  const focusDistance = getPresetPose(props.cameraPreset).focusDist;
  const isPatioView =
    props.cameraPreset === 'patio' ||
    props.cameraPreset === 'patio_moon' ||
    props.cameraPreset === 'patio_cat';

  useEffect(() => {
    return () => {
      cleanupRef.current?.();
      disposeRoomTextures();
    };
  }, []);

  if (!webglAvailable || contextLost) {
    return (
      <StaticFallback
        title={props.config.siteTitle}
        onAdvanceUnwrap={() => props.onAdvanceUnwrap(props.unwrapStage === 'wrapped' ? 'untie_ribbon' : 'wrapped')}
        isWrapped={props.unwrapStage === 'wrapped'}
      />
    );
  }

  return (
    <SceneErrorBoundary
      fallback={
        <StaticFallback
          title={props.config.siteTitle}
          onAdvanceUnwrap={() => props.onAdvanceUnwrap(props.unwrapStage === 'wrapped' ? 'untie_ribbon' : 'wrapped')}
          isWrapped={props.unwrapStage === 'wrapped'}
        />
      }
    >
      <div className="w-full h-full relative bg-[#0b1018]">
        <Canvas
          shadows={preset.enableShadows ? 'percentage' : false}
          dpr={isSoftwareGl ? 1 : [1, preset.dprCap]}
          camera={{ position: CAMERA_HERO_POS, fov: CAMERA_FOV, near: CAMERA_NEAR, far: CAMERA_FAR }}
          gl={{
            antialias: preset.antialias,
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: exposure,
            outputColorSpace: THREE.SRGBColorSpace,
            powerPreference: 'high-performance',
            stencil: false,
          }}
          onCreated={({ gl }) => {
            cleanupRef.current?.();
            const canvas = gl.domElement;
            const handleLost = (e: Event) => {
              e.preventDefault();
              setContextLost(true);
            };
            const handleRestored = () => {
              setContextLost(false);
            };
            canvas.addEventListener('webglcontextlost', handleLost, false);
            canvas.addEventListener('webglcontextrestored', handleRestored, false);
            cleanupRef.current = () => {
              canvas.removeEventListener('webglcontextlost', handleLost, false);
              canvas.removeEventListener('webglcontextrestored', handleRestored, false);
            };
          }}
        >
          <color attach="background" args={[isPatioView ? '#060c18' : '#0b1018']} />
          <fogExp2 attach="fog" args={[isPatioView ? '#091224' : '#110d0b', isPatioView ? 0.015 : 0.036]} />

          <RendererConfigSync
            dprCap={preset.dprCap}
            exposure={exposure}
            shadowType={preset.enableShadows}
          />

          <ProceduralStudioIBL />

          <hemisphereLight args={['#9abae2', '#442716', 0.48]} />

          <directionalLight
            position={[2.5, 4.5, 3.2]}
            color="#ffe6c8"
            intensity={1.65}
            castShadow={preset.enableShadows}
            shadow-mapSize={[preset.shadowSizeKey, preset.shadowSizeKey]}
            shadow-radius={preset.shadowRadius}
            shadow-camera-near={0.6}
            shadow-camera-far={12.5}
            shadow-camera-left={-4.6}
            shadow-camera-right={4.6}
            shadow-camera-top={4.4}
            shadow-camera-bottom={-3.4}
            shadow-bias={-0.00035}
            shadow-normalBias={0.022}
          />

          <directionalLight
            position={[-4.8, 2.7, -1.2]}
            color="#8cb4ea"
            intensity={0.48}
            castShadow={preset.enableShadows}
            shadow-mapSize={[preset.shadowSizeFill, preset.shadowSizeFill]}
            shadow-camera-near={0.6}
            shadow-camera-far={11.5}
            shadow-camera-left={-3.8}
            shadow-camera-right={3.8}
            shadow-camera-top={3.6}
            shadow-camera-bottom={-3.0}
            shadow-bias={-0.0005}
            shadow-normalBias={0.02}
          />

          <directionalLight
            position={[-0.6, 2.8, -3.6]}
            color="#ffd8aa"
            intensity={0.45}
          />

          <RoomEnvironment3D
            snowEnabled={props.config.snowEnabled}
            config={props.config}
            doorOpen={props.doorOpen}
            isSoftwareGl={isSoftwareGl || !preset.enableTransmission}
            anisotropy={preset.anisotropyCap}
            onToggleDoor={props.onToggleDoor}
            onClickTree={props.onClickTree}
            onClickFireplace={props.onClickFireplace}
            onClickPainting={props.onClickPainting}
          />

          <GiftBox3D
            config={props.config}
            unwrapStage={props.unwrapStage}
            extracted={props.extracted}
            isSoftwareGl={isSoftwareGl || !preset.enableTransmission}
            anisotropy={preset.anisotropyCap}
            onAdvanceUnwrap={props.onAdvanceUnwrap}
            onExtractItem={props.onExtractItem}
            onInspectBox={props.onInspectBox}
            onInspectLetter={props.onInspectLetter}
            onInspectPhotos={props.onInspectPhotos}
            onInspectGift={props.onInspectGift}
          />

          <CatPet3D
            unwrapStage={props.unwrapStage}
            allExtracted={props.extracted.gift && props.extracted.letter && props.extracted.photos}
            isOutside={isPatioView}
            patioWalkToSnow={props.patioWalkToSnow}
            variant={props.config.catVariant}
            catWorldPosRef={catWorldPosRef}
            onPetCat={props.onPetCat}
            onCatFocusRequest={props.onCatFocusRequest}
          />

          <CameraRig
            preset={props.cameraPreset}
            isSoftwareGl={isSoftwareGl}
            catWorldPosRef={catWorldPosRef}
            autoTrackCat={props.autoTrackCat}
            onPatioMoonReady={props.onPatioMoonReady}
          />

          <PostFX
            preset={preset}
            dofEnabled={Boolean(props.dofEnabled && effectiveQuality === 'high')}
            focusDistance={focusDistance}
            exposure={exposure}
          />

          <SceneAuditor triggerKey={`${effectiveQuality}-${props.config.giftType}`} />
        </Canvas>
      </div>
    </SceneErrorBoundary>
  );
}
