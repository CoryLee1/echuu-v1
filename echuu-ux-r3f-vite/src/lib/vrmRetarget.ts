/**
 * Back-compat shim. Existing call sites use:
 *   import { remapAnimationToVrm } from '@/lib/vrmRetarget';
 * The function now returns a `THREE.AnimationClip | null` to match the old
 * signature, while the new `lib/retarget/` module exposes the full
 * `{ clip, report }` API for future callers.
 */
import type * as THREE from 'three';
import { remapAnimationToVrm as remap } from './retarget';

export function remapAnimationToVrm(
  vrm: any,
  source: any,
  options?: { presetId?: string; clipIndex?: number },
): THREE.AnimationClip | null {
  const result = remap(vrm, source, options);
  return result.clip;
}

export { allPresets, presetById } from './retarget/presets';
export { detectRigPreset } from './retarget/detect';
export { pickBodyMotionClipIndex } from './retarget/motionLoader';
export type { RigPreset, RetargetReport, RotationRetargetMode } from './retarget/types';
