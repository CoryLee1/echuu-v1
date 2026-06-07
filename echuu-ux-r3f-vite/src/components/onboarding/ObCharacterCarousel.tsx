import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber';
import { Preload } from '@react-three/drei';
import { VRMLoaderPlugin, VRMUtils, VRMHumanBoneName, type VRM } from '@pixiv/three-vrm';
import { Suspense, memo, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useAnimate, useReducedMotion } from 'motion/react';
import * as THREE from 'three';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { obCarouselSwitchTransition } from './obCharacterMotion';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { remapAnimationToVrm } from '../../lib/vrmRetarget';
import { computeAvatarNormalization } from '../lab/viewport/avatarNormalization';
import { applyLayerEffect, isMesh, restoreOriginalMaterials } from '../lab/viewport/layerEffectMaterial';
import type { OnboardingCharacter } from '../../data/onboarding';

const CAROUSEL_OFFSETS = [-2, -1, 0, 1, 2] as const;
const CAROUSEL_BODY_HEIGHT = 1.72;
/** 5 槽水平间距；须与 frameCarouselCamera 的 halfSpan 一致。 */
const CAROUSEL_SLOT_SPACING = 1.28;
/** 整体上移，角色站在 cyan 圆环上方。 */
const CAROUSEL_STAGE_LIFT = 0.62;
/** 中心选中角色额外上移，避免脚底被裁切。 */
const CENTER_SLOT_LIFT = 0.18;
/** 中心高亮 vs 两侧（对齐 Figma 比例）。 */
const CENTER_SLOT_SCALE = 1.74;
const WING_NEAR_SCALE = 0.84;
const WING_FAR_SCALE = 0.7;
/** 两侧静止角色剪影。 */
const WING_SILHOUETTE_COLOR = '#98A0A6';
/** 中心选中角色背后剪影。 */
const CENTER_BACKDROP_SILHOUETTE_COLOR = '#ffffff';
/** 中心选中角色：背后剪影 — 仅 XY 放大 + Z 后移，避免朝向镜头挤出。 */
const CENTER_BACKDROP_X = -0.04;
const CENTER_BACKDROP_Y = 0.05;
const CENTER_BACKDROP_Z = -0.32;
const CENTER_BACKDROP_SCALE_XY = 1.08;

function configureCenterBackdrop(root: THREE.Object3D) {
  root.traverse((child) => {
    if (!isMesh(child)) return;
    child.renderOrder = 0;
    const materials = Array.isArray(child.material) ? child.material : [child.material];
    for (const material of materials) {
      if (!(material instanceof THREE.MeshBasicMaterial)) continue;
      material.depthWrite = false;
      material.depthTest = true;
      material.side = THREE.FrontSide;
    }
  });
}

function configureForegroundCharacter(root: THREE.Object3D) {
  root.traverse((child) => {
    if (!isMesh(child)) return;
    child.renderOrder = 1;
  });
}

/** 剪影 clone 与主场景共用 retarget clip 路径，需每帧复制 SkinnedMesh 骨骼姿态。 */
function syncSkinnedPose(source: THREE.Object3D, target: THREE.Object3D) {
  const sourceMeshes = new Map<string, THREE.SkinnedMesh>();

  source.traverse((child) => {
    const mesh = child as THREE.SkinnedMesh;
    if (mesh.isSkinnedMesh) sourceMeshes.set(mesh.name, mesh);
  });

  target.traverse((child) => {
    const mesh = child as THREE.SkinnedMesh;
    if (!mesh.isSkinnedMesh) return;

    const sourceMesh = sourceMeshes.get(mesh.name);
    if (!sourceMesh?.skeleton || !mesh.skeleton) return;

    const srcBones = sourceMesh.skeleton.bones;
    const dstBones = mesh.skeleton.bones;
    const boneCount = Math.min(srcBones.length, dstBones.length);

    for (let i = 0; i < boneCount; i++) {
      dstBones[i].quaternion.copy(srcBones[i].quaternion);
      dstBones[i].position.copy(srcBones[i].position);
      dstBones[i].scale.copy(srcBones[i].scale);
      dstBones[i].updateMatrix();
    }

    mesh.skeleton.update();
  });

  target.updateMatrixWorld(true);
}
/** 相机 Y 下移 → 画面里角色整体上移；大幅位移优先用 CSS 上移 canvas。 */
const CAMERA_Y_DROP = 0.9;
const CAMERA_LOOK_AT_RATIO = 0.5;

function initCarouselVrm(vrm: VRM) {
  if (vrm.scene.userData.__obCarouselInit) return;
  VRMUtils.removeUnnecessaryVertices(vrm.scene);
  VRMUtils.removeUnnecessaryJoints(vrm.scene);
  computeAvatarNormalization(vrm);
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
  vrm.scene.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh) mesh.frustumCulled = false;
  });
  vrm.update(0);
  vrm.scene.userData.__obCarouselInit = true;
}

function slotLayout(offset: number) {
  const depth = Math.abs(offset);
  return {
    x: offset * CAROUSEL_SLOT_SPACING,
    z: -depth * 0.16,
    scale: offset === 0 ? CENTER_SLOT_SCALE : depth === 1 ? WING_NEAR_SCALE : WING_FAR_SCALE,
    y: offset === 0 ? CENTER_SLOT_LIFT : 0,
  };
}

/** rotateVRM0 后面向 +Z；相机 +Z 侧为正面。同时保证 5 槽都在水平/垂直视锥内。 */
function frameCarouselCamera(camera: THREE.PerspectiveCamera, aspect: number) {
  camera.fov = 46;
  const focusY = CAROUSEL_BODY_HEIGHT * 0.5 + CAROUSEL_STAGE_LIFT;
  const visibleHeight = CAROUSEL_BODY_HEIGHT * CENTER_SLOT_SCALE * 1.38;
  const fovRad = (camera.fov * Math.PI) / 180;
  const verticalDistance = visibleHeight / 2 / Math.tan(fovRad / 2);

  const halfSpan = 2 * CAROUSEL_SLOT_SPACING + WING_FAR_SCALE * 0.38;
  const horizontalFov = 2 * Math.atan(Math.tan(fovRad / 2) * Math.max(aspect, 0.85));
  const horizontalDistance = halfSpan / Math.tan(horizontalFov / 2);

  const distance = Math.max(verticalDistance, horizontalDistance) * 0.96;

  camera.position.set(0, focusY - CAMERA_Y_DROP, distance);
  camera.lookAt(0, focusY * CAMERA_LOOK_AT_RATIO, 0);
  camera.updateProjectionMatrix();
}

function NormalizedVrmRoot({
  vrm,
  silhouetteScene,
}: {
  vrm: VRM;
  silhouetteScene?: THREE.Object3D | null;
}) {
  const [offset, setOffset] = useState<[number, number, number]>([0, 0, 0]);

  useLayoutEffect(() => {
    initCarouselVrm(vrm);
    setOffset(computeAvatarNormalization(vrm).offset);
  }, [vrm]);

  return (
    <group position={offset}>
      {silhouetteScene ? (
        <group position={[CENTER_BACKDROP_X, CENTER_BACKDROP_Y, CENTER_BACKDROP_Z]}>
          <group scale={[CENTER_BACKDROP_SCALE_XY, CENTER_BACKDROP_SCALE_XY, 1]}>
            <primitive object={silhouetteScene} />
          </group>
        </group>
      ) : null}
      <primitive object={vrm.scene} />
    </group>
  );
}

function CarouselVrmSlot({
  vrmUrl,
  animationUrl,
  previewTime,
  active,
}: {
  vrmUrl: string;
  animationUrl: string;
  previewTime: number;
  active: boolean;
}) {
  const gltf = useLoader(GLTFLoader, vrmUrl, (loader) => {
    loader.register((parser) => new VRMLoaderPlugin(parser));
  });
  const fbx = useLoader(FBXLoader, animationUrl);
  const vrm = (gltf as { userData: { vrm: VRM } }).userData.vrm;
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const actionRef = useRef<THREE.AnimationAction | null>(null);
  const silhouetteSceneRef = useRef<THREE.Object3D | null>(null);
  const [silhouetteScene, setSilhouetteScene] = useState<THREE.Object3D | null>(null);

  useEffect(() => {
    if (!active) {
      setSilhouetteScene(null);
      return;
    }

    initCarouselVrm(vrm);
    const cloned = cloneSkeleton(vrm.scene);
    const dispose = applyLayerEffect(cloned, 'silhouette-white', CENTER_BACKDROP_SILHOUETTE_COLOR);
    configureCenterBackdrop(cloned);
    silhouetteSceneRef.current = cloned;
    setSilhouetteScene(cloned);

    return () => {
      dispose();
      silhouetteSceneRef.current = null;
      setSilhouetteScene(null);
    };
  }, [active, vrm]);

  useEffect(() => {
    initCarouselVrm(vrm);
    if (active) {
      restoreOriginalMaterials(vrm.scene);
      configureForegroundCharacter(vrm.scene);
      return;
    }
    return applyLayerEffect(vrm.scene, 'silhouette-black', WING_SILHOUETTE_COLOR);
  }, [active, vrm]);

  useEffect(() => {
    initCarouselVrm(vrm);
    mixerRef.current?.stopAllAction();
    mixerRef.current = new THREE.AnimationMixer(vrm.scene);

    const clip = remapAnimationToVrm(vrm, fbx);
    if (!clip) return;

    const action = mixerRef.current.clipAction(clip);
    action.loop = THREE.LoopRepeat;
    action.play();
    actionRef.current = action;

    if (active) {
      action.paused = false;
      action.time = 0;
    } else {
      action.paused = true;
      action.time = clip.duration * previewTime;
      mixerRef.current.update(0);
    }

    return () => {
      mixerRef.current?.stopAllAction();
      mixerRef.current = null;
      actionRef.current = null;
    };
  }, [active, fbx, previewTime, vrm]);

  useEffect(() => {
    const action = actionRef.current;
    const mixer = mixerRef.current;
    if (!action || !mixer) return;

    if (active) {
      action.paused = false;
    } else {
      action.paused = true;
      action.time = action.getClip().duration * previewTime;
      mixer.update(0);
    }
  }, [active, previewTime]);

  useFrame((_, delta) => {
    if (active) {
      mixerRef.current?.update(delta);
    }
    vrm.update(active ? delta : 0);

    const backdrop = silhouetteSceneRef.current;
    if (active && backdrop) {
      syncSkinnedPose(vrm.scene, backdrop);
    }
  });

  return <NormalizedVrmRoot vrm={vrm} silhouetteScene={silhouetteScene} />;
}

const CENTER_PULSE_MS = 360;
const CENTER_PULSE_OVERSHOOT = 1.042;

function CarouselSlotGroup({
  layout,
  isCenter,
  pulseKey,
  enablePulse,
  children,
}: {
  layout: ReturnType<typeof slotLayout>;
  isCenter: boolean;
  pulseKey: string;
  enablePulse: boolean;
  children: ReactNode;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const pulseStartRef = useRef(0);
  const targetScale = layout.scale;

  useLayoutEffect(() => {
    if (isCenter && enablePulse) {
      pulseStartRef.current = performance.now();
    }
  }, [enablePulse, isCenter, pulseKey]);

  useFrame(() => {
    const group = groupRef.current;
    if (!group) return;

    if (!isCenter || !enablePulse) {
      group.scale.setScalar(targetScale);
      return;
    }

    const elapsed = performance.now() - pulseStartRef.current;
    if (elapsed >= CENTER_PULSE_MS) {
      group.scale.setScalar(targetScale);
      return;
    }

    const t = elapsed / CENTER_PULSE_MS;
    const eased = 1 - (1 - t) ** 3;
    const startScale = targetScale * CENTER_PULSE_OVERSHOOT;
    group.scale.setScalar(startScale + (targetScale - startScale) * eased);
  });

  return (
    <group ref={groupRef} position={[layout.x, layout.y, layout.z]}>
      {children}
    </group>
  );
}

function CarouselScene({
  characters,
  selected,
  enableSlotPulse,
}: {
  characters: OnboardingCharacter[];
  selected: number;
  enableSlotPulse: boolean;
}) {
  const count = characters.length;
  const { camera, size } = useThree();
  const aspect = size.width / Math.max(size.height, 1);

  useEffect(() => {
    frameCarouselCamera(camera as THREE.PerspectiveCamera, aspect);
  }, [aspect, camera, selected]);

  return (
    <group position={[0, CAROUSEL_STAGE_LIFT, 0]}>
      <ambientLight intensity={1.3} />
      <directionalLight position={[0, 3.2, 4.5]} intensity={1.5} />
      <directionalLight position={[-2.4, 2.2, 3.2]} intensity={0.55} color="#cfe9ff" />
      <directionalLight position={[2.4, 2.2, 3.2]} intensity={0.35} color="#fff4e8" />

      {CAROUSEL_OFFSETS.map((offset) => {
        const index = (selected + offset + count) % count;
        const character = characters[index];
        const layout = slotLayout(offset);
        const isCenter = offset === 0;
        return (
          <CarouselSlotGroup
            key={`${offset}-${character.id}-${selected}`}
            layout={layout}
            isCenter={isCenter}
            pulseKey={`${character.id}-${selected}`}
            enablePulse={enableSlotPulse}
          >
            <CarouselVrmSlot
              vrmUrl={character.vrmUrl}
              animationUrl={character.animationUrl}
              previewTime={character.previewTime}
              active={isCenter}
            />
          </CarouselSlotGroup>
        );
      })}
    </group>
  );
}

type ObCharacterCarouselProps = {
  characters: OnboardingCharacter[];
  selected: number;
  onSelect: (index: number) => void;
};

/** 单 Canvas 渲染 5 个 VRM；正面全身，各绑不同动画，仅中心循环。 */
export const ObCharacterCarousel = memo(function ObCharacterCarousel({
  characters,
  selected,
  onSelect,
}: ObCharacterCarouselProps) {
  const count = characters.length;
  const reducedMotion = useReducedMotion();
  const [stageRef, animateStage] = useAnimate<HTMLDivElement>();
  const [ringRef, animateRing] = useAnimate<HTMLDivElement>();

  useEffect(() => {
    if (reducedMotion) return;
    if (stageRef.current) {
      void animateStage(stageRef.current, { opacity: [0.9, 1] }, obCarouselSwitchTransition);
    }
    if (ringRef.current) {
      void animateRing(ringRef.current, { opacity: [0.76, 1] }, obCarouselSwitchTransition);
    }
  }, [animateRing, animateStage, reducedMotion, selected]);

  return (
    <div className="ob-carousel-stage">
      <div className="ob-carousel-stage__content" ref={stageRef}>
      <Canvas
        className="ob-carousel-canvas"
        dpr={[1, 1.75]}
        gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
        camera={{ fov: 46, position: [0, 0.98, 5.6], near: 0.01, far: 100 }}
        onCreated={({ gl, camera, size }) => {
          gl.setClearColor(0x000000, 0);
          frameCarouselCamera(
            camera as THREE.PerspectiveCamera,
            size.width / Math.max(size.height, 1),
          );
        }}
      >
        <Suspense fallback={null}>
          <CarouselScene
            characters={characters}
            selected={selected}
            enableSlotPulse={!reducedMotion}
          />
        </Suspense>
        <Preload all />
      </Canvas>

      {CAROUSEL_OFFSETS.map((offset) => {
        const index = (selected + offset + count) % count;
        const character = characters[index];
        return (
          <button
            key={`hit-${offset}-${character.id}`}
            type="button"
            className={`ob-carousel-hit ob-carousel-hit--offset-${offset}`}
            onClick={() => onSelect(index)}
            aria-label={character.name}
            aria-current={offset === 0 ? 'true' : undefined}
          />
        );
      })}

      <div className="ob-carousel-ring-wrap" aria-hidden>
        <div className="ob-carousel-ring" ref={ringRef}>
          <svg className="ob-carousel-ring__svg" viewBox="0 0 300 50" preserveAspectRatio="none">
            <ellipse className="ob-carousel-ring__track" cx="150" cy="25" rx="138" ry="21" />
            <ellipse className="ob-carousel-ring__arc ob-carousel-ring__arc--a" cx="150" cy="25" rx="138" ry="21" />
            <ellipse className="ob-carousel-ring__arc ob-carousel-ring__arc--b" cx="150" cy="25" rx="138" ry="21" />
          </svg>
        </div>
      </div>
      </div>
    </div>
  );
});
