import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber';
import { Preload } from '@react-three/drei';
import { VRMLoaderPlugin, VRMUtils, type VRM } from '@pixiv/three-vrm';
import { Suspense, memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { AnimationItem } from '@/components/lab/domain/types';
import { computeAvatarNormalization, ensureCanonicalVrmFacing } from '@/components/lab/viewport/avatarNormalization';
import { bakeMotionForVrm, loadMotion, type LoadedMotion } from '@/lib/retarget/motionLoader';

type StreamVrmAvatarProps = {
  modelUrl: string;
  animation: AnimationItem;
  loop?: boolean;
  playing?: boolean;
  className?: string;
  variant?: 'live' | 'ending';
  cameraRig?: StreamAvatarCameraRig;
  onAnimationComplete?: () => void;
};

export type StreamAvatarCameraRig = {
  cameraX: number;
  cameraY: number;
  cameraZ: number;
  lookAtX: number;
  lookAtY: number;
  lookAtZ: number;
  fov: number;
  avatarX: number;
  avatarY: number;
  avatarZ: number;
  avatarScale: number;
  avatarRotationX: number;
  avatarRotationY: number;
  avatarRotationZ: number;
  joy: number;
  happy: number;
  relaxed: number;
  surprised: number;
  blink: number;
  blinkLeft: number;
  blinkRight: number;
  aa: number;
  ih: number;
  ee: number;
  oh: number;
  ou: number;
  lookUp: number;
  lookDown: number;
  lookLeft: number;
  lookRight: number;
  leftEyeYaw: number;
  leftEyePitch: number;
  rightEyeYaw: number;
  rightEyePitch: number;
  lookAtCamera: number;
};

type EyeBoneNodes = {
  leftRaw: THREE.Object3D | null;
  rightRaw: THREE.Object3D | null;
  leftNormalized: THREE.Object3D | null;
  rightNormalized: THREE.Object3D | null;
};

type EyeBoneRest = {
  leftRaw: THREE.Quaternion;
  rightRaw: THREE.Quaternion;
  leftNormalized: THREE.Quaternion;
  rightNormalized: THREE.Quaternion;
};

type SilhouetteClone = {
  scene: THREE.Object3D;
  transformPairs: Array<[THREE.Object3D, THREE.Object3D]>;
  morphPairs: Array<[THREE.Mesh, THREE.Mesh]>;
};

function createSilhouetteClone(scene: THREE.Object3D, material: THREE.Material): SilhouetteClone {
  const cloneScene = cloneSkeleton(scene);
  const sourceNodes: THREE.Object3D[] = [];
  const cloneNodes: THREE.Object3D[] = [];
  const transformPairs: Array<[THREE.Object3D, THREE.Object3D]> = [];
  const morphPairs: Array<[THREE.Mesh, THREE.Mesh]> = [];

  scene.traverse((child) => sourceNodes.push(child));
  cloneScene.traverse((child) => {
    cloneNodes.push(child);
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.frustumCulled = false;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.material = material;
    mesh.renderOrder = -1;
  });

  for (let i = 1; i < Math.min(sourceNodes.length, cloneNodes.length); i += 1) {
    transformPairs.push([sourceNodes[i], cloneNodes[i]]);
    const sourceMesh = sourceNodes[i] as THREE.Mesh;
    const cloneMesh = cloneNodes[i] as THREE.Mesh;
    if (sourceMesh.isMesh && cloneMesh.isMesh && sourceMesh.morphTargetInfluences && cloneMesh.morphTargetInfluences) {
      morphPairs.push([sourceMesh, cloneMesh]);
    }
  }

  return { scene: cloneScene, transformPairs, morphPairs };
}

function syncSilhouetteClone(silhouette: SilhouetteClone | null) {
  if (!silhouette) return;
  for (const [source, target] of silhouette.transformPairs) {
    target.position.copy(source.position);
    target.quaternion.copy(source.quaternion);
    target.scale.copy(source.scale);
    target.visible = source.visible;
  }
  for (const [source, target] of silhouette.morphPairs) {
    const sourceMorphs = source.morphTargetInfluences;
    const targetMorphs = target.morphTargetInfluences;
    if (!sourceMorphs || !targetMorphs) continue;
    for (let i = 0; i < Math.min(sourceMorphs.length, targetMorphs.length); i += 1) {
      targetMorphs[i] = sourceMorphs[i];
    }
  }
  silhouette.scene.updateMatrixWorld(true);
}

function applyEyeBoneRotation(
  bone: THREE.Object3D | null,
  rest: THREE.Quaternion,
  yaw: number,
  pitch: number,
  euler: THREE.Euler,
  quaternion: THREE.Quaternion,
) {
  if (!bone) return;
  euler.set(
    THREE.MathUtils.degToRad(-pitch),
    THREE.MathUtils.degToRad(yaw),
    0,
    'YXZ',
  );
  quaternion.setFromEuler(euler);
  bone.quaternion.copy(rest).multiply(quaternion);
}

function applyEndingEyeBones(
  eyeBones: EyeBoneNodes,
  eyeRest: EyeBoneRest,
  cameraRig: StreamAvatarCameraRig | undefined,
  euler: THREE.Euler,
  quaternion: THREE.Quaternion,
) {
  const leftYaw = THREE.MathUtils.clamp(cameraRig?.leftEyeYaw ?? 0, -35, 35);
  const leftPitch = THREE.MathUtils.clamp(cameraRig?.leftEyePitch ?? 0, -25, 25);
  const rightYaw = THREE.MathUtils.clamp(cameraRig?.rightEyeYaw ?? 0, -35, 35);
  const rightPitch = THREE.MathUtils.clamp(cameraRig?.rightEyePitch ?? 0, -25, 25);

  applyEyeBoneRotation(eyeBones.leftNormalized, eyeRest.leftNormalized, leftYaw, leftPitch, euler, quaternion);
  applyEyeBoneRotation(eyeBones.rightNormalized, eyeRest.rightNormalized, rightYaw, rightPitch, euler, quaternion);
  applyEyeBoneRotation(eyeBones.leftRaw, eyeRest.leftRaw, leftYaw, leftPitch, euler, quaternion);
  applyEyeBoneRotation(eyeBones.rightRaw, eyeRest.rightRaw, rightYaw, rightPitch, euler, quaternion);
}

function applyEndingExpression(vrm: VRM, cameraRig?: StreamAvatarCameraRig) {
  const manager = vrm.expressionManager;
  if (!manager) return;

  const setExpression = (name: string, value: number) => {
    if (!manager.getExpression(name)) return;
    manager.setValue(name, THREE.MathUtils.clamp(value, 0, 1));
  };

  const joy = cameraRig?.joy ?? 0;
  if (manager.getExpression('joy')) {
    setExpression('joy', joy);
    setExpression('happy', cameraRig?.happy ?? 0);
  } else if (manager.getExpression('happy')) {
    setExpression('happy', Math.max(joy, cameraRig?.happy ?? 0));
  }

  setExpression('relaxed', cameraRig?.relaxed ?? 0);
  setExpression('surprised', cameraRig?.surprised ?? 0);
  setExpression('blink', cameraRig?.blink ?? 0);
  setExpression('blinkLeft', cameraRig?.blinkLeft ?? 0);
  setExpression('blinkRight', cameraRig?.blinkRight ?? 0);
  setExpression('aa', cameraRig?.aa ?? 0);
  setExpression('ih', cameraRig?.ih ?? 0);
  setExpression('ee', cameraRig?.ee ?? 0);
  setExpression('oh', cameraRig?.oh ?? 0);
  setExpression('ou', cameraRig?.ou ?? 0);

  if ((cameraRig?.lookAtCamera ?? 0) <= 0) {
    setExpression('lookUp', cameraRig?.lookUp ?? 0);
    setExpression('lookDown', cameraRig?.lookDown ?? 0);
    setExpression('lookLeft', cameraRig?.lookLeft ?? 0);
    setExpression('lookRight', cameraRig?.lookRight ?? 0);
  }

  manager.update();
}

function initStreamVrm(vrm: VRM) {
  if (vrm.scene.userData.__streamRoomInit) return;
  VRMUtils.removeUnnecessaryVertices(vrm.scene);
  VRMUtils.removeUnnecessaryJoints(vrm.scene);
  ensureCanonicalVrmFacing(vrm);
  vrm.scene.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh) mesh.frustumCulled = false;
  });
  vrm.scene.userData.__streamRoomInit = true;
}

function resetStreamVrm(vrm: VRM) {
  vrm.humanoid?.resetNormalizedPose?.();
  vrm.humanoid?.update();
  vrm.update(0);
  vrm.scene.updateMatrixWorld(true);
}

function StreamCamera({ variant, cameraRig }: { variant: 'live' | 'ending'; cameraRig?: StreamAvatarCameraRig }) {
  const { camera } = useThree();

  useLayoutEffect(() => {
    const perspective = camera as THREE.PerspectiveCamera;
    perspective.fov = cameraRig?.fov ?? (variant === 'ending' ? 24 : 21);
    perspective.near = 0.01;
    perspective.far = 100;
    perspective.position.set(
      cameraRig?.cameraX ?? 0,
      cameraRig?.cameraY ?? (variant === 'ending' ? 1.16 : 1.1),
      cameraRig?.cameraZ ?? (variant === 'ending' ? 3.9 : 3.45),
    );
    perspective.lookAt(
      cameraRig?.lookAtX ?? 0,
      cameraRig?.lookAtY ?? (variant === 'ending' ? 1.03 : 1.08),
      cameraRig?.lookAtZ ?? 0,
    );
    perspective.updateProjectionMatrix();
  }, [camera, cameraRig, variant]);

  return null;
}

function StreamAvatarContent({
  modelUrl,
  animation,
  loop,
  playing,
  variant,
  cameraRig,
  onAnimationComplete,
}: Required<Pick<StreamVrmAvatarProps, 'modelUrl' | 'animation' | 'loop' | 'playing' | 'variant'>> & {
  cameraRig?: StreamAvatarCameraRig;
  onAnimationComplete?: () => void;
}) {
  const gltf = useLoader(GLTFLoader, modelUrl, (loader) => {
    loader.register((parser) => new VRMLoaderPlugin(parser));
  });
  const vrm = (gltf as { userData: { vrm: VRM } }).userData.vrm;
  const [offset, setOffset] = useState<[number, number, number]>([0, 0, 0]);
  const [motion, setMotion] = useState<LoadedMotion | null>(null);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const actionRef = useRef<THREE.AnimationAction | null>(null);
  const completeRef = useRef(onAnimationComplete);
  const silhouetteMaterial = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#fbf8ff',
        transparent: false,
        depthWrite: true,
        depthTest: true,
        side: THREE.DoubleSide,
      }),
    [],
  );
  const silhouetteClone = useMemo(() => {
    if (variant !== 'ending') return null;
    return createSilhouetteClone(vrm.scene, silhouetteMaterial);
  }, [silhouetteMaterial, variant, vrm]);
  const eyeBonesRef = useRef<EyeBoneNodes>({
    leftRaw: null,
    rightRaw: null,
    leftNormalized: null,
    rightNormalized: null,
  });
  const eyeRestRef = useRef<EyeBoneRest>({
    leftRaw: new THREE.Quaternion(),
    rightRaw: new THREE.Quaternion(),
    leftNormalized: new THREE.Quaternion(),
    rightNormalized: new THREE.Quaternion(),
  });
  const eyeEulerRef = useRef(new THREE.Euler());
  const eyeQuaternionRef = useRef(new THREE.Quaternion());
  const { camera } = useThree();

  useEffect(() => {
    completeRef.current = onAnimationComplete;
  }, [onAnimationComplete]);

  useEffect(() => () => silhouetteMaterial.dispose(), [silhouetteMaterial]);

  useLayoutEffect(() => {
    initStreamVrm(vrm);
    resetStreamVrm(vrm);
    const eyeBones = eyeBonesRef.current;
    eyeBones.leftRaw = vrm.humanoid?.getRawBoneNode?.('leftEye') ?? null;
    eyeBones.rightRaw = vrm.humanoid?.getRawBoneNode?.('rightEye') ?? null;
    eyeBones.leftNormalized = vrm.humanoid?.getNormalizedBoneNode?.('leftEye') ?? null;
    eyeBones.rightNormalized = vrm.humanoid?.getNormalizedBoneNode?.('rightEye') ?? null;
    eyeRestRef.current.leftRaw.copy(eyeBones.leftRaw?.quaternion ?? new THREE.Quaternion());
    eyeRestRef.current.rightRaw.copy(eyeBones.rightRaw?.quaternion ?? new THREE.Quaternion());
    eyeRestRef.current.leftNormalized.copy(eyeBones.leftNormalized?.quaternion ?? new THREE.Quaternion());
    eyeRestRef.current.rightNormalized.copy(eyeBones.rightNormalized?.quaternion ?? new THREE.Quaternion());
    setOffset(computeAvatarNormalization(vrm).offset);
  }, [vrm]);

  useEffect(() => {
    const lookAt = vrm.lookAt;
    if (!lookAt) return;

    if (variant === 'ending' && (cameraRig?.lookAtCamera ?? 0) > 0) {
      lookAt.autoUpdate = true;
      lookAt.target = camera;
    } else {
      lookAt.target = null;
    }

    return () => {
      if (lookAt.target === camera) lookAt.target = null;
    };
  }, [camera, cameraRig?.lookAtCamera, variant, vrm]);

  useEffect(() => {
    if (variant === 'ending') applyEndingExpression(vrm, cameraRig);
  }, [
    cameraRig?.aa,
    cameraRig?.blink,
    cameraRig?.blinkLeft,
    cameraRig?.blinkRight,
    cameraRig?.ee,
    cameraRig?.happy,
    cameraRig?.ih,
    cameraRig?.joy,
    cameraRig?.lookAtCamera,
    cameraRig?.lookDown,
    cameraRig?.lookLeft,
    cameraRig?.lookRight,
    cameraRig?.lookUp,
    cameraRig?.oh,
    cameraRig?.ou,
    cameraRig?.relaxed,
    cameraRig?.surprised,
    variant,
    vrm,
  ]);

  useEffect(() => {
    let cancelled = false;
    setMotion(null);
    loadMotion(animation.url)
      .then((loaded) => {
        if (!cancelled) setMotion(loaded);
      })
      .catch((error) => {
        if (!cancelled) {
          console.warn('[stream-room] motion load failed', animation.name, error);
          setMotion(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [animation.name, animation.url]);

  useEffect(() => {
    if (!motion) return;

    const previousMixer = mixerRef.current;
    const previousAction = actionRef.current;
    previousAction?.stop();
    previousMixer?.stopAllAction();
    previousMixer?.uncacheRoot(vrm.scene);
    resetStreamVrm(vrm);
    syncSilhouetteClone(silhouetteClone);

    const baked = bakeMotionForVrm(motion, vrm as never, { includeLookAt: false });
    const clip = baked.clip;
    if (!clip) return;

    const mixer = new THREE.AnimationMixer(vrm.scene);
    const action = mixer.clipAction(clip);
    action.loop = loop ? THREE.LoopRepeat : THREE.LoopOnce;
    action.clampWhenFinished = !loop;
    action.enabled = true;
    action.paused = !playing;
    action.reset().play();

    const handleFinished = () => {
      if (!loop) completeRef.current?.();
    };
    mixer.addEventListener('finished', handleFinished);
    mixerRef.current = mixer;
    actionRef.current = action;

    return () => {
      mixer.removeEventListener('finished', handleFinished);
      action.stop();
      mixer.stopAllAction();
      mixer.uncacheAction(clip, vrm.scene);
      mixer.uncacheClip(clip);
      mixer.uncacheRoot(vrm.scene);
      mixerRef.current = null;
      actionRef.current = null;
    };
  }, [loop, motion, playing, silhouetteClone, vrm]);

  useEffect(() => {
    if (actionRef.current) actionRef.current.paused = !playing;
  }, [playing]);

  useFrame((state, delta) => {
    const safeDelta = Math.min(delta, 1 / 24);
    mixerRef.current?.update(safeDelta);
    if (variant === 'ending') {
      applyEndingExpression(vrm, cameraRig);
      applyEndingEyeBones(eyeBonesRef.current, eyeRestRef.current, cameraRig, eyeEulerRef.current, eyeQuaternionRef.current);
    }
    vrm.update(safeDelta);
    if (variant === 'ending') {
      applyEndingExpression(vrm, cameraRig);
      applyEndingEyeBones(eyeBonesRef.current, eyeRestRef.current, cameraRig, eyeEulerRef.current, eyeQuaternionRef.current);
      syncSilhouetteClone(silhouetteClone);
    }
    const action = actionRef.current;
    if (action && !loop && action.time >= Math.max(action.getClip().duration - 0.02, 0) && completeRef.current) {
      completeRef.current();
      completeRef.current = undefined;
    }
  });

  return (
    <>
      <StreamCamera variant={variant} cameraRig={cameraRig} />
      <ambientLight intensity={variant === 'ending' ? 1.25 : 1.35} />
      <directionalLight position={[0.3, 3.1, 3.4]} intensity={variant === 'ending' ? 1.5 : 1.65} />
      <directionalLight position={[-2.4, 2.4, 2.8]} intensity={0.5} color="#d8f4ff" />
      <group
        position={[
          offset[0] + (cameraRig?.avatarX ?? 0),
          offset[1] + (cameraRig?.avatarY ?? 0),
          offset[2] + (cameraRig?.avatarZ ?? 0),
        ]}
        rotation={[
          THREE.MathUtils.degToRad(cameraRig?.avatarRotationX ?? 0),
          THREE.MathUtils.degToRad(cameraRig?.avatarRotationY ?? 0),
          THREE.MathUtils.degToRad(cameraRig?.avatarRotationZ ?? 0),
        ]}
        scale={cameraRig?.avatarScale ?? (variant === 'ending' ? 0.72 : 1.08)}
      >
        {silhouetteClone && (
          <primitive
            object={silhouetteClone.scene}
            position={[0.16, 0.08, -0.34]}
            scale={1.075}
          />
        )}
        <primitive object={vrm.scene} />
      </group>
    </>
  );
}

export const StreamVrmAvatar = memo(function StreamVrmAvatar({
  modelUrl,
  animation,
  loop = true,
  playing = true,
  className,
  variant = 'live',
  cameraRig,
  onAnimationComplete,
}: StreamVrmAvatarProps) {
  return (
    <div className={className}>
      <Canvas
        dpr={[1, 1.75]}
        gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
        camera={{ fov: 22, position: [0, 1.1, 3.45], near: 0.01, far: 100 }}
        onCreated={({ gl }) => {
          gl.setClearColor(0x000000, 0);
        }}
      >
        <Suspense fallback={null}>
          <StreamAvatarContent
            modelUrl={modelUrl}
            animation={animation}
            loop={loop}
            playing={playing}
            variant={variant}
            cameraRig={cameraRig}
            onAnimationComplete={onAnimationComplete}
          />
        </Suspense>
        <Preload all />
      </Canvas>
    </div>
  );
});
