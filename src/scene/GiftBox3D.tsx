import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { GiftConfig } from '../shared/giftConfig';
import {
  BOX_CLOSED_POS,
  BOX_OPEN_POS,
  GIFT_ITEM_SLOT,
  INSIDE_GIFT_LOCAL,
  INSIDE_LETTER_LOCAL,
  INSIDE_PHOTOS_LOCAL,
  LETTER_SLOT,
  LID_OPEN_OFFSET,
  PHOTO_STRIP_SLOT,
  TABLE_TOP_Y,
  type UnwrapStage,
} from './constants';
import { getRoomTextures } from './textures';
import { GiftItem3D } from './GiftItems3D';
import { Letter3D } from './Letter3D';
import { PolaroidStrip3D } from './PolaroidStrip3D';
import { clampDelta, easeInOutQuint, stepSpring, type SpringState } from './animationUtils';

export type KeepsakeId = 'gift' | 'letter' | 'photos';

export interface ExtractedState {
  gift: boolean;
  letter: boolean;
  photos: boolean;
}

interface GiftBox3DProps {
  config: GiftConfig;
  unwrapStage: UnwrapStage;
  extracted: ExtractedState;
  isSoftwareGl: boolean;
  anisotropy?: number;
  onAdvanceUnwrap: (nextStage?: UnwrapStage) => void;
  onExtractItem: (item: KeepsakeId) => void;
  onInspectBox: () => void;
  onInspectLetter: () => void;
  onInspectPhotos: () => void;
  onInspectGift: () => void;
}

interface ActiveTask {
  kind: 'untie' | 'flatten' | 'lid' | 'extract';
  item?: KeepsakeId;
  t: number;
  duration: number;
}

const _tmpItem = new THREE.Vector3();
const _startWorld = new THREE.Vector3();
const _endWorld = new THREE.Vector3();

function getInsideOffset(id: KeepsakeId): [number, number, number] {
  if (id === 'gift') return INSIDE_GIFT_LOCAL;
  if (id === 'letter') return INSIDE_LETTER_LOCAL;
  return INSIDE_PHOTOS_LOCAL;
}

function getFinalSlot(id: KeepsakeId): [number, number, number] {
  if (id === 'gift') return GIFT_ITEM_SLOT;
  if (id === 'letter') return LETTER_SLOT;
  return PHOTO_STRIP_SLOT;
}

/**
 * Generates a realistic soft flat satin ribbon strip along a CatmullRomCurve3
 * so it drapes smoothly like fabric tape/tail rather than a rigid wire.
 */
function buildFlatRibbonGeometry(curve: THREE.CatmullRomCurve3, segments = 48, halfWidth = 0.036): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(segments, false);
  const positions = new Float32Array((segments + 1) * 2 * 3);
  const uvs = new Float32Array((segments + 1) * 2 * 2);
  const indices: number[] = [];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const pt = curve.getPointAt(t);
    const side = frames.binormals[i].clone().normalize();
    const vi = i * 6;
    positions[vi] = pt.x - side.x * halfWidth;
    positions[vi + 1] = pt.y - side.y * halfWidth;
    positions[vi + 2] = pt.z - side.z * halfWidth;
    positions[vi + 3] = pt.x + side.x * halfWidth;
    positions[vi + 4] = pt.y + side.y * halfWidth;
    positions[vi + 5] = pt.z + side.z * halfWidth;

    const ui = i * 4;
    uvs[ui] = 0;
    uvs[ui + 1] = t * 4;
    uvs[ui + 2] = 1;
    uvs[ui + 3] = t * 4;

    if (i < segments) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Hand-free Realistic Flat-Opening Gift Box:
 * - All 4 walls are hinged at the BOTTOM outer base edges so when the box opens,
 *   all 4 walls literally unfold completely FLAT outward onto the walnut tabletop!
 * - Zero walls blocking the view of keepsakes or the sleeping cat curled on the soft tissue pad.
 * - Soft satin ribbon uncoils & drapes naturally onto the tabletop like a fabric tail/rope.
 * - Keepsakes are strictly synced to the box's live position during lid lift & slide so nothing
 *   is ever left behind at the original box spot.
 */
export function GiftBox3D({
  config,
  unwrapStage,
  extracted,
  isSoftwareGl,
  anisotropy = 4,
  onAdvanceUnwrap,
  onExtractItem,
  onInspectBox,
  onInspectLetter,
  onInspectPhotos,
  onInspectGift,
}: GiftBox3DProps) {
  const { gl } = useThree();
  const maxAniso = Math.min(gl.capabilities.getMaxAnisotropy(), anisotropy);
  const textures = useMemo(() => getRoomTextures(maxAniso), [maxAniso]);

  const boxGroupRef = useRef<THREE.Group>(null);
  const lidGroupRef = useRef<THREE.Group>(null);
  const wrappedRibbonRef = useRef<THREE.Group>(null);
  const drapedRibbonRef = useRef<THREE.Mesh>(null);
  // Four BOTTOM-HINGED box walls that fold literally flat down onto the table!
  const wallHingeRefs = useRef<Array<THREE.Group | null>>([null, null, null, null]);

  const giftItemRef = useRef<THREE.Group>(null);
  const letterRef = useRef<THREE.Group>(null);
  const photoStripRef = useRef<THREE.Group>(null);

  const [hoveredPart, setHoveredPart] = useState<'box' | KeepsakeId | null>(null);
  const [letterUnfolded, setLetterUnfolded] = useState(false);

  const boxHoverSpring = useRef<SpringState>({ value: 1, velocity: 0 });
  const taskRef = useRef<ActiveTask | null>(null);
  const prevStageRef = useRef<UnwrapStage>(unwrapStage);
  const prevExtractedRef = useRef<ExtractedState>(extracted);

  const flattenProgressRef = useRef(0);
  const ribbonUntieRef = useRef(0);
  const autoQueueTimerRef = useRef<number | null>(null);

  useEffect(() => {
    document.body.style.cursor = hoveredPart ? 'pointer' : 'auto';
    return () => {
      document.body.style.cursor = 'auto';
    };
  }, [hoveredPart]);

  useEffect(() => {
    return () => {
      if (autoQueueTimerRef.current !== null) {
        window.clearTimeout(autoQueueTimerRef.current);
      }
    };
  }, []);

  const { bowLoopGeo, softDrapedRibbonGeo } = useMemo(() => {
    const loopCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.14, 0.11, 0.05),
      new THREE.Vector3(0.24, 0.06, 0),
      new THREE.Vector3(0.15, 0.01, -0.04),
      new THREE.Vector3(0, 0, 0),
    ]);

    const drapedCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.18, 0.018, -0.24),
      new THREE.Vector3(0.36, 0.012, -0.08),
      new THREE.Vector3(0.58, 0.01, 0.05),
      new THREE.Vector3(0.76, 0.014, 0.2),
      new THREE.Vector3(0.96, 0.011, 0.34),
      new THREE.Vector3(1.16, 0.012, 0.26),
      new THREE.Vector3(1.36, 0.01, 0.4),
      new THREE.Vector3(1.54, 0.01, 0.52),
    ]);

    return {
      bowLoopGeo: buildFlatRibbonGeometry(loopCurve, 26, 0.03),
      softDrapedRibbonGeo: buildFlatRibbonGeometry(drapedCurve, 56, 0.042),
    };
  }, []);

  useEffect(() => {
    return () => {
      bowLoopGeo.dispose();
      softDrapedRibbonGeo.dispose();
    };
  }, [bowLoopGeo, softDrapedRibbonGeo]);

  // Sequence: untie soft ribbon -> lift lid aside & slide box left -> fold all 4 walls flat onto table -> auto-extract items 1-by-1
  useEffect(() => {
    const prev = prevStageRef.current;
    prevStageRef.current = unwrapStage;
    if (prev === unwrapStage) return;

    if (unwrapStage === 'wrapped') {
      if (autoQueueTimerRef.current !== null) {
        window.clearTimeout(autoQueueTimerRef.current);
        autoQueueTimerRef.current = null;
      }
      taskRef.current = null;
      ribbonUntieRef.current = 0;
      flattenProgressRef.current = 0;
      setLetterUnfolded(false);
    } else if (unwrapStage === 'untie_ribbon') {
      taskRef.current = { kind: 'untie', t: 0, duration: 1.05 };
    } else if (unwrapStage === 'lift_lid') {
      taskRef.current = { kind: 'lid', t: 0, duration: 1.15 };
    } else if (unwrapStage === 'fold_paper') {
      taskRef.current = { kind: 'flatten', t: 0, duration: 1.1 };
    } else if (unwrapStage === 'revealed') {
      if (autoQueueTimerRef.current !== null) window.clearTimeout(autoQueueTimerRef.current);
      autoQueueTimerRef.current = window.setTimeout(() => {
        onExtractItem('gift');
      }, 280);
    }
  }, [unwrapStage, onExtractItem]);

  useEffect(() => {
    const prev = prevExtractedRef.current;
    prevExtractedRef.current = extracted;
    const order: KeepsakeId[] = ['gift', 'letter', 'photos'];
    for (const id of order) {
      if (!prev[id] && extracted[id]) {
        taskRef.current = { kind: 'extract', item: id, t: 0, duration: 0.95 };
        break;
      }
    }
    if (!extracted.letter) {
      setLetterUnfolded(false);
    }
  }, [extracted]);

  const boxW = 0.84;
  const boxH = 0.42;
  const wallT = 0.032;
  const lidRestY = boxH + 0.025;

  const getKeepsakeRef = (id: KeepsakeId) =>
    id === 'gift' ? giftItemRef.current : id === 'letter' ? letterRef.current : photoStripRef.current;

  useFrame((state, delta) => {
    const dt = clampDelta(delta);
    const elapsed = state.clock.elapsedTime;
    const box = boxGroupRef.current;
    const lid = lidGroupRef.current;
    const wrapRib = wrappedRibbonRef.current;
    const draped = drapedRibbonRef.current;
    if (!box || !lid || !wrapRib || !draped) return;

    const task = taskRef.current;
    if (task) {
      task.t += dt;
      const p = Math.min(1, task.t / task.duration);

      if (task.kind === 'untie') {
        ribbonUntieRef.current = easeInOutQuint(p);
        if (p >= 1) {
          taskRef.current = null;
          onAdvanceUnwrap('lift_lid');
        }
      } else if (task.kind === 'lid') {
        // Lift lid smoothly aside behind the box & glide box together with ALL unextracted items inside!
        const lift = easeInOutQuint(Math.min(1, p / 0.55));
        const setBehind = easeInOutQuint(Math.max(0, Math.min(1, (p - 0.35) / 0.65)));
        const slideT = easeInOutQuint(p);

        box.position.set(
          THREE.MathUtils.lerp(BOX_CLOSED_POS[0], BOX_OPEN_POS[0], slideT),
          BOX_CLOSED_POS[1] + Math.sin(slideT * Math.PI) * 0.03,
          THREE.MathUtils.lerp(BOX_CLOSED_POS[2], BOX_OPEN_POS[2], slideT),
        );

        lid.position.set(
          THREE.MathUtils.lerp(0, LID_OPEN_OFFSET[0], setBehind),
          THREE.MathUtils.lerp(lidRestY + lift * 0.38, LID_OPEN_OFFSET[1], setBehind),
          THREE.MathUtils.lerp(0, LID_OPEN_OFFSET[2], setBehind),
        );
        lid.rotation.set(
          THREE.MathUtils.lerp(0, 0.28, setBehind),
          THREE.MathUtils.lerp(0, 0.05, setBehind),
          0,
        );

        if (p >= 1) {
          taskRef.current = null;
          onAdvanceUnwrap('fold_paper');
        }
      } else if (task.kind === 'flatten') {
        // ALL 4 walls fold literally FLAT downward/outward onto the tabletop!
        flattenProgressRef.current = easeInOutQuint(p);
        if (p >= 1) {
          taskRef.current = null;
          onAdvanceUnwrap('revealed');
        }
      } else if (task.kind === 'extract' && task.item) {
        const id = task.item;
        const obj = getKeepsakeRef(id);
        const inOff = getInsideOffset(id);
        const slot = getFinalSlot(id);

        _startWorld.set(
          box.position.x + inOff[0],
          box.position.y + inOff[1],
          box.position.z + inOff[2],
        );
        _endWorld.set(slot[0], slot[1], slot[2]);

        const carry = easeInOutQuint(p);
        _tmpItem.lerpVectors(_startWorld, _endWorld, carry);
        _tmpItem.y += Math.sin(carry * Math.PI) * 0.34;

        if (obj) {
          obj.position.copy(_tmpItem);
          obj.scale.setScalar(THREE.MathUtils.lerp(0.76, 1.0, carry));
        }

        if (p >= 1) {
          if (id === 'letter') setLetterUnfolded(true);
          taskRef.current = null;
          if (id === 'gift') {
            autoQueueTimerRef.current = window.setTimeout(() => onExtractItem('letter'), 180);
          } else if (id === 'letter') {
            autoQueueTimerRef.current = window.setTimeout(() => onExtractItem('photos'), 180);
          }
        }
      }
    } else {
      // Keep box & lid synced when settled
      if (unwrapStage === 'wrapped' || unwrapStage === 'untie_ribbon') {
        box.position.lerp(_tmpItem.set(BOX_CLOSED_POS[0], BOX_CLOSED_POS[1], BOX_CLOSED_POS[2]), 1 - Math.exp(-dt * 12));
        lid.position.lerp(_tmpItem.set(0, lidRestY, 0), 1 - Math.exp(-dt * 12));
        lid.rotation.set(0, 0, 0);
      } else if (unwrapStage === 'revealed' || unwrapStage === 'fold_paper') {
        box.position.lerp(_tmpItem.set(BOX_OPEN_POS[0], BOX_OPEN_POS[1], BOX_OPEN_POS[2]), 1 - Math.exp(-dt * 12));
        lid.position.lerp(_tmpItem.set(LID_OPEN_OFFSET[0], LID_OPEN_OFFSET[1], LID_OPEN_OFFSET[2]), 1 - Math.exp(-dt * 12));
        lid.rotation.set(0.28, 0.05, 0);
      }
    }

    // ALWAYS keep unextracted keepsakes strictly attached to box.position so nothing is EVER left behind!
    (['gift', 'letter', 'photos'] as KeepsakeId[]).forEach((id) => {
      if (task?.kind === 'extract' && task.item === id) return;
      const obj = getKeepsakeRef(id);
      if (!obj) return;
      if (extracted[id]) {
        const slot = getFinalSlot(id);
        obj.position.lerp(_tmpItem.set(slot[0], slot[1], slot[2]), 1 - Math.exp(-dt * 12));
        obj.scale.setScalar(THREE.MathUtils.lerp(obj.scale.x, 1, 1 - Math.exp(-dt * 12)));
      } else {
        const inOff = getInsideOffset(id);
        obj.position.set(
          box.position.x + inOff[0],
          box.position.y + inOff[1],
          box.position.z + inOff[2],
        );
        obj.scale.setScalar(0.76);
      }
    });

    // Bottom-hinged walls unfold literally FLAT outward onto the walnut table (0 -> 90° flat!)
    const fp =
      unwrapStage === 'wrapped' || unwrapStage === 'untie_ribbon' || unwrapStage === 'lift_lid'
        ? 0
        : unwrapStage === 'fold_paper'
        ? flattenProgressRef.current
        : 1;
    const flatAngle = fp * (Math.PI / 2 - 0.015);
    if (wallHingeRefs.current[0]) wallHingeRefs.current[0].rotation.x = flatAngle;   // Front (+Z) drops forward
    if (wallHingeRefs.current[1]) wallHingeRefs.current[1].rotation.x = -flatAngle;  // Back (-Z) drops back
    if (wallHingeRefs.current[2]) wallHingeRefs.current[2].rotation.z = flatAngle;   // Left (-X) drops left
    if (wallHingeRefs.current[3]) wallHingeRefs.current[3].rotation.z = -flatAngle;  // Right (+X) drops right

    // Soft ribbon transitions smoothly into draped cloth tail lying flat on table
    const rs = unwrapStage === 'wrapped' ? 0 : unwrapStage === 'untie_ribbon' ? ribbonUntieRef.current : 1;
    wrapRib.visible = rs < 0.7;
    wrapRib.position.set(rs * 0.24, -rs * 0.12, rs * 0.12);
    draped.visible = rs > 0.18;
    draped.position.set(THREE.MathUtils.lerp(-0.18, 0.0, rs), 0.0, THREE.MathUtils.lerp(-0.1, 0.0, rs));
    draped.scale.set(
      THREE.MathUtils.lerp(0.28, 1.0, Math.min(1, rs * 1.15)),
      1,
      THREE.MathUtils.lerp(0.28, 1.0, Math.min(1, rs * 1.15)),
    );

    if (unwrapStage === 'wrapped') {
      const targetS = hoveredPart === 'box' ? 1.024 + Math.sin(elapsed * 4) * 0.005 : 1.0;
      box.scale.setScalar(stepSpring(boxHoverSpring.current, targetS, 92, 13, dt));
    } else {
      box.scale.setScalar(stepSpring(boxHoverSpring.current, 1.0, 92, 13, dt));
    }
  });

  const handleBoxClick = () => {
    if (taskRef.current) return;
    if (unwrapStage === 'wrapped') onAdvanceUnwrap('untie_ribbon');
    else if (unwrapStage === 'revealed') onInspectBox();
  };

  const handleKeepsakeClick = (id: KeepsakeId) => {
    if (taskRef.current) return;
    if (unwrapStage !== 'revealed') {
      handleBoxClick();
      return;
    }
    if (!extracted[id]) {
      onExtractItem(id);
      return;
    }
    if (id === 'gift') onInspectGift();
    else if (id === 'letter') onInspectLetter();
    else onInspectPhotos();
  };

  const keepsakesVisible =
    unwrapStage === 'lift_lid' || unwrapStage === 'fold_paper' || unwrapStage === 'revealed';

  return (
    <group name="gift-choreography-root">
      {/* Contact shadows beneath final keepsake showcase slots */}
      {unwrapStage === 'revealed' &&
        (['gift', 'letter', 'photos'] as KeepsakeId[]).map((id, i) => {
          const slot = getFinalSlot(id);
          return (
            <mesh
              key={id}
              name={`contact-shadow-slot-${i}`}
              rotation={[-Math.PI / 2, 0, 0]}
              position={[slot[0], TABLE_TOP_Y + 0.003, slot[2]]}
              visible={extracted[id]}
            >
              <planeGeometry args={[0.62, 0.62]} />
              <meshBasicMaterial
                map={textures.contactShadow}
                transparent
                opacity={0.46}
                depthWrite={false}
                polygonOffset
                polygonOffsetFactor={-1}
                polygonOffsetUnits={-1}
              />
            </mesh>
          );
        })}

      {/* Soft draped satin ribbon tail resting naturally on the walnut tabletop once untied */}
      <mesh
        ref={drapedRibbonRef}
        geometry={softDrapedRibbonGeo}
        position={[0, TABLE_TOP_Y, -0.45]}
        visible={false}
        castShadow
        receiveShadow
        name="soft-ribbon-tail"
      >
        <meshPhysicalMaterial
          color={config.ribbonColor}
          bumpMap={textures.ribbonBump}
          bumpScale={0.007}
          roughness={0.42}
          metalness={0.08}
          sheen={0.75}
          sheenColor={config.ropeColor}
          sheenRoughness={0.55}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* === 1. FLAT-OPENING GIFT BOX (ALL 4 WALLS HINGED AT BOTTOM BASE!) === */}
      <group
        ref={boxGroupRef}
        position={BOX_CLOSED_POS}
        onClick={(e) => {
          e.stopPropagation();
          handleBoxClick();
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHoveredPart('box');
        }}
        onPointerOut={() => setHoveredPart(null)}
        name="custom-gift-box"
      >
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.003, 0]} name="contact-shadow-box">
          <planeGeometry args={[1.45, 1.45]} />
          <meshBasicMaterial
            map={textures.contactShadow}
            transparent
            opacity={0.58}
            depthWrite={false}
            polygonOffset
            polygonOffsetFactor={-1}
            polygonOffsetUnits={-1}
          />
        </mesh>

        {/* Flat Center Kraft Cardboard Base */}
        <mesh position={[0, wallT / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[boxW, wallT, boxW]} />
          <meshStandardMaterial
            map={textures.cardboardColor}
            bumpMap={textures.cardboardBump}
            bumpScale={0.012}
            roughness={0.9}
          />
        </mesh>

        {/* Soft cream folded tissue pad seated right on the center base (cat's nap bed!) */}
        <mesh position={[0, wallT + 0.012, 0]} receiveShadow>
          <boxGeometry args={[boxW - 0.08, 0.024, boxW - 0.08]} />
          <meshPhysicalMaterial
            color="#f0e4cf"
            roughness={0.95}
            sheen={0.35}
            sheenColor="#fff8ea"
            bumpMap={textures.matteGrainBump}
            bumpScale={0.005}
          />
        </mesh>

        {/* Front Wall (+Z) hinged at bottom outer edge z = +boxW/2, y = wallT */}
        <group
          ref={(el) => { wallHingeRefs.current[0] = el; }}
          position={[0, wallT, boxW / 2 - wallT / 2]}
        >
          <mesh position={[0, boxH / 2 - wallT / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[boxW, boxH - wallT, wallT]} />
            <meshStandardMaterial color={config.boxColor} bumpMap={textures.paperBump} bumpScale={0.008} roughnessMap={textures.paperRoughness} roughness={1} />
          </mesh>
          <mesh position={[0, boxH / 2 - wallT / 2, -wallT * 0.52]} rotation={[0, Math.PI, 0]} receiveShadow>
            <planeGeometry args={[boxW - 0.04, boxH - wallT - 0.02]} />
            <meshStandardMaterial map={textures.cardboardColor} bumpMap={textures.cardboardBump} bumpScale={0.01} roughness={0.92} />
          </mesh>
        </group>

        {/* Back Wall (-Z) hinged at bottom outer edge z = -boxW/2 */}
        <group
          ref={(el) => { wallHingeRefs.current[1] = el; }}
          position={[0, wallT, -boxW / 2 + wallT / 2]}
        >
          <mesh position={[0, boxH / 2 - wallT / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[boxW, boxH - wallT, wallT]} />
            <meshStandardMaterial color={config.boxColor} bumpMap={textures.paperBump} bumpScale={0.008} roughnessMap={textures.paperRoughness} roughness={1} />
          </mesh>
          <mesh position={[0, boxH / 2 - wallT / 2, wallT * 0.52]} receiveShadow>
            <planeGeometry args={[boxW - 0.04, boxH - wallT - 0.02]} />
            <meshStandardMaterial map={textures.cardboardColor} bumpMap={textures.cardboardBump} bumpScale={0.01} roughness={0.92} />
          </mesh>
        </group>

        {/* Left Wall (-X) hinged at bottom outer edge x = -boxW/2 */}
        <group
          ref={(el) => { wallHingeRefs.current[2] = el; }}
          position={[-boxW / 2 + wallT / 2, wallT, 0]}
        >
          <mesh position={[0, boxH / 2 - wallT / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[wallT, boxH - wallT, boxW - wallT * 2]} />
            <meshStandardMaterial color={config.lidColor} bumpMap={textures.paperBump} bumpScale={0.008} roughnessMap={textures.paperRoughness} roughness={1} />
          </mesh>
          <mesh position={[wallT * 0.52, boxH / 2 - wallT / 2, 0]} rotation={[0, Math.PI / 2, 0]} receiveShadow>
            <planeGeometry args={[boxW - wallT * 2 - 0.02, boxH - wallT - 0.02]} />
            <meshStandardMaterial map={textures.cardboardColor} bumpMap={textures.cardboardBump} bumpScale={0.01} roughness={0.92} />
          </mesh>
        </group>

        {/* Right Wall (+X) hinged at bottom outer edge x = +boxW/2 */}
        <group
          ref={(el) => { wallHingeRefs.current[3] = el; }}
          position={[boxW / 2 - wallT / 2, wallT, 0]}
        >
          <mesh position={[0, boxH / 2 - wallT / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[wallT, boxH - wallT, boxW - wallT * 2]} />
            <meshStandardMaterial color={config.lidColor} bumpMap={textures.paperBump} bumpScale={0.008} roughnessMap={textures.paperRoughness} roughness={1} />
          </mesh>
          <mesh position={[-wallT * 0.52, boxH / 2 - wallT / 2, 0]} rotation={[0, -Math.PI / 2, 0]} receiveShadow>
            <planeGeometry args={[boxW - wallT * 2 - 0.02, boxH - wallT - 0.02]} />
            <meshStandardMaterial map={textures.cardboardColor} bumpMap={textures.cardboardBump} bumpScale={0.01} roughness={0.92} />
          </mesh>
        </group>

        {/* Soft Satin Ribbon Band + Flat Cloth Bow Loops */}
        <group ref={wrappedRibbonRef} name="soft-satin-ribbon-wrapped">
          <mesh position={[0, boxH * 0.54, 0]} castShadow>
            <boxGeometry args={[boxW + 0.068, boxH + 0.09, 0.092]} />
            <meshPhysicalMaterial
              color={config.ribbonColor}
              bumpMap={textures.ribbonBump}
              bumpScale={0.007}
              roughness={0.44}
              metalness={0.08}
              sheen={0.7}
              sheenColor={config.ropeColor}
            />
          </mesh>
          <mesh position={[0, boxH * 0.54, 0]} castShadow>
            <boxGeometry args={[0.092, boxH + 0.09, boxW + 0.068]} />
            <meshPhysicalMaterial
              color={config.ribbonColor}
              bumpMap={textures.ribbonBump}
              bumpScale={0.007}
              roughness={0.44}
              metalness={0.08}
              sheen={0.7}
              sheenColor={config.ropeColor}
            />
          </mesh>
          <group position={[0, lidRestY + 0.062, 0]}>
            <mesh position={[0, 0.025, 0]} scale={[1.1, 0.72, 1.1]} castShadow>
              <sphereGeometry args={[0.048, 16, 16]} />
              <meshPhysicalMaterial color={config.ribbonColor} roughness={0.4} metalness={0.08} sheen={0.72} />
            </mesh>
            {[0, Math.PI / 2, Math.PI, (Math.PI * 3) / 2].map((ang, i) => (
              <mesh key={i} geometry={bowLoopGeo} rotation={[0, ang + 0.4, 0]} castShadow>
                <meshPhysicalMaterial
                  color={config.ribbonColor}
                  bumpMap={textures.ribbonBump}
                  bumpScale={0.006}
                  roughness={0.42}
                  metalness={0.08}
                  sheen={0.75}
                  side={THREE.DoubleSide}
                />
              </mesh>
            ))}
          </group>
        </group>

        {/* Removable Beveled Lid */}
        <group ref={lidGroupRef} position={[0, lidRestY, 0]} name="gift-box-lid">
          <mesh castShadow receiveShadow>
            <boxGeometry args={[boxW + 0.06, 0.1, boxW + 0.06]} />
            <meshStandardMaterial
              color={config.lidColor}
              bumpMap={textures.paperBump}
              bumpScale={0.008}
              roughnessMap={textures.paperRoughness}
              roughness={1}
              metalness={0.03}
            />
          </mesh>
          <mesh position={[0, -0.052, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <planeGeometry args={[boxW + 0.02, boxW + 0.02]} />
            <meshStandardMaterial map={textures.cardboardColor} roughness={0.9} />
          </mesh>
        </group>
      </group>

      {/* === 2. KEEPSAKE 1: 3D GIFT ITEM === */}
      <group
        ref={giftItemRef}
        position={[
          BOX_CLOSED_POS[0] + INSIDE_GIFT_LOCAL[0],
          BOX_CLOSED_POS[1] + INSIDE_GIFT_LOCAL[1],
          BOX_CLOSED_POS[2] + INSIDE_GIFT_LOCAL[2],
        ]}
        visible={keepsakesVisible}
        onClick={(e) => {
          e.stopPropagation();
          handleKeepsakeClick('gift');
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHoveredPart('gift');
        }}
        onPointerOut={() => setHoveredPart(null)}
        name="keepsake-gift-item"
      >
        <GiftItem3D
          type={config.giftType}
          customLabel={config.customGiftLabel}
          isSoftwareGl={isSoftwareGl}
          anisotropy={maxAniso}
          isHovered={hoveredPart === 'gift'}
        />
      </group>

      {/* === 3. KEEPSAKE 2: 3D LETTER ENVELOPE === */}
      <group
        ref={letterRef}
        position={[
          BOX_CLOSED_POS[0] + INSIDE_LETTER_LOCAL[0],
          BOX_CLOSED_POS[1] + INSIDE_LETTER_LOCAL[1],
          BOX_CLOSED_POS[2] + INSIDE_LETTER_LOCAL[2],
        ]}
        visible={keepsakesVisible}
        onClick={(e) => {
          e.stopPropagation();
          handleKeepsakeClick('letter');
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHoveredPart('letter');
        }}
        onPointerOut={() => setHoveredPart(null)}
        name="keepsake-letter"
      >
        <Letter3D opened={letterUnfolded} isHovered={hoveredPart === 'letter'} />
      </group>

      {/* === 4. KEEPSAKE 3: 3D POLAROID PHOTO STRIP === */}
      <group
        ref={photoStripRef}
        position={[
          BOX_CLOSED_POS[0] + INSIDE_PHOTOS_LOCAL[0],
          BOX_CLOSED_POS[1] + INSIDE_PHOTOS_LOCAL[1],
          BOX_CLOSED_POS[2] + INSIDE_PHOTOS_LOCAL[2],
        ]}
        visible={keepsakesVisible}
        onClick={(e) => {
          e.stopPropagation();
          handleKeepsakeClick('photos');
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHoveredPart('photos');
        }}
        onPointerOut={() => setHoveredPart(null)}
        name="keepsake-photos"
      >
        <PolaroidStrip3D
          photos={config.photos}
          isHovered={hoveredPart === 'photos'}
          anisotropy={maxAniso}
        />
      </group>
    </group>
  );
}
