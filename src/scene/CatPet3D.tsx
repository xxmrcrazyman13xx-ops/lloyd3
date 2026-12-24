import { useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  BOX_OPEN_POS,
  DOOR_CENTER_Z,
  MOON_WORLD_POS,
  PATIO_SNOW_TARGET_POS,
  PORCH_DECK_TOP_Y,
  PORCH_STEP_TOP_Y,
  ROOM_LEFT_X,
  RUG_TOP_Y,
  SNOW_GROUND_Y,
  TABLE_TOP_Y,
  type UnwrapStage,
} from './constants';
import { clampDelta, dampExp } from './animationUtils';
import { getRoomTextures } from './textures';
import { CAT_VARIANT_OPTIONS, type CatVariant } from '../shared/giftConfig';

export type CatStateMode =
  | 'floor_idle'
  | 'table_watch'
  | 'box_sleep'
  | 'patio_follow'
  | 'patio_snow';

interface CatPet3DProps {
  unwrapStage: UnwrapStage;
  allExtracted: boolean;
  isOutside: boolean;
  patioWalkToSnow?: boolean;
  variant?: CatVariant;
  catWorldPosRef?: MutableRefObject<THREE.Vector3>;
  onPetCat: (mode: CatStateMode) => void;
  onCatFocusRequest?: (mode: CatStateMode) => void;
}

const FLOOR_HOME_POS = new THREE.Vector3(-1.82, RUG_TOP_Y, 0.56);
// Right edge of the walnut table (well clear of the open box on the left & keepsake slots!)
const TABLE_WATCH_POS = new THREE.Vector3(1.52, TABLE_TOP_Y, -0.14);
// Flat unfolded box center base sits ~0.056 above TABLE_TOP_Y (flush on the tissue pad!)
const BOX_SLEEP_POS = new THREE.Vector3(BOX_OPEN_POS[0], BOX_OPEN_POS[1] + 0.06, BOX_OPEN_POS[2]);
// Spot on the area rug where the cat lands/launches when moving between floor and table
const RUG_EXIT_POS = new THREE.Vector3(-1.55, RUG_TOP_Y, 0.62);
// Doorway ground waypoints so the cat walks cleanly on the floor through the open door (never levitating!)
const DOOR_IN_POS = new THREE.Vector3(ROOM_LEFT_X + 0.72, 0.0, DOOR_CENTER_Z);
const DOOR_THRESHOLD_POS = new THREE.Vector3(ROOM_LEFT_X - 0.38, 0.0, DOOR_CENTER_Z);
// Just outside the left patio door on the snowy cedar porch next to the viewer
const PATIO_FOLLOW_POS = new THREE.Vector3(ROOM_LEFT_X - 1.18, PORCH_DECK_TOP_Y, DOOR_CENTER_Z - 0.54);
// Grounded porch edge -> stair step -> open snowy clearing -> far moonlit spot
const PORCH_EDGE_POS = new THREE.Vector3(-8.12, PORCH_DECK_TOP_Y, 0.78);
const PORCH_STEP_POS = new THREE.Vector3(-8.6, PORCH_STEP_TOP_Y, 0.74);
const SNOW_LAND_POS = new THREE.Vector3(-9.08, SNOW_GROUND_Y, 0.44);
const PATIO_SNOW_POS = new THREE.Vector3(
  PATIO_SNOW_TARGET_POS[0],
  PATIO_SNOW_TARGET_POS[1],
  PATIO_SNOW_TARGET_POS[2],
);
const MOON_FACE_YAW = Math.atan2(
  MOON_WORLD_POS[0] - PATIO_SNOW_POS.x,
  MOON_WORLD_POS[2] - PATIO_SNOW_POS.z,
);

const MAX_PAW_PRINTS = 64;

type WaypointStep = {
  pos: THREE.Vector3;
  kind: 'walk' | 'hop';
  speed?: number;
};

// Scratch vectors/matrices for smooth zero-allocation movement & snow footprints
const _delta = new THREE.Vector3();
const _pawDummy = new THREE.Object3D();

/**
 * Cozy articulated 3D ginger-and-cream tabby pet cat:
 * - Warm PBR fur sheen, cream muzzle/chest/paws, pink nose & inner ears, amber eyes that blink & close when sleeping
 * - Behavior state machine:
 *   1. Wrapped / idle: sits warmly on the rug near the hearth looking at the viewer
 *   2. Gift opening / unpacking: jumps in a parabolic arc up onto the walnut table to watch curiously
 *   3. All 3 keepsakes removed from box: hops onto the flat open box pad, curls up tightly & sleeps with gentle breathing
 *   4. Stepping outside to the patio: hops off table onto rug, walks across floor, steps through the open left doorway, and walks onto the porch beside you!
 * - Clicking the cat anytime plays a gentle meow and ear/tail perk animation.
 */
export function CatPet3D({
  unwrapStage,
  allExtracted,
  isOutside,
  patioWalkToSnow = false,
  variant = 'ginger',
  catWorldPosRef,
  onPetCat,
  onCatFocusRequest,
}: CatPet3DProps) {
  const palette = useMemo(
    () => CAT_VARIANT_OPTIONS.find((v) => v.value === variant) || CAT_VARIANT_OPTIONS[0],
    [variant],
  );
  const textures = useMemo(() => getRoomTextures(4), []);
  const rootRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const earLRef = useRef<THREE.Group>(null);
  const earRRef = useRef<THREE.Group>(null);
  const eyeLRef = useRef<THREE.Mesh>(null);
  const eyeRRef = useRef<THREE.Mesh>(null);
  const tailBaseRef = useRef<THREE.Group>(null);
  const tailMidRef = useRef<THREE.Group>(null);
  const legRefs = useRef<Array<THREE.Group | null>>([null, null, null, null]);
  const [hovered, setHovered] = useState(false);

  const meowPerkRef = useRef(0);
  const waypointsRef = useRef<WaypointStep[]>([]);
  const activeHopRef = useRef<{ active: boolean; t: number; from: THREE.Vector3; to: THREE.Vector3; peak: number }>({
    active: false,
    t: 0,
    from: FLOOR_HOME_POS.clone(),
    to: TABLE_WATCH_POS.clone(),
    peak: 0.44,
  });
  const currentPosRef = useRef(FLOOR_HOME_POS.clone());
  const prevModeRef = useRef<CatStateMode>('floor_idle');
  const walkCycleRef = useRef(0);
  const pawMeshRef = useRef<THREE.InstancedMesh>(null);
  const pawCountRef = useRef(0);
  const pawSideRef = useRef(1);
  const lastPawPosRef = useRef(new THREE.Vector3(999, 999, 999));

  const clearPawPrints = () => {
    pawCountRef.current = 0;
    lastPawPosRef.current.set(999, 999, 999);
    const mesh = pawMeshRef.current;
    if (mesh) {
      mesh.count = 0;
      mesh.instanceMatrix.needsUpdate = true;
    }
  };

  // Ensure zero uninitialized prints render at world origin before the cat walks onto snow
  useEffect(() => {
    if (pawMeshRef.current) {
      pawMeshRef.current.count = 0;
      pawMeshRef.current.instanceMatrix.needsUpdate = true;
    }
  }, []);

  const stampPawPrint = (x: number, z: number, yaw: number, lateralOffset: number) => {
    const mesh = pawMeshRef.current;
    if (!mesh || pawCountRef.current >= MAX_PAW_PRINTS) return;
    // Perpendicular right vector relative to forward heading (sin(yaw), cos(yaw))
    const rightX = Math.cos(yaw);
    const rightZ = -Math.sin(yaw);
    _pawDummy.position.set(x + rightX * lateralOffset, SNOW_GROUND_Y + 0.006, z + rightZ * lateralOffset);
    _pawDummy.rotation.set(-Math.PI / 2, 0, yaw + Math.PI);
    _pawDummy.scale.set(1.0, 1.0, 1.0);
    _pawDummy.updateMatrix();
    mesh.setMatrixAt(pawCountRef.current, _pawDummy.matrix);
    pawCountRef.current += 1;
    mesh.count = pawCountRef.current;
    mesh.instanceMatrix.needsUpdate = true;
  };

  const mode: CatStateMode = isOutside
    ? patioWalkToSnow
      ? 'patio_snow'
      : 'patio_follow'
    : unwrapStage === 'wrapped'
    ? 'floor_idle'
    : allExtracted
    ? 'box_sleep'
    : 'table_watch';

  useEffect(() => {
    if (hovered) document.body.style.cursor = 'pointer';
    return () => {
      if (hovered) document.body.style.cursor = 'auto';
    };
  }, [hovered]);

  // Calibrated PBR fur & eye materials driven live by selected cat coat variant
  const furOrange = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: palette.body,
        roughness: 0.9,
        metalness: 0,
        sheen: 0.55,
        sheenColor: palette.sheen,
        sheenRoughness: 0.72,
        bumpMap: textures.matteGrainBump,
        bumpScale: 0.008,
      }),
    [palette.body, palette.sheen, textures.matteGrainBump],
  );

  const furStripe = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: palette.stripe,
        roughness: 0.92,
        metalness: 0,
        sheen: 0.35,
        sheenColor: palette.sheen,
        bumpMap: textures.matteGrainBump,
        bumpScale: 0.009,
      }),
    [palette.stripe, palette.sheen, textures.matteGrainBump],
  );

  const furCream = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: palette.cream,
        roughness: 0.92,
        metalness: 0,
        sheen: 0.45,
        sheenColor: palette.sheen,
        bumpMap: textures.matteGrainBump,
        bumpScale: 0.007,
      }),
    [palette.cream, palette.sheen, textures.matteGrainBump],
  );

  const pinkMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: palette.earPink,
        roughness: 0.55,
      }),
    [palette.earPink],
  );

  const eyeAmberMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: palette.eye,
        emissive: palette.eyeEmissive,
        emissiveIntensity: 0.25,
        roughness: 0.14,
        metalness: 0.1,
      }),
    [palette.eye, palette.eyeEmissive],
  );

  const pupilMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#120f0c',
        roughness: 0.08,
      }),
    [],
  );

  useEffect(() => {
    return () => {
      furOrange.dispose();
      furStripe.dispose();
      furCream.dispose();
      pinkMat.dispose();
      eyeAmberMat.dispose();
      pupilMat.dispose();
    };
  }, [furOrange, furStripe, furCream, pinkMat, eyeAmberMat, pupilMat]);

  // Queue grounded waypoints & parabolic table hops on state changes
  useEffect(() => {
    const prev = prevModeRef.current;
    prevModeRef.current = mode;
    if (prev === mode) return;

    const from = currentPosRef.current;
    const isCurrentlyOutside = from.x < ROOM_LEFT_X + 0.08;
    const isElevated = from.y > 0.14;
    const queue: WaypointStep[] = [];
    activeHopRef.current.active = false;

    const destination =
      mode === 'floor_idle'
        ? FLOOR_HOME_POS
        : mode === 'table_watch'
        ? TABLE_WATCH_POS
        : mode === 'box_sleep'
        ? BOX_SLEEP_POS
        : PATIO_FOLLOW_POS;

    if (mode === 'patio_follow') {
      if (isElevated) {
        queue.push({ pos: RUG_EXIT_POS.clone(), kind: 'hop' });
      }
      if (!isCurrentlyOutside) {
        queue.push({ pos: DOOR_IN_POS.clone(), kind: 'walk', speed: 1.45 });
        queue.push({ pos: DOOR_THRESHOLD_POS.clone(), kind: 'walk', speed: 1.35 });
      }
      queue.push({ pos: PATIO_FOLLOW_POS.clone(), kind: 'walk', speed: 1.25 });
      meowPerkRef.current = 1.0;
      onCatFocusRequest?.('patio_follow');
    } else if (mode === 'patio_snow') {
      // After the viewer reads the carved sign, walk cleanly off the porch step out onto the snow facing the moon!
      if (!isCurrentlyOutside) {
        if (isElevated) queue.push({ pos: RUG_EXIT_POS.clone(), kind: 'hop' });
        queue.push({ pos: DOOR_IN_POS.clone(), kind: 'walk', speed: 1.45 });
        queue.push({ pos: DOOR_THRESHOLD_POS.clone(), kind: 'walk', speed: 1.35 });
      }
      queue.push({ pos: PORCH_EDGE_POS.clone(), kind: 'walk', speed: 1.25 });
      queue.push({ pos: PORCH_STEP_POS.clone(), kind: 'walk', speed: 1.05 });
      queue.push({ pos: SNOW_LAND_POS.clone(), kind: 'hop' });
      queue.push({ pos: PATIO_SNOW_POS.clone(), kind: 'walk', speed: 1.38 });
      meowPerkRef.current = 0.85;
      onCatFocusRequest?.('patio_snow');
    } else if (isCurrentlyOutside) {
      // Returning indoors: walk cleanly back up the porch step, then through the doorway & clear old snow prints!
      if (from.x < -8.35) {
        queue.push({ pos: SNOW_LAND_POS.clone(), kind: 'walk', speed: 1.55 });
        queue.push({ pos: PORCH_STEP_POS.clone(), kind: 'hop' });
        queue.push({ pos: PORCH_EDGE_POS.clone(), kind: 'walk', speed: 1.35 });
      }
      clearPawPrints();
      queue.push({ pos: DOOR_THRESHOLD_POS.clone(), kind: 'walk', speed: 1.4 });
      queue.push({ pos: DOOR_IN_POS.clone(), kind: 'walk', speed: 1.45 });
      queue.push({ pos: RUG_EXIT_POS.clone(), kind: 'walk', speed: 1.55 });
      if (mode === 'floor_idle') {
        queue.push({ pos: FLOOR_HOME_POS.clone(), kind: 'walk', speed: 1.4 });
      } else {
        queue.push({ pos: destination.clone(), kind: 'hop' });
      }
    } else if (mode === 'table_watch' && prev === 'floor_idle') {
      clearPawPrints();
      queue.push({ pos: TABLE_WATCH_POS.clone(), kind: 'hop' });
      meowPerkRef.current = 1.0;
      onCatFocusRequest?.('table_watch');
    } else if (mode === 'box_sleep') {
      queue.push({ pos: BOX_SLEEP_POS.clone(), kind: 'hop' });
      meowPerkRef.current = 0.7;
      onCatFocusRequest?.('box_sleep');
    } else if (mode === 'floor_idle') {
      clearPawPrints();
      if (isElevated) {
        queue.push({ pos: RUG_EXIT_POS.clone(), kind: 'hop' });
      }
      queue.push({ pos: FLOOR_HOME_POS.clone(), kind: 'walk', speed: 1.4 });
    } else {
      queue.push({ pos: destination.clone(), kind: 'hop' });
    }

    waypointsRef.current = queue;
  }, [mode, onCatFocusRequest]);

  useFrame((state, delta) => {
    const dt = clampDelta(delta);
    const t = state.clock.elapsedTime;
    const root = rootRef.current;
    const body = bodyRef.current;
    const head = headRef.current;
    if (!root || !body || !head) return;

    let isWalking = false;
    let isHopping = false;

    // 1. Step through queued grounded walk / parabolic hop waypoints
    if (activeHopRef.current.active) {
      isHopping = true;
      activeHopRef.current.t += dt / 0.76;
      const p = Math.min(1, activeHopRef.current.t);
      const ease = p * p * (3 - 2 * p);
      currentPosRef.current.lerpVectors(activeHopRef.current.from, activeHopRef.current.to, ease);
      currentPosRef.current.y += Math.sin(p * Math.PI) * activeHopRef.current.peak;

      const dx = activeHopRef.current.to.x - activeHopRef.current.from.x;
      const dz = activeHopRef.current.to.z - activeHopRef.current.from.z;
      if (Math.abs(dx) + Math.abs(dz) > 0.01) {
        const targetYaw = Math.atan2(dx, dz);
        let diff = targetYaw - root.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        root.rotation.y += diff * Math.min(1, dt * 10);
      }

      if (p >= 1) {
        activeHopRef.current.active = false;
        currentPosRef.current.copy(activeHopRef.current.to);
        // Leave a pair of snow landing prints right when jumping off the porch step into the snow!
        if (currentPosRef.current.x < -8.85 && Math.abs(currentPosRef.current.y - SNOW_GROUND_Y) < 0.04) {
          stampPawPrint(currentPosRef.current.x, currentPosRef.current.z, root.rotation.y, -0.075);
          stampPawPrint(currentPosRef.current.x, currentPosRef.current.z, root.rotation.y, 0.075);
          lastPawPosRef.current.copy(currentPosRef.current);
        }
      }
    } else if (waypointsRef.current.length > 0) {
      const next = waypointsRef.current[0];
      if (next.kind === 'hop') {
        waypointsRef.current.shift();
        const peak =
          next.pos.y > currentPosRef.current.y + 0.1
            ? 0.44
            : Math.abs(next.pos.y - currentPosRef.current.y) < 0.12
            ? 0.34
            : 0.24;
        activeHopRef.current = {
          active: true,
          t: 0,
          from: currentPosRef.current.clone(),
          to: next.pos.clone(),
          peak,
        };
        isHopping = true;
      } else {
        // Strictly grounded walking along the horizontal plane (floor -> porch deck -> step -> snow)
        _delta.set(
          next.pos.x - currentPosRef.current.x,
          0,
          next.pos.z - currentPosRef.current.z,
        );
        const horizDist = _delta.length();
        if (horizDist <= 0.045) {
          currentPosRef.current.copy(next.pos);
          waypointsRef.current.shift();
        } else {
          isWalking = true;
          const speed = next.speed ?? 1.4;
          const step = Math.min(horizDist, dt * speed);
          const dirX = _delta.x / horizDist;
          const dirZ = _delta.z / horizDist;
          currentPosRef.current.x += dirX * step;
          currentPosRef.current.z += dirZ * step;
          // Smoothly hug exact surface elevation (rug -> hardwood -> porch deck -> step -> flat snow)
          currentPosRef.current.y = dampExp(currentPosRef.current.y, next.pos.y, 12, dt);

          const targetYaw = Math.atan2(dirX, dirZ);
          let diff = targetYaw - root.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          root.rotation.y += diff * Math.min(1, dt * 8);

          // Stamp alternating left/right paw footprints flush onto the snow surface behind the cat!
          if (currentPosRef.current.x < -8.85 && mode === 'patio_snow') {
            const distFromLast = Math.hypot(
              currentPosRef.current.x - lastPawPosRef.current.x,
              currentPosRef.current.z - lastPawPosRef.current.z,
            );
            if (distFromLast >= 0.24) {
              pawSideRef.current = -pawSideRef.current;
              stampPawPrint(
                currentPosRef.current.x - dirX * 0.06,
                currentPosRef.current.z - dirZ * 0.06,
                targetYaw,
                pawSideRef.current * 0.072,
              );
              lastPawPosRef.current.copy(currentPosRef.current);
            }
          }
        }
      }
    } else {
      // Settled cozy facing angle per spot
      const desiredYaw =
        mode === 'floor_idle'
          ? 0.58
          : mode === 'table_watch'
          ? -0.78
          : mode === 'box_sleep'
          ? 0.45
          : mode === 'patio_snow'
          ? MOON_FACE_YAW // gaze straight out across the snow at the detailed cratered moon
          : -0.95; // patio porch: gaze happily toward moon & viewer
      let diff = desiredYaw - root.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      root.rotation.y += diff * Math.min(1, dt * 4);
    }

    root.position.copy(currentPosRef.current);
    if (catWorldPosRef) {
      catWorldPosRef.current.copy(currentPosRef.current);
      catWorldPosRef.current.y += 0.16;
    }

    // Decay meow perk excitement
    if (meowPerkRef.current > 0.001) {
      meowPerkRef.current = Math.max(0, meowPerkRef.current - dt * 1.4);
    }

    // 2. Body posture: curled sleeping ball inside the box vs grounded trotting bob vs perched alert
    const moving = isWalking || isHopping || waypointsRef.current.length > 0;
    const sleeping = mode === 'box_sleep' && !moving;
    const breath = Math.sin(t * (sleeping ? 1.55 : 2.3));
    if (isWalking) {
      walkCycleRef.current += dt * 12.5;
    }
    const walkBob = isWalking ? Math.abs(Math.sin(walkCycleRef.current)) * 0.018 : 0;
    const targetBodyY = (sleeping ? 0.09 : 0.14) + walkBob;
    body.position.y = dampExp(body.position.y, targetBodyY + breath * 0.004, isWalking ? 18 : 6, dt);
    body.scale.set(
      dampExp(body.scale.x, sleeping ? 1.12 : 1.0, 5, dt),
      dampExp(body.scale.y, sleeping ? 0.8 + breath * 0.035 : 1.0 + breath * 0.015, 5, dt),
      dampExp(body.scale.z, sleeping ? 0.84 : isHopping ? 1.1 : 1.0, 5, dt),
    );

    // 3. Head tilt, sleepy tuck, happy meow lift & subtle walking nod
    const perk = meowPerkRef.current;
    const walkNod = isWalking ? Math.sin(walkCycleRef.current * 2) * 0.045 : 0;
    head.position.set(
      0,
      dampExp(head.position.y, sleeping ? 0.06 : 0.115 + perk * 0.016, 6, dt),
      dampExp(head.position.z, sleeping ? 0.13 : 0.18, 6, dt),
    );
    head.rotation.x = dampExp(
      head.rotation.x,
      sleeping ? 0.42 : -0.14 - perk * 0.18 + walkNod + Math.sin(t * 0.7) * 0.04,
      5,
      dt,
    );
    head.rotation.z = dampExp(
      head.rotation.z,
      sleeping ? 0.34 : Math.sin(t * 0.55) * 0.06,
      5,
      dt,
    );

    // 4. Blinking amber eyes (shut peacefully while asleep!)
    const blinkWindow = t % 4.6;
    const isBlinking = !sleeping && blinkWindow > 4.44;
    const eyeScaleY = sleeping ? 0.1 : isBlinking ? 0.14 : 1.0;
    if (eyeLRef.current) eyeLRef.current.scale.y = eyeScaleY;
    if (eyeRRef.current) eyeRRef.current.scale.y = eyeScaleY;

    // 5. Ear twitches
    const twitch = Math.sin(t * 6.5) > 0.96 ? 0.18 : 0;
    if (earLRef.current) earLRef.current.rotation.z = 0.22 + twitch + perk * 0.08;
    if (earRRef.current) earRRef.current.rotation.z = -0.22 - perk * 0.08;

    // 6. Tail swish (wrapped tightly around body while sleeping, raised for balance when walking)
    if (tailBaseRef.current && tailMidRef.current) {
      if (sleeping) {
        tailBaseRef.current.rotation.x = dampExp(tailBaseRef.current.rotation.x, -0.35, 5, dt);
        tailBaseRef.current.rotation.y = dampExp(tailBaseRef.current.rotation.y, 1.35, 5, dt);
        tailMidRef.current.rotation.x = dampExp(tailMidRef.current.rotation.x, 0.05, 5, dt);
        tailMidRef.current.rotation.z = dampExp(tailMidRef.current.rotation.z, 0.75, 5, dt);
      } else {
        tailBaseRef.current.rotation.x = dampExp(
          tailBaseRef.current.rotation.x,
          isWalking ? 0.85 : 0.55 + perk * 0.25,
          5,
          dt,
        );
        tailBaseRef.current.rotation.y = Math.sin(t * (isWalking ? 4.8 : 1.9)) * 0.36;
        tailMidRef.current.rotation.x = 0.45 + Math.cos(t * 2.1) * 0.15;
        tailMidRef.current.rotation.z = Math.sin(t * 2.4) * 0.28;
      }
    }

    // 7. Articulated 4-leg diagonal trot walk / leap pose / sleepy tuck
    if (isWalking) {
      const w = walkCycleRef.current;
      legRefs.current.forEach((lg, idx) => {
        if (!lg) return;
        const phase = idx === 0 || idx === 3 ? 0 : Math.PI;
        lg.rotation.x = Math.sin(w + phase) * 0.56;
      });
    } else if (isHopping) {
      legRefs.current.forEach((lg, idx) => {
        if (!lg) return;
        // Front paws reach forward, hind paws extend back during the jump arc
        const targetRot = idx < 2 ? -0.78 : 0.72;
        lg.rotation.x = dampExp(lg.rotation.x, targetRot, 10, dt);
      });
    } else {
      legRefs.current.forEach((lg) => {
        if (!lg) return;
        lg.rotation.x = dampExp(lg.rotation.x, sleeping ? 1.1 : 0, 8, dt);
      });
    }
  });

  const handleClick = (e: { stopPropagation: () => void }) => {
    e.stopPropagation();
    meowPerkRef.current = 1.0;
    onPetCat(mode);
  };

  return (
    <>
      {/* World-space snow paw-print decal trail (1 instanced draw call, flush on top of SNOW_GROUND_Y) */}
      <instancedMesh
        ref={pawMeshRef}
        args={[undefined, undefined, MAX_PAW_PRINTS]}
        frustumCulled={false}
        name="cat-snow-footprints"
      >
        <planeGeometry args={[0.13, 0.145]} />
        <meshBasicMaterial
          map={textures.pawPrint}
          transparent
          opacity={0.88}
          depthWrite={false}
          polygonOffset
          polygonOffsetFactor={-2}
          polygonOffsetUnits={-2}
        />
      </instancedMesh>

      <group
        ref={rootRef}
        position={FLOOR_HOME_POS}
        scale={[1.08, 1.08, 1.08]}
        onClick={handleClick}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
        }}
        onPointerOut={() => setHovered(false)}
        name="pet-cat"
      >
        {/* Generous invisible hit sphere so tapping/petting the cat from above or on mobile always registers */}
        <mesh position={[0, 0.16, 0.02]} name="pet-cat-hitbox">
          <sphereGeometry args={[0.38, 12, 12]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>

        {/* Grounded contact shadow */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 0]} name="contact-shadow-cat">
          <planeGeometry args={[0.56, 0.62]} />
          <meshBasicMaterial
            map={textures.contactShadow}
            transparent
            opacity={mode === 'box_sleep' ? 0.32 : 0.52}
            depthWrite={false}
            polygonOffset
            polygonOffsetFactor={-1}
            polygonOffsetUnits={-1}
          />
        </mesh>

        {/* Cozy torso + tabby stripes + cream chest puff */}
        <group ref={bodyRef} position={[0, 0.14, 0]}>
          <mesh scale={[0.92, 0.85, 1.24]} castShadow receiveShadow material={furOrange}>
            <sphereGeometry args={[0.145, 20, 18]} />
          </mesh>
          {/* Tabby back stripes */}
          {[-0.06, 0.01, 0.08].map((sz, i) => (
            <mesh key={i} position={[0, 0.08, sz]} rotation={[0.15, 0, 0]} scale={[0.88, 0.56, 0.24]} material={furStripe}>
              <sphereGeometry args={[0.12, 12, 12]} />
            </mesh>
          ))}
          {/* Soft cream belly / chest bib */}
          <mesh position={[0, -0.02, 0.11]} scale={[0.78, 0.72, 0.65]} material={furCream}>
            <sphereGeometry args={[0.11, 14, 14]} />
          </mesh>

          {/* Articulated legs with cream paws */}
          {[
            [-0.072, -0.06, 0.11], // front left
            [0.072, -0.06, 0.11],  // front right
            [-0.075, -0.06, -0.1], // back left
            [0.075, -0.06, -0.1],  // back right
          ].map(([lx, ly, lz], i) => (
            <group
              key={i}
              ref={(el) => {
                legRefs.current[i] = el;
              }}
              position={[lx, ly, lz]}
            >
              <mesh position={[0, -0.04, 0]} castShadow material={furOrange}>
                <capsuleGeometry args={[0.028, 0.056, 5, 10]} />
              </mesh>
              <mesh position={[0, -0.078, 0.014]} scale={[1.05, 0.68, 1.25]} material={furCream}>
                <sphereGeometry args={[0.028, 10, 10]} />
              </mesh>
            </group>
          ))}

          {/* Articulated head, muzzle, nose, ears & blinking eyes */}
          <group ref={headRef} position={[0, 0.115, 0.18]}>
            <mesh scale={[1.08, 0.94, 0.96]} castShadow receiveShadow material={furOrange}>
              <sphereGeometry args={[0.11, 20, 18]} />
            </mesh>
            {/* Forehead tabby "M" mark */}
            <mesh position={[0, 0.064, 0.068]} scale={[0.68, 0.35, 0.35]} material={furStripe}>
              <sphereGeometry args={[0.06, 10, 10]} />
            </mesh>
            {/* Cream muzzle & cheeks */}
            <mesh position={[-0.028, -0.025, 0.088]} scale={[1.1, 0.85, 0.85]} material={furCream}>
              <sphereGeometry args={[0.036, 12, 12]} />
            </mesh>
            <mesh position={[0.028, -0.025, 0.088]} scale={[1.1, 0.85, 0.85]} material={furCream}>
              <sphereGeometry args={[0.036, 12, 12]} />
            </mesh>
            {/* Tiny pink nose */}
            <mesh position={[0, -0.008, 0.112]} scale={[1.15, 0.82, 0.8]} material={pinkMat}>
              <sphereGeometry args={[0.015, 10, 10]} />
            </mesh>

            {/* Left & Right Amber Eyes */}
            <mesh ref={eyeLRef} position={[-0.042, 0.018, 0.092]} material={eyeAmberMat}>
              <sphereGeometry args={[0.019, 12, 12]} />
              <mesh position={[0, 0, 0.012]} scale={[0.52, 0.95, 0.5]} material={pupilMat}>
                <sphereGeometry args={[0.012, 8, 8]} />
              </mesh>
            </mesh>
            <mesh ref={eyeRRef} position={[0.042, 0.018, 0.092]} material={eyeAmberMat}>
              <sphereGeometry args={[0.019, 12, 12]} />
              <mesh position={[0, 0, 0.012]} scale={[0.52, 0.95, 0.5]} material={pupilMat}>
                <sphereGeometry args={[0.012, 8, 8]} />
              </mesh>
            </mesh>

            {/* Pointy Ears with inner pink triangles */}
            <group ref={earLRef} position={[-0.068, 0.085, 0.008]} rotation={[0.08, 0.14, 0.22]}>
              <mesh castShadow material={furOrange}>
                <coneGeometry args={[0.038, 0.082, 4]} />
              </mesh>
              <mesh position={[0, -0.004, 0.014]} scale={[0.62, 0.68, 0.4]} material={pinkMat}>
                <coneGeometry args={[0.034, 0.068, 4]} />
              </mesh>
            </group>
            <group ref={earRRef} position={[0.068, 0.085, 0.008]} rotation={[0.08, -0.14, -0.22]}>
              <mesh castShadow material={furOrange}>
                <coneGeometry args={[0.038, 0.082, 4]} />
              </mesh>
              <mesh position={[0, -0.004, 0.014]} scale={[0.62, 0.68, 0.4]} material={pinkMat}>
                <coneGeometry args={[0.034, 0.068, 4]} />
              </mesh>
            </group>

            {/* Delicate cream whiskers */}
            {[-1, 1].map((side) =>
              [-0.08, 0.06].map((tilt, wi) => (
                <mesh
                  key={`${side}-${wi}`}
                  position={[side * 0.072, -0.02 + wi * 0.012, 0.095]}
                  rotation={[0, side * 0.22, Math.PI / 2 + side * tilt]}
                  material={furCream}
                >
                  <cylinderGeometry args={[0.0018, 0.0012, 0.08, 5]} />
                </mesh>
              )),
            )}
          </group>

          {/* Multi-segment curled swishing tail */}
          <group ref={tailBaseRef} position={[0, 0.02, -0.165]} rotation={[0.55, 0, 0]}>
            <mesh position={[0, 0.08, -0.01]} castShadow material={furOrange}>
              <capsuleGeometry args={[0.022, 0.14, 5, 10]} />
            </mesh>
            <group ref={tailMidRef} position={[0, 0.16, -0.015]} rotation={[0.45, 0, 0]}>
              <mesh position={[0, 0.065, 0]} castShadow material={furStripe}>
                <capsuleGeometry args={[0.019, 0.11, 5, 10]} />
              </mesh>
              <mesh position={[0, 0.125, 0]} material={furCream}>
                <sphereGeometry args={[0.02, 10, 10]} />
              </mesh>
            </group>
          </group>
        </group>
      </group>
    </>
  );
}
