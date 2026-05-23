import * as THREE from 'three';
import { detectRigPreset, fallbackPreset } from './detect';
import { VRM_BONE_NAMES, presetById } from './presets';
import type { RetargetReport, RigPreset } from './types';

const Z_UP_ROOT_X = -Math.SQRT1_2;
const Z_UP_ROOT_W = Math.SQRT1_2;
const R_ZUP_TO_YUP = new THREE.Quaternion(Math.SQRT1_2, 0, 0, Math.SQRT1_2);
const R_ZUP_TO_YUP_INV = new THREE.Quaternion().copy(R_ZUP_TO_YUP).invert();

function isFbxRootZUp(root: THREE.Object3D) {
  const q = root.quaternion;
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

function convertPositionTrackZUpToYUp(values: Float32Array) {
  for (let i = 0; i < values.length; i += 3) {
    const y = values[i + 1];
    const z = values[i + 2];
    values[i + 1] = z;
    values[i + 2] = -y;
  }
}

function stripPrefixes(name: string, prefixStrip: RegExp[]): string {
  let next = name;
  for (const re of prefixStrip) next = next.replace(re, '');
  return next;
}

function findSourceNode(source: THREE.Object3D, rawName: string, preset: RigPreset): THREE.Object3D | null {
  const byName = (name: string): THREE.Object3D | null => source.getObjectByName(name) ?? null;
  // try raw name
  let node = byName(rawName);
  if (node) return node;
  // try stripped
  const stripped = stripPrefixes(rawName, preset.prefixStrip);
  if (stripped !== rawName) {
    node = byName(stripped);
    if (node) return node;
  }
  // try with Armature| prefix (some FBX exporters add it)
  return byName(`Armature|${rawName}`);
}

function pickHipsNode(source: THREE.Object3D, preset: RigPreset): THREE.Object3D | null {
  for (const name of preset.hipsNodeNames) {
    const node = source.getObjectByName(name);
    if (node) return node ?? null;
  }
  // last resort: probe boneMap for hips key
  for (const [rawName, vrmName] of Object.entries(preset.boneMap)) {
    if (vrmName === 'hips') {
      const node = source.getObjectByName(rawName);
      if (node) return node ?? null;
    }
  }
  return null;
}

type Vrm = {
  scene: THREE.Object3D;
  meta?: { metaVersion?: string };
  humanoid?: {
    getNormalizedBoneNode: (name: string) => THREE.Object3D | null;
  };
};

export type RemapResult = { clip: THREE.AnimationClip | null; report: RetargetReport };

export function remapAnimationToVrm(
  vrm: Vrm,
  source: THREE.Object3D & { animations?: THREE.AnimationClip[] },
  options: { presetId?: string; clipIndex?: number } = {},
): RemapResult {
  const srcClip = pickSourceClip(source, options.clipIndex);
  if (!vrm?.humanoid || !srcClip) {
    return {
      clip: null,
      report: {
        rawTracks: 0,
        mappedTracks: 0,
        duration: 0,
        clipName: 'unknown',
        preset: options.presetId ?? 'none',
        mappedBones: [],
        unmappedBones: [],
        error: 'VRM humanoid or source clip missing',
      },
    };
  }

  const preset =
    (options.presetId && presetById.get(options.presetId)) ||
    detectRigPreset(source, srcClip) ||
    fallbackPreset;

  // Up-axis: prefer FBX root quaternion sniffing; preset.upAxis is a hint when sniff is inconclusive.
  const sceneIsZUp = isFbxRootZUp(source);
  const treatAsZUp = sceneIsZUp || preset.upAxis === 'z';
  const isVrm0 = vrm.meta?.metaVersion === '0';

  source.updateWorldMatrix(true, true);
  vrm.scene.updateWorldMatrix(true, true);

  const tmpVec = new THREE.Vector3();
  const srcHipsNode = pickHipsNode(source, preset);
  const motionHipsHeight =
    srcHipsNode?.position?.y ?? (srcHipsNode ? srcHipsNode.getWorldPosition(tmpVec).y : 1) ?? 1;
  const vrmHipsNode = vrm.humanoid.getNormalizedBoneNode('hips');
  const vrmHipsHeight = vrmHipsNode
    ? Math.abs(vrmHipsNode.getWorldPosition(tmpVec).y - vrm.scene.getWorldPosition(tmpVec).y) || 1
    : 1;
  const hipsPositionScale = Math.abs(motionHipsHeight) > 0 ? vrmHipsHeight / Math.abs(motionHipsHeight) : 1;

  const tracks: THREE.KeyframeTrack[] = [];
  const mappedBones = new Set<string>();
  const unmappedBones = new Set<string>();
  const quat = new THREE.Quaternion();
  const restRotationInverse = new THREE.Quaternion();
  const parentRestWorldRotation = new THREE.Quaternion();

  for (const track of srcClip.tracks) {
    const dotIdx = track.name.lastIndexOf('.');
    if (dotIdx < 0) continue;
    const propName = track.name.slice(dotIdx + 1);
    if (propName === 'scale') continue;

    let rawBone = track.name.slice(0, dotIdx);
    if (rawBone.includes('|')) rawBone = rawBone.split('|').pop() ?? rawBone;

    const strippedBone = stripPrefixes(rawBone, preset.prefixStrip);
    const vrmBoneName = preset.boneMap[strippedBone] ?? preset.boneMap[rawBone];
    if (!vrmBoneName || !VRM_BONE_NAMES.has(vrmBoneName)) {
      unmappedBones.add(rawBone);
      continue;
    }

    const vrmNode = vrm.humanoid.getNormalizedBoneNode(vrmBoneName);
    if (!vrmNode) {
      unmappedBones.add(rawBone);
      continue;
    }

    const srcNode = findSourceNode(source, rawBone, preset);
    if (!srcNode) {
      unmappedBones.add(rawBone);
      continue;
    }

    if (propName === 'quaternion' && track instanceof THREE.QuaternionKeyframeTrack) {
      srcNode.getWorldQuaternion(restRotationInverse).invert();
      srcNode.parent
        ? srcNode.parent.getWorldQuaternion(parentRestWorldRotation)
        : parentRestWorldRotation.identity();

      const rawValues = treatAsZUp ? convertQuaternionTrackZUpToYUp(track.values) : track.values;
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
      mappedBones.add(vrmBoneName);
    } else if (propName === 'position' && vrmBoneName === 'hips' && track instanceof THREE.VectorKeyframeTrack) {
      if (preset.rootMotionMode === 'origin') {
        // skip hips translation entirely
        continue;
      }
      const values = new Float32Array(track.values);
      if (treatAsZUp) convertPositionTrackZUpToYUp(values);

      let baseX = 0;
      let baseY = 0;
      let baseZ = 0;
      if (preset.rootMotionMode === 'normalize') {
        baseX = values[0] ?? 0;
        baseY = values[1] ?? 0;
        baseZ = values[2] ?? 0;
      }
      for (let i = 0; i < values.length; i += 3) {
        const x = (values[i] - baseX) * hipsPositionScale * (isVrm0 ? -1 : 1);
        const y = (values[i + 1] - baseY) * hipsPositionScale;
        const z = (values[i + 2] - baseZ) * hipsPositionScale * (isVrm0 ? -1 : 1);
        values[i] = x;
        values[i + 1] = y;
        values[i + 2] = z;
      }
      tracks.push(new THREE.VectorKeyframeTrack(`${vrmNode.name}.position`, track.times, values));
      mappedBones.add('hips:position');
    }
  }

  const out = tracks.length ? new THREE.AnimationClip('vrmAnimation', srcClip.duration, tracks) : null;
  return {
    clip: out,
    report: {
      rawTracks: srcClip.tracks.length,
      mappedTracks: tracks.length,
      duration: srcClip.duration,
      clipName: srcClip.name || 'unknown',
      preset: preset.id,
      mappedBones: Array.from(mappedBones),
      unmappedBones: Array.from(unmappedBones).slice(0, 32),
      error: tracks.length ? undefined : `0 tracks mapped via preset "${preset.id}".`,
    },
  };
}

function pickSourceClip(
  source: { animations?: THREE.AnimationClip[] },
  preferredIndex?: number,
): THREE.AnimationClip | null {
  const clips = source?.animations;
  if (!clips?.length) return null;
  if (typeof preferredIndex === 'number' && clips[preferredIndex]) return clips[preferredIndex];
  // pick mixamo.com if present (common Mixamo behavior), else first
  return THREE.AnimationClip.findByName(clips, 'mixamo.com') ?? clips[0];
}
