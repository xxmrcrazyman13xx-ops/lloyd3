import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { getRoomTextures } from './textures';

export interface HandPoseOptions {
  grip?: number;
  spread?: number;
  wristPitch?: number;
  wristYaw?: number;
  wristRoll?: number;
  elbowDrop?: number;
  shoulderOffset?: [number, number, number];
}

export interface Hand3DHandle {
  /** Palm/wrist root group in world coordinates */
  group: THREE.Group | null;
  /** Sets finger curl (0 = open palm, 1 = firm grip) and optional splay */
  setGrip: (amount: number, spread?: number) => void;
  /**
   * Positions the palm at targetWorld and runs an analytic 2-bone elbow IK
   * back to an off-camera shoulder anchor so sleeves ALWAYS extend naturally
   * off the bottom/side edges of the POV frame (zero floating stubs).
   */
  aimAtWorldTarget: (targetWorld: THREE.Vector3, opts?: HandPoseOptions) => void;
  /**
   * Applies subtle living breathing / micro-tremor to the palm & wrist.
   * Automatically pauses when grip > 0.45 for rock-steady gripping.
   */
  applyIdle: (elapsed: number, activeGrip: number, basePos: THREE.Vector3) => void;
}

interface Hand3DProps {
  side: 'left' | 'right';
  sleeveColor?: string;
  cuffColor?: string;
  skinColor?: string;
  /** Default off-camera shoulder anchor in world space (near bottom-side POV corners) */
  defaultShoulder?: [number, number, number];
}

// Pre-allocated scratch vectors to keep useFrame / IK zero-allocation
const _s = new THREE.Vector3();
const _w = new THREE.Vector3();
const _sw = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _bendAxis = new THREE.Vector3();
const _elbow = new THREE.Vector3();
const _midUpper = new THREE.Vector3();
const _midFore = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _quat = new THREE.Quaternion();
const _wristDir = new THREE.Vector3();

const UPPER_LEN = 0.72;
const FORE_LEN = 0.64;

/**
 * First-person articulated human arm & hand rig:
 * off-camera shoulder -> upper arm sweater sleeve -> elbow joint ->
 * forearm sleeve -> ribbed knit cuff -> wrist -> sculpted palm ->
 * 4 multi-phalanx fingers (proximal + middle + distal) + opposable 3-axis thumb.
 *
 * Hand geometry sits in its own local frame centered at the palm (pointing along -Z).
 * Upper arm & forearm capsules are positioned directly in parent world space via analytic IK
 * so the sleeves never clip or terminate as floating stubs.
 */
export const Hand3D = forwardRef<Hand3DHandle, Hand3DProps>(function Hand3D(
  {
    side,
    sleeveColor = '#4a235a',
    cuffColor = '#f4ead8',
    skinColor = '#e8ba98',
    defaultShoulder,
  },
  ref,
) {
  const textures = useMemo(() => getRoomTextures(4), []);
  const dirSign = side === 'right' ? -1 : 1; // +1 = left hand (thumb on +X), -1 = right hand (thumb on -X)

  const rootRef = useRef<THREE.Group>(null);
  const handGroupRef = useRef<THREE.Group>(null);
  const upperArmRef = useRef<THREE.Mesh>(null);
  const elbowRef = useRef<THREE.Mesh>(null);
  const forearmRef = useRef<THREE.Mesh>(null);
  const cuffRef = useRef<THREE.Mesh>(null);

  const proximalRefs = useRef<Array<THREE.Group | null>>([null, null, null, null]);
  const middleRefs = useRef<Array<THREE.Group | null>>([null, null, null, null]);
  const distalRefs = useRef<Array<THREE.Group | null>>([null, null, null, null]);
  const thumbBaseRef = useRef<THREE.Group>(null);
  const thumbTipRef = useRef<THREE.Group>(null);

  const shoulderDefault = useMemo(
    () =>
      defaultShoulder ??
      ([side === 'right' ? 0.56 : -0.52, 0.72, 2.02] as [number, number, number]),
    [side, defaultShoulder],
  );

  // Calibrated PBR skin & sweater materials
  const skinMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: skinColor,
        roughness: 0.58,
        metalness: 0.02,
        sheen: 0.24,
        sheenColor: '#f6bfa6',
        sheenRoughness: 0.68,
        bumpMap: textures.matteGrainBump,
        bumpScale: 0.0022,
      }),
    [skinColor, textures.matteGrainBump],
  );

  const nailMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#f5ded0',
        roughness: 0.26,
        metalness: 0.02,
        clearcoat: 0.55,
        clearcoatRoughness: 0.2,
      }),
    [],
  );

  const sleeveMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: sleeveColor,
        roughness: 0.92,
        metalness: 0.01,
        sheen: 0.52,
        sheenColor: '#d9c6e8',
        sheenRoughness: 0.72,
        bumpMap: textures.rugBump,
        bumpScale: 0.0085,
      }),
    [sleeveColor, textures.rugBump],
  );

  const cuffMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: cuffColor,
        roughness: 0.94,
        metalness: 0.0,
        sheen: 0.45,
        sheenColor: '#fff8eb',
        bumpMap: textures.rugBump,
        bumpScale: 0.009,
      }),
    [cuffColor, textures.rugBump],
  );

  useEffect(() => {
    sleeveMat.color.set(sleeveColor);
  }, [sleeveMat, sleeveColor]);

  useEffect(() => {
    cuffMat.color.set(cuffColor);
  }, [cuffMat, cuffColor]);

  useEffect(() => {
    return () => {
      skinMat.dispose();
      nailMat.dispose();
      sleeveMat.dispose();
      cuffMat.dispose();
    };
  }, [skinMat, nailMat, sleeveMat, cuffMat]);

  const setGripInternal = (amount: number, spread = 0) => {
    const c = Math.max(0, Math.min(1, amount));
    const splay = Math.max(0, Math.min(1, spread));
    const splayAngles =
      side === 'right'
        ? [-0.14, -0.04, 0.05, 0.14]
        : [0.14, 0.04, -0.05, -0.14];

    for (let i = 0; i < 4; i++) {
      const prox = proximalRefs.current[i];
      const mid = middleRefs.current[i];
      const dist = distalRefs.current[i];
      if (prox) {
        prox.rotation.x = 0.16 + c * 0.76 + i * 0.025;
        prox.rotation.z = splayAngles[i] * splay;
      }
      if (mid) {
        mid.rotation.x = 0.18 + c * 0.88 + i * 0.02;
      }
      if (dist) {
        dist.rotation.x = 0.12 + c * 0.62;
      }
    }

    if (thumbBaseRef.current) {
      thumbBaseRef.current.rotation.y = dirSign * (-0.36 - c * 0.34);
      thumbBaseRef.current.rotation.z = dirSign * (0.34 + c * 0.38);
      thumbBaseRef.current.rotation.x = 0.16 + c * 0.36;
    }
    if (thumbTipRef.current) {
      thumbTipRef.current.rotation.x = 0.14 + c * 0.64;
    }
  };

  const solveArmIK = (targetWorld: THREE.Vector3, opts: HandPoseOptions = {}) => {
    const hand = handGroupRef.current;
    const upper = upperArmRef.current;
    const elbow = elbowRef.current;
    const fore = forearmRef.current;
    const cuff = cuffRef.current;
    if (!hand || !upper || !elbow || !fore || !cuff) return;

    const sx = opts.shoulderOffset?.[0] ?? shoulderDefault[0];
    const sy = opts.shoulderOffset?.[1] ?? shoulderDefault[1];
    const sz = opts.shoulderOffset?.[2] ?? shoulderDefault[2];
    _s.set(sx, sy, sz);

    // Wrist anchor sits slightly behind the palm center along the forearm entry
    hand.position.copy(targetWorld);
    hand.rotation.set(
      opts.wristPitch ?? 0.24,
      opts.wristYaw ?? -dirSign * 0.18,
      opts.wristRoll ?? dirSign * 0.08,
    );

    _wristDir.set(0, 0.02, 0.115).applyEuler(hand.rotation);
    _w.copy(targetWorld).add(_wristDir);

    // Analytic 2-bone IK solver placing elbow outward & slightly downward for natural human posture
    _sw.subVectors(_w, _s);
    const maxReach = UPPER_LEN + FORE_LEN - 0.02;
    const minReach = 0.28;
    const d = Math.max(minReach, Math.min(maxReach, _sw.length()));
    _dir.copy(_sw).normalize();

    const cosA = (UPPER_LEN * UPPER_LEN + d * d - FORE_LEN * FORE_LEN) / (2 * UPPER_LEN * d);
    const along = Math.max(-1, Math.min(1, cosA)) * UPPER_LEN;
    const h = Math.sqrt(Math.max(0.001, UPPER_LEN * UPPER_LEN - along * along));

    // Bend elbow outward toward side of body and downward
    _bendAxis.set(-dirSign * 0.85, -(0.62 + (opts.elbowDrop ?? 0.15)), 0.14).normalize();
    // Project bend axis perpendicular to shoulder->wrist ray
    const proj = _bendAxis.dot(_dir);
    _bendAxis.addScaledVector(_dir, -proj).normalize();

    _elbow.copy(_s).addScaledVector(_dir, along).addScaledVector(_bendAxis, h);

    // Upper arm segment (shoulder -> elbow)
    _midUpper.copy(_s).lerp(_elbow, 0.5);
    upper.position.copy(_midUpper);
    _dir.subVectors(_elbow, _s).normalize();
    _quat.setFromUnitVectors(_up, _dir);
    upper.quaternion.copy(_quat);
    upper.scale.set(1, Math.max(0.1, _s.distanceTo(_elbow)), 1);

    // Elbow sphere cap for seamless joint bend
    elbow.position.copy(_elbow);

    // Forearm segment (elbow -> wrist)
    _midFore.copy(_elbow).lerp(_w, 0.5);
    fore.position.copy(_midFore);
    _dir.subVectors(_w, _elbow).normalize();
    _quat.setFromUnitVectors(_up, _dir);
    fore.quaternion.copy(_quat);
    fore.scale.set(1, Math.max(0.1, _elbow.distanceTo(_w)), 1);

    // Knit cuff anchored at the wrist end of the forearm
    cuff.position.copy(_w).addScaledVector(_dir, -0.055);
    cuff.quaternion.copy(_quat);

    if (opts.grip !== undefined) {
      setGripInternal(opts.grip, opts.spread ?? 0);
    }
  };

  useImperativeHandle(ref, () => ({
    get group() {
      return rootRef.current;
    },
    setGrip(amount: number, spread = 0) {
      setGripInternal(amount, spread);
    },
    aimAtWorldTarget(targetWorld: THREE.Vector3, opts?: HandPoseOptions) {
      solveArmIK(targetWorld, opts);
    },
    applyIdle(elapsed: number, activeGrip: number, basePos: THREE.Vector3) {
      // Micro-breathing & subtle tremor pause smoothly while hand is firmly gripping
      const weight = Math.max(0, 1 - Math.max(0, (activeGrip - 0.15) / 0.35));
      if (weight <= 0.01) return;
      const phase = side === 'left' ? 0 : 1.7;
      _midUpper.set(
        basePos.x + Math.sin(elapsed * 0.9 + phase) * 0.008 * weight,
        basePos.y + Math.sin(elapsed * 1.35 + phase * 0.5) * 0.012 * weight,
        basePos.z + Math.cos(elapsed * 0.7 + phase) * 0.006 * weight,
      );
      solveArmIK(_midUpper, {
        grip: activeGrip + Math.sin(elapsed * 1.1 + phase) * 0.02 * weight,
        spread: 0.12,
        wristPitch: 0.18 + Math.sin(elapsed * 0.8 + phase) * 0.03 * weight,
        wristYaw: -dirSign * (0.18 + Math.cos(elapsed * 0.65 + phase) * 0.02 * weight),
        wristRoll: dirSign * (0.12 + Math.sin(elapsed * 0.55 + phase) * 0.02 * weight),
      });
    },
  }));

  // Anatomically mirrored finger proportions (index -> pinky)
  const fingers =
    side === 'right'
      ? [
          { x: -0.056, pLen: 0.068, mLen: 0.044, dLen: 0.03, r: 0.0145 },
          { x: -0.018, pLen: 0.076, mLen: 0.05, dLen: 0.032, r: 0.0155 },
          { x: 0.02, pLen: 0.071, mLen: 0.046, dLen: 0.03, r: 0.0148 },
          { x: 0.055, pLen: 0.056, mLen: 0.036, dLen: 0.025, r: 0.0128 },
        ]
      : [
          { x: 0.056, pLen: 0.068, mLen: 0.044, dLen: 0.03, r: 0.0145 },
          { x: 0.018, pLen: 0.076, mLen: 0.05, dLen: 0.032, r: 0.0155 },
          { x: -0.02, pLen: 0.071, mLen: 0.046, dLen: 0.03, r: 0.0148 },
          { x: -0.055, pLen: 0.056, mLen: 0.036, dLen: 0.025, r: 0.0128 },
        ];

  // Initial seated pose on mount so no unpositioned cylinder flickers at (0,0,0)
  useEffect(() => {
    const initTarget = new THREE.Vector3(side === 'right' ? 0.44 : -0.44, 0.72, 0.76);
    solveArmIK(initTarget, { grip: 0.16, spread: 0.14 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <group ref={rootRef} name={`first-person-arm-${side}`}>
      {/* Upper arm sleeve (shoulder -> elbow; length scaled dynamically to 1 unit cylinder) */}
      <mesh ref={upperArmRef} castShadow receiveShadow material={sleeveMat}>
        <cylinderGeometry args={[0.078, 0.104, 1, 16]} />
      </mesh>

      {/* Seamless elbow sleeve joint */}
      <mesh ref={elbowRef} castShadow material={sleeveMat}>
        <sphereGeometry args={[0.08, 14, 14]} />
      </mesh>

      {/* Forearm sleeve (elbow -> wrist) */}
      <mesh ref={forearmRef} castShadow receiveShadow material={sleeveMat}>
        <cylinderGeometry args={[0.062, 0.082, 1, 16]} />
      </mesh>

      {/* Ribbed ivory knit sweater cuff */}
      <mesh ref={cuffRef} castShadow receiveShadow material={cuffMat}>
        <cylinderGeometry args={[0.066, 0.072, 0.092, 18]} />
      </mesh>

      {/* Articulated Wrist + Palm + Multi-Phalanx Fingers */}
      <group ref={handGroupRef} name={`first-person-hand-${side}`}>
        {/* Tapered wrist bridge connecting cleanly into cuff */}
        <mesh position={[0, 0.014, 0.09]} rotation={[Math.PI / 2, 0, 0]} castShadow material={skinMat}>
          <cylinderGeometry args={[0.048, 0.052, 0.1, 14]} />
        </mesh>

        {/* Sculpted palm (subtle anatomical bulge along thumb side) */}
        <mesh position={[0, 0.018, 0.004]} scale={[1.08, 0.39, 1.02]} castShadow receiveShadow material={skinMat}>
          <sphereGeometry args={[0.078, 18, 16]} />
        </mesh>
        {/* Thenar eminence (thumb muscle pad) */}
        <mesh position={[dirSign * 0.04, 0.004, 0.015]} scale={[0.9, 0.55, 1.1]} castShadow material={skinMat}>
          <sphereGeometry args={[0.036, 12, 12]} />
        </mesh>

        {/* Four multi-phalanx fingers extending forward (-Z) */}
        {fingers.map((f, i) => (
          <group
            key={i}
            ref={(el) => {
              proximalRefs.current[i] = el;
            }}
            position={[f.x, 0.018, -0.068]}
            rotation={[0.2, 0, 0]}
          >
            {/* Knuckle bridge */}
            <mesh material={skinMat}>
              <sphereGeometry args={[f.r * 1.04, 10, 10]} />
            </mesh>
            {/* Proximal phalanx */}
            <mesh
              position={[0, 0, -f.pLen * 0.5]}
              rotation={[Math.PI / 2, 0, 0]}
              castShadow
              material={skinMat}
            >
              <capsuleGeometry args={[f.r, f.pLen * 0.58, 5, 10]} />
            </mesh>

            {/* Middle phalanx */}
            <group
              ref={(el) => {
                middleRefs.current[i] = el;
              }}
              position={[0, 0, -f.pLen]}
              rotation={[0.22, 0, 0]}
            >
              <mesh
                position={[0, 0, -f.mLen * 0.5]}
                rotation={[Math.PI / 2, 0, 0]}
                castShadow
                material={skinMat}
              >
                <capsuleGeometry args={[f.r * 0.9, f.mLen * 0.52, 5, 10]} />
              </mesh>

              {/* Distal phalanx + fingernail */}
              <group
                ref={(el) => {
                  distalRefs.current[i] = el;
                }}
                position={[0, 0, -f.mLen]}
                rotation={[0.14, 0, 0]}
              >
                <mesh
                  position={[0, 0, -f.dLen * 0.5]}
                  rotation={[Math.PI / 2, 0, 0]}
                  castShadow
                  material={skinMat}
                >
                  <capsuleGeometry args={[f.r * 0.8, f.dLen * 0.42, 5, 10]} />
                </mesh>
                <mesh
                  position={[0, f.r * 0.62, -f.dLen * 0.62]}
                  rotation={[0.08, 0, 0]}
                  scale={[0.92, 0.25, 1.08]}
                  material={nailMat}
                >
                  <sphereGeometry args={[f.r * 0.56, 8, 8]} />
                </mesh>
              </group>
            </group>
          </group>
        ))}

        {/* Opposable 3-axis thumb with distal phalanx & nail */}
        <group
          ref={thumbBaseRef}
          position={[dirSign * 0.072, 0.008, -0.008]}
          rotation={[0.2, -dirSign * 0.4, dirSign * 0.36]}
        >
          <mesh
            position={[dirSign * 0.016, 0, -0.022]}
            rotation={[Math.PI / 2, 0, -dirSign * 0.45]}
            castShadow
            material={skinMat}
          >
            <capsuleGeometry args={[0.0175, 0.044, 5, 10]} />
          </mesh>
          <group
            ref={thumbTipRef}
            position={[dirSign * 0.036, 0, -0.048]}
            rotation={[0.18, -dirSign * 0.14, 0]}
          >
            <mesh
              position={[0, 0, -0.02]}
              rotation={[Math.PI / 2, 0, 0]}
              castShadow
              material={skinMat}
            >
              <capsuleGeometry args={[0.015, 0.026, 5, 10]} />
            </mesh>
            <mesh
              position={[0, 0.01, -0.025]}
              scale={[0.9, 0.24, 1.05]}
              material={nailMat}
            >
              <sphereGeometry args={[0.009, 8, 8]} />
            </mesh>
          </group>
        </group>
      </group>
    </group>
  );
});
