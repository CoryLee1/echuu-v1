import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber';
import { VRMLoaderPlugin, VRMUtils, VRMHumanBoneName, type VRM } from '@pixiv/three-vrm';
import { Suspense, memo, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { remapAnimationToVrm } from '../../lib/vrmRetarget';
import { ONBOARDING_IDLE_ANIMATION_URL, ONBOARDING_VRM_URL } from '../../data/onboarding';

/**
 * 单个真实 VRM，通过 R3F 渲染主角色。
 * - `portrait`：Step 2 左侧上半身大头像（正常材质 + 灯光）。
 * - `silhouette`：Step 3 前景白色全身剪影（无光照纯白材质）。
 * - `active`：Step 1 轮播中心 — Idle 循环 + 原地慢速转圈。
 */
export type OnboardingVrmVariant = 'portrait' | 'silhouette';

function initVrmOnce(vrm: VRM) {
  if (vrm.scene.userData.__obInit) return;
  VRMUtils.removeUnnecessaryVertices(vrm.scene);
  VRMUtils.removeUnnecessaryJoints(vrm.scene);
  VRMUtils.rotateVRM0(vrm);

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

  vrm.scene.userData.__obInit = true;
}

function applyWhiteSilhouette(root: THREE.Object3D) {
  const white = new THREE.MeshBasicMaterial({ color: 0xffffff });
  root.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(() => white) : white;
    mesh.frustumCulled = false;
  });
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

function frameCamera(camera: THREE.PerspectiveCamera, box: THREE.Box3, variant: OnboardingVrmVariant) {
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const fovRad = (camera.fov * Math.PI) / 180;

  const focusY = variant === 'portrait' ? box.max.y - size.y * 0.17 : center.y + size.y * 0.03;
  const visibleHeight = variant === 'portrait' ? size.y * 0.62 : size.y * 1.2;
  const distance = visibleHeight / 2 / Math.tan(fovRad / 2);

  camera.position.set(center.x, focusY, box.max.z + distance);
  camera.lookAt(center.x, focusY, center.z);
  camera.updateProjectionMatrix();
}

function useVrmScene(vrmUrl: string, variant: OnboardingVrmVariant) {
  const gltf = useLoader(GLTFLoader, vrmUrl, (loader) => {
    loader.register((parser) => new VRMLoaderPlugin(parser));
  });
  const vrm = (gltf as { userData: { vrm: VRM } }).userData.vrm;

  return useMemo(() => {
    initVrmOnce(vrm);
    const cloned = cloneSkeleton(vrm.scene);
    if (variant === 'silhouette') applyWhiteSilhouette(cloned);
    return { vrm, scene: cloned };
  }, [vrm, variant]);
}

function VrmStageBase({
  variant,
  vrmUrl,
  active = false,
}: {
  variant: OnboardingVrmVariant;
  vrmUrl: string;
  active?: boolean;
}) {
  const { vrm, scene } = useVrmScene(vrmUrl, variant);
  const groupRef = useRef<THREE.Group>(null);
  const { camera } = useThree();
  const box = useMemo(() => computeMeshBounds(scene), [scene]);

  useEffect(() => {
    frameCamera(camera as THREE.PerspectiveCamera, box, variant);
  }, [camera, box, variant]);

  useFrame((state, delta) => {
    const group = groupRef.current;
    if (!group) return;

    const t = state.clock.elapsedTime;
    group.position.y = Math.sin(t * 1.25) * 0.012;
    group.rotation.y = Math.sin(t * 0.42) * (variant === 'portrait' ? 0.055 : 0.022);
    vrm.update(delta);
  });

  return (
    <group ref={groupRef}>
      <primitive object={scene} />
    </group>
  );
}

function VrmStageActive({ variant, vrmUrl }: { variant: OnboardingVrmVariant; vrmUrl: string }) {
  const gltf = useLoader(GLTFLoader, vrmUrl, (loader) => {
    loader.register((parser) => new VRMLoaderPlugin(parser));
  });
  const vrm = (gltf as { userData: { vrm: VRM } }).userData.vrm;
  const fbx = useLoader(FBXLoader, ONBOARDING_IDLE_ANIMATION_URL);
  const groupRef = useRef<THREE.Group>(null);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const { camera } = useThree();

  useEffect(() => {
    initVrmOnce(vrm);
  }, [vrm]);

  const box = useMemo(() => computeMeshBounds(vrm.scene), [vrm]);

  useEffect(() => {
    frameCamera(camera as THREE.PerspectiveCamera, box, variant);
  }, [camera, box, variant]);

  useEffect(() => {
    mixerRef.current?.stopAllAction();
    mixerRef.current = new THREE.AnimationMixer(vrm.scene);

    const clip = remapAnimationToVrm(vrm, fbx);
    if (!clip) return;

    const action = mixerRef.current.clipAction(clip);
    action.loop = THREE.LoopRepeat;
    action.play();

    return () => {
      mixerRef.current?.stopAllAction();
      mixerRef.current = null;
    };
  }, [fbx, vrm]);

  useFrame((_, delta) => {
    const group = groupRef.current;
    if (!group) return;

    group.rotation.y += delta * 0.42;
    mixerRef.current?.update(delta);
    vrm.update(delta);
  });

  return (
    <group ref={groupRef}>
      <primitive object={vrm.scene} />
    </group>
  );
}

type OnboardingVrmProps = {
  variant: OnboardingVrmVariant;
  className?: string;
  vrmUrl?: string;
  active?: boolean;
};

export const OnboardingVrm = memo(function OnboardingVrm({
  variant,
  className,
  vrmUrl = ONBOARDING_VRM_URL,
  active = false,
}: OnboardingVrmProps) {
  return (
    <Canvas
      className={className}
      style={{ display: 'block' }}
      camera={{ fov: variant === 'portrait' ? 26 : 32, position: [0, 1, 3] }}
      dpr={[1, 1.8]}
      gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
    >
      {variant === 'portrait' ? (
        <>
          <ambientLight intensity={1.15} />
          <directionalLight position={[2.4, 3.2, 4]} intensity={1.35} />
          <directionalLight position={[-3.2, 1.8, -2.4]} intensity={0.55} color="#cfe9ff" />
        </>
      ) : null}
      <Suspense fallback={null}>
        {active ? (
          <VrmStageActive variant={variant} vrmUrl={vrmUrl} />
        ) : (
          <VrmStageBase variant={variant} vrmUrl={vrmUrl} active={false} />
        )}
      </Suspense>
    </Canvas>
  );
});
