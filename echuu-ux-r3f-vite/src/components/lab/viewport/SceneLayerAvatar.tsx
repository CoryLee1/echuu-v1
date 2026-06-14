import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useLoader } from '@react-three/fiber';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { VRMLoaderPlugin, type VRM } from '@pixiv/three-vrm';
import { remapAnimationToVrm } from '../../../lib/vrmRetarget';
import { publicUrl } from '@/lib/publicUrl';
import { loadMotion, bakeMotionForVrm, detectMotionFormat, type LoadedMotion } from '@/lib/retarget/motionLoader';

const SCENE_DEFAULT_FBX = publicUrl('assets/loading/Running.fbx');
import { resolveLayerTransform, type SceneLayer } from '../domain/sceneLayer';
import { applyBlendingToObject } from './blendModeMap';
import { applyLayerEffect } from './layerEffectMaterial';
import { NormalizedAvatarRoot } from './NormalizedAvatarRoot';

type AvatarProps = {
  layer: SceneLayer;
  modelUrl: string;
  animationUrl?: string;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
  playing?: boolean;
  loop?: boolean;
  timeScale?: number;
  animationTimeSeconds?: number | null;
  blendshapeValues?: Record<string, number>;
};

function AnimationDriver({
  vrm,
  animationUrl,
  playing,
  loop,
  timeScale,
  animationTimeSeconds,
}: {
  vrm: VRM;
  animationUrl: string;
  playing: boolean;
  loop: boolean;
  timeScale: number;
  animationTimeSeconds?: number | null;
}) {
  // VRMA binds directly to the VRM humanoid and must not be parsed by FBXLoader.
  const isVrma = detectMotionFormat(animationUrl) === 'vrma';
  const fbx = useLoader(FBXLoader, isVrma ? SCENE_DEFAULT_FBX : animationUrl);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const actionRef = useRef<THREE.AnimationAction | null>(null);
  const [vrmaMotion, setVrmaMotion] = useState<LoadedMotion | null>(null);

  useEffect(() => {
    if (!isVrma) {
      setVrmaMotion(null);
      return;
    }
    let cancelled = false;
    loadMotion(animationUrl, 'vrma')
      .then((motion) => {
        if (!cancelled) setVrmaMotion(motion);
      })
      .catch(() => {
        if (!cancelled) setVrmaMotion(null);
      });
    return () => {
      cancelled = true;
    };
  }, [animationUrl, isVrma]);

  useEffect(() => {
    if (!vrm) return;
    if (isVrma && !vrmaMotion) return;
    if (!isVrma && !fbx) return;
    mixerRef.current?.stopAllAction();
    mixerRef.current = new THREE.AnimationMixer(vrm.scene);
    const clip =
      isVrma && vrmaMotion ? bakeMotionForVrm(vrmaMotion, vrm as never).clip : fbx ? remapAnimationToVrm(vrm, fbx) : null;
    if (!clip) return;
    actionRef.current = mixerRef.current.clipAction(clip);
    actionRef.current.loop = loop ? THREE.LoopRepeat : THREE.LoopOnce;
    actionRef.current.clampWhenFinished = !loop;
    actionRef.current.enabled = true;
    actionRef.current.play();
    return () => {
      actionRef.current?.stop();
      mixerRef.current?.stopAllAction();
      mixerRef.current = null;
      actionRef.current = null;
    };
  }, [vrm, fbx, isVrma, vrmaMotion, loop]);

  useEffect(() => {
    if (actionRef.current) actionRef.current.paused = !playing;
  }, [playing]);

  useFrame((_, delta) => {
    const mixer = mixerRef.current;
    const action = actionRef.current;
    if (mixer && action && typeof animationTimeSeconds === 'number') {
      const duration = Math.max(action.getClip().duration, 0.001);
      action.time = loop
        ? ((animationTimeSeconds % duration) + duration) % duration
        : THREE.MathUtils.clamp(animationTimeSeconds, 0, duration);
      mixer.update(0);
    } else if (mixer) {
      mixer.update(Math.min(delta, 1 / 24) * timeScale);
    }
  });

  return null;
}

function AvatarUpdateDriver({ vrm, blendshapeValues }: { vrm: VRM; blendshapeValues?: Record<string, number> }) {
  const lastBlendshapeKeysRef = useRef<string[]>([]);

  useFrame((_, delta) => {
    const safeDelta = Math.min(delta, 1 / 24);
    const expressionManager = (vrm as unknown as {
      expressionManager?: { setValue?: (name: string, value: number) => void; update?: () => void };
    }).expressionManager;
    const activeMap = blendshapeValues ?? {};
    if (expressionManager?.setValue) {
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

  return null;
}

function VrmGroupInner({
  layer,
  modelUrl,
  animationUrl,
  position,
  rotation,
  scale,
  playing = true,
  loop = true,
  timeScale = 1,
  animationTimeSeconds,
  blendshapeValues,
}: AvatarProps) {
  const gltf = useLoader(GLTFLoader, modelUrl, (loader) => {
    loader.register((parser) => new VRMLoaderPlugin(parser));
  });
  const vrm = (gltf as { userData: { vrm: VRM } }).userData.vrm;

  useEffect(() => {
    if (!vrm) return;
    applyBlendingToObject(vrm.scene, layer.blendMode, layer.opacity);
  }, [vrm, layer.blendMode, layer.opacity]);

  useEffect(() => {
    if (!vrm) return;
    const dispose = applyLayerEffect(vrm.scene, layer.effectMode, layer.effectColor);
    return dispose;
  }, [vrm, layer.effectMode, layer.effectColor]);

  if (!vrm) return null;

  const transform = resolveLayerTransform(layer);
  const finalPosition: [number, number, number] = position ?? [transform.positionX, transform.positionY, transform.positionZ];
  const finalRotation: [number, number, number] = rotation ?? [transform.rotationX, transform.rotationY, transform.rotationZ];
  const finalScale: number = scale ?? transform.scale;

  return (
    <group
      visible={layer.visible}
      position={finalPosition}
      rotation={finalRotation}
      scale={finalScale}
    >
      <NormalizedAvatarRoot vrm={vrm}>
        {animationUrl ? (
          <AnimationDriver
            vrm={vrm}
            animationUrl={animationUrl}
            playing={playing}
            loop={loop}
            timeScale={timeScale}
            animationTimeSeconds={animationTimeSeconds}
          />
        ) : null}
        <AvatarUpdateDriver vrm={vrm} blendshapeValues={blendshapeValues} />
      </NormalizedAvatarRoot>
    </group>
  );
}

export function SceneLayerAvatar(props: AvatarProps) {
  const fallback = useMemo(() => null, []);
  return (
    <Suspense fallback={fallback}>
      <VrmGroupInner {...props} />
    </Suspense>
  );
}
