import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { remapAnimationToVrm } from './retarget';

function expectQuaternionClose(actual: THREE.Quaternion, expected: THREE.Quaternion, precision = 5) {
  expect(actual.x).toBeCloseTo(expected.x, precision);
  expect(actual.y).toBeCloseTo(expected.y, precision);
  expect(actual.z).toBeCloseTo(expected.z, precision);
  expect(actual.w).toBeCloseTo(expected.w, precision);
}

describe('remapAnimationToVrm rest-offset', () => {
  it('keeps the target humanoid rest local rotation when the source is on its rest frame', () => {
    const source = new THREE.Object3D() as THREE.Object3D & { animations?: THREE.AnimationClip[] };
    const sourceParent = new THREE.Object3D();
    const sourceHead = new THREE.Object3D();
    sourceParent.name = 'J_Bip_C_Neck';
    sourceHead.name = 'J_Bip_C_Head';
    sourceParent.quaternion.setFromEuler(new THREE.Euler(0, 0.22, 0));
    sourceHead.quaternion.setFromEuler(new THREE.Euler(0.18, 0, -0.12));
    source.add(sourceParent);
    sourceParent.add(sourceHead);
    source.updateMatrixWorld(true);

    const restValues = [
      sourceHead.quaternion.x,
      sourceHead.quaternion.y,
      sourceHead.quaternion.z,
      sourceHead.quaternion.w,
    ];
    source.animations = [
      new THREE.AnimationClip('rest', 0, [
        new THREE.QuaternionKeyframeTrack('J_Bip_C_Head.quaternion', [0], restValues),
      ]),
    ];

    const scene = new THREE.Object3D();
    const targetParent = new THREE.Object3D();
    const targetHead = new THREE.Object3D();
    targetParent.name = 'NormalizedNeck';
    targetHead.name = 'NormalizedHead';
    targetParent.quaternion.setFromEuler(new THREE.Euler(0, -0.16, 0.08));
    targetHead.quaternion.setFromEuler(new THREE.Euler(-0.27, 0.11, 0.19));
    const targetRestLocal = targetHead.quaternion.clone();
    scene.add(targetParent);
    targetParent.add(targetHead);
    scene.updateMatrixWorld(true);

    const result = remapAnimationToVrm(
      {
        scene,
        meta: { metaVersion: '1' },
        humanoid: {
          getNormalizedBoneNode: (name: string) => (name === 'head' ? targetHead : null),
        },
      },
      source,
      { presetId: 'vroid', rotationMode: 'rest-offset', clipIndex: 0 },
    );

    expect(result.clip).not.toBeNull();
    const track = result.clip?.tracks[0] as THREE.QuaternionKeyframeTrack;
    const values = track.values;
    const actual = new THREE.Quaternion(values[0], values[1], values[2], values[3]);
    expectQuaternionClose(actual, targetRestLocal);
    expect(result.report.rotationMode).toBe('rest-offset');
  });

  it('uses a bundled T-Pose clip as source rest calibration instead of the scene initial pose', () => {
    const source = new THREE.Object3D() as THREE.Object3D & { animations?: THREE.AnimationClip[] };
    const sourceHead = new THREE.Object3D();
    sourceHead.name = 'J_Bip_C_Head';
    source.add(sourceHead);
    source.updateMatrixWorld(true);

    const sourceRest = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.35, -0.18, 0.12));
    source.animations = [
      new THREE.AnimationClip('motion', 1, [
        new THREE.QuaternionKeyframeTrack('J_Bip_C_Head.quaternion', [0, 1], [
          sourceRest.x,
          sourceRest.y,
          sourceRest.z,
          sourceRest.w,
          sourceRest.x,
          sourceRest.y,
          sourceRest.z,
          sourceRest.w,
        ]),
      ]),
      new THREE.AnimationClip('Armature|T-Pose', 0, [
        new THREE.QuaternionKeyframeTrack('J_Bip_C_Head.quaternion', [0], [
          sourceRest.x,
          sourceRest.y,
          sourceRest.z,
          sourceRest.w,
        ]),
      ]),
    ];

    const scene = new THREE.Object3D();
    const targetHead = new THREE.Object3D();
    targetHead.name = 'NormalizedHead';
    targetHead.quaternion.setFromEuler(new THREE.Euler(-0.2, 0.14, 0.09));
    const targetRestLocal = targetHead.quaternion.clone();
    scene.add(targetHead);
    scene.updateMatrixWorld(true);

    const result = remapAnimationToVrm(
      {
        scene,
        meta: { metaVersion: '1' },
        humanoid: {
          getNormalizedBoneNode: (name: string) => (name === 'head' ? targetHead : null),
        },
      },
      source,
      { presetId: 'vroid', rotationMode: 'rest-offset', clipIndex: 0 },
    );

    const track = result.clip?.tracks.find((item) => item.name === 'NormalizedHead.quaternion') as THREE.QuaternionKeyframeTrack;
    const values = track.values;
    const actual = new THREE.Quaternion(values[0], values[1], values[2], values[3]);
    expectQuaternionClose(actual, targetRestLocal);
    expect(result.report.restPoseSource).toBe('calibrationClip');
  });

  it('includes animated source parents in a child world delta even when the parent is not mapped', () => {
    const source = new THREE.Object3D() as THREE.Object3D & { animations?: THREE.AnimationClip[] };
    const helper = new THREE.Object3D();
    const sourceHead = new THREE.Object3D();
    helper.name = 'UnmappedAnimatedParent';
    sourceHead.name = 'J_Bip_C_Head';
    source.add(helper);
    helper.add(sourceHead);
    source.updateMatrixWorld(true);

    const parentTurn = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 3, 0));
    source.animations = [
      new THREE.AnimationClip('parented-child', 1, [
        new THREE.QuaternionKeyframeTrack('UnmappedAnimatedParent.quaternion', [0, 1], [0, 0, 0, 1, parentTurn.x, parentTurn.y, parentTurn.z, parentTurn.w]),
        new THREE.QuaternionKeyframeTrack('J_Bip_C_Head.quaternion', [0, 1], [0, 0, 0, 1, 0, 0, 0, 1]),
      ]),
    ];

    const scene = new THREE.Object3D();
    const targetHead = new THREE.Object3D();
    targetHead.name = 'NormalizedHead';
    scene.add(targetHead);
    scene.updateMatrixWorld(true);

    const result = remapAnimationToVrm(
      {
        scene,
        meta: { metaVersion: '1' },
        humanoid: {
          getNormalizedBoneNode: (name: string) => (name === 'head' ? targetHead : null),
        },
      },
      source,
      { presetId: 'vroid', rotationMode: 'rest-offset', clipIndex: 0 },
    );

    const track = result.clip?.tracks.find((item) => item.name === 'NormalizedHead.quaternion') as THREE.QuaternionKeyframeTrack;
    expect(track).toBeTruthy();
    const values = track.values;
    const actual = new THREE.Quaternion(values[4], values[5], values[6], values[7]);
    expectQuaternionClose(actual, parentTurn);
  });

  it('uses in-place hips position as target rest plus vertical source delta only', () => {
    const source = new THREE.Object3D() as THREE.Object3D & { animations?: THREE.AnimationClip[] };
    const sourceHips = new THREE.Object3D();
    sourceHips.name = 'Hips';
    sourceHips.position.set(0, 1, 0);
    source.add(sourceHips);
    source.updateMatrixWorld(true);
    source.animations = [
      new THREE.AnimationClip('hips-position', 1, [
        new THREE.VectorKeyframeTrack('Hips.position', [0, 1], [0, 1, 0, 5, 3, -4]),
      ]),
    ];

    const scene = new THREE.Object3D();
    const targetHips = new THREE.Object3D();
    targetHips.name = 'NormalizedHips';
    targetHips.position.set(0.25, 1, -0.5);
    scene.add(targetHips);
    scene.updateMatrixWorld(true);

    const result = remapAnimationToVrm(
      {
        scene,
        meta: { metaVersion: '1' },
        humanoid: {
          getNormalizedBoneNode: (name: string) => (name === 'hips' ? targetHips : null),
        },
      },
      source,
      { presetId: 'mixamo', rootMotionMode: 'inPlace', clipIndex: 0 },
    );

    const track = result.clip?.tracks.find((item) => item.name === 'NormalizedHips.position') as THREE.VectorKeyframeTrack;
    expect(track).toBeTruthy();
    expect(Array.from(track.values)).toEqual([0.25, 1, -0.5, 0.25, 3, -0.5]);
  });
});
