import { useFrame, useLoader } from '@react-three/fiber';
import { VRMLoaderPlugin, VRMUtils, type VRM } from '@pixiv/three-vrm';
import { Suspense, memo, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { remapMixamoAnimationToVrm } from '../../lib/retarget/legacyMixamo';
import { publicUrl } from '../../lib/publicUrl';
import { computeAvatarNormalization } from '../lab/viewport/avatarNormalization';

const VRM_PATH = 'assets/loading/corynorootbone.vrm';
const RUN_FBX_PATH = 'assets/loading/Running.fbx';
const BASE_Y = -1.08;

function RunningClip({ vrm, active }: { vrm: VRM; active: boolean }) {
  const fbx = useLoader(FBXLoader, publicUrl(RUN_FBX_PATH));
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);

  useEffect(() => {
    const clip = remapMixamoAnimationToVrm(vrm, fbx, { includeHipsPosition: true });
    if (!clip) return undefined;
    const mixer = new THREE.AnimationMixer(vrm.scene);
    const action = mixer.clipAction(clip);
    action.setLoop(THREE.LoopRepeat, Infinity);
    action.reset().fadeIn(0.16).play();
    mixerRef.current = mixer;
    return () => {
      action.stop();
      mixer.stopAllAction();
      mixer.uncacheAction(clip, vrm.scene);
      mixer.uncacheClip(clip);
      mixer.uncacheRoot(vrm.scene);
      mixerRef.current = null;
    };
  }, [fbx, vrm]);

  useFrame((_, delta) => {
    if (!active) return;
    mixerRef.current?.update(Math.min(delta, 1 / 24));
  });

  return null;
}

/**
 * The shared subject for every shader-lab effect: a clone of the loading-screen
 * "running Cory" VRM. `active` gates the animation/update cost so off-screen
 * gallery tiles are free. `overrideMaterial` lets the material-layer Diamond
 * effect swap every skinned mesh's material in place (skinning preserved).
 */
function ShaderRunner({
  active = true,
  overrideMaterial = null,
}: {
  active?: boolean;
  overrideMaterial?: THREE.Material | null;
}) {
  const gltf = useLoader(GLTFLoader, publicUrl(VRM_PATH), (loader) => {
    loader.register((parser) => new VRMLoaderPlugin(parser));
  });
  const groupRef = useRef<THREE.Group>(null);
  const vrm = (gltf as { userData: { vrm: VRM } }).userData.vrm;
  const normalization = useMemo(() => computeAvatarNormalization(vrm), [vrm]);

  useEffect(() => {
    VRMUtils.removeUnnecessaryVertices(vrm.scene);
    VRMUtils.removeUnnecessaryJoints(vrm.scene);
    vrm.scene.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.frustumCulled = false;
        mesh.castShadow = false;
        mesh.receiveShadow = false;
      }
    });
  }, [vrm]);

  useEffect(() => {
    if (!overrideMaterial) return;
    const original = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
    vrm.scene.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (mesh.isMesh) {
        original.set(mesh, mesh.material);
        mesh.material = overrideMaterial;
      }
    });
    return () => {
      original.forEach((material, mesh) => {
        mesh.material = material;
      });
    };
  }, [overrideMaterial, vrm]);

  useFrame((_, delta) => {
    if (active) vrm.update(Math.min(delta, 1 / 24));
    if (groupRef.current) {
      const hop = Math.abs(Math.sin((groupRef.current.userData.t = (groupRef.current.userData.t ?? 0) + (active ? delta : 0)) * 7.2)) * 0.012;
      groupRef.current.position.y = BASE_Y + hop;
    }
  });

  return (
    <group ref={groupRef} position={[0, BASE_Y, 0]} rotation={[0, Math.PI / 2, 0]}>
      <group position={normalization.offset}>
        <primitive object={vrm.scene} />
        {!overrideMaterial ? (
          <Suspense fallback={null}>
            <RunningClip vrm={vrm} active={active} />
          </Suspense>
        ) : (
          <RunningClip vrm={vrm} active={active} />
        )}
      </group>
    </group>
  );
}

export default memo(ShaderRunner);
