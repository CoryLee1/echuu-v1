import { useFrame, useLoader } from '@react-three/fiber';
import { TransformControls } from '@react-three/drei';
import { VRMLoaderPlugin, VRMUtils, type VRM } from '@pixiv/three-vrm';
import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { publicUrl } from '@/lib/publicUrl';
import { remapAnimationToVrm } from '@/lib/vrmRetarget';
import { loadMotion, bakeMotionForVrm, detectMotionFormat, type LoadedMotion } from '@/lib/retarget/motionLoader';
import type { AnimationItem, AvatarEffectMode, RenderSettings, RetargetReport, VrmBounds, VrmModelInfo } from '../domain/types';
import { ensureCanonicalVrmFacing } from './avatarNormalization';
import { NormalizedAvatarRoot } from './NormalizedAvatarRoot';

export type GizmoMode = 'translate' | 'rotate' | 'scale' | null;

export type TransformChange = Partial<{
  modelX: number;
  modelY: number;
  modelZ: number;
  modelRotX: number;
  modelRotY: number;
  modelRotZ: number;
  modelScale: number;
}>;

const DEFAULT_FBX = publicUrl('assets/loading/Running.fbx');

function initVrm(vrm: VRM) {
  if (vrm.scene.userData.__dressingRoomInit) return;
  VRMUtils.removeUnnecessaryVertices(vrm.scene);
  VRMUtils.removeUnnecessaryJoints(vrm.scene);
  ensureCanonicalVrmFacing(vrm);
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
  gizmoMode,
  onVrmLoaded,
  onModelInfo,
  onBounds,
  onReport,
  onSelect,
  onTransformChange,
  onTransformEnd,
  blendshapeValues,
}: {
  modelUrl: string;
  animation: AnimationItem | null;
  playing: boolean;
  timeScale: number;
  loop: boolean;
  animationTimeSeconds?: number | null;
  settings: RenderSettings;
  restartSignal: number;
  gizmoMode?: GizmoMode;
  onVrmLoaded: (vrm: VRM | null) => void;
  onModelInfo: (info: VrmModelInfo | null) => void;
  onBounds: (bounds: VrmBounds | null) => void;
  onReport: (report: RetargetReport) => void;
  onSelect?: () => void;
  onTransformChange?: (patch: TransformChange) => void;
  onTransformEnd?: () => void;
  blendshapeValues?: Record<string, number>;
}) {
  const gltf = useLoader(GLTFLoader, modelUrl, (loader) => {
    loader.register((parser) => new VRMLoaderPlugin(parser));
  });
  // Format-aware: VRMA binds directly to the VRM humanoid (createVRMAnimationClip),
  // so it must NOT go through FBXLoader. Only feed FBX/BVH/GLTF urls to FBXLoader;
  // for VRMA we load a placeholder FBX and bake the VRMA separately.
  const isVrma = animation ? detectMotionFormat(animation.url) === 'vrma' : false;
  const fbxUrl = animation && !isVrma ? animation.url : DEFAULT_FBX;
  const fbx = useLoader(FBXLoader, fbxUrl);
  const vrm = (gltf as { userData: { vrm: VRM } }).userData.vrm;
  const [vrmaMotion, setVrmaMotion] = useState<LoadedMotion | null>(null);

  useEffect(() => {
    if (!isVrma || !animation?.url) {
      setVrmaMotion(null);
      return;
    }
    let cancelled = false;
    loadMotion(animation.url, 'vrma')
      .then((motion) => {
        if (!cancelled) setVrmaMotion(motion);
      })
      .catch((err) => {
        if (!cancelled) {
          setVrmaMotion(null);
          onReport({ rawTracks: 0, mappedTracks: 0, duration: 0, clipName: animation?.name ?? 'vrma', error: String(err) });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [animation?.url, animation?.name, isVrma, onReport]);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const actionRef = useRef<THREE.AnimationAction | null>(null);
  const actorRootRef = useRef<THREE.Group | null>(null);
  const [actorRoot, setActorRoot] = useState<THREE.Group | null>(null);
  const attachActorRoot = useCallback((node: THREE.Group | null) => {
    actorRootRef.current = node;
    setActorRoot(node);
  }, []);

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
    if (!vrm) return;
    // For VRMA, wait until the async motion has loaded.
    if (isVrma && !vrmaMotion) return;
    if (!isVrma && !fbx) return;
    mixerRef.current?.stopAllAction();
    mixerRef.current = new THREE.AnimationMixer(vrm.scene);

    let clip: THREE.AnimationClip | null = null;
    let sourceTracks = 0;
    let sourceName = animation?.name ?? 'unknown';

    if (isVrma && vrmaMotion) {
      // VRMA binds directly to the VRM humanoid — no retarget kernel.
      const baked = bakeMotionForVrm(vrmaMotion, vrm as never);
      clip = baked.clip;
      sourceTracks = baked.report?.rawTracks ?? clip?.tracks.length ?? 0;
      sourceName = animation?.name ?? clip?.name ?? 'vrma';
    } else if (fbx) {
      const sourceClip = fbx.animations[0];
      sourceTracks = sourceClip?.tracks?.length ?? 0;
      sourceName = sourceClip?.name || animation?.name || 'unknown';
      clip = remapAnimationToVrm(vrm, fbx);
    }

    if (!clip) {
      onReport({
        rawTracks: sourceTracks,
        mappedTracks: 0,
        duration: 0,
        clipName: sourceName,
        error: isVrma
          ? 'VRMA bake produced no clip. Check the .vrma humanoid bones.'
          : 'No VRM tracks mapped. Check FBX rig naming or mapping table.',
      });
      return;
    }

    actionRef.current = mixerRef.current.clipAction(clip);
    actionRef.current.loop = loop ? THREE.LoopRepeat : THREE.LoopOnce;
    actionRef.current.clampWhenFinished = !loop;
    actionRef.current.enabled = true;
    actionRef.current.play();
    onReport({
      rawTracks: sourceTracks,
      mappedTracks: clip.tracks.length,
      duration: clip.duration,
      clipName: sourceName || clip.name,
    });
  }, [animation?.name, animation?.url, fbx, isVrma, vrmaMotion, loop, onReport, restartSignal, vrm]);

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

  const draggingRef = useRef(false);
  const lastBlendshapeKeysRef = useRef<string[]>([]);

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
    // Don't override transform while the user is dragging the gizmo
    const actorRoot = actorRootRef.current;
    if (!draggingRef.current && actorRoot) {
      actorRoot.position.set(settings.modelX, settings.modelY, settings.modelZ);
      actorRoot.rotation.set(settings.modelRotX, settings.modelRotY, settings.modelRotZ);
      actorRoot.scale.setScalar(settings.modelScale);
    }
    const expressionManager = (vrm as unknown as { expressionManager?: { setValue?: (name: string, value: number) => void; update?: () => void } }).expressionManager;
    if (expressionManager?.setValue) {
      const activeMap = blendshapeValues ?? {};
      for (const key of lastBlendshapeKeysRef.current) {
        if (!(key in activeMap)) expressionManager.setValue(key, 0);
      }
      for (const [key, value] of Object.entries(activeMap)) {
        expressionManager.setValue(key, THREE.MathUtils.clamp(value, 0, 1));
      }
      lastBlendshapeKeysRef.current = Object.keys(activeMap);
      expressionManager.update?.();
    }
    vrm.update(safeDelta);
  });

  return (
    <>
      <group
        ref={attachActorRoot}
        onPointerDown={(event: { stopPropagation: () => void }) => {
          event.stopPropagation();
          onSelect?.();
        }}
      >
        <NormalizedAvatarRoot vrm={vrm} />
      </group>
      {gizmoMode && actorRoot ? (
        <TransformControls
          object={actorRoot}
          mode={gizmoMode}
          size={0.8}
          onMouseDown={() => {
            draggingRef.current = true;
          }}
          onMouseUp={() => {
            draggingRef.current = false;
            onTransformEnd?.();
          }}
          onObjectChange={() => {
            if (!onTransformChange) return;
            onTransformChange({
              modelX: actorRoot.position.x,
              modelY: actorRoot.position.y,
              modelZ: actorRoot.position.z,
              modelRotX: actorRoot.rotation.x,
              modelRotY: actorRoot.rotation.y,
              modelRotZ: actorRoot.rotation.z,
              modelScale: actorRoot.scale.x,
            });
          }}
        />
      ) : null}
    </>
  );
}
