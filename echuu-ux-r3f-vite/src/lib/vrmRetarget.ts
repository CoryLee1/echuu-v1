import * as THREE from 'three';

const MIXAMO_VRM_RIG_MAP: Record<string, string> = {
  mixamorigHips: 'hips',
  mixamorigSpine: 'spine',
  mixamorigSpine1: 'chest',
  mixamorigSpine2: 'upperChest',
  mixamorigNeck: 'neck',
  mixamorigHead: 'head',
  mixamorigLeftShoulder: 'leftShoulder',
  mixamorigLeftArm: 'leftUpperArm',
  mixamorigLeftForeArm: 'leftLowerArm',
  mixamorigLeftHand: 'leftHand',
  mixamorigRightShoulder: 'rightShoulder',
  mixamorigRightArm: 'rightUpperArm',
  mixamorigRightForeArm: 'rightLowerArm',
  mixamorigRightHand: 'rightHand',
  mixamorigLeftUpLeg: 'leftUpperLeg',
  mixamorigLeftLeg: 'leftLowerLeg',
  mixamorigLeftFoot: 'leftFoot',
  mixamorigLeftToeBase: 'leftToes',
  mixamorigRightUpLeg: 'rightUpperLeg',
  mixamorigRightLeg: 'rightLowerLeg',
  mixamorigRightFoot: 'rightFoot',
  mixamorigRightToeBase: 'rightToes',
  mixamorigLeftHandThumb1: 'leftThumbMetacarpal',
  mixamorigLeftHandThumb2: 'leftThumbProximal',
  mixamorigLeftHandThumb3: 'leftThumbDistal',
  mixamorigLeftHandIndex1: 'leftIndexProximal',
  mixamorigLeftHandIndex2: 'leftIndexIntermediate',
  mixamorigLeftHandIndex3: 'leftIndexDistal',
  mixamorigLeftHandMiddle1: 'leftMiddleProximal',
  mixamorigLeftHandMiddle2: 'leftMiddleIntermediate',
  mixamorigLeftHandMiddle3: 'leftMiddleDistal',
  mixamorigLeftHandRing1: 'leftRingProximal',
  mixamorigLeftHandRing2: 'leftRingIntermediate',
  mixamorigLeftHandRing3: 'leftRingDistal',
  mixamorigLeftHandPinky1: 'leftLittleProximal',
  mixamorigLeftHandPinky2: 'leftLittleIntermediate',
  mixamorigLeftHandPinky3: 'leftLittleDistal',
  mixamorigRightHandThumb1: 'rightThumbMetacarpal',
  mixamorigRightHandThumb2: 'rightThumbProximal',
  mixamorigRightHandThumb3: 'rightThumbDistal',
  mixamorigRightHandIndex1: 'rightIndexProximal',
  mixamorigRightHandIndex2: 'rightIndexIntermediate',
  mixamorigRightHandIndex3: 'rightIndexDistal',
  mixamorigRightHandMiddle1: 'rightMiddleProximal',
  mixamorigRightHandMiddle2: 'rightMiddleIntermediate',
  mixamorigRightHandMiddle3: 'rightMiddleDistal',
  mixamorigRightHandRing1: 'rightRingProximal',
  mixamorigRightHandRing2: 'rightRingIntermediate',
  mixamorigRightHandRing3: 'rightRingDistal',
  mixamorigRightHandPinky1: 'rightLittleProximal',
  mixamorigRightHandPinky2: 'rightLittleIntermediate',
  mixamorigRightHandPinky3: 'rightLittleDistal',
};

const VRM_BONE_NAMES = new Set([
  'hips',
  'spine',
  'chest',
  'upperChest',
  'neck',
  'head',
  'leftShoulder',
  'leftUpperArm',
  'leftLowerArm',
  'leftHand',
  'rightShoulder',
  'rightUpperArm',
  'rightLowerArm',
  'rightHand',
  'leftUpperLeg',
  'leftLowerLeg',
  'leftFoot',
  'leftToes',
  'rightUpperLeg',
  'rightLowerLeg',
  'rightFoot',
  'rightToes',
  'leftThumbMetacarpal',
  'leftThumbProximal',
  'leftThumbDistal',
  'leftIndexProximal',
  'leftIndexIntermediate',
  'leftIndexDistal',
  'leftMiddleProximal',
  'leftMiddleIntermediate',
  'leftMiddleDistal',
  'leftRingProximal',
  'leftRingIntermediate',
  'leftRingDistal',
  'leftLittleProximal',
  'leftLittleIntermediate',
  'leftLittleDistal',
  'rightThumbMetacarpal',
  'rightThumbProximal',
  'rightThumbDistal',
  'rightIndexProximal',
  'rightIndexIntermediate',
  'rightIndexDistal',
  'rightMiddleProximal',
  'rightMiddleIntermediate',
  'rightMiddleDistal',
  'rightRingProximal',
  'rightRingIntermediate',
  'rightRingDistal',
  'rightLittleProximal',
  'rightLittleIntermediate',
  'rightLittleDistal',
]);

const Z_UP_ROOT_X = -Math.SQRT1_2;
const Z_UP_ROOT_W = Math.SQRT1_2;
const R_ZUP_TO_YUP = new THREE.Quaternion(Math.SQRT1_2, 0, 0, Math.SQRT1_2);
const R_ZUP_TO_YUP_INV = new THREE.Quaternion().copy(R_ZUP_TO_YUP).invert();

function detectFbxSceneZUp(fbxRoot: THREE.Object3D) {
  const q = fbxRoot.quaternion;
  return Math.abs(q.x - Z_UP_ROOT_X) < 0.05 && Math.abs(q.w - Z_UP_ROOT_W) < 0.05;
}

function convertQuaternionZUpToYUp(q: THREE.Quaternion) {
  return q.premultiply(R_ZUP_TO_YUP).multiply(R_ZUP_TO_YUP_INV);
}

function convertQuaternionTrackZUpToYUp(values: Float32Array | ArrayLike<number>) {
  const out = new Float32Array(values.length);
  const q = new THREE.Quaternion();
  for (let i = 0; i < values.length; i += 4) {
    q.set(values[i], values[i + 1], values[i + 2], values[i + 3]);
    convertQuaternionZUpToYUp(q);
    out[i] = q.x;
    out[i + 1] = q.y;
    out[i + 2] = q.z;
    out[i + 3] = q.w;
  }
  return out;
}

function convertPositionZUpToYUp(values: Float32Array) {
  for (let i = 0; i < values.length; i += 3) {
    const y = values[i + 1];
    const z = values[i + 2];
    values[i + 1] = z;
    values[i + 2] = -y;
  }
}

function autoMapBoneToVrm(rawName: string) {
  const name = rawName.replace(/^mixamorig1?/, '');
  const side = name.includes('Left') ? 'left' : name.includes('Right') ? 'right' : '';
  const body = name.replace(/^Left|^Right/, '').toLowerCase();
  const limbMap: Record<string, string> = {
    shoulder: 'Shoulder',
    arm: 'UpperArm',
    forearm: 'LowerArm',
    hand: 'Hand',
    upleg: 'UpperLeg',
    leg: 'LowerLeg',
    foot: 'Foot',
    toebase: 'Toes',
  };
  if (side) {
    for (const [needle, bone] of Object.entries(limbMap)) {
      if (body === needle) return `${side}${bone}`;
    }
  }
  if (body === 'hips') return 'hips';
  if (body === 'spine') return 'spine';
  if (body === 'spine1') return 'chest';
  if (body === 'spine2') return 'upperChest';
  if (body === 'neck') return 'neck';
  if (body === 'head') return 'head';
  return null;
}

export function remapAnimationToVrm(vrm: any, fbxScene: THREE.Group) {
  if (!vrm?.humanoid || !fbxScene?.animations?.length) return null;

  const srcClip = THREE.AnimationClip.findByName(fbxScene.animations, 'mixamo.com') ?? fbxScene.animations[0];
  const tracks: THREE.KeyframeTrack[] = [];
  const quat = new THREE.Quaternion();
  const vec = new THREE.Vector3();
  const restRotationInverse = new THREE.Quaternion();
  const parentRestWorldRotation = new THREE.Quaternion();
  const isZUp = detectFbxSceneZUp(fbxScene);
  const isVrm0 = vrm.meta?.metaVersion === '0';

  fbxScene.updateWorldMatrix(true, true);
  vrm.scene.updateWorldMatrix(true, true);

  const srcHipsNode =
    fbxScene.getObjectByName('mixamorigHips') ?? fbxScene.getObjectByName('mixamorig1Hips') ?? fbxScene.getObjectByName('Hips');
  const motionHipsHeight = srcHipsNode?.position?.y ?? (srcHipsNode ? srcHipsNode.getWorldPosition(vec).y : 1);
  const vrmHipsNode = vrm.humanoid.getNormalizedBoneNode('hips');
  const vrmHipsHeight = vrmHipsNode
    ? Math.abs(vrmHipsNode.getWorldPosition(vec).y - vrm.scene.getWorldPosition(vec).y) || 1
    : 1;
  const hipsPositionScale = motionHipsHeight > 0 ? vrmHipsHeight / motionHipsHeight : 1;

  for (const track of srcClip.tracks) {
    const dotIdx = track.name.lastIndexOf('.');
    if (dotIdx < 0) continue;

    const propName = track.name.slice(dotIdx + 1);
    let rawBone = track.name.slice(0, dotIdx);
    if (rawBone.includes('|')) rawBone = rawBone.split('|').pop() ?? rawBone;
    if (propName === 'scale') continue;

    const rawBoneForMap = rawBone.replace(/^mixamorig1/, 'mixamorig');
    const vrmBoneName = MIXAMO_VRM_RIG_MAP[rawBone] ?? MIXAMO_VRM_RIG_MAP[rawBoneForMap] ?? autoMapBoneToVrm(rawBone);
    if (!vrmBoneName || !VRM_BONE_NAMES.has(vrmBoneName)) continue;

    const vrmNode = vrm.humanoid.getNormalizedBoneNode(vrmBoneName);
    if (!vrmNode) continue;

    const srcNode =
      fbxScene.getObjectByName(rawBone) ??
      fbxScene.getObjectByName(rawBone.replace(/^mixamorig1?/, '')) ??
      fbxScene.getObjectByName(rawBone.startsWith('mixamorig') ? rawBone : `mixamorig${rawBone[0].toUpperCase()}${rawBone.slice(1)}`) ??
      fbxScene.getObjectByName(rawBone.startsWith('mixamorig1') ? rawBone : `mixamorig1${rawBone[0].toUpperCase()}${rawBone.slice(1)}`);
    if (!srcNode) continue;

    if (propName === 'quaternion' && track instanceof THREE.QuaternionKeyframeTrack) {
      srcNode.getWorldQuaternion(restRotationInverse).invert();
      srcNode.parent?.getWorldQuaternion(parentRestWorldRotation) ?? parentRestWorldRotation.identity();

      const rawValues = isZUp ? convertQuaternionTrackZUpToYUp(track.values) : track.values;
      const values = new Float32Array(rawValues.length);
      for (let i = 0; i < rawValues.length; i += 4) {
        quat.set(rawValues[i], rawValues[i + 1], rawValues[i + 2], rawValues[i + 3]);
        quat.premultiply(parentRestWorldRotation).multiply(restRotationInverse);
        values[i] = isVrm0 ? -quat.x : quat.x;
        values[i + 1] = quat.y;
        values[i + 2] = isVrm0 ? -quat.z : quat.z;
        values[i + 3] = quat.w;
      }
      tracks.push(new THREE.QuaternionKeyframeTrack(`${vrmNode.name}.quaternion`, track.times, values));
    } else if (propName === 'position' && vrmBoneName === 'hips' && track instanceof THREE.VectorKeyframeTrack) {
      const values = new Float32Array(track.values);
      if (isZUp) convertPositionZUpToYUp(values);
      const baseX = values[0] ?? 0;
      const baseY = values[1] ?? 0;
      const baseZ = values[2] ?? 0;
      for (let i = 0; i < values.length; i += 3) {
        values[i] = ((values[i] - baseX) * (isVrm0 ? -1 : 1)) * hipsPositionScale;
        values[i + 1] = (values[i + 1] - baseY) * hipsPositionScale;
        values[i + 2] = ((values[i + 2] - baseZ) * (isVrm0 ? -1 : 1)) * hipsPositionScale;
      }
      tracks.push(new THREE.VectorKeyframeTrack(`${vrmNode.name}.position`, track.times, values));
    }
  }

  return tracks.length ? new THREE.AnimationClip('vrmAnimation', srcClip.duration, tracks) : null;
}
