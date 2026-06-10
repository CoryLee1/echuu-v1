import * as THREE from 'three';
import { mixamoPreset, VRM_BONE_NAMES } from './presets';

type LegacyVrm = {
  scene: THREE.Object3D;
  humanoid?: {
    getNormalizedBoneNode: (name: any) => THREE.Object3D | null;
    resetNormalizedPose?: () => void;
    update?: () => void;
  };
  update?: (delta: number) => void;
  meta?: {
    metaVersion?: string;
    version?: string;
  };
};

export type LegacyMixamoRetargetOptions = {
  clipIndex?: number;
  includeHipsPosition?: boolean;
};

function getVrmVersion(vrm: LegacyVrm) {
  const version = vrm.meta?.metaVersion ?? vrm.meta?.version;
  return version === '0' || version === '0.x' ? '0.x' : '1.x';
}

function pickMixamoClip(
  clips: THREE.AnimationClip[] | undefined,
  clipIndex?: number,
) {
  if (!clips?.length) return null;
  if (typeof clipIndex === 'number') return clips[clipIndex] ?? null;
  return THREE.AnimationClip.findByName(clips, 'mixamo.com') ?? clips[0] ?? null;
}

function stripMixamoPrefix(name: string) {
  return name.replace(/^mixamorig1?/i, '');
}

function findSourceNode(source: THREE.Object3D, rawBone: string) {
  const stripped = stripMixamoPrefix(rawBone);
  return (
    source.getObjectByName(rawBone) ??
    source.getObjectByName(stripped) ??
    source.getObjectByName(`mixamorig${stripped}`) ??
    source.getObjectByName(`mixamorig1${stripped}`) ??
    null
  );
}

function ensureQuaternionContinuity(values: Float32Array) {
  for (let i = 4; i < values.length; i += 4) {
    const dot =
      values[i - 4] * values[i] +
      values[i - 3] * values[i + 1] +
      values[i - 2] * values[i + 2] +
      values[i - 1] * values[i + 3];
    if (dot < 0) {
      values[i] *= -1;
      values[i + 1] *= -1;
      values[i + 2] *= -1;
      values[i + 3] *= -1;
    }
  }
}

/**
 * Legacy Mixamo -> VRM mapper used by the original Oshi Stage path.
 *
 * Keep this separate from the newer multi-rig retarget kernel: Step2/Step3
 * use J_Bip/VRoid rest calibration, while loading and Step1 carousel use
 * standard Mixamo clips that were already visually verified with this math.
 */
export function remapMixamoAnimationToVrm(
  vrm: LegacyVrm,
  source: THREE.Object3D & { animations?: THREE.AnimationClip[] },
  options: LegacyMixamoRetargetOptions = {},
): THREE.AnimationClip | null {
  const srcClip = pickMixamoClip(source.animations, options.clipIndex);
  if (!vrm?.humanoid || !srcClip) return null;

  const clip = srcClip.clone();
  const tracks: THREE.KeyframeTrack[] = [];
  const isVrm0 = getVrmVersion(vrm) === '0.x';
  const includeHipsPosition = options.includeHipsPosition ?? true;
  const tmpVec = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const restRotationInverse = new THREE.Quaternion();
  const parentRestWorldRotation = new THREE.Quaternion();

  source.updateWorldMatrix(true, true);
  vrm.humanoid.resetNormalizedPose?.();
  vrm.humanoid.update?.();
  vrm.update?.(0);
  vrm.scene.updateWorldMatrix(true, true);

  const srcHipsNode =
    source.getObjectByName('mixamorigHips') ??
    source.getObjectByName('mixamorig1Hips') ??
    source.getObjectByName('Hips');
  const motionHipsHeight = srcHipsNode?.position?.y ?? (srcHipsNode ? srcHipsNode.getWorldPosition(tmpVec).y : 1) ?? 1;
  const vrmHipsNode = vrm.humanoid.getNormalizedBoneNode('hips');
  const vrmHipsHeight = vrmHipsNode
    ? Math.abs(vrmHipsNode.getWorldPosition(tmpVec).y - vrm.scene.getWorldPosition(tmpVec).y) || 1
    : 1;
  const hipsPositionScale = Math.abs(motionHipsHeight) > 0 ? vrmHipsHeight / Math.abs(motionHipsHeight) : 1;

  for (const track of clip.tracks) {
    const dotIdx = track.name.lastIndexOf('.');
    if (dotIdx < 0) continue;
    const propName = track.name.slice(dotIdx + 1);
    if (propName === 'scale') continue;

    let rawBone = track.name.slice(0, dotIdx);
    if (rawBone.includes('|')) rawBone = rawBone.split('|').pop() ?? rawBone;
    const strippedBone = stripMixamoPrefix(rawBone);
    const vrmBoneName = mixamoPreset.boneMap[strippedBone] ?? mixamoPreset.boneMap[rawBone];
    if (!vrmBoneName || !VRM_BONE_NAMES.has(vrmBoneName)) continue;

    const vrmNode = vrm.humanoid.getNormalizedBoneNode(vrmBoneName);
    if (!vrmNode) continue;

    const srcNode = findSourceNode(source, rawBone);
    if (!srcNode) continue;

    if (propName === 'quaternion' && track instanceof THREE.QuaternionKeyframeTrack) {
      srcNode.getWorldQuaternion(restRotationInverse).invert();
      if (srcNode.parent) {
        srcNode.parent.getWorldQuaternion(parentRestWorldRotation);
      } else {
        parentRestWorldRotation.identity();
      }

      const values = new Float32Array(track.values.length);
      for (let i = 0; i < track.values.length; i += 4) {
        quat
          .set(track.values[i], track.values[i + 1], track.values[i + 2], track.values[i + 3])
          .premultiply(parentRestWorldRotation)
          .multiply(restRotationInverse)
          .normalize();
        values[i] = isVrm0 ? -quat.x : quat.x;
        values[i + 1] = quat.y;
        values[i + 2] = isVrm0 ? -quat.z : quat.z;
        values[i + 3] = quat.w;
      }
      ensureQuaternionContinuity(values);
      tracks.push(new THREE.QuaternionKeyframeTrack(`${vrmNode.name}.quaternion`, track.times, values));
    } else if (
      includeHipsPosition &&
      propName === 'position' &&
      vrmBoneName === 'hips' &&
      track instanceof THREE.VectorKeyframeTrack
    ) {
      const values = new Float32Array(track.values.length);
      const baseX = track.values[0] ?? 0;
      const baseY = track.values[1] ?? 0;
      const baseZ = track.values[2] ?? 0;
      for (let i = 0; i < track.values.length; i += 3) {
        const dx = (track.values[i] - baseX) * hipsPositionScale;
        const dy = (track.values[i + 1] - baseY) * hipsPositionScale;
        const dz = (track.values[i + 2] - baseZ) * hipsPositionScale;
        values[i] = vrmNode.position.x + (isVrm0 ? -dx : dx);
        values[i + 1] = vrmNode.position.y + dy;
        values[i + 2] = vrmNode.position.z + (isVrm0 ? -dz : dz);
      }
      tracks.push(new THREE.VectorKeyframeTrack(`${vrmNode.name}.position`, track.times, values));
    }
  }

  return tracks.length ? new THREE.AnimationClip('vrmMixamoLegacyAnimation', clip.duration, tracks) : null;
}
