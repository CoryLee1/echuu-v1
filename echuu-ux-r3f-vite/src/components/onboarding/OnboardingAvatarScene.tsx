import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber';
import { Preload } from '@react-three/drei';
import { VRMLoaderPlugin, VRMUtils, VRMHumanBoneName, type VRM } from '@pixiv/three-vrm';
import { Suspense, memo, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import * as THREE from 'three';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { pickBodyMotionClipIndex } from '../../lib/vrmRetarget';
import { remapAnimationToVrm as remapMotionWithReport } from '../../lib/retarget';
import { bakeMotionForVrm, loadMotion, type LoadedMotion } from '../../lib/retarget/motionLoader';
import { remapMixamoAnimationToVrm } from '../../lib/retarget/legacyMixamo';
import { computeAvatarNormalization } from '../lab/viewport/avatarNormalization';
import { applyLayerEffect, isMesh, restoreOriginalMaterials } from '../lab/viewport/layerEffectMaterial';
import {
  ONBOARDING_STEP2_GUIDANCE_MIRROR_X,
  ONBOARDING_STEP2_GUIDANCE_URL,
  ONBOARDING_STEP3_TOPIC_URL,
  type OnboardingCharacter,
} from '../../data/onboarding';
import {
  CAROUSEL_OFFSETS,
  CAROUSEL_SCREEN_DROP,
  CAROUSEL_SLOT_SPACING,
  CAROUSEL_STAGE_LIFT,
  CENTER_BACKDROP_SCALE_XY,
  CENTER_BACKDROP_SILHOUETTE_COLOR,
  CENTER_BACKDROP_X,
  CENTER_BACKDROP_Y,
  CENTER_BACKDROP_Z,
  CENTER_SLOT_LIFT,
  CENTER_SLOT_SCALE,
  WING_SLOT_LIFT,
  WING_FAR_SCALE,
  WING_NEAR_SCALE,
  WING_SILHOUETTE_COLOR,
} from './obCarouselConstants';
import {
  applyCameraFrame,
  carouselCameraFrame,
  easeInOutCubic,
  lerpCameraFrame,
  type CameraFrame,
} from './onboardingSceneCamera';

export type OnboardingScenePhase = 'carousel' | 'guidance' | 'portrait' | 'topicTransition' | 'topic';

type LocalTransformSnapshot = {
  object: THREE.Object3D;
  position: THREE.Vector3;
  quaternion: THREE.Quaternion;
  scale: THREE.Vector3;
};

function resetVrmToNormalizedPose(vrm: VRM) {
  vrm.humanoid?.resetNormalizedPose?.();
  vrm.humanoid?.update();
  vrm.update(0);
  vrm.scene.updateMatrixWorld(true);
}

function initCarouselVrm(vrm: VRM) {
  if (!vrm.scene.userData.__obCarouselInit) {
    VRMUtils.removeUnnecessaryVertices(vrm.scene);
    VRMUtils.removeUnnecessaryJoints(vrm.scene);
    computeAvatarNormalization(vrm);
    vrm.scene.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (mesh.isMesh) mesh.frustumCulled = false;
    });
    vrm.scene.userData.__obCarouselInit = true;
  }
  resetVrmToNormalizedPose(vrm);
  const humanoid = vrm.humanoid;
  const setBone = (name: VRMHumanBoneName, z: number) => {
    const node = humanoid?.getNormalizedBoneNode(name);
    if (node) node.rotation.z = z;
  };
  setBone(VRMHumanBoneName.LeftUpperArm, 1.2);
  setBone(VRMHumanBoneName.RightUpperArm, -1.2);
  setBone(VRMHumanBoneName.LeftLowerArm, 0.2);
  setBone(VRMHumanBoneName.RightLowerArm, -0.2);
  humanoid?.update();
  vrm.update(0);
}

/** Step2 引导 — 与 Oshi Stage / AssetThumbnail 相同：canonical facing，不展开手臂 T-pose。 */
function initGuidanceVrm(vrm: VRM) {
  if (!vrm.scene.userData.__obGuidanceInit) {
    VRMUtils.removeUnnecessaryVertices(vrm.scene);
    VRMUtils.removeUnnecessaryJoints(vrm.scene);
    computeAvatarNormalization(vrm);
    vrm.scene.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (mesh.isMesh) mesh.frustumCulled = false;
    });
    vrm.scene.userData.__obGuidanceInit = true;
  }
  resetVrmToNormalizedPose(vrm);
}

function configureCenterBackdrop(root: THREE.Object3D) {
  root.traverse((child) => {
    if (!isMesh(child)) return;
    child.renderOrder = 0;
    const materials = Array.isArray(child.material) ? child.material : [child.material];
    for (const material of materials) {
      if (!(material instanceof THREE.MeshBasicMaterial)) continue;
      material.depthWrite = false;
      material.depthTest = true;
      material.side = THREE.FrontSide;
    }
  });
}

function configureForegroundCharacter(root: THREE.Object3D) {
  root.traverse((child) => {
    if (!isMesh(child)) return;
    child.renderOrder = 1;
  });
}

function syncSkinnedPose(source: THREE.Object3D, target: THREE.Object3D) {
  const sourceMeshes = new Map<string, THREE.SkinnedMesh>();
  source.traverse((child) => {
    const mesh = child as THREE.SkinnedMesh;
    if (mesh.isSkinnedMesh) sourceMeshes.set(mesh.name, mesh);
  });
  target.traverse((child) => {
    const mesh = child as THREE.SkinnedMesh;
    if (!mesh.isSkinnedMesh) return;
    const sourceMesh = sourceMeshes.get(mesh.name);
    if (!sourceMesh?.skeleton || !mesh.skeleton) return;
    const srcBones = sourceMesh.skeleton.bones;
    const dstBones = mesh.skeleton.bones;
    const boneCount = Math.min(srcBones.length, dstBones.length);
    for (let i = 0; i < boneCount; i++) {
      dstBones[i].quaternion.copy(srcBones[i].quaternion);
      dstBones[i].position.copy(srcBones[i].position);
      dstBones[i].scale.copy(srcBones[i].scale);
      dstBones[i].updateMatrix();
    }
    mesh.skeleton.update();
  });
  target.updateMatrixWorld(true);
}

function captureLocalTransforms(root: THREE.Object3D): LocalTransformSnapshot[] {
  const snapshots: LocalTransformSnapshot[] = [];
  root.traverse((object) => {
    snapshots.push({
      object,
      position: object.position.clone(),
      quaternion: object.quaternion.clone(),
      scale: object.scale.clone(),
    });
  });
  return snapshots;
}

function restoreLocalTransforms(snapshots: LocalTransformSnapshot[] | null) {
  if (!snapshots) return;
  for (const snapshot of snapshots) {
    snapshot.object.position.copy(snapshot.position);
    snapshot.object.quaternion.copy(snapshot.quaternion);
    snapshot.object.scale.copy(snapshot.scale);
    snapshot.object.updateMatrix();
  }
}

function computeMeshBounds(root: THREE.Object3D) {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const meshBox = new THREE.Box3();
  root.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    if (!mesh.geometry.boundingBox) return;
    meshBox.copy(mesh.geometry.boundingBox).applyMatrix4(mesh.matrixWorld);
    box.union(meshBox);
  });
  return box;
}

function faceCameraFrameFromBounds(
  root: THREE.Object3D,
  vrm: VRM,
  mode: 'persona' | 'topic',
) {
  const box = computeMeshBounds(root);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const head = vrm.humanoid?.getNormalizedBoneNode(VRMHumanBoneName.Head);
  const chest = vrm.humanoid?.getNormalizedBoneNode(VRMHumanBoneName.UpperChest)
    ?? vrm.humanoid?.getNormalizedBoneNode(VRMHumanBoneName.Chest);
  const headPosition = head
    ? head.getWorldPosition(new THREE.Vector3())
    : new THREE.Vector3(center.x, box.max.y - size.y * 0.18, center.z);
  const chestPosition = chest
    ? chest.getWorldPosition(new THREE.Vector3())
    : new THREE.Vector3(center.x, box.max.y - size.y * 0.4, center.z);
  const headQuaternion = head?.getWorldQuaternion(new THREE.Quaternion()) ?? new THREE.Quaternion();
  const faceForward = new THREE.Vector3(0, 0, 1).applyQuaternion(headQuaternion);
  faceForward.y *= 0.34;
  if (faceForward.lengthSq() < 0.0001) faceForward.set(0, 0, 1);
  faceForward.normalize();
  const up = new THREE.Vector3(0, 1, 0);
  const right = new THREE.Vector3().crossVectors(faceForward, up).normalize();
  const fov = mode === 'persona' ? 24 : 22;
  const fovRad = THREE.MathUtils.degToRad(fov);
  const visibleHeight =
    mode === 'persona'
      ? Math.max(size.y * 0.78, 0.9)
      : Math.max(size.y * 0.42, 0.48);
  const distance = visibleHeight / 2 / Math.tan(fovRad / 2);
  const lookAt = mode === 'persona'
    ? headPosition.clone().lerp(chestPosition, 0.28)
    : headPosition.clone().lerp(chestPosition, 0.14);
  const sideOffset = mode === 'persona' ? -size.x * 0.06 : -size.x * 0.02;
  const lift = mode === 'persona' ? size.y * 0.02 : size.y * 0.01;
  const position = lookAt
    .clone()
    .addScaledVector(faceForward, distance * (mode === 'persona' ? 1.04 : 0.92))
    .addScaledVector(right, sideOffset)
    .addScaledVector(up, lift);

  return {
    position,
    lookAt,
    fov,
    near: 0.01,
    far: 100,
  };
}

function personaCameraFrameFromBounds(root: THREE.Object3D, vrm: VRM) {
  const box = computeMeshBounds(root);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const head = vrm.humanoid?.getNormalizedBoneNode(VRMHumanBoneName.Head);
  const chest = vrm.humanoid?.getNormalizedBoneNode(VRMHumanBoneName.UpperChest)
    ?? vrm.humanoid?.getNormalizedBoneNode(VRMHumanBoneName.Chest);
  const headPosition = head
    ? head.getWorldPosition(new THREE.Vector3())
    : new THREE.Vector3(center.x, box.max.y - size.y * 0.18, center.z);
  const chestPosition = chest
    ? chest.getWorldPosition(new THREE.Vector3())
    : new THREE.Vector3(center.x, box.max.y - size.y * 0.4, center.z);
  const lookAt = headPosition.clone().lerp(chestPosition, 0.1);
  const fov = 25;
  const fovRad = THREE.MathUtils.degToRad(fov);
  const visibleHeight = Math.max(size.y * 0.46, 0.68);
  const distance = visibleHeight / 2 / Math.tan(fovRad / 2);

  return {
    position: lookAt.clone().add(new THREE.Vector3(-size.x * 0.08, size.y * 0.68, distance * 0.48)),
    lookAt: lookAt.clone().add(new THREE.Vector3(-size.x * 0.04, -size.y * 0.04, 0)),
    fov,
    near: 0.01,
    far: 100,
  };
}

function topicCameraFrameFromBounds(root: THREE.Object3D, vrm: VRM) {
  return faceCameraFrameFromBounds(root, vrm, 'topic');
}

function slotLayout(offset: number) {
  const depth = Math.abs(offset);
  return {
    x: offset * CAROUSEL_SLOT_SPACING,
    z: -depth * 0.16,
    scale: offset === 0 ? CENTER_SLOT_SCALE : depth === 1 ? WING_NEAR_SCALE : WING_FAR_SCALE,
    y: offset === 0 ? CENTER_SLOT_LIFT : WING_SLOT_LIFT,
  };
}

function scopedAssetUrl(url: string, scope: string) {
  return `${url}${url.includes('?') ? '&' : '?'}obScope=${encodeURIComponent(scope)}`;
}

/** 与 Oshi Stage 相同 pipeline；VRMA 直绑，FBX/BVH/GLB 仍走 retarget kernel。 */
function bakeOnboardingMotionToVrm(
  vrm: VRM,
  motion: LoadedMotion,
  label: string,
) {
  if (motion.preTargeted) {
    const { clip, report } = bakeMotionForVrm(motion, vrm as never, { includeLookAt: false });
    if (import.meta.env.DEV) {
      if (!clip) {
        console.warn(`[onboarding ${label}] VRMA bake failed`, report);
      } else {
        console.debug(`[onboarding ${label}] VRMA bake ok`, {
          clipName: report?.clipName ?? clip.name,
          clipDuration: clip.duration,
          mappedTracks: report?.mappedTracks ?? clip.tracks.length,
          rawTracks: report?.rawTracks ?? clip.tracks.length,
        });
      }
    }
    return clip;
  }

  const source = motion.source;
  if (!source) return null;
  const clips = source.animations ?? [];
  const clipIndex = pickBodyMotionClipIndex(clips);
  const { clip, report } = remapMotionWithReport(
    vrm as Parameters<typeof remapMotionWithReport>[0],
    source,
    typeof clipIndex === 'number' ? { clipIndex } : {},
  );
  if (import.meta.env.DEV) {
    if (!clip) {
      console.warn(`[onboarding ${label}] retarget failed`, report);
    } else {
      console.debug(`[onboarding ${label}] retarget ok`, {
        preset: report.preset,
        clipName: report.clipName,
        clipIndex,
        clipDuration: clip?.duration,
        mappedTracks: report.mappedTracks,
        rawTracks: report.rawTracks,
      });
    }
  }
  return clip;
}

function NormalizedVrmRoot({
  vrm,
  silhouetteScene,
}: {
  vrm: VRM;
  silhouetteScene?: THREE.Object3D | null;
}) {
  const [offset, setOffset] = useState<[number, number, number]>([0, 0, 0]);

  useLayoutEffect(() => {
    initCarouselVrm(vrm);
    setOffset(computeAvatarNormalization(vrm).offset);
  }, [vrm]);

  return (
    <group position={offset}>
      {silhouetteScene ? (
        <group position={[CENTER_BACKDROP_X, CENTER_BACKDROP_Y, CENTER_BACKDROP_Z]}>
          <group scale={[CENTER_BACKDROP_SCALE_XY, CENTER_BACKDROP_SCALE_XY, 1]}>
            <primitive object={silhouetteScene} />
          </group>
        </group>
      ) : null}
      <primitive object={vrm.scene} />
    </group>
  );
}

function CarouselVrmSlot({
  vrmUrl,
  animationUrl,
  previewTime,
  active,
}: {
  vrmUrl: string;
  animationUrl: string;
  previewTime: number;
  active: boolean;
}) {
  const gltf = useLoader(GLTFLoader, vrmUrl, (loader) => {
    loader.register((parser) => new VRMLoaderPlugin(parser));
  });
  const fbx = useLoader(FBXLoader, animationUrl);
  const vrm = (gltf as { userData: { vrm: VRM } }).userData.vrm;
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const actionRef = useRef<THREE.AnimationAction | null>(null);
  const clipRef = useRef<THREE.AnimationClip | null>(null);
  const restPoseRef = useRef<LocalTransformSnapshot[] | null>(null);
  const silhouetteSceneRef = useRef<THREE.Object3D | null>(null);
  const [silhouetteScene, setSilhouetteScene] = useState<THREE.Object3D | null>(null);

  useEffect(() => {
    initCarouselVrm(vrm);
    restPoseRef.current = captureLocalTransforms(vrm.scene);
    return () => {
      restoreLocalTransforms(restPoseRef.current);
      resetVrmToNormalizedPose(vrm);
      restPoseRef.current = null;
    };
  }, [vrm]);

  useEffect(() => {
    if (!active) {
      setSilhouetteScene(null);
      return;
    }
    initCarouselVrm(vrm);
    const cloned = cloneSkeleton(vrm.scene);
    const dispose = applyLayerEffect(cloned, 'silhouette-white', CENTER_BACKDROP_SILHOUETTE_COLOR);
    configureCenterBackdrop(cloned);
    silhouetteSceneRef.current = cloned;
    setSilhouetteScene(cloned);
    return () => {
      dispose();
      silhouetteSceneRef.current = null;
      setSilhouetteScene(null);
    };
  }, [active, vrm]);

  useEffect(() => {
    initCarouselVrm(vrm);
    if (active) {
      restoreOriginalMaterials(vrm.scene);
      configureForegroundCharacter(vrm.scene);
      return;
    }
    return applyLayerEffect(vrm.scene, 'silhouette-black', WING_SILHOUETTE_COLOR);
  }, [active, vrm]);

  useEffect(() => {
    initCarouselVrm(vrm);
    const previousMixer = mixerRef.current;
    const previousClip = clipRef.current;
    const previousAction = actionRef.current;
    previousAction?.stop();
    if (previousMixer) {
      previousMixer.stopAllAction();
      if (previousClip) {
        previousMixer.uncacheAction(previousClip, vrm.scene);
        previousMixer.uncacheClip(previousClip);
      }
      previousMixer.uncacheRoot(vrm.scene);
    }
    restoreLocalTransforms(restPoseRef.current);
    vrm.humanoid?.update();
    vrm.update(0);

    mixerRef.current = new THREE.AnimationMixer(vrm.scene);
    const clip = remapMixamoAnimationToVrm(vrm, fbx, { includeHipsPosition: true });
    if (!clip) {
      mixerRef.current.uncacheRoot(vrm.scene);
      mixerRef.current = null;
      return;
    }
    clipRef.current = clip;
    const action = mixerRef.current.clipAction(clip);
    action.loop = THREE.LoopRepeat;
    action.play();
    actionRef.current = action;
    if (active) {
      action.paused = false;
      action.time = 0;
    } else {
      action.paused = true;
      action.time = clip.duration * previewTime;
      mixerRef.current.update(0);
    }
    return () => {
      action.stop();
      const mixer = mixerRef.current;
      if (mixer) {
        mixer.stopAllAction();
        mixer.uncacheAction(clip, vrm.scene);
        mixer.uncacheClip(clip);
        mixer.uncacheRoot(vrm.scene);
      }
      restoreLocalTransforms(restPoseRef.current);
      vrm.humanoid?.update();
      vrm.update(0);
      mixerRef.current = null;
      actionRef.current = null;
      clipRef.current = null;
    };
  }, [active, fbx, previewTime, vrm]);

  useEffect(() => {
    const action = actionRef.current;
    const mixer = mixerRef.current;
    if (!action || !mixer) return;
    if (active) {
      action.paused = false;
    } else {
      action.paused = true;
      action.time = action.getClip().duration * previewTime;
      mixer.update(0);
    }
  }, [active, previewTime]);

  useFrame((_, delta) => {
    if (active) mixerRef.current?.update(delta);
    vrm.update(active ? delta : 0);
    const backdrop = silhouetteSceneRef.current;
    if (active && backdrop) syncSkinnedPose(vrm.scene, backdrop);
  });

  return <NormalizedVrmRoot vrm={vrm} silhouetteScene={silhouetteScene} />;
}

const CENTER_PULSE_MS = 360;
const CENTER_PULSE_OVERSHOOT = 1.042;

function CarouselSlotGroup({
  layout,
  isCenter,
  pulseKey,
  enablePulse,
  children,
}: {
  layout: ReturnType<typeof slotLayout>;
  isCenter: boolean;
  pulseKey: string;
  enablePulse: boolean;
  children: ReactNode;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const pulseStartRef = useRef(0);
  const targetScale = layout.scale;

  useLayoutEffect(() => {
    if (isCenter && enablePulse) pulseStartRef.current = performance.now();
  }, [enablePulse, isCenter, pulseKey]);

  useFrame(() => {
    const group = groupRef.current;
    if (!group) return;
    if (!isCenter || !enablePulse) {
      group.scale.setScalar(targetScale);
      return;
    }
    const elapsed = performance.now() - pulseStartRef.current;
    if (elapsed >= CENTER_PULSE_MS) {
      group.scale.setScalar(targetScale);
      return;
    }
    const t = elapsed / CENTER_PULSE_MS;
    const eased = 1 - (1 - t) ** 3;
    const startScale = targetScale * CENTER_PULSE_OVERSHOOT;
    group.scale.setScalar(startScale + (targetScale - startScale) * eased);
  });

  return (
    <group ref={groupRef} position={[layout.x, layout.y, layout.z]}>
      {children}
    </group>
  );
}

function CarouselScene({
  characters,
  selected,
  enableSlotPulse,
}: {
  characters: OnboardingCharacter[];
  selected: number;
  enableSlotPulse: boolean;
}) {
  const count = characters.length;
  const { camera, size } = useThree();
  const aspect = size.width / Math.max(size.height, 1);

  useEffect(() => {
    applyCameraFrame(camera as THREE.PerspectiveCamera, carouselCameraFrame(aspect));
  }, [aspect, camera, selected]);

  return (
    <group position={[0, CAROUSEL_STAGE_LIFT + CAROUSEL_SCREEN_DROP, 0]}>
      <ambientLight intensity={1.3} />
      <directionalLight position={[0, 3.2, 4.5]} intensity={1.5} />
      <directionalLight position={[-2.4, 2.2, 3.2]} intensity={0.55} color="#cfe9ff" />
      <directionalLight position={[2.4, 2.2, 3.2]} intensity={0.35} color="#fff4e8" />

      {CAROUSEL_OFFSETS.map((offset) => {
        const index = (selected + offset + count) % count;
        const character = characters[index];
        const layout = slotLayout(offset);
        const isCenter = offset === 0;
        return (
          <CarouselSlotGroup
            key={`${offset}-${character.id}-${selected}`}
            layout={layout}
            isCenter={isCenter}
            pulseKey={`${character.id}-${selected}`}
            enablePulse={enableSlotPulse}
          >
            <CarouselVrmSlot
              vrmUrl={character.vrmUrl}
              animationUrl={character.animationUrl}
              previewTime={character.previewTime}
              active={isCenter}
            />
          </CarouselSlotGroup>
        );
      })}
    </group>
  );
}

function FocusedCharacterStage({
  vrmUrl,
  phase,
  onGuidanceComplete,
}: {
  vrmUrl: string;
  phase: 'guidance' | 'portrait' | 'topicTransition' | 'topic';
  onGuidanceComplete: () => void;
}) {
  const gltf = useLoader(GLTFLoader, vrmUrl, (loader) => {
    loader.register((parser) => new VRMLoaderPlugin(parser));
  });
  const vrm = (gltf as { userData: { vrm: VRM } }).userData.vrm;
  const groupRef = useRef<THREE.Group>(null);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const actionRef = useRef<THREE.AnimationAction | null>(null);
  const activeClipRef = useRef<THREE.AnimationClip | null>(null);
  const durationRef = useRef(1);
  const guidanceElapsedRef = useRef(0);
  const guidanceDoneRef = useRef(phase === 'portrait');
  const portraitFrameRef = useRef<ReturnType<typeof personaCameraFrameFromBounds> | null>(null);
  const topicFrameRef = useRef<ReturnType<typeof topicCameraFrameFromBounds> | null>(null);
  const topicTransitionElapsedRef = useRef(0);
  const topicTransitionFromFrameRef = useRef<CameraFrame | null>(null);
  const restPoseRef = useRef<LocalTransformSnapshot[] | null>(null);
  const topicSilhouetteRef = useRef<THREE.Object3D | null>(null);
  const topicSilhouetteGroupRef = useRef<THREE.Group>(null);
  const topicForwardRef = useRef(new THREE.Vector3());
  const topicRightRef = useRef(new THREE.Vector3());
  const topicUpRef = useRef(new THREE.Vector3());
  const innerGroupRef = useRef<THREE.Group>(null);
  const { camera, size } = useThree();
  const aspect = size.width / Math.max(size.height, 1);
  const [offset, setOffset] = useState<[number, number, number]>([0, 0, 0]);
  const [topicSilhouetteScene, setTopicSilhouetteScene] = useState<THREE.Object3D | null>(null);
  const [step2Motion, setStep2Motion] = useState<LoadedMotion | null>(null);
  const [step3Motion, setStep3Motion] = useState<LoadedMotion | null>(null);
  const carouselStageY = CAROUSEL_STAGE_LIFT + CENTER_SLOT_LIFT + CAROUSEL_SCREEN_DROP;

  const resolvePortraitFrame = () => {
    const root = innerGroupRef.current;
    if (!root) return null;
    return personaCameraFrameFromBounds(root, vrm);
  };

  const resolveTopicFrame = () => {
    const root = innerGroupRef.current;
    if (!root) return null;
    return topicCameraFrameFromBounds(root, vrm);
  };

  const cleanupMotion = (restorePose = true) => {
    const mixer = mixerRef.current;
    const action = actionRef.current;
    const clip = activeClipRef.current;
    action?.stop();
    if (mixer) {
      mixer.stopAllAction();
      if (clip) {
        mixer.uncacheAction(clip, vrm.scene);
        mixer.uncacheClip(clip);
      }
      mixer.uncacheRoot(vrm.scene);
    }
    mixerRef.current = null;
    actionRef.current = null;
    activeClipRef.current = null;
    if (restorePose) {
      restoreLocalTransforms(restPoseRef.current);
      vrm.humanoid?.update();
      vrm.update(0);
    }
  };

  const startMotion = (
    motion: LoadedMotion | null,
    label: string,
    loop: typeof THREE.LoopOnce | typeof THREE.LoopRepeat | typeof THREE.LoopPingPong,
    freezeAtEnd = false,
    freezeProgress = 1,
  ) => {
    if (!motion) return null;
    cleanupMotion(true);
    initGuidanceVrm(vrm);
    restoreLocalTransforms(restPoseRef.current);
    vrm.humanoid?.update();
    vrm.update(0);

    const mixer = new THREE.AnimationMixer(vrm.scene);
    mixerRef.current = mixer;
    const clip = bakeOnboardingMotionToVrm(vrm, motion, label);
    if (!clip) return null;

    activeClipRef.current = clip;
    const transitionMinimum = label === 'step2' ? 0.92 : 0.001;
    durationRef.current = Math.max(clip.duration, transitionMinimum);
    const action = mixer.clipAction(clip);
    action.loop = loop;
    action.clampWhenFinished = true;
    if (freezeAtEnd) {
      const holdTime = clip.duration * THREE.MathUtils.clamp(freezeProgress, 0, 1);
      action.reset().play();
      mixer.setTime(holdTime);
      action.time = holdTime;
      action.paused = true;
      vrm.update(0);
    } else {
      action.reset().play();
    }
    actionRef.current = action;
    return action;
  };

  useLayoutEffect(() => {
    initGuidanceVrm(vrm);
    setOffset(computeAvatarNormalization(vrm).offset);
    restoreOriginalMaterials(vrm.scene);
    configureForegroundCharacter(vrm.scene);
    resetVrmToNormalizedPose(vrm);
    restPoseRef.current = captureLocalTransforms(vrm.scene);
  }, [vrm]);

  useEffect(() => {
    let cancelled = false;
    loadMotion(ONBOARDING_STEP2_GUIDANCE_URL)
      .then((motion) => {
        if (!cancelled) setStep2Motion(motion);
      })
      .catch((error) => {
        if (!cancelled) {
          setStep2Motion(null);
          console.warn('[onboarding step2] motion load failed', error);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    loadMotion(ONBOARDING_STEP3_TOPIC_URL)
      .then((motion) => {
        if (!cancelled) setStep3Motion(motion);
      })
      .catch((error) => {
        if (!cancelled) {
          setStep3Motion(null);
          console.warn('[onboarding step3] motion load failed', error);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    portraitFrameRef.current = resolvePortraitFrame();
    topicFrameRef.current = resolveTopicFrame();
  }, [offset, vrm]);

  useEffect(() => {
    if (phase !== 'guidance') return;

    guidanceDoneRef.current = false;
    guidanceElapsedRef.current = 0;
    if (!step2Motion) return;
    const action = startMotion(step2Motion, 'step2', THREE.LoopOnce);
    if (!action) {
      onGuidanceComplete();
      return;
    }
    return () => cleanupMotion(false);
  }, [onGuidanceComplete, phase, step2Motion, vrm]);

  useEffect(() => {
    if (phase !== 'portrait') return;
    if (!step2Motion) return;
    startMotion(step2Motion, 'step2-hold', THREE.LoopOnce, true);
    guidanceDoneRef.current = true;
    return () => cleanupMotion(false);
  }, [phase, step2Motion, vrm]);

  useEffect(() => {
    if (phase !== 'topic' && phase !== 'topicTransition') return;
    if (!step3Motion) return;
    startMotion(step3Motion, 'step3-topic', THREE.LoopOnce, true, 0.92);
    guidanceDoneRef.current = true;
    return () => cleanupMotion(false);
  }, [phase, step3Motion, vrm]);

  useEffect(() => {
    if (phase !== 'topic' && phase !== 'topicTransition') {
      setTopicSilhouetteScene(null);
      topicSilhouetteRef.current = null;
      return;
    }
    const cloned = cloneSkeleton(vrm.scene);
    const dispose = applyLayerEffect(cloned, 'silhouette-white', '#ffffff');
    cloned.traverse((child) => {
      if (!isMesh(child)) return;
      child.renderOrder = 3;
      child.frustumCulled = false;
      const materials = Array.isArray(child.material) ? child.material : [child.material];
      for (const material of materials) {
        material.depthTest = false;
        material.depthWrite = false;
      }
    });
    topicSilhouetteRef.current = cloned;
    setTopicSilhouetteScene(cloned);
    return () => {
      dispose();
      topicSilhouetteRef.current = null;
      setTopicSilhouetteScene(null);
    };
  }, [phase, vrm]);

  useEffect(() => {
    if (phase !== 'topicTransition') return;
    topicTransitionElapsedRef.current = 0;
    topicTransitionFromFrameRef.current =
      portraitFrameRef.current ?? resolvePortraitFrame() ?? carouselCameraFrame(aspect);
    topicFrameRef.current = resolveTopicFrame() ?? topicFrameRef.current;
  }, [aspect, phase, vrm]);

  useEffect(
    () => () => {
      cleanupMotion(false);
    },
    [],
  );

  useEffect(() => {
    if (phase === 'portrait') {
      guidanceDoneRef.current = true;
      applyCameraFrame(
        camera as THREE.PerspectiveCamera,
        portraitFrameRef.current ?? resolvePortraitFrame() ?? carouselCameraFrame(aspect),
      );
    } else if (phase === 'topic') {
      guidanceDoneRef.current = true;
      applyCameraFrame(
        camera as THREE.PerspectiveCamera,
        topicFrameRef.current ?? resolveTopicFrame() ?? portraitFrameRef.current ?? resolvePortraitFrame() ?? carouselCameraFrame(aspect),
      );
    }
  }, [camera, phase, vrm]);

  useFrame((state, delta) => {
    const group = groupRef.current;
    if (!group) return;

    if (phase === 'guidance') {
      const mixer = mixerRef.current;
      const action = actionRef.current;
      if (!mixer || !action) return;

      mixer.update(delta);
      vrm.update(delta);

      const duration = Math.max(durationRef.current, 0.001);
      guidanceElapsedRef.current += delta;
      const rawProgress = Math.min(guidanceElapsedRef.current / duration, 1);
      const progress = easeInOutCubic(rawProgress);
      const stageScale = THREE.MathUtils.lerp(CENTER_SLOT_SCALE, 1, progress);
      const stageY = THREE.MathUtils.lerp(carouselStageY, 0, progress);
      group.scale.setScalar(stageScale);
      group.position.y = stageY;

      portraitFrameRef.current = resolvePortraitFrame() ?? portraitFrameRef.current;

      const portraitTarget =
        portraitFrameRef.current ?? resolvePortraitFrame() ?? carouselCameraFrame(aspect);
      lerpCameraFrame(
        camera as THREE.PerspectiveCamera,
        carouselCameraFrame(aspect),
        portraitTarget,
        progress,
      );

      if (rawProgress >= 1 && !guidanceDoneRef.current) {
        guidanceDoneRef.current = true;
        onGuidanceComplete();
      }
      return;
    }

    const t = state.clock.elapsedTime;
    if (phase === 'topic' || phase === 'topicTransition') {
      const isTopicTransition = phase === 'topicTransition';
      if (isTopicTransition) topicTransitionElapsedRef.current += delta;
      const topicProgress = isTopicTransition
        ? easeInOutCubic(Math.min(topicTransitionElapsedRef.current / 0.92, 1))
        : 1;
      mixerRef.current?.update(0);
      group.scale.setScalar(THREE.MathUtils.lerp(1, 1.18, topicProgress));
      group.position.x = THREE.MathUtils.lerp(0, -0.08, topicProgress);
      group.position.y = Math.sin(t * 1.05) * 0.008 * topicProgress;
      group.rotation.y = 0;
      topicFrameRef.current = resolveTopicFrame() ?? topicFrameRef.current;
      const target = topicFrameRef.current ?? portraitFrameRef.current ?? resolvePortraitFrame();
      if (target) {
        const from = topicTransitionFromFrameRef.current ?? portraitFrameRef.current ?? target;
        lerpCameraFrame(
          camera as THREE.PerspectiveCamera,
          from,
          target,
          topicProgress,
        );
      }
      const silhouette = topicSilhouetteRef.current;
      const silhouetteGroup = topicSilhouetteGroupRef.current;
      if (silhouette) syncSkinnedPose(vrm.scene, silhouette);
      if (silhouetteGroup) {
        const forward = topicForwardRef.current.set(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
        const right = topicRightRef.current.set(1, 0, 0).applyQuaternion(camera.quaternion).normalize();
        const up = topicUpRef.current.set(0, 1, 0).applyQuaternion(camera.quaternion).normalize();
        silhouetteGroup.position
          .copy(camera.position)
          .addScaledVector(forward, 1.35)
          .addScaledVector(right, -0.02)
          .addScaledVector(up, -0.27);
        silhouetteGroup.quaternion.copy(camera.quaternion);
        silhouetteGroup.rotateY(Math.PI);
        silhouetteGroup.scale.setScalar(0.118);
      }
    } else {
      group.scale.setScalar(1);
      group.position.x = 0;
      group.position.y = Math.sin(t * 1.25) * 0.012;
      group.rotation.y = Math.sin(t * 0.42) * 0.055;
    }
    vrm.update(delta);
  });

  useLayoutEffect(() => {
    const group = groupRef.current;
    if (!group) return;
    if (phase === 'portrait') {
      group.scale.setScalar(1);
      group.position.x = 0;
      group.position.y = 0;
    } else if (phase === 'topic') {
      group.scale.setScalar(1.18);
      group.position.x = -0.08;
      group.position.y = 0;
    } else if (phase === 'topicTransition') {
      group.scale.setScalar(1);
      group.position.x = 0;
      group.position.y = 0;
    } else {
      group.scale.setScalar(CENTER_SLOT_SCALE);
      group.position.x = 0;
      group.position.y = carouselStageY;
    }
  }, [carouselStageY, phase]);

  return (
    <>
      <group ref={groupRef}>
      <ambientLight intensity={phase === 'guidance' ? 1.3 : 1.15} />
      <directionalLight position={[0, 3.2, 4.5]} intensity={phase === 'guidance' ? 1.5 : 1.35} />
      <directionalLight position={[-2.4, 2.2, 3.2]} intensity={0.55} color="#cfe9ff" />
      {phase === 'portrait' || phase === 'topic' || phase === 'topicTransition' ? (
        <directionalLight position={[2.4, 3.2, 4]} intensity={1.35} />
      ) : (
        <directionalLight position={[2.4, 2.2, 3.2]} intensity={0.35} color="#fff4e8" />
      )}
      <group
        position={offset}
        ref={innerGroupRef}
        scale={ONBOARDING_STEP2_GUIDANCE_MIRROR_X && phase !== 'topic' && phase !== 'topicTransition' ? [-1, 1, 1] : [1, 1, 1]}
      >
        <primitive object={vrm.scene} />
      </group>
      </group>
      {topicSilhouetteScene ? (
        <group ref={topicSilhouetteGroupRef}>
          <primitive object={topicSilhouetteScene} />
        </group>
      ) : null}
    </>
  );
}

function AvatarSceneContent({
  phase,
  characters,
  selected,
  enableSlotPulse,
  onGuidanceComplete,
}: {
  phase: OnboardingScenePhase;
  characters: OnboardingCharacter[];
  selected: number;
  enableSlotPulse: boolean;
  onGuidanceComplete: () => void;
}) {
  const selectedUrl = characters[selected]?.vrmUrl;

  if (phase === 'carousel') {
    return (
      <CarouselScene
        characters={characters}
        selected={selected}
        enableSlotPulse={enableSlotPulse}
      />
    );
  }

  if ((phase === 'guidance' || phase === 'portrait' || phase === 'topicTransition' || phase === 'topic') && selectedUrl) {
    return (
      <FocusedCharacterStage
        vrmUrl={scopedAssetUrl(selectedUrl, 'focused')}
        phase={phase}
        onGuidanceComplete={onGuidanceComplete}
      />
    );
  }

  return null;
}

type OnboardingAvatarSceneProps = {
  phase: OnboardingScenePhase;
  characters: OnboardingCharacter[];
  selected: number;
  enableSlotPulse?: boolean;
  onGuidanceComplete: () => void;
};

export const OnboardingAvatarScene = memo(function OnboardingAvatarScene({
  phase,
  characters,
  selected,
  enableSlotPulse = true,
  onGuidanceComplete,
}: OnboardingAvatarSceneProps) {
  return (
    <div className={`onboarding-avatar-scene onboarding-avatar-scene--${phase}`}>
      <Canvas
        className="onboarding-avatar-scene__canvas"
        dpr={[1, 1.75]}
        gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
        camera={{ fov: 46, position: [0, 0.98, 5.6], near: 0.01, far: 100 }}
        onCreated={({ gl, camera, size }) => {
          gl.setClearColor(0x000000, 0);
          applyCameraFrame(
            camera as THREE.PerspectiveCamera,
            carouselCameraFrame(size.width / Math.max(size.height, 1)),
          );
        }}
      >
        <Suspense fallback={null}>
          <AvatarSceneContent
            phase={phase}
            characters={characters}
            selected={selected}
            enableSlotPulse={enableSlotPulse}
            onGuidanceComplete={onGuidanceComplete}
          />
        </Suspense>
        <Preload all />
      </Canvas>
    </div>
  );
});
