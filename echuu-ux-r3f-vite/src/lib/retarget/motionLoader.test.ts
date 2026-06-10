import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { pickBodyMotionClipIndex } from './motionLoader';
import { vroidPreset } from './presets';

function mockClip(name: string, quatCount: number, duration = 1) {
  const tracks: THREE.KeyframeTrack[] = [];
  const times = duration > 0.05 ? [0, duration] : [0];
  const values = new Array(times.length * 4).fill(0);
  for (let i = 0; i < times.length; i++) values[i * 4 + 3] = 1;
  for (let i = 0; i < quatCount; i += 1) {
    tracks.push(new THREE.QuaternionKeyframeTrack(`J_Bip_C_Hips.quaternion`, times, values));
  }
  return new THREE.AnimationClip(name, duration, tracks);
}

describe('pickBodyMotionClipIndex', () => {
  it('picks longest body clip for step2pure.fbx (Armature.001|ArmatureAction 2.5s)', () => {
    const clips = [
      mockClip('Armature.001|Camera.002Action', 52, 0),
      mockClip('Armature.001Action', 52, 0.042),
      mockClip('Armature.001|ArmatureAction', 52, 2.5),
      mockClip('Armature.001|T-Pose', 52, 0),
    ];
    expect(pickBodyMotionClipIndex(clips)).toBe(2);
  });

  it('picks ArmatureAction for guidancestep2.glb (1s, skips zero stubs)', () => {
    const tracks = Array.from({ length: 24 }, () =>
      new THREE.QuaternionKeyframeTrack(`J_Bip_C_Hips.quaternion`, [0, 1], [0, 0, 0, 1, 0, 0, 0, 1]),
    );
    const clips = [
      new THREE.AnimationClip('Armature.001Action', 0, tracks),
      new THREE.AnimationClip('ArmatureAction', 1, tracks),
      new THREE.AnimationClip('T-Pose', 0, tracks),
    ];
    expect(pickBodyMotionClipIndex(clips)).toBe(1);
  });

  it('skips camera-only clips', () => {
    const clips = [mockClip('Camera.003Action', 1), mockClip('mixamo.com|Layer0', 18, 2)];
    expect(pickBodyMotionClipIndex(clips)).toBe(1);
  });
});

describe('rig preset defaults', () => {
  it('uses hierarchical rest-offset for VRoid/J_Bip exports', () => {
    expect(vroidPreset.rotationMode).toBe('rest-offset');
    expect(vroidPreset.rootMotionMode).toBe('inPlace');
  });
});
