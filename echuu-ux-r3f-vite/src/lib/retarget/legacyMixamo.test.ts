import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { remapMixamoAnimationToVrm } from './legacyMixamo';

function bone(name: string, parent?: THREE.Object3D) {
  const node = new THREE.Object3D();
  node.name = name;
  parent?.add(node);
  return node;
}

function makeMixamoSource() {
  const root = new THREE.Object3D() as THREE.Object3D & { animations: THREE.AnimationClip[] };
  root.name = 'mixamo-root';
  const hips = bone('mixamorigHips', root);
  hips.position.y = 1;
  bone('mixamorigSpine', hips);
  bone('mixamorigLeftArm', hips);
  bone('mixamorigRightArm', hips);
  bone('mixamorigLeftUpLeg', hips);
  bone('mixamorigRightUpLeg', hips);
  bone('mixamorigLeftHand', hips);
  bone('mixamorigRightHand', hips);
  const times = [0, 1];
  const qValues = [0, 0, 0, 1, 0.1, 0.2, 0.3, 0.92];
  root.animations = [
    new THREE.AnimationClip('mixamo.com', 1, [
      new THREE.VectorKeyframeTrack('mixamorigHips.position', times, [0, 1, 0, 0.2, 1.1, -0.1]),
      new THREE.QuaternionKeyframeTrack('mixamorigLeftArm.quaternion', times, qValues),
      new THREE.QuaternionKeyframeTrack('mixamorigRightArm.quaternion', times, qValues),
      new THREE.QuaternionKeyframeTrack('mixamorigLeftUpLeg.quaternion', times, qValues),
      new THREE.QuaternionKeyframeTrack('mixamorigRightUpLeg.quaternion', times, qValues),
      new THREE.QuaternionKeyframeTrack('mixamorigLeftHand.quaternion', times, qValues),
      new THREE.QuaternionKeyframeTrack('mixamorigRightHand.quaternion', times, qValues),
      new THREE.VectorKeyframeTrack('mixamorigLeftArm.scale', times, [1, 1, 1, 1, 1, 1]),
    ]),
  ];
  return root;
}

function makeVrm() {
  const scene = new THREE.Object3D();
  scene.name = 'vrm-scene';
  const nodes = new Map<string, THREE.Object3D>();
  const names = [
    'hips',
    'spine',
    'leftUpperArm',
    'rightUpperArm',
    'leftUpperLeg',
    'rightUpperLeg',
    'leftHand',
    'rightHand',
  ];
  for (const name of names) {
    const node = bone(`Normalized_${name}`, scene);
    nodes.set(name, node);
  }
  nodes.get('hips')!.position.y = 0.8;
  return {
    scene,
    humanoid: {
      getNormalizedBoneNode: (name: string) => nodes.get(name) ?? null,
    },
    meta: { metaVersion: '1' },
  };
}

describe('legacy Mixamo retarget', () => {
  it('keeps the old Mixamo path for Step1/loading body clips', () => {
    const clip = remapMixamoAnimationToVrm(makeVrm(), makeMixamoSource());
    expect(clip).not.toBeNull();
    const names = new Set(clip?.tracks.map((track) => track.name));
    expect(names.has('Normalized_leftUpperArm.quaternion')).toBe(true);
    expect(names.has('Normalized_rightUpperArm.quaternion')).toBe(true);
    expect(names.has('Normalized_leftUpperLeg.quaternion')).toBe(true);
    expect(names.has('Normalized_rightUpperLeg.quaternion')).toBe(true);
    expect(names.has('Normalized_leftHand.quaternion')).toBe(true);
    expect(names.has('Normalized_rightHand.quaternion')).toBe(true);
    expect(names.has('Normalized_hips.position')).toBe(true);
    expect([...names].some((name) => name.endsWith('.scale'))).toBe(false);
  });
});
