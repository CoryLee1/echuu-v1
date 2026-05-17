'use client';

import React, { useEffect, useRef, useState, Suspense, memo, useLayoutEffect, useMemo } from 'react';
import { Grid, Environment, useFBX, useTexture, Cloud, Clouds, Sparkles, Trail, TransformControls } from '@react-three/drei';
import { useThree, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { SceneFbxWithGizmo } from './SceneFbxWithGizmo';
import { PRELOAD_ANIMATION_URLS, DEFAULT_IDLE_URL, DEFAULT_PREVIEW_MODEL_URL } from '@/config/vtuber-animations';
import { EffectComposer, BrightnessContrast, HueSaturation, ChromaticAberration, Autofocus } from '@react-three/postprocessing';
import { CameraController } from '@/components/three/CameraController';
import { VRMAvatar } from '@/components/three/VRMAvatar';
/** Shared zero Vector2 for disabled ChromaticAberration (avoid allocating per render) */
const _zeroVec2 = new THREE.Vector2(0, 0);

/** 预加载单个 FBX，填满 useLoader 缓存，切换动画时无需再等 */
const PreloadFbx = memo(({ url }: { url: string }) => {
  useFBX(url);
  return null;
});
PreloadFbx.displayName = 'PreloadFbx';
import { useSceneStore } from '@/hooks/use-scene-store';
import { useRenderingConfigStore } from '@/stores/use-rendering-config-store';
import { useEchuuConfigStore } from '@/stores/use-echuu-config-store';
import { usePerformance } from '@/hooks/use-performance';
import { TheatreCamera, TheatreSequenceController } from './TheatreCamera';

// ─── Hand Trail Effect (drei Trail) ─────────────────────────────────────────
// A small invisible mesh tracked to each wrist bone, wrapped in drei <Trail>.
// Trail draws a ribbon of geometry along the path the mesh has traveled.
const _tmpHandVec = new THREE.Vector3();

/** Moves an invisible mesh to follow a VRM bone every frame, then Trail does the rest. */
function HandBoneMesh({
  vrm,
  side,
  color,
}: {
  vrm: any;
  side: 'leftHand' | 'rightHand';
  color: string;
}) {
  const meshRef = useRef<THREE.Mesh>(null);
  useFrame(() => {
    if (!vrm?.humanoid || !meshRef.current) return;
    const bone =
      vrm.humanoid.humanBones?.[side]?.node ??
      (typeof vrm.humanoid.getNormalizedBoneNode === 'function'
        ? vrm.humanoid.getNormalizedBoneNode(side)
        : null);
    if (!bone) return;
    bone.getWorldPosition(_tmpHandVec);
    meshRef.current.position.copy(_tmpHandVec);
  });

  return (
    <Trail
      width={0.06}
      length={12}
      color={color}
      attenuation={(t) => t * t}
    >
      <mesh ref={meshRef} visible={false}>
        <sphereGeometry args={[0.01, 4, 4]} />
        <meshBasicMaterial />
      </mesh>
    </Trail>
  );
}

const HandTrailEffect = memo(({ vrm }: { vrm: any }) => (
  <>
    <HandBoneMesh vrm={vrm} side="leftHand" color="#7dd3fc" />
    <HandBoneMesh vrm={vrm} side="rightHand" color="#c4b5fd" />
  </>
));
HandTrailEffect.displayName = 'HandTrailEffect';

// 加载占位：单朵 drei 粒子云（替代原蓝色球）
const LoadingIndicator = memo(() => (
  <group position={[0, 1, 0]}>
    <Clouds limit={80} material={THREE.MeshBasicMaterial}>
      <Cloud
        segments={24}
        bounds={[0.5, 0.25, 0.25]}
        volume={2}
        color="#e0f2fe"
        opacity={0.9}
        speed={0.3}
        growth={2}
      />
    </Clouds>
  </group>
));

/** 默认环境/背景图（支持 .hdr 或 .png/.jpg 等距柱状图） */
const DEFAULT_ENV_BACKGROUND_URL = '/images/sky (3).png';

/** 根据 URL 扩展名判断是否用 HDR 专用 loader（.hdr / .exr），其余用普通贴图 */
function isHdrEnvUrl(url: string): boolean {
  const u = url.toLowerCase();
  return u.endsWith('.hdr') || u.endsWith('.exr');
}

/** PNG/JPG 等距柱状图做 360° 背景：设置 mapping 后 Three 会按球面采样 */
const EnvBackgroundFromTexture = memo(({ url, intensity = 1, rotationDeg = 0 }: { url: string; intensity?: number; rotationDeg?: number }) => {
  const { scene } = useThree();
  const texture = useTexture(url);
  useLayoutEffect(() => {
    texture.mapping = THREE.EquirectangularReflectionMapping;
    const prevBg = scene.background;
    const prevIntensity = (scene as any).backgroundIntensity;
    const prevRotation = (scene as any).backgroundRotation;
    scene.background = texture;
    if (typeof (scene as any).backgroundIntensity !== 'undefined') (scene as any).backgroundIntensity = intensity;
    if (typeof (scene as any).backgroundRotation !== 'undefined') {
      (scene as any).backgroundRotation = new THREE.Euler(0, (rotationDeg * Math.PI) / 180, 0, 'XYZ');
    }
    return () => {
      scene.background = prevBg;
      if (typeof prevIntensity !== 'undefined') (scene as any).backgroundIntensity = prevIntensity;
      if (typeof prevRotation !== 'undefined') (scene as any).backgroundRotation = prevRotation;
      texture.dispose();
    };
  }, [scene, texture, intensity, rotationDeg]);
  return null;
});
EnvBackgroundFromTexture.displayName = 'EnvBackgroundFromTexture';

// PERF: 网格地板组件
const GridFloor = memo(() => (
  <>
    {/* 透明地面 - 用于接收影子 */}
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
      <planeGeometry args={[50, 50]} />
      <meshBasicMaterial transparent opacity={0} />
    </mesh>
    
    {/* 网格地板 */}
    <Grid
      args={[20, 20]}
      cellSize={1}
      cellThickness={0.5}
      cellColor="#ffffff"
      sectionSize={5}
      sectionThickness={1}
      sectionColor="#ffffff"
      fadeDistance={25}
      fadeStrength={1}
      followCamera={false}
      infiniteGrid={true}
      opacity={0.3}
      transparent={true}
    />
  </>
));

// ─── 主场景光源（只照到角色/地板，不照天空）────────────────────────────────────────
// 天空是 scene.background 贴图，不参与光照计算；天空发灰/饱和度低来自色调映射，见下。
//
// 1. 主方向光：右前上方 [5,5,5]，投阴影（512 阴影贴图）
// 2. 补光：左后 [-5,3,-5]，不投阴影
// 3. 顶光：[0,10,0]，不投阴影
// 4. 环境光：无方向（略提亮人物）
const Lighting = memo(({ shadowMapSize = 512 }: { shadowMapSize?: number }) => (
  <>
    <directionalLight
      intensity={1.5}
      position={[5, 5, 5]}
      castShadow
      shadow-mapSize-width={shadowMapSize}
      shadow-mapSize-height={shadowMapSize}
      shadow-camera-far={30}
      shadow-camera-left={-8}
      shadow-camera-right={8}
      shadow-camera-top={8}
      shadow-camera-bottom={-8}
      shadow-color="#ffffff"
    />
    <directionalLight intensity={0.75} position={[-5, 3, -5]} castShadow={false} />
    <directionalLight intensity={0.5} position={[0, 10, 0]} castShadow={false} />
    <ambientLight intensity={0.52} />
  </>
));

// 简单的错误边界组件
class ModelErrorBoundary extends React.Component<
  { children: React.ReactNode; onError?: (error: any) => void },
  { hasError: boolean }
> {
  constructor(props: any) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: any, errorInfo: any) {
    console.error('VRM Avatar load failed:', error, errorInfo);
    this.props.onError?.(error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <group position={[0, 1, 0]}>
          <mesh>
            <boxGeometry args={[0.5, 0.5, 0.5]} />
            <meshBasicMaterial color="red" wireframe />
          </mesh>
        </group>
      );
    }
    return this.props.children;
  }
}

/**
 * PERF: 主场景组件
 * 
 * 包含：
 * - 相机控制器
 * - 光照系统
 * - 网格地板
 * - VRM 角色
 * 
 * 从 useSceneStore 读取配置和模型 URL
 */
export function MainScene() {
  const vrmRef = useRef<any>(null);
  const avatarGroupRef = useRef<THREE.Group | null>(null);
  const [avatarGroupMounted, setAvatarGroupMounted] = useState(false);
  // PERF: 使用 useRef 替代 useState，避免每帧触发重渲染
  const headPositionRef = useRef<[number, number, number]>([0, 1.2, 0]);
  const headPositionVec3Ref = useRef(new THREE.Vector3(0, 1.2, 0));
  // PERF: 获取性能设置
  const { settings: perfSettings } = usePerformance();
  
  // 从 store 读取状态和更新方法
  // Core scene state
  const {
    vrmModelUrl,
    preloadedPreviewModelUrl,
    animationUrl,
    nextAnimationUrl,
    cameraSettings,
    debugSettings,
    vrmModel,
    isOnboardingActive,
    setVrmRef,
    setAnimationManagerRef,
    setHandDetectionStateRef,
    updateDebugSettings,
  } = useSceneStore();

  // Echuu live state
  const echuuCue = useEchuuConfigStore((s) => s.echuuCue);
  const echuuAudioPlaying = useEchuuConfigStore((s) => s.echuuAudioPlaying);

  // Rendering config
  const {
    hdrUrl,
    envBackgroundIntensity,
    envBackgroundRotation,
    composerResolutionScale,
    postProcessingEnabled,
    chromaticEnabled,
    chromaticOffset,
    brightness,
    contrast,
    saturation,
    hue,
    handTrailEnabled,
    theatreCameraActive,
    avatarPositionY,
    setAvatarPositionY,
    avatarGizmoEnabled,
    setAvatarGizmoEnabled,
    depthOfFieldEnabled,
    depthOfFieldBokehScale,
  } = useRenderingConfigStore();

  const chromaticOffsetVec = useMemo(
    () => new THREE.Vector2(chromaticOffset, chromaticOffset * 0.1),
    [chromaticOffset]
  );
  
  // PERF: 更新头部位置（用于 Autofocus）- 使用 ref 避免重渲染
  useFrame(() => {
    // 从 store 获取 VRM 模型或从 ref 获取
    const vrm = vrmModel || vrmRef.current?.userData?.vrm;
    if (vrm?.humanoid) {
      // ✅ 修复：getBoneNode() 已被弃用，优先使用 humanBones[].node，降级使用 getNormalizedBoneNode()
      let headBone: any = null;
      if (vrm.humanoid.humanBones?.['head']?.node) {
        headBone = vrm.humanoid.humanBones['head'].node;
      } else if (typeof vrm.humanoid.getNormalizedBoneNode === 'function') {
        headBone = vrm.humanoid.getNormalizedBoneNode('head');
      }

      if (headBone) {
        headBone.getWorldPosition(headPositionVec3Ref.current);
        // PERF: 直接更新 ref，不触发重渲染
        headPositionRef.current[0] = headPositionVec3Ref.current.x;
        headPositionRef.current[1] = headPositionVec3Ref.current.y;
        headPositionRef.current[2] = headPositionVec3Ref.current.z;
      } else if (vrm.scene) {
        // 降级方案：使用场景位置
        vrm.scene.getWorldPosition(headPositionVec3Ref.current);
        headPositionVec3Ref.current.y = 1.2;
        headPositionRef.current[0] = headPositionVec3Ref.current.x;
        headPositionRef.current[1] = headPositionVec3Ref.current.y;
        headPositionRef.current[2] = headPositionVec3Ref.current.z;
      }
    }
  });

  // 传递引用给 store
  useEffect(() => {
    setVrmRef(vrmRef);
    return () => {
      setVrmRef(null);
    };
  }, [setVrmRef]);

  // 开启 Gizmo 时用 store 的 Y 初始化角色组位置（含从持久化恢复时）
  useEffect(() => {
    if (avatarGizmoEnabled && avatarGroupRef.current) {
      avatarGroupRef.current.position.set(0, avatarPositionY, 0);
    }
  }, [avatarGizmoEnabled, avatarGroupMounted, avatarPositionY]);

  // Gizmo 拖拽时把角色组 Y 同步回 store
  useFrame(() => {
    if (avatarGizmoEnabled && avatarGroupRef.current) {
      const y = avatarGroupRef.current.position.y;
      if (Math.abs(y - avatarPositionY) > 1e-5) {
        setAvatarPositionY(y);
      }
    }
  });

  // 默认模型 URL
  const defaultModelUrl = DEFAULT_PREVIEW_MODEL_URL;
  const defaultAnimationUrl = DEFAULT_IDLE_URL;

  const resolvedModelUrl =
    (vrmModelUrl && (!vrmModelUrl.startsWith('blob:') || vrmModelUrl === preloadedPreviewModelUrl))
      ? vrmModelUrl
      : (preloadedPreviewModelUrl || defaultModelUrl);

  const envUrl = hdrUrl || DEFAULT_ENV_BACKGROUND_URL;
  const useHdrEnv = isHdrEnvUrl(envUrl);

  return (
    <>
      {/* PERF: 环境/背景 - 支持 HDR(.hdr/.exr) 或 PNG/JPG 等距柱状图，默认 sky (3).png */}
      {useHdrEnv ? (
        <Environment
          files={envUrl}
          background
          backgroundIntensity={envBackgroundIntensity}
          backgroundRotation={[0, (envBackgroundRotation * Math.PI) / 180, 0]}
          resolution={perfSettings.hdrResolution}
        />
      ) : (
        <Suspense fallback={null}>
          <EnvBackgroundFromTexture url={envUrl} intensity={envBackgroundIntensity} rotationDeg={envBackgroundRotation} />
        </Suspense>
      )}

      {/* 相机控制器：Theatre 激活时由 TheatreCamera 接管，否则用 OrbitControls */}
      {!theatreCameraActive && (
        <CameraController
          vrmRef={vrmRef}
          enableAutoTrack={cameraSettings.enableAutoTrack}
          enableUserControl={cameraSettings.enableUserControl}
          showHint={cameraSettings.showHint}
          useGameStyle={cameraSettings.useGameStyle}
          cameraSettings={cameraSettings}
        />
      )}
      {/* Theatre.js 相机（序列播放时 makeDefault=true 接管相机） */}
      <TheatreCamera />
      <TheatreSequenceController />

      {/* 优化的光照系统 — shadow map 尺寸由性能设置控制 */}
      <Lighting shadowMapSize={perfSettings.shadowMapSize} />

      {/* 网格地板 */}
      <GridFloor />

      {/* 场景 FBX 道具（可选，带 Gizmo 控制） */}
      <SceneFbxWithGizmo />

      {/* 预加载状态机用到的动画，切换时直接走缓存，减少消失/卡顿 */}
      <Suspense fallback={null}>
        {PRELOAD_ANIMATION_URLS.map((url) => (
          <PreloadFbx key={url} url={url} />
        ))}
      </Suspense>

      {/* VRM 角色：引导页显示时暂停渲染，避免两个 Canvas 争用同一 Three.js 对象；支持角色高度与 Gizmo 拖拽 */}
      {!isOnboardingActive && (
        <>
          <group
            ref={(el) => {
              (avatarGroupRef as React.MutableRefObject<THREE.Group | null>).current = el;
              if (el) setAvatarGroupMounted(true);
            }}
            position={avatarGizmoEnabled ? undefined : [0, avatarPositionY, 0]}
          >
            <ModelErrorBoundary onError={(e) => console.error(e)}>
              <Suspense fallback={<LoadingIndicator />}>
                <VRMAvatar
                ref={vrmRef}
                modelUrl={resolvedModelUrl}
                animationUrl={animationUrl || defaultAnimationUrl}
                nextAnimationUrl={nextAnimationUrl}
                scale={1}
                position={[0, 0, 0]}
                showBones={debugSettings.showBones}
                showDebug={debugSettings.showDebug}
                testSettings={debugSettings}
                showArmAxes={debugSettings.showArmAxes}
                axisSettings={debugSettings.axisSettings || {}}
                debugAxisConfig={debugSettings.debugAxisConfig}
                handDebugAxisConfig={debugSettings.handDebugAxisConfig}
                onAxisChange={(config) => {
                  updateDebugSettings({
                    debugAxisConfig: config,
                  });
                }}
                onHandAxisChange={(config) => {
                  updateDebugSettings({
                    handDebugAxisConfig: config,
                  });
                }}
                onRiggedPoseUpdate={(pose: any) => {
                  // 可以在这里处理 riggedPose 更新
                }}
                onRiggedHandUpdate={(leftHand: any, rightHand: any) => {
                  // 可以在这里处理 riggedHand 更新
                }}
                onAnimationManagerRef={setAnimationManagerRef}
                onHandDetectionStateRef={setHandDetectionStateRef}
                onMocapStatusUpdate={(status: any) => {
                  // 可以在这里处理 mocap 状态更新
                }}
                echuuCue={echuuCue}
                echuuAudioPlaying={echuuAudioPlaying}
              />
            </Suspense>
          </ModelErrorBoundary>
          {/* 手部轨迹：只在 VRM 已加载且特效开关打开时追踪骨骼 */}
          {handTrailEnabled && (() => {
            const vrm = vrmModel || vrmRef.current?.userData?.vrm;
            return vrm ? <HandTrailEffect vrm={vrm} /> : null;
          })()}
        </group>
          {avatarGizmoEnabled && avatarGroupMounted && avatarGroupRef.current && (
            <TransformControls mode="translate" object={avatarGroupRef.current} />
          )}
        </>
      )}

      {/* 后期处理与特效 — 受性能设置 + 用户总开关双重门控 */}
      {perfSettings.postProcessing && postProcessingEnabled && (
        <Sparkles count={30} scale={5} size={2} speed={0.4} opacity={0.5} />
      )}

      {perfSettings.postProcessing && postProcessingEnabled && (
        <EffectComposer
          enableNormalPass={false}
          depthBuffer={true}
          resolutionScale={composerResolutionScale}
        >
          {/* 始终 depthBuffer 避免关 DoF 时角色透明；DoF 关时 bokehScale=0。下面所有 effect 常挂载，用 0 禁用。 */}
          {/* Always render all effects — use intensity/opacity 0 to disable.
              Conditional {flag && <Effect>} returns false/null which crashes
              EffectComposer's addPass (reads .alpha on null). */}
          <ChromaticAberration offset={chromaticEnabled ? chromaticOffsetVec : _zeroVec2} radialModulation={false} modulationOffset={0} />
          <Autofocus
            target={headPositionVec3Ref.current}
            bokehScale={depthOfFieldEnabled ? depthOfFieldBokehScale : 0}
          />
          <BrightnessContrast
            brightness={brightness}
            contrast={contrast}
          />
          <HueSaturation hue={hue} saturation={saturation} />
        </EffectComposer>
      )}
    </>
  );
}

