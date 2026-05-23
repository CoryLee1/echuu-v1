import { useFrame, useLoader } from '@react-three/fiber';
import { VRMLoaderPlugin, VRMUtils, type VRM } from '@pixiv/three-vrm';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { publicUrl } from '@/lib/publicUrl';
import { remapAnimationToVrm } from '@/lib/vrmRetarget';
import type { AnimationItem, AvatarEffectMode, RenderSettings, RetargetReport, VrmBounds, VrmModelInfo } from '../domain/types';

const DEFAULT_FBX = publicUrl('assets/loading/Running.fbx');

function initVrm(vrm: VRM) {
  if (vrm.scene.userData.__dressingRoomInit) return;
  VRMUtils.removeUnnecessaryVertices(vrm.scene);
  VRMUtils.removeUnnecessaryJoints(vrm.scene);
  VRMUtils.rotateVRM0(vrm);
  vrm.scene.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh) mesh.frustumCulled = false;
  });
  vrm.scene.userData.__dressingRoomInit = true;
}

function readVrmVersion(vrm: VRM) {
  const meta = vrm.meta as { metaVersion?: string; version?: string };
  return meta?.metaVersion ?? meta?.version ?? 'unknown';
}

function computeMeshBounds(root: THREE.Object3D): VrmBounds {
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
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  return {
    center: [center.x, center.y, center.z],
    size: [size.x, size.y, size.z],
    min: [box.min.x, box.min.y, box.min.z],
    max: [box.max.x, box.max.y, box.max.z],
  };
}

function shouldUseFlatAvatarMaterial(mode: AvatarEffectMode) {
  return mode === 'poster' || mode === 'bitmap' || mode === 'sprint';
}

function getAvatarEffectColor(settings: RenderSettings) {
  if (settings.avatarEffectMode === 'bitmap') return '#1599f5';
  return settings.avatarEffectColor || '#3d0bc4';
}

function createFlatAvatarMaterial(settings: RenderSettings) {
  return new THREE.MeshBasicMaterial({
    color: getAvatarEffectColor(settings),
    depthWrite: true,
    depthTest: true,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
}

type EffectMesh = THREE.Mesh & {
  userData: THREE.Mesh['userData'] & {
    __vrmLabOriginalMaterial?: THREE.Material | THREE.Material[];
  };
};

function restoreAvatarMaterials(root: THREE.Object3D) {
  root.traverse((child) => {
    const mesh = child as EffectMesh;
    if (!mesh.isMesh || !mesh.userData.__vrmLabOriginalMaterial) return;
    mesh.material = mesh.userData.__vrmLabOriginalMaterial;
  });
}

export function VrmActor({
  modelUrl,
  animation,
  playing,
  timeScale,
  loop,
  animationTimeSeconds,
  settings,
  restartSignal,
  onVrmLoaded,
  onModelInfo,
  onBounds,
  onReport,
}: {
  modelUrl: string;
  animation: AnimationItem | null;
  playing: boolean;
  timeScale: number;
  loop: boolean;
  animationTimeSeconds?: number | null;
  settings: RenderSettings;
  restartSignal: number;
  onVrmLoaded: (vrm: VRM | null) => void;
  onModelInfo: (info: VrmModelInfo | null) => void;
  onBounds: (bounds: VrmBounds | null) => void;
  onReport: (report: RetargetReport) => void;
}) {
  const gltf = useLoader(GLTFLoader, modelUrl, (loader) => {
    loader.register((parser) => new VRMLoaderPlugin(parser));
  });
  const fbx = useLoader(FBXLoader, animation?.url ?? DEFAULT_FBX);
  const vrm = (gltf as { userData: { vrm: VRM } }).userData.vrm;
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const actionRef = useRef<THREE.AnimationAction | null>(null);

  useEffect(() => {
    initVrm(vrm);
    onVrmLoaded(vrm);
    onBounds(computeMeshBounds(vrm.scene));
    onModelInfo({
      version: readVrmVersion(vrm),
      normalizedFacing: '+Z',
      position: [vrm.scene.position.x, vrm.scene.position.y, vrm.scene.position.z],
      rotation: [vrm.scene.rotation.x, vrm.scene.rotation.y, vrm.scene.rotation.z],
      scale: vrm.scene.scale.x,
    });
    return () => {
      onVrmLoaded(null);
      onModelInfo(null);
      onBounds(null);
    };
  }, [onBounds, onModelInfo, onVrmLoaded, vrm]);

  useEffect(() => {
    if (!vrm || !fbx) return;
    mixerRef.current?.stopAllAction();
    mixerRef.current = new THREE.AnimationMixer(vrm.scene);

    const sourceClip = fbx.animations[0];
    const clip = remapAnimationToVrm(vrm, fbx);
    if (!clip) {
      onReport({
        rawTracks: sourceClip?.tracks?.length ?? 0,
        mappedTracks: 0,
        duration: sourceClip?.duration ?? 0,
        clipName: sourceClip?.name ?? animation?.name ?? 'unknown',
        error: 'No VRM tracks mapped. Check FBX rig naming or mapping table.',
      });
      return;
    }

    actionRef.current = mixerRef.current.clipAction(clip);
    actionRef.current.loop = loop ? THREE.LoopRepeat : THREE.LoopOnce;
    actionRef.current.clampWhenFinished = !loop;
    actionRef.current.enabled = true;
    actionRef.current.play();
    onReport({
      rawTracks: sourceClip?.tracks?.length ?? 0,
      mappedTracks: clip.tracks.length,
      duration: clip.duration,
      clipName: sourceClip?.name || animation?.name || clip.name,
    });
  }, [animation?.name, animation?.url, fbx, loop, onReport, restartSignal, vrm]);

  useEffect(() => {
    if (actionRef.current) actionRef.current.paused = !playing;
  }, [playing]);

  useEffect(() => {
    restoreAvatarMaterials(vrm.scene);
    if (!shouldUseFlatAvatarMaterial(settings.avatarEffectMode)) return;

    const material = createFlatAvatarMaterial(settings);
    vrm.scene.traverse((child) => {
      const mesh = child as EffectMesh;
      if (!mesh.isMesh) return;
      if (!mesh.userData.__vrmLabOriginalMaterial) mesh.userData.__vrmLabOriginalMaterial = mesh.material;
      mesh.material = material;
    });

    return () => {
      restoreAvatarMaterials(vrm.scene);
      material.dispose();
    };
  }, [settings.avatarEffectColor, settings.avatarEffectMode, vrm]);

  useFrame((_, delta) => {
    const safeDelta = Math.min(delta, 1 / 24);
    const mixer = mixerRef.current;
    const action = actionRef.current;
    if (mixer && action && typeof animationTimeSeconds === 'number') {
      const duration = Math.max(action.getClip().duration, 0.001);
      action.time = loop
        ? ((animationTimeSeconds % duration) + duration) % duration
        : THREE.MathUtils.clamp(animationTimeSeconds, 0, duration);
      mixer.update(0);
    } else {
      mixer?.update(safeDelta * timeScale);
    }
    vrm.scene.position.set(settings.modelX, settings.modelY, settings.modelZ);
    vrm.scene.rotation.set(settings.modelRotX, settings.modelRotY, settings.modelRotZ);
    vrm.scene.scale.setScalar(settings.modelScale);
    vrm.update(safeDelta);
  });

  return <primitive object={vrm.scene} />;
}
