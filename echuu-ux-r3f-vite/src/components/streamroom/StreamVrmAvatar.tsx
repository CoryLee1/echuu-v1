import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber';
import { Preload } from '@react-three/drei';
import { VRMLoaderPlugin, VRMUtils, type VRM } from '@pixiv/three-vrm';
import { Suspense, memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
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
  onAnimationComplete?: () => void;
};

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

function StreamCamera({ variant }: { variant: 'live' | 'ending' }) {
  const { camera } = useThree();

  useLayoutEffect(() => {
    const perspective = camera as THREE.PerspectiveCamera;
    perspective.fov = variant === 'ending' ? 24 : 21;
    perspective.near = 0.01;
    perspective.far = 100;
    perspective.position.set(0, variant === 'ending' ? 1.16 : 1.1, variant === 'ending' ? 3.9 : 3.45);
    perspective.lookAt(0, variant === 'ending' ? 1.03 : 1.08, 0);
    perspective.updateProjectionMatrix();
  }, [camera, variant]);

  return null;
}

function StreamAvatarContent({
  modelUrl,
  animation,
  loop,
  playing,
  variant,
  onAnimationComplete,
}: Required<Pick<StreamVrmAvatarProps, 'modelUrl' | 'animation' | 'loop' | 'playing' | 'variant'>> & {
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

  useEffect(() => {
    completeRef.current = onAnimationComplete;
  }, [onAnimationComplete]);

  useLayoutEffect(() => {
    initStreamVrm(vrm);
    resetStreamVrm(vrm);
    setOffset(computeAvatarNormalization(vrm).offset);
  }, [vrm]);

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
  }, [loop, motion, playing, vrm]);

  useEffect(() => {
    if (actionRef.current) actionRef.current.paused = !playing;
  }, [playing]);

  useFrame((state, delta) => {
    const safeDelta = Math.min(delta, 1 / 24);
    mixerRef.current?.update(safeDelta);
    vrm.update(safeDelta);
    const action = actionRef.current;
    if (action && !loop && action.time >= Math.max(action.getClip().duration - 0.02, 0) && completeRef.current) {
      completeRef.current();
      completeRef.current = undefined;
    }
  });

  return (
    <>
      <StreamCamera variant={variant} />
      <ambientLight intensity={variant === 'ending' ? 1.25 : 1.35} />
      <directionalLight position={[0.3, 3.1, 3.4]} intensity={variant === 'ending' ? 1.5 : 1.65} />
      <directionalLight position={[-2.4, 2.4, 2.8]} intensity={0.5} color="#d8f4ff" />
      <group position={offset} scale={variant === 'ending' ? 1.18 : 1.08}>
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
            onAnimationComplete={onAnimationComplete}
          />
        </Suspense>
        <Preload all />
      </Canvas>
    </div>
  );
});
