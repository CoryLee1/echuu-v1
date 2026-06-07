import { Canvas, useThree } from '@react-three/fiber';
import { OrbitControls, Stats } from '@react-three/drei';
import { Select, Selection } from '@react-three/postprocessing';
import { type CameraAction } from 'dollycurve';
import { type MutableRefObject, Suspense, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { DollyCameraRig, getOrbitLookTarget, getOrbitRadius } from './DollyCameraRig';
import type { CameraKeySnapshot } from './cameraKeyframes';
import { SceneCompositor } from './SceneCompositor';
import { SceneEffects } from './SceneEffects';
import { SceneLighting } from './SceneLighting';
import { ViewportGrid } from './ViewportGrid';
import { VrmActor, type GizmoMode, type TransformChange } from './VrmActor';
import { LoadingSkeleton } from '../ui/loading-skeleton';
import type {
  AnimationItem,
  CameraPreset,
  RenderSettings,
  RetargetReport,
  SceneAsset,
  VrmBounds,
  VrmModelInfo,
} from '../domain/types';
import type { VRM } from '@pixiv/three-vrm';

function ViewportOrbitControls({
  bounds,
  settings,
}: {
  bounds: VrmBounds | null;
  settings: RenderSettings;
}) {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera } = useThree();
  const lookTarget = getOrbitLookTarget(bounds, settings);
  const orbitRadius = getOrbitRadius(bounds, settings);

  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;
    controls.target.set(lookTarget[0], lookTarget[1], lookTarget[2]);
    const offset = new THREE.Vector3().copy(camera.position).sub(controls.target);
    if (offset.lengthSq() < 1e-4) {
      offset.set(0, orbitRadius * 0.15, orbitRadius);
    } else {
      offset.setLength(orbitRadius);
    }
    camera.position.copy(controls.target).add(offset);
    controls.update();
  }, [
    camera,
    lookTarget[0],
    lookTarget[1],
    lookTarget[2],
    orbitRadius,
    bounds,
    settings.viewAnchorY,
    settings.viewDistance,
    settings.modelX,
    settings.modelY,
    settings.modelZ,
    settings.modelScale,
  ]);

  return <OrbitControls ref={controlsRef} target={lookTarget} enableDamping dampingFactor={0.08} />;
}

function ViewportScene({
  modelUrl,
  animation,
  playing,
  timeScale,
  loop,
  animationTimeSeconds,
  settings,
  cameraAction,
  cameraPreset,
  dollyEnabled,
  dollyTime,
  restartSignal,
  bounds,
  hdrUrl,
  sceneAsset,
  lutTexture,
  curveLutTexture,
  gizmoMode,
  onVrmLoaded,
  onModelInfo,
  onBounds,
  onReport,
  onSelectActor,
  onTransformChange,
  onTransformEnd,
  blendshapeValues,
  onCameraSnapshot,
}: {
  modelUrl: string;
  animation: AnimationItem | null;
  playing: boolean;
  timeScale: number;
  loop: boolean;
  animationTimeSeconds?: number | null;
  settings: RenderSettings;
  cameraAction: CameraAction;
  cameraPreset: CameraPreset;
  dollyEnabled: boolean;
  dollyTime: number;
  restartSignal: number;
  bounds: VrmBounds | null;
  hdrUrl: string;
  sceneAsset?: SceneAsset | null;
  lutTexture?: THREE.Data3DTexture | null;
  curveLutTexture?: THREE.Data3DTexture | null;
  gizmoMode?: GizmoMode;
  onVrmLoaded: (vrm: VRM | null) => void;
  onModelInfo: (info: VrmModelInfo | null) => void;
  onBounds: (bounds: VrmBounds | null) => void;
  onReport: (report: RetargetReport) => void;
  onSelectActor?: () => void;
  onTransformChange?: (patch: TransformChange) => void;
  onTransformEnd?: () => void;
  blendshapeValues?: Record<string, number>;
  onCameraSnapshot?: (snapshot: CameraKeySnapshot) => void;
}) {
  const { gl } = useThree();

  useEffect(() => {
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = settings.exposure;
    gl.setClearAlpha(settings.transparentBackground ? 0 : 1);
  }, [gl, settings.exposure, settings.transparentBackground]);

  return (
    <>
      <SceneLighting hdrUrl={hdrUrl} settings={settings} sceneAsset={sceneAsset} />
      <ViewportGrid visible={settings.showGrid} />
      <DollyCameraRig
        action={cameraAction}
        enabled={dollyEnabled}
        preset={cameraPreset}
        timeSeconds={dollyTime}
        bounds={bounds}
        settings={settings}
        onCameraSnapshot={onCameraSnapshot}
      />
      <Selection enabled={settings.avatarEffectMode === 'outline'}>
        <Suspense fallback={null}>
          <Select enabled={settings.avatarEffectMode === 'outline'}>
            <VrmActor
              key={modelUrl}
              modelUrl={modelUrl}
              animation={animation}
              playing={playing}
              timeScale={timeScale}
              loop={loop}
              animationTimeSeconds={animationTimeSeconds}
              settings={settings}
              restartSignal={restartSignal}
              gizmoMode={gizmoMode}
              onVrmLoaded={onVrmLoaded}
              onModelInfo={onModelInfo}
              onBounds={onBounds}
              onReport={onReport}
              onSelect={onSelectActor}
              onTransformChange={onTransformChange}
              onTransformEnd={onTransformEnd}
              blendshapeValues={blendshapeValues}
            />
          </Select>
        </Suspense>
        <SceneCompositor primaryAvatarLayerId="layer-avatar-cory" />
        <SceneEffects settings={settings} lutTexture={lutTexture} curveLutTexture={curveLutTexture} />
      </Selection>
      {!dollyEnabled && (cameraPreset === 'free' || cameraPreset === 'dollycurve') ? (
        <ViewportOrbitControls bounds={bounds} settings={settings} />
      ) : null}
      {settings.showStats ? <Stats /> : null}
    </>
  );
}

export function ViewportCanvas({
  canvasRef,
  modelUrl,
  animation,
  playing,
  timeScale,
  loop,
  animationTimeSeconds,
  settings,
  cameraAction,
  cameraPreset,
  dollyEnabled,
  dollyTime,
  restartSignal,
  bounds,
  hdrUrl,
  sceneAsset,
  lutTexture,
  curveLutTexture,
  overlayTitle,
  overlaySubtitle,
  gizmoMode,
  onVrmLoaded,
  onModelInfo,
  onBounds,
  onReport,
  onSelectActor,
  onTransformChange,
  onTransformEnd,
  blendshapeValues,
  onCameraSnapshot,
}: {
  canvasRef: MutableRefObject<HTMLCanvasElement | null>;
  modelUrl: string;
  animation: AnimationItem | null;
  playing: boolean;
  timeScale: number;
  loop: boolean;
  animationTimeSeconds?: number | null;
  settings: RenderSettings;
  cameraAction: CameraAction;
  cameraPreset: CameraPreset;
  dollyEnabled: boolean;
  dollyTime: number;
  restartSignal: number;
  bounds: VrmBounds | null;
  hdrUrl: string;
  sceneAsset?: SceneAsset | null;
  lutTexture?: THREE.Data3DTexture | null;
  curveLutTexture?: THREE.Data3DTexture | null;
  overlayTitle: string;
  overlaySubtitle: string;
  gizmoMode?: GizmoMode;
  onVrmLoaded: (vrm: VRM | null) => void;
  onModelInfo: (info: VrmModelInfo | null) => void;
  onBounds: (bounds: VrmBounds | null) => void;
  onReport: (report: RetargetReport) => void;
  onSelectActor?: () => void;
  onTransformChange?: (patch: TransformChange) => void;
  onTransformEnd?: () => void;
  blendshapeValues?: Record<string, number>;
  onCameraSnapshot?: (snapshot: CameraKeySnapshot) => void;
}) {
  const [firstReady, setFirstReady] = useState(false);

  return (
    <div className={`vrm-stage-wrap${settings.transparentBackground ? ' vrm-stage-wrap--transparent' : ''}`}>
      <Canvas
        className="vrm-room-canvas"
        camera={{ position: [0, 1.5, 3.2], fov: 28, near: 0.01, far: 100 }}
        dpr={[1, 2]}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: true }}
        onCreated={({ gl }) => {
          canvasRef.current = gl.domElement;
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = settings.exposure;
          gl.setClearAlpha(settings.transparentBackground ? 0 : 1);
        }}
      >
        <ViewportScene
          modelUrl={modelUrl}
          animation={animation}
          playing={playing}
          timeScale={timeScale}
          loop={loop}
          animationTimeSeconds={animationTimeSeconds}
          settings={settings}
          cameraAction={cameraAction}
          cameraPreset={cameraPreset}
          dollyEnabled={dollyEnabled}
          dollyTime={dollyTime}
          restartSignal={restartSignal}
          bounds={bounds}
          hdrUrl={hdrUrl}
          sceneAsset={sceneAsset}
          lutTexture={lutTexture}
          curveLutTexture={curveLutTexture}
          gizmoMode={gizmoMode}
          onVrmLoaded={onVrmLoaded}
          onModelInfo={(info) => {
            if (info) setFirstReady(true);
            onModelInfo(info);
          }}
          onBounds={onBounds}
          onReport={onReport}
          onSelectActor={onSelectActor}
          onTransformChange={onTransformChange}
          onTransformEnd={onTransformEnd}
          blendshapeValues={blendshapeValues}
          onCameraSnapshot={onCameraSnapshot}
        />
      </Canvas>
      {!firstReady ? (
        <div className="pointer-events-none absolute left-4 top-4 w-44 rounded-md border border-[var(--lab-border)] bg-[rgba(10,14,20,0.72)] p-3 backdrop-blur">
          <LoadingSkeleton className="mb-2 h-3 w-24" />
          <LoadingSkeleton className="h-8 w-full" />
        </div>
      ) : null}
      <div className="vrm-stage-overlay">
        <strong>{overlayTitle}</strong>
        <span>{overlaySubtitle}</span>
      </div>
    </div>
  );
}
