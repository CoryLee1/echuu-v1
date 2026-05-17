import { Canvas, useFrame, useLoader } from '@react-three/fiber';
import { Environment, Preload } from '@react-three/drei';
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing';
import { VRMLoaderPlugin, VRMUtils, type VRM } from '@pixiv/three-vrm';
import { memo, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { remapAnimationToVrm } from '../lib/vrmRetarget';
import { publicUrl } from '../lib/publicUrl';

function TorusSignal() {
  const knotRef = useRef<THREE.Mesh>(null);
  const material = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#f5fff8',
        emissive: '#66ffd1',
        emissiveIntensity: 0.8,
        roughness: 0.18,
        metalness: 0.35,
        transparent: true,
        opacity: 0.32,
      }),
    []
  );

  useFrame((state, delta) => {
    if (knotRef.current) {
      knotRef.current.rotation.x += delta * 0.25;
      knotRef.current.rotation.y += delta * 0.38;
    }
  });

  return (
    <mesh ref={knotRef} material={material} position={[0, 0.2, -0.42]} scale={0.05}>
      <torusKnotGeometry args={[0.72, 0.055, 220, 18]} />
    </mesh>
  );
}

function CoryRunner({ reflection = false }: { reflection?: boolean }) {
  const gltf = useLoader(GLTFLoader, publicUrl('assets/loading/corynorootbone.vrm'), (loader) => {
    loader.register((parser) => new VRMLoaderPlugin(parser));
  });
  const fbx = useLoader(FBXLoader, publicUrl('assets/loading/Running.fbx'));
  const groupRef = useRef<THREE.Group>(null);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const actionRef = useRef<THREE.AnimationAction | null>(null);
  const vrm = (gltf as any).userData.vrm as VRM;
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
          cloned.opacity = 0.34;
          cloned.side = THREE.DoubleSide;
          cloned.depthWrite = false;
          cloned.depthTest = false;
          if ('color' in cloned && cloned.color instanceof THREE.Color) {
            cloned.color.multiplyScalar(0.35);
          }
          return cloned;
        }) as THREE.Material[];
        mesh.renderOrder = -1;
      }
    });
    return reflected;
  }, [reflection, vrm.scene]);

  useEffect(() => {
    VRMUtils.removeUnnecessaryVertices(vrm.scene);
    VRMUtils.removeUnnecessaryJoints(vrm.scene);
    VRMUtils.rotateVRM0(vrm);
    vrm.scene.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        child.frustumCulled = false;
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
  }, [vrm]);

  const clip = useMemo(() => {
    const remapped = remapAnimationToVrm(vrm, fbx);
    if (!remapped) return null;
    remapped.tracks = remapped.tracks.filter((track) => !(track instanceof THREE.VectorKeyframeTrack));
    return remapped;
  }, [fbx, vrm]);

  useEffect(() => {
    if (!clip) return;
    const mixer = new THREE.AnimationMixer(renderScene);
    const action = mixer.clipAction(clip);
    action.setLoop(THREE.LoopRepeat, Infinity);
    action.reset().fadeIn(0.16).play();
    mixerRef.current = mixer;
    actionRef.current = action;

    return () => {
      action.fadeOut(0.12);
      action.stop();
      mixer.stopAllAction();
      mixer.uncacheRoot(renderScene);
    };
  }, [clip, renderScene]);

  useFrame((state, delta) => {
    mixerRef.current?.update(delta);
    if (!reflection) {
      vrm.update(delta);
    }

    if (groupRef.current) {
      groupRef.current.position.y = (reflection ? -0.56 : -0.36) + Math.abs(Math.sin(state.clock.elapsedTime * 7.2)) * 0.009;
      groupRef.current.rotation.y = Math.PI / 2 + Math.sin(state.clock.elapsedTime * 0.28) * 0.025;
    }
  });

  return (
    <group
      ref={groupRef}
      position={[0, reflection ? -0.56 : -0.36, reflection ? 0.12 : 0.2]}
      rotation={[0, Math.PI / 2, 0]}
      scale={[0.33, reflection ? -0.24 : 0.33, 0.33]}
    >
      <primitive object={renderScene} />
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
      <Environment files={publicUrl('assets/loading/HDR_IntoTheClouds__38_.HDR')} background backgroundRotation={[0, 90, 0]} />
      <Preload all />
    </Canvas>
  );
});

const LoadingWorld = memo(function LoadingWorld() {
  return (
    <Canvas
      className="loading-canvas"
      camera={{ position: [0, 0.68, 6.25], fov: 34 }}
      dpr={[1, 2]}
      shadows
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
    >
      <ambientLight intensity={0.015} />
      <directionalLight position={[-3.4, 2.2, -4.2]} intensity={0.28} castShadow />
      <directionalLight position={[2.8, 1.2, -3.6]} intensity={0.05} />
      <Environment files={publicUrl('assets/loading/HDR_IntoTheClouds__38_.HDR')} environmentIntensity={0.025} />
      <CoryRunner reflection />
      <CoryRunner />
      <TorusSignal />
      <EffectComposer>
        <Bloom luminanceThreshold={0.25} intensity={0.62} mipmapBlur />
        <Vignette offset={0.2} darkness={0.12} />
      </EffectComposer>
      <Preload all />
    </Canvas>
  );
});

export default LoadingWorld;
