import * as THREE from 'three';

/**
 * Shared pre-allocated scratch math helpers to eliminate GC allocations inside useFrame loops.
 */
export const SCRATCH_VEC3_A = new THREE.Vector3();
export const SCRATCH_VEC3_B = new THREE.Vector3();
export const SCRATCH_VEC3_C = new THREE.Vector3();
export const SCRATCH_QUAT = new THREE.Quaternion();
export const SCRATCH_MAT4 = new THREE.Matrix4();
export const SCRATCH_COLOR_A = new THREE.Color();
export const SCRATCH_COLOR_B = new THREE.Color();
export const SCRATCH_DUMMY = new THREE.Object3D();

export interface SpringState {
  value: number;
  velocity: number;
}

/**
 * Clamps frame delta time so physics and animations stay stable across tab switches & frame drops.
 */
export function clampDelta(rawDelta: number, maxDt = 0.05): number {
  return rawDelta > maxDt ? maxDt : rawDelta < 0 ? 0 : rawDelta;
}

/**
 * Semi-implicit Euler damped second-order spring solver for natural anticipation, overshoot, and settle.
 */
export function stepSpring(
  state: SpringState,
  target: number,
  stiffness: number,
  damping: number,
  dt: number,
): number {
  const displacement = target - state.value;
  const force = displacement * stiffness;
  state.velocity += (force - state.velocity * damping) * dt;
  state.value += state.velocity * dt;
  if (Math.abs(displacement) < 0.0004 && Math.abs(state.velocity) < 0.0004) {
    state.value = target;
    state.velocity = 0;
  }
  return state.value;
}

/**
 * Quintic ease-in-out curve for cinematic transitions.
 */
export function easeInOutQuint(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x < 0.5 ? 16 * x * x * x * x * x : 1 - Math.pow(-2 * x + 2, 5) / 2;
}

/**
 * Frame-rate independent exponential smoothing helper.
 */
export function dampExp(current: number, target: number, lambda: number, dt: number): number {
  return THREE.MathUtils.lerp(current, target, 1 - Math.exp(-lambda * dt));
}
