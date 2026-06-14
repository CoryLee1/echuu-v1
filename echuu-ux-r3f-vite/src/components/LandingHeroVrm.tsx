import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber';
import { Preload } from '@react-three/drei';
import { VRMLoaderPlugin, VRMUtils, type VRM } from '@pixiv/three-vrm';
import { Suspense, memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { applyLayerEffect } from '@/components/lab/viewport/layerEffectMaterial';
import type { SceneEffectMode } from '@/components/lab/domain/sceneLayer';
import { computeAvatarNormalization, ensureCanonicalVrmFacing } from '@/components/lab/viewport/avatarNormalization';
import { LANDING_FRONT_TUCK_FLIP_MODEL, LANDING_FRONT_TUCK_FLIP_MOTION } from '@/data/landingHeroMotion';
import { bakeMotionForVrm, loadMotion, type LoadedMotion } from '@/lib/retarget/motionLoader';

type LandingHeroVrmVariant = 'home' | 'auth';
type LandingHeroVrmTone = 'dark' | 'light';

type LandingHeroVrmProps = {
  className?: string;
  variant?: LandingHeroVrmVariant;
  tone?: LandingHeroVrmTone;
};

const VARIANT_CONFIG: Record<
  LandingHeroVrmVariant,
  {
    fov: number;
    camera: [number, number, number];
    lookAt: [number, number, number];
    scale: number;
    rotation: [number, number, number];
    position: [number, number, number];
    freezeProgress: number;
    targetExtent: number;
    targetCenterY: number;
  }
> = {
  home: {
    fov: 18,
    camera: [3, 0.65, 4.05],
    lookAt: [0, 0.78, 0],
    scale: 1.05,
    rotation: [THREE.MathUtils.degToRad(-0.2), Math.PI * 0.5, THREE.MathUtils.degToRad(-2.3)],
    position: [-0.04, 0.06, 0],
    freezeProgress: 0.42,
    targetExtent: 1.25,
    targetCenterY: 0.78,
  },
  auth: {
    fov: 16,
    camera: [0, 1.04, 3.7],
    lookAt: [0, 1.02, 0],
    scale: 1,
    rotation: [-0.02, Math.PI * 0.52, -0.03],
    position: [0, 0.05, 0],
    freezeProgress: 0.42,
    targetExtent: 1.34,
    targetCenterY: 0.82,
  },
};

function initLandingVrm(vrm: VRM) {
  if (vrm.scene.userData.__landingHeroInit) return;
  VRMUtils.removeUnnecessaryVertices(vrm.scene);
  VRMUtils.removeUnnecessaryJoints(vrm.scene);
  ensureCanonicalVrmFacing(vrm);
  vrm.scene.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh) mesh.frustumCulled = false;
  });
  vrm.scene.userData.__landingHeroInit = true;
}

function resetLandingVrm(vrm: VRM) {
  vrm.humanoid?.resetNormalizedPose?.();
  vrm.humanoid?.update();
  vrm.update(0);
  vrm.scene.updateMatrixWorld(true);
}

function LandingHeroCamera({ variant }: { variant: LandingHeroVrmVariant }) {
  const { camera } = useThree();

  useLayoutEffect(() => {
    const config = VARIANT_CONFIG[variant];
    const perspective = camera as THREE.PerspectiveCamera;
    perspective.fov = config.fov;
    perspective.near = 0.01;
    perspective.far = 100;
    perspective.position.set(...config.camera);
    perspective.lookAt(...config.lookAt);
    perspective.updateProjectionMatrix();
  }, [camera, variant]);

  return null;
}

function LandingHeroVrmContent({
  modelUrl,
  variant,
  tone,
}: {
  modelUrl: string;
  variant: LandingHeroVrmVariant;
  tone: LandingHeroVrmTone;
}) {
  const gltf = useLoader(GLTFLoader, modelUrl, (loader) => {
    loader.register((parser) => new VRMLoaderPlugin(parser));
  });
  const vrm = (gltf as { userData: { vrm: VRM } }).userData.vrm;
  const [fit, setFit] = useState<{ offset: [number, number, number]; scale: number }>({
    offset: [0, 0, 0],
    scale: 1,
  });
  const [motion, setMotion] = useState<LoadedMotion | null>(null);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const config = VARIANT_CONFIG[variant];

  useLayoutEffect(() => {
    initLandingVrm(vrm);
    resetLandingVrm(vrm);
    const restOffset = computeAvatarNormalization(vrm).offset;
    setFit({ offset: restOffset, scale: 1 });
  }, [vrm]);

  useEffect(() => {
    const mode: SceneEffectMode = tone === 'light' ? 'silhouette-white' : 'silhouette-black';
    return applyLayerEffect(vrm.scene, mode, tone === 'light' ? '#ffffff' : '#262626');
  }, [tone, vrm]);

  useEffect(() => {
    let cancelled = false;
    loadMotion(LANDING_FRONT_TUCK_FLIP_MOTION.url)
      .then((loaded) => {
        if (!cancelled) setMotion(loaded);
      })
      .catch((error) => {
        if (!cancelled) {
          console.warn('[landing-hero-vrm] motion load failed', error);
          setMotion(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!motion) return;

    const previousMixer = mixerRef.current;
    previousMixer?.stopAllAction();
    previousMixer?.uncacheRoot(vrm.scene);
    resetLandingVrm(vrm);

    const baked = bakeMotionForVrm(motion, vrm as never, { includeLookAt: false });
    const clip = baked.clip;
    if (!clip) return;

    const mixer = new THREE.AnimationMixer(vrm.scene);
    const action = mixer.clipAction(clip);
    action.loop = THREE.LoopOnce;
    action.clampWhenFinished = true;
    action.enabled = true;
    action.reset().play();
    action.time = THREE.MathUtils.clamp(clip.duration * config.freezeProgress, 0, Math.max(clip.duration - 0.001, 0));
    action.paused = true;
    mixer.update(0);
    vrm.update(0);
    vrm.scene.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(vrm.scene);
    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    box.getCenter(center);
    box.getSize(size);
    const extent = Math.max(size.x, size.y, size.z, 0.001);
    const fitScale = config.targetExtent / extent;
    setFit({
      offset: [
        config.position[0] - center.x * fitScale,
        config.position[1] + config.targetCenterY - center.y * fitScale,
        config.position[2] - center.z * fitScale,
      ],
      scale: config.scale * fitScale,
    });
    mixerRef.current = mixer;

    return () => {
      action.stop();
      mixer.stopAllAction();
      mixer.uncacheAction(clip, vrm.scene);
      mixer.uncacheClip(clip);
      mixer.uncacheRoot(vrm.scene);
      if (mixerRef.current === mixer) mixerRef.current = null;
    };
  }, [config.freezeProgress, motion, vrm]);

  useFrame((_, delta) => {
    vrm.update(Math.min(delta, 1 / 24));
  });

  return (
    <>
      <LandingHeroCamera variant={variant} />
      <ambientLight intensity={1.4} />
      <directionalLight position={[0, 2.5, 3]} intensity={1.2} />
      <group
        position={fit.offset}
        rotation={config.rotation}
        scale={fit.scale}
      >
        <primitive object={vrm.scene} />
      </group>
    </>
  );
}

export const LandingHeroVrm = memo(function LandingHeroVrm({
  className,
  variant = 'home',
  tone = 'dark',
}: LandingHeroVrmProps) {
  const keyedModelUrl = `${LANDING_FRONT_TUCK_FLIP_MODEL.url}?landingHero=${variant}-${tone}`;

  return (
    <div className={`landing-hero-vrm ${className ?? ''}`}>
      <Canvas
        dpr={[1, 1.5]}
        gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
        camera={{ fov: VARIANT_CONFIG[variant].fov, position: VARIANT_CONFIG[variant].camera, near: 0.01, far: 100 }}
        onCreated={({ gl }) => {
          gl.setClearColor(0x000000, 0);
        }}
      >
        <Suspense fallback={null}>
          <LandingHeroVrmContent modelUrl={keyedModelUrl} variant={variant} tone={tone} />
        </Suspense>
        <Preload all />
      </Canvas>
    </div>
  );
});
