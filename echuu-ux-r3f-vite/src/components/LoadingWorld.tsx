import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber';
import { Environment, Preload } from '@react-three/drei';
import { VRMLoaderPlugin, VRMUtils, type VRM } from '@pixiv/three-vrm';
import { memo, Suspense, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { remapAnimationToVrm } from '../lib/vrmRetarget';
import { publicUrl } from '../lib/publicUrl';
import { computeAvatarNormalization } from './lab/viewport/avatarNormalization';

const RUNNER_BASE_Y = -1.08;
const RUNNER_REFLECTION_Y = -2.02;
const LOADING_HDR_PATH = 'assets/loading/HDR_IntoTheClouds.hdr';

function CoryAnimationDriver({ vrm }: { vrm: VRM }) {
  const fbx = useLoader(FBXLoader, publicUrl('assets/loading/Running.fbx'));
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);

  useEffect(() => {
    const clip = remapAnimationToVrm(vrm, fbx);
    if (!clip) return undefined;
    clip.tracks = clip.tracks.filter((track) => !(track instanceof THREE.VectorKeyframeTrack));

    const mixer = new THREE.AnimationMixer(vrm.scene);
    const action = mixer.clipAction(clip);
    action.setLoop(THREE.LoopRepeat, Infinity);
    action.reset().fadeIn(0.16).play();
    mixerRef.current = mixer;

    return () => {
      action.stop();
      mixer.stopAllAction();
      mixer.uncacheRoot(vrm.scene);
      mixerRef.current = null;
    };
  }, [fbx, vrm]);

  useFrame((_, delta) => {
    mixerRef.current?.update(Math.min(delta, 1 / 24));
  });

  return null;
}

function SubtleSkyDrift() {
  const { camera, scene } = useThree();

  useFrame((state) => {
    const rotatingScene = scene as THREE.Scene & {
      backgroundRotation?: THREE.Euler | unknown;
      environmentRotation?: THREE.Euler | unknown;
    };
    const elapsed = state.clock.elapsedTime;
    const backgroundY = Math.PI / 2 + elapsed * 0.42;
    const environmentY = Math.PI / 2 + elapsed * 0.16;
    const backgroundRotation =
      rotatingScene.backgroundRotation instanceof THREE.Euler ? rotatingScene.backgroundRotation : new THREE.Euler();
    const environmentRotation =
      rotatingScene.environmentRotation instanceof THREE.Euler ? rotatingScene.environmentRotation : new THREE.Euler();
    backgroundRotation.set(0, backgroundY, 0);
    environmentRotation.set(0, environmentY, 0);
    rotatingScene.backgroundRotation = backgroundRotation;
    rotatingScene.environmentRotation = environmentRotation;

    // The sky canvas is background-only, so a tiny camera pan makes HDR drift
    // visible even when the equirectangular map has soft, low-contrast clouds.
    camera.rotation.set(0, Math.sin(elapsed * 0.08) * 0.08, 0);
  });

  return null;
}

function CoryRunner({ reflection = false }: { reflection?: boolean }) {
  const gltf = useLoader(GLTFLoader, publicUrl('assets/loading/corynorootbone.vrm'), (loader) => {
    loader.register((parser) => new VRMLoaderPlugin(parser));
  });
  const groupRef = useRef<THREE.Group>(null);
  const vrm = (gltf as any).userData.vrm as VRM;
  const normalization = useMemo(() => computeAvatarNormalization(vrm), [vrm]);
  const renderScene = useMemo(() => {
    if (!reflection) return vrm.scene;
    const reflected = cloneSkeleton(vrm.scene);
    reflected.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mesh.material = materials.map((material) => {
          const cloned = material.clone();
          cloned.transparent = true;
          cloned.opacity = 0.32;
          cloned.depthWrite = false;
          cloned.side = THREE.DoubleSide;
          if ('color' in cloned && cloned.color instanceof THREE.Color) {
            cloned.color.lerp(new THREE.Color('#8bffea'), 0.22);
          }
          return cloned;
        }) as THREE.Material[];
      }
    });
    return reflected;
  }, [reflection, vrm.scene]);

  useEffect(() => {
    VRMUtils.removeUnnecessaryVertices(vrm.scene);
    VRMUtils.removeUnnecessaryJoints(vrm.scene);
    vrm.scene.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        child.frustumCulled = false;
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
  }, [vrm]);

  useFrame((state, delta) => {
    if (!reflection) vrm.update(delta);

    if (groupRef.current) {
      const hop = Math.abs(Math.sin(state.clock.elapsedTime * 7.2)) * (reflection ? 0.008 : 0.012);
      groupRef.current.position.y = (reflection ? RUNNER_REFLECTION_Y : RUNNER_BASE_Y) + hop;
      groupRef.current.rotation.y = Math.PI / 2 + Math.sin(state.clock.elapsedTime * 0.28) * 0.025;
    }
  });

  return (
    <group
      ref={groupRef}
      position={[0, reflection ? RUNNER_REFLECTION_Y : RUNNER_BASE_Y, reflection ? 0.1 : 0.12]}
      rotation={[0, Math.PI / 2, 0]}
      scale={[1, reflection ? -0.82 : 1, 1]}
    >
      <group position={normalization.offset}>
        <primitive object={renderScene} />
        {!reflection ? (
          <Suspense fallback={null}>
            <CoryAnimationDriver vrm={vrm} />
          </Suspense>
        ) : null}
      </group>
    </group>
  );
}

export const LoadingSky = memo(function LoadingSky() {
  return (
    <Canvas
      className="loading-sky-canvas"
      camera={{ position: [0, 0, 1], fov: 55 }}
      dpr={[1, 1.5]}
      gl={{ antialias: false, alpha: false, powerPreference: 'high-performance' }}
    >
      <Environment files={publicUrl(LOADING_HDR_PATH)} background backgroundRotation={[0, Math.PI / 2, 0]} />
      <SubtleSkyDrift />
      <Preload all />
    </Canvas>
  );
});

const LoadingWorld = memo(function LoadingWorld() {
  return (
    <Canvas
      className="loading-canvas"
      camera={{ position: [0, 3.2, 28], fov: 24 }}
      dpr={[1, 2]}
      shadows
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
    >
      <ambientLight intensity={0.035} />
      <hemisphereLight args={['#a8f7ff', '#071112', 0.06]} />
      <directionalLight position={[-3.4, 2.2, -4.2]} intensity={0.34} castShadow />
      <directionalLight position={[2.8, 1.2, -3.6]} intensity={0.08} />
      <Suspense fallback={null}>
        <CoryRunner reflection />
        <CoryRunner />
      </Suspense>
      <Preload all />
    </Canvas>
  );
});

export default LoadingWorld;
