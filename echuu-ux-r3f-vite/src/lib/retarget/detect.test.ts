import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { detectRigPreset } from './detect';

function makeScene(names: string[]) {
  const root = new THREE.Object3D();
  for (const name of names) {
    const child = new THREE.Object3D();
    child.name = name;
    root.add(child);
  }
  return root;
}

describe('detectRigPreset', () => {
  it('picks mixamo when mixamorig bones are present', () => {
    const source = makeScene(['mixamorigHips', 'mixamorigSpine', 'mixamorigLeftArm']);
    const clip = new THREE.AnimationClip('walk', 1, [
      new THREE.QuaternionKeyframeTrack('mixamorigHips.quaternion', [0], [0, 0, 0, 1]),
    ]);
    expect(detectRigPreset(source, clip)?.id).toBe('mixamo');
  });

  it('picks ue5_manny when pelvis + spine_01 + thigh_l are present', () => {
    const source = makeScene(['pelvis', 'spine_01', 'spine_02', 'thigh_l', 'thigh_r', 'clavicle_l']);
    expect(detectRigPreset(source, null)?.id).toBe('ue5_manny');
  });

  it('picks unity_humanoid for PascalCase humanoid bones', () => {
    const source = makeScene(['Hips', 'LeftUpperArm', 'RightUpperArm', 'UpperChest', 'LeftLowerLeg']);
    expect(detectRigPreset(source, null)?.id).toBe('unity_humanoid');
  });

  it('picks vroid when J_Bip_* bones are present', () => {
    const source = makeScene(['J_Bip_C_Hips', 'J_Bip_L_UpperArm', 'J_Bip_R_UpperArm']);
    expect(detectRigPreset(source, null)?.id).toBe('vroid');
  });

  it('picks smpl when left_collar + pelvis present', () => {
    const source = makeScene(['pelvis', 'left_collar', 'right_collar', 'left_wrist', 'right_wrist']);
    expect(detectRigPreset(source, null)?.id).toBe('smpl');
  });

  it('returns null for an empty scene', () => {
    const source = makeScene([]);
    expect(detectRigPreset(source, null)).toBeNull();
  });
});
