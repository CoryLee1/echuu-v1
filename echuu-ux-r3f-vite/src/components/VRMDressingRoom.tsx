import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber';
import { Environment, Grid, OrbitControls, Stats } from '@react-three/drei';
import {
  ASCII,
  BrightnessContrast,
  ColorDepth,
  DotScreen,
  EffectComposer,
  HueSaturation,
  Noise,
  Outline,
  Pixelation,
  Select,
  Selection,
} from '@react-three/postprocessing';
import { VRMLoaderPlugin, VRMUtils, type VRM } from '@pixiv/three-vrm';
import {
  CameraTrackBinding,
  GraphEditor,
  Timeline,
  HandleType,
  Interpolation,
  makeCameraAction,
  insertScalarKey,
  insertVec3Key,
  exportCameraActionToJson,
  importCameraActionFromJson,
  type CameraAction,
  type SharedXView,
} from 'dollycurve';
import { type ChangeEvent, type MutableRefObject, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { BlendFunction, KernelSize } from 'postprocessing';
import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { remapAnimationToVrm } from '../lib/vrmRetarget';
import { publicUrl } from '../lib/publicUrl';
import { LabShell } from './lab/shell/LabShell';
import { ChromeTopbar } from './lab/topbar/ChromeTopbar';
import { TimelineToolbar } from './lab/topbar/TimelineToolbar';
import { LibraryRail } from './lab/library/LibraryRail';
import { InspectorPanel2, type InspectorTabId } from './lab/inspector/InspectorPanel2';
import { useLibraryStore } from './lab/store/useLibraryStore';
import { useApplyLabTheme } from './lab/store/useThemeStore';
import { PlayerFrame } from './lab/viewport/PlayerFrame';
import { GizmoToolbar } from './lab/viewport/GizmoToolbar';
import { AudioEngine } from './lab/viewport/AudioEngine';
import { DollyCameraRig } from './lab/viewport/DollyCameraRig';
import { SceneEffects } from './lab/viewport/SceneEffects';
import { SceneLighting } from './lab/viewport/SceneLighting';
import { ViewportGrid } from './lab/viewport/ViewportGrid';
import { ViewportCanvas } from './lab/viewport/ViewportCanvas';
import { VrmActor } from './lab/viewport/VrmActor';
import './VRMDressingRoom.css';

type AnimationItem = {
  id: string;
  name: string;
  url: string;
};

type CharacterItem = {
  id: string;
  name: string;
  url: string;
};

type AudioItem = {
  id: string;
  name: string;
  url: string;
  durationSeconds?: number;
};

type TimelineTrack = 'avatar' | 'camera' | 'audio';

type TimelineClip = {
  id: string;
  track: TimelineTrack;
  label: string;
  startFrame: number;
  durationFrames: number;
  enabled: boolean;
  sourceCharacterId?: string;
  sourceAnimationId?: string;
  sourceAudioId?: string;
  cameraPreset?: CameraPreset;
  cameraMode?: 'preset' | 'dollycurve';
  offsetFrame?: number;
  speed?: number;
  blendIn?: number;
  blendOut?: number;
  volume?: number;
};

type RenderSettings = {
  envIntensity: number;
  ambient: number;
  key: number;
  rim: number;
  exposure: number;
  modelX: number;
  modelScale: number;
  modelY: number;
  modelZ: number;
  modelRotX: number;
  modelRotY: number;
  modelRotZ: number;
  showGrid: boolean;
  showStats: boolean;
  transparentBackground: boolean;
  viewAnchorY: number;
  viewDistance: number;
  avatarEffectMode: AvatarEffectMode;
  avatarEffectStrength: number;
  avatarEffectGranularity: number;
  avatarEffectColor: string;
};

type AvatarEffectMode = 'none' | 'outline' | 'poster' | 'bitmap' | 'ascii' | 'sprint';
type CameraPreset = 'free' | 'orbit' | 'front' | 'back' | 'left' | 'right' | 'top' | 'bottom' | 'dollycurve';
type DrivenCameraPreset = Exclude<CameraPreset, 'free' | 'dollycurve'>;
type InspectorTab = 'camera' | 'model' | 'render' | 'fx' | 'export' | 'retarget';
type TimelineTab = 'timeline' | 'curves';

type RetargetReport = {
  rawTracks: number;
  mappedTracks: number;
  duration: number;
  clipName: string;
  error?: string;
};

type VrmBounds = {
  center: [number, number, number];
  size: [number, number, number];
  min: [number, number, number];
  max: [number, number, number];
};

type VrmModelInfo = {
  version: string;
  normalizedFacing: string;
  position: [number, number, number];
  rotation: [number, number, number];
  scale: number;
};

type TransferJson = {
  kind?: string;
  assets?: {
    activeCharacterId?: string;
    characters?: CharacterItem[];
    animations?: AnimationItem[];
  };
  renderSettings?: Partial<RenderSettings>;
  playback?: {
    activeAnimationId?: string;
    loop?: boolean;
    timeScale?: number;
  };
  camera?: {
    preset?: CameraPreset;
    dollyEnabled?: boolean;
    currentFrame?: number;
    dollycurve?: unknown;
  };
  timeline?: {
    durationFrames?: number;
    clips?: TimelineClip[];
  };
  model?: {
    transform?: Partial<Pick<RenderSettings, 'modelX' | 'modelY' | 'modelZ' | 'modelRotX' | 'modelRotY' | 'modelRotZ' | 'modelScale'>>;
  };
};

const DEFAULT_VRM = publicUrl('assets/loading/corynorootbone.vrm');
const DEFAULT_FBX = publicUrl('assets/loading/Running.fbx');
const DEFAULT_HDR = publicUrl('assets/loading/HDR_IntoTheClouds__38_.HDR');

const defaultAnimations: AnimationItem[] = [
  { id: 'running', name: 'Running.fbx', url: DEFAULT_FBX },
];

const defaultCharacters: CharacterItem[] = [
  { id: 'cory', name: 'corynorootbone.vrm', url: DEFAULT_VRM },
];

const defaultTimelineClips: TimelineClip[] = [
  {
    id: 'avatar-running-intro',
    track: 'avatar',
    label: 'Running cycle',
    sourceCharacterId: 'cory',
    sourceAnimationId: 'running',
    startFrame: 1,
    durationFrames: 90,
    offsetFrame: 0,
    speed: 1,
    blendIn: 6,
    blendOut: 6,
    enabled: true,
  },
  {
    id: 'camera-dolly-intro',
    track: 'camera',
    label: 'Dolly reveal',
    cameraMode: 'dollycurve',
    cameraPreset: 'dollycurve',
    startFrame: 1,
    durationFrames: 120,
    blendIn: 8,
    blendOut: 8,
    enabled: true,
  },
];

const defaultRenderSettings: RenderSettings = {
  envIntensity: 1,
  ambient: 0.55,
  key: 1.7,
  rim: 1.15,
  exposure: 1,
  modelX: 0,
  modelScale: 1,
  modelY: 0.62,
  modelZ: 0,
  modelRotX: 0,
  modelRotY: 0,
  modelRotZ: 0,
  showGrid: true,
  showStats: false,
  transparentBackground: false,
  viewAnchorY: -0.32,
  viewDistance: 3.05,
  avatarEffectMode: 'none',
  avatarEffectStrength: 0.65,
  avatarEffectGranularity: 18,
  avatarEffectColor: '#3d0bc4',
};

function createDefaultCameraAction(): CameraAction {
  const action = makeCameraAction([], 30, {
    subjectTarget: [0, 1.25, 0],
    markers: [
      { frame: 1, name: 'Front' },
      { frame: 55, name: 'Push in' },
      { frame: 110, name: 'Orbit' },
    ],
  });
  const opts = { ipo: Interpolation.BEZIER, h1: HandleType.AUTO_CLAMPED, h2: HandleType.AUTO_CLAMPED };
  insertVec3Key(action, 'location', 1, [0, 1.45, 4.15], opts);
  insertVec3Key(action, 'rotation_euler', 1, [THREE.MathUtils.degToRad(-2), 0, 0], opts);
  insertScalarKey(action, 'lens', 1, 34, opts);

  insertVec3Key(action, 'location', 55, [0.62, 1.55, 3.05], opts);
  insertVec3Key(action, 'rotation_euler', 55, [THREE.MathUtils.degToRad(-4), THREE.MathUtils.degToRad(8), 0], opts);
  insertScalarKey(action, 'lens', 55, 42, opts);

  insertVec3Key(action, 'location', 110, [-1.12, 1.72, 3.45], opts);
  insertVec3Key(action, 'rotation_euler', 110, [THREE.MathUtils.degToRad(-5), THREE.MathUtils.degToRad(-14), 0], opts);
  insertScalarKey(action, 'lens', 110, 38, opts);
  return action;
}

function fileToObjectUrl(file: File, revokeBag: MutableRefObject<string[]>) {
  const url = URL.createObjectURL(file);
  revokeBag.current.push(url);
  return url;
}

function makeTimelineId(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function getTimelineDuration(clips: TimelineClip[], fallback = 120) {
  return Math.max(fallback, ...clips.map((clip) => clip.startFrame + clip.durationFrames));
}

function findActiveTimelineClip(clips: TimelineClip[], track: TimelineTrack, frame: number) {
  return [...clips]
    .filter((clip) => clip.enabled && clip.track === track && frame >= clip.startFrame && frame < clip.startFrame + clip.durationFrames)
    .sort((a, b) => b.startFrame - a.startFrame)[0] ?? null;
}

function normalizeTimelineClip(clip: TimelineClip): TimelineClip {
  return {
    ...clip,
    startFrame: Math.max(1, Math.round(clip.startFrame || 1)),
    durationFrames: Math.max(1, Math.round(clip.durationFrames || 1)),
    offsetFrame: Math.max(0, Math.round(clip.offsetFrame ?? 0)),
    speed: Math.max(0.05, Number(clip.speed ?? 1)),
    blendIn: Math.max(0, Math.round(clip.blendIn ?? 0)),
    blendOut: Math.max(0, Math.round(clip.blendOut ?? 0)),
    enabled: clip.enabled !== false,
  };
}

function downloadJson(filename: string, payload: unknown) {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

function downloadBlob(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function getSupportedVideoMimeType() {
  const candidates = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
  return candidates.find((type) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(type)) ?? '';
}

function initVrm(vrm: VRM) {
  if (vrm.scene.userData.__dressingRoomInit) return;
  VRMUtils.removeUnnecessaryVertices(vrm.scene);
  VRMUtils.removeUnnecessaryJoints(vrm.scene);
  // VRM 0.x faces -Z while VRM 1.0 faces +Z. rotateVRM0 is a no-op for VRM 1.0,
  // so after this call the lab treats every avatar as facing +Z.
  VRMUtils.rotateVRM0(vrm);
  vrm.scene.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh) mesh.frustumCulled = false;
  });
  vrm.scene.userData.__dressingRoomInit = true;
}

function readVrmVersion(vrm: VRM) {
  const meta = vrm.meta as { metaVersion?: string; version?: string };
  return meta?.metaVersion ?? meta?.version ?? 'unknown';
}

function computeMeshBounds(root: THREE.Object3D): VrmBounds {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const meshBox = new THREE.Box3();
  root.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    if (!mesh.geometry.boundingBox) return;
    meshBox.copy(mesh.geometry.boundingBox).applyMatrix4(mesh.matrixWorld);
    box.union(meshBox);
  });
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  return {
    center: [center.x, center.y, center.z],
    size: [size.x, size.y, size.z],
    min: [box.min.x, box.min.y, box.min.z],
    max: [box.max.x, box.max.y, box.max.z],
  };
}

function getTransformedModelCenter(bounds: VrmBounds | null, settings: RenderSettings): [number, number, number] {
  if (!bounds) return [settings.modelX, settings.modelY + 1.25, settings.modelZ];
  return [
    bounds.center[0] * settings.modelScale + settings.modelX,
    bounds.center[1] * settings.modelScale + settings.modelY,
    bounds.center[2] * settings.modelScale + settings.modelZ,
  ];
}

function getScaledBoundsSize(bounds: VrmBounds | null, settings: RenderSettings): [number, number, number] {
  if (!bounds) return [1, 1.8, 1];
  return [
    Math.max(bounds.size[0] * settings.modelScale, 0.01),
    Math.max(bounds.size[1] * settings.modelScale, 0.01),
    Math.max(bounds.size[2] * settings.modelScale, 0.01),
  ];
}

function shouldUseFlatAvatarMaterial(mode: AvatarEffectMode) {
  return mode === 'poster' || mode === 'bitmap' || mode === 'sprint';
}

function getAvatarEffectColor(settings: RenderSettings) {
  if (settings.avatarEffectMode === 'bitmap') return '#1599f5';
  return settings.avatarEffectColor || '#3d0bc4';
}

function createFlatAvatarMaterial(settings: RenderSettings) {
  return new THREE.MeshBasicMaterial({
    color: getAvatarEffectColor(settings),
    depthWrite: true,
    depthTest: true,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
}

type EffectMesh = THREE.Mesh & {
  userData: THREE.Mesh['userData'] & {
    __vrmLabOriginalMaterial?: THREE.Material | THREE.Material[];
  };
};

function restoreAvatarMaterials(root: THREE.Object3D) {
  root.traverse((child) => {
    const mesh = child as EffectMesh;
    if (!mesh.isMesh || !mesh.userData.__vrmLabOriginalMaterial) return;
    mesh.material = mesh.userData.__vrmLabOriginalMaterial;
  });
}

function VrmModel({
  modelUrl,
  animation,
  playing,
  timeScale,
  loop,
  animationTimeSeconds,
  settings,
  restartSignal,
  onVrmLoaded,
  onModelInfo,
  onBounds,
  onReport,
}: {
  modelUrl: string;
  animation: AnimationItem | null;
  playing: boolean;
  timeScale: number;
  loop: boolean;
  animationTimeSeconds?: number | null;
  settings: RenderSettings;
  restartSignal: number;
  onVrmLoaded: (vrm: VRM | null) => void;
  onModelInfo: (info: VrmModelInfo | null) => void;
  onBounds: (bounds: VrmBounds | null) => void;
  onReport: (report: RetargetReport) => void;
}) {
  const gltf = useLoader(GLTFLoader, modelUrl, (loader) => {
    loader.register((parser) => new VRMLoaderPlugin(parser));
  });
  const fbx = useLoader(FBXLoader, animation?.url ?? DEFAULT_FBX);
  const vrm = (gltf as { userData: { vrm: VRM } }).userData.vrm;
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const actionRef = useRef<THREE.AnimationAction | null>(null);

  useEffect(() => {
    initVrm(vrm);
    onVrmLoaded(vrm);
    onBounds(computeMeshBounds(vrm.scene));
    onModelInfo({
      version: readVrmVersion(vrm),
      normalizedFacing: '+Z',
      position: [vrm.scene.position.x, vrm.scene.position.y, vrm.scene.position.z],
      rotation: [vrm.scene.rotation.x, vrm.scene.rotation.y, vrm.scene.rotation.z],
      scale: vrm.scene.scale.x,
    });
    return () => {
      onVrmLoaded(null);
      onModelInfo(null);
      onBounds(null);
    };
  }, [onBounds, onModelInfo, onVrmLoaded, vrm]);

  useEffect(() => {
    if (!vrm || !fbx) return;
    mixerRef.current?.stopAllAction();
    mixerRef.current = new THREE.AnimationMixer(vrm.scene);

    const sourceClip = fbx.animations[0];
    const clip = remapAnimationToVrm(vrm, fbx);
    if (!clip) {
      onReport({
        rawTracks: sourceClip?.tracks?.length ?? 0,
        mappedTracks: 0,
        duration: sourceClip?.duration ?? 0,
        clipName: sourceClip?.name ?? animation?.name ?? 'unknown',
        error: 'No VRM tracks mapped. Check FBX rig naming or mapping table.',
      });
      return;
    }

    actionRef.current = mixerRef.current.clipAction(clip);
    actionRef.current.loop = loop ? THREE.LoopRepeat : THREE.LoopOnce;
    actionRef.current.clampWhenFinished = !loop;
    actionRef.current.enabled = true;
    actionRef.current.play();
    onReport({
      rawTracks: sourceClip?.tracks?.length ?? 0,
      mappedTracks: clip.tracks.length,
      duration: clip.duration,
      clipName: sourceClip?.name || animation?.name || clip.name,
    });
  }, [animation?.name, animation?.url, fbx, loop, onReport, restartSignal, vrm]);

  useEffect(() => {
    if (actionRef.current) actionRef.current.paused = !playing;
  }, [playing]);

  useEffect(() => {
    restoreAvatarMaterials(vrm.scene);
    if (!shouldUseFlatAvatarMaterial(settings.avatarEffectMode)) return;

    const material = createFlatAvatarMaterial(settings);
    vrm.scene.traverse((child) => {
      const mesh = child as EffectMesh;
      if (!mesh.isMesh) return;
      if (!mesh.userData.__vrmLabOriginalMaterial) mesh.userData.__vrmLabOriginalMaterial = mesh.material;
      mesh.material = material;
    });

    return () => {
      restoreAvatarMaterials(vrm.scene);
      material.dispose();
    };
  }, [settings.avatarEffectColor, settings.avatarEffectMode, vrm]);

  useFrame((_, delta) => {
    const safeDelta = Math.min(delta, 1 / 24);
    const mixer = mixerRef.current;
    const action = actionRef.current;
    if (mixer && action && typeof animationTimeSeconds === 'number') {
      const duration = Math.max(action.getClip().duration, 0.001);
      action.time = loop
        ? ((animationTimeSeconds % duration) + duration) % duration
        : THREE.MathUtils.clamp(animationTimeSeconds, 0, duration);
      mixer.update(0);
    } else {
      mixer?.update(safeDelta * timeScale);
    }
    vrm.scene.position.set(settings.modelX, settings.modelY, settings.modelZ);
    vrm.scene.rotation.set(settings.modelRotX, settings.modelRotY, settings.modelRotZ);
    vrm.scene.scale.setScalar(settings.modelScale);
    vrm.update(safeDelta);
  });

  return <primitive object={vrm.scene} />;
}

function DollyCamera({
  action,
  enabled,
  timeSeconds,
  preset,
  bounds,
  settings,
}: {
  action: CameraAction;
  enabled: boolean;
  timeSeconds: number;
  preset: CameraPreset;
  bounds: VrmBounds | null;
  settings: RenderSettings;
}) {
  const { camera } = useThree();
  const bindingRef = useRef<CameraTrackBinding | null>(null);
  const targetPositionRef = useRef(new THREE.Vector3());
  const targetUpRef = useRef(new THREE.Vector3(0, 1, 0));
  const worldUpRef = useRef(new THREE.Vector3(0, 1, 0));
  const orbitTargets = (() => {
    const [cx, cy, cz] = getTransformedModelCenter(bounds, settings);
    const [sx, sy, sz] = getScaledBoundsSize(bounds, settings);
    const radius = Math.max(sx, sy, sz, 1);
    const viewY = cy + sy * settings.viewAnchorY;
    const verticalY = cy + sy * settings.viewAnchorY * 0.45;
    const distance = radius * settings.viewDistance;
    const diagonal = radius * settings.viewDistance * 0.62;
    const target: [number, number, number] = [cx, viewY, cz];
    const verticalTarget: [number, number, number] = [cx, verticalY, cz];
    return {
      front: { pos: [cx, viewY, cz - distance], target, up: [0, 1, 0], fov: 32 },
      back: { pos: [cx, viewY, cz + distance], target, up: [0, 1, 0], fov: 32 },
      left: { pos: [cx - distance, viewY, cz], target, up: [0, 1, 0], fov: 32 },
      right: { pos: [cx + distance, viewY, cz], target, up: [0, 1, 0], fov: 32 },
      top: { pos: [cx, verticalY + distance, cz], target: verticalTarget, up: [0, 0, -1], fov: 36 },
      bottom: { pos: [cx, verticalY - distance, cz], target: verticalTarget, up: [0, 0, 1], fov: 36 },
      orbit: { pos: [cx + diagonal, viewY + radius * 0.12, cz - diagonal], target, up: [0, 1, 0], fov: 34 },
    } as Record<DrivenCameraPreset, { pos: [number, number, number]; target: [number, number, number]; up: [number, number, number]; fov: number }>;
  })();

  useEffect(() => {
    bindingRef.current = new CameraTrackBinding(camera as THREE.PerspectiveCamera, action);
  }, [action, camera]);

  useFrame(() => {
    const perspective = camera as THREE.PerspectiveCamera;
    if (enabled) {
      perspective.up.set(0, 1, 0);
      bindingRef.current?.evaluate(timeSeconds);
      perspective.lookAt(0, 1.25, 0);
      perspective.updateProjectionMatrix();
      return;
    }
    if (preset === 'dollycurve' || preset === 'free') {
      perspective.up.lerp(worldUpRef.current, 0.16).normalize();
      return;
    }
    const next = orbitTargets[preset];
    targetPositionRef.current.set(...next.pos);
    targetUpRef.current.set(...next.up);
    perspective.position.lerp(targetPositionRef.current, 0.08);
    perspective.up.lerp(targetUpRef.current, 0.16).normalize();
    perspective.fov = THREE.MathUtils.lerp(perspective.fov, next.fov, 0.08);
    perspective.lookAt(...next.target);
    perspective.updateProjectionMatrix();
  });

  return null;
}

function AvatarPostEffects({ settings }: { settings: RenderSettings }) {
  const mode = settings.avatarEffectMode;
  if (mode === 'none') return null;

  const strength = THREE.MathUtils.clamp(settings.avatarEffectStrength, 0, 1);
  const granularity = Math.round(settings.avatarEffectGranularity);
  const effectColor = new THREE.Color(getAvatarEffectColor(settings)).getHex();

  if (mode === 'outline') {
    return (
      <EffectComposer multisampling={0} autoClear={false}>
        <Outline
          visibleEdgeColor={effectColor}
          hiddenEdgeColor={0x0b0718}
          edgeStrength={2 + strength * 8}
          pulseSpeed={0}
          width={600}
          blur={strength > 0.45}
          kernelSize={KernelSize.SMALL}
          xRay={false}
        />
      </EffectComposer>
    );
  }

  if (mode === 'bitmap') {
    return (
      <EffectComposer multisampling={0} autoClear={false}>
        <Pixelation granularity={Math.max(4, granularity)} />
        <ColorDepth bits={Math.max(2, Math.round(3 + strength * 4))} />
        <DotScreen angle={0.42} scale={0.18 + strength * 0.42} opacity={0.18 + strength * 0.28} />
        <BrightnessContrast brightness={0.02} contrast={0.18 + strength * 0.36} />
      </EffectComposer>
    );
  }

  if (mode === 'ascii') {
    return (
      <EffectComposer multisampling={0} autoClear={false}>
        <ASCII
          characters=" .,:;i1tfLCG08@"
          font="12px monospace"
          fontSize={26}
          cellSize={Math.max(7, 19 - granularity * 0.42)}
          color={settings.avatarEffectColor}
          invert={false}
        />
        <BrightnessContrast brightness={0.06} contrast={0.22 + strength * 0.45} />
      </EffectComposer>
    );
  }

  if (mode === 'poster') {
    return (
      <EffectComposer multisampling={0} autoClear={false}>
        <HueSaturation hue={0.05} saturation={0.25 + strength * 0.55} />
        <BrightnessContrast brightness={0.03} contrast={0.32 + strength * 0.42} />
        <Noise blendFunction={BlendFunction.SOFT_LIGHT} opacity={0.14 + strength * 0.32} premultiply />
      </EffectComposer>
    );
  }

  if (mode === 'sprint') {
    return (
      <EffectComposer multisampling={0} autoClear={false}>
        <DotScreen angle={1.1} scale={0.24 + strength * 0.56} opacity={0.35 + strength * 0.4} />
        <ColorDepth bits={Math.max(2, Math.round(2 + strength * 3))} />
        <Noise blendFunction={BlendFunction.MULTIPLY} opacity={0.18 + strength * 0.26} premultiply />
        <BrightnessContrast brightness={0.04} contrast={0.4 + strength * 0.48} />
      </EffectComposer>
    );
  }

  return null;
}

function DressingScene({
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
  onVrmLoaded,
  onModelInfo,
  onBounds,
  onReport,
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
  onVrmLoaded: (vrm: VRM | null) => void;
  onModelInfo: (info: VrmModelInfo | null) => void;
  onBounds: (bounds: VrmBounds | null) => void;
  onReport: (report: RetargetReport) => void;
}) {
  const { gl } = useThree();
  const orbitTarget = getTransformedModelCenter(bounds, settings);

  useEffect(() => {
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = settings.exposure;
    gl.setClearAlpha(settings.transparentBackground ? 0 : 1);
  }, [gl, settings.exposure, settings.transparentBackground]);

  return (
    <>
      <SceneLighting hdrUrl={DEFAULT_HDR} settings={settings} />
      <ViewportGrid visible={settings.showGrid} />
      <DollyCameraRig action={cameraAction} enabled={dollyEnabled} preset={cameraPreset} timeSeconds={dollyTime} bounds={bounds} settings={settings} />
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
              onVrmLoaded={onVrmLoaded}
              onModelInfo={onModelInfo}
              onBounds={onBounds}
              onReport={onReport}
            />
          </Select>
        </Suspense>
        <SceneEffects settings={settings} />
      </Selection>
      {!dollyEnabled ? <OrbitControls target={orbitTarget} enableDamping dampingFactor={0.08} /> : null}
      {settings.showStats ? <Stats /> : null}
    </>
  );
}

function DollyCurveEditors({
  action,
  currentFrame,
  setCurrentFrame,
  onChanged,
}: {
  action: CameraAction;
  currentFrame: number;
  setCurrentFrame: (frame: number) => void;
  onChanged: () => void;
}) {
  const timelineRef = useRef<HTMLDivElement>(null);
  const graphRef = useRef<HTMLDivElement>(null);
  const currentFrameRef = useRef(currentFrame);
  const viewRef = useRef<SharedXView>({ xMin: 0, xMax: 120 });
  const timelineInstanceRef = useRef<Timeline | null>(null);
  const graphInstanceRef = useRef<GraphEditor | null>(null);

  useEffect(() => {
    currentFrameRef.current = currentFrame;
  }, [currentFrame]);

  useEffect(() => {
    if (!timelineRef.current || !graphRef.current) return;
    const getCurrentFrame = () => currentFrameRef.current;
    const timeline = new Timeline({
      container: timelineRef.current,
      action,
      getCurrentFrame,
      setCurrentFrame,
      onChanged,
      viewX: viewRef.current,
      onViewXChanged: onChanged,
      getFrameRange: () => [0, 120],
    });
    const graph = new GraphEditor({
      container: graphRef.current,
      action,
      getCurrentFrame,
      setCurrentFrame,
      onChanged,
      viewX: viewRef.current,
      onViewXChanged: () => {
        timeline.refresh();
        onChanged();
      },
      getFrameRange: () => [0, 120],
    });
    timelineInstanceRef.current = timeline;
    graphInstanceRef.current = graph;
    return () => {
      timelineInstanceRef.current = null;
      graphInstanceRef.current = null;
      timeline.destroy();
      graph.destroy();
    };
  }, [action, onChanged, setCurrentFrame]);

  useEffect(() => {
    timelineInstanceRef.current?.refresh();
    graphInstanceRef.current?.refresh();
  }, [currentFrame]);

  return (
    <div className="vrm-dolly-editors">
      <div className="vrm-editor-head">
        <span>dollycurve Timeline</span>
        <span>Frame {currentFrame.toFixed(1)} / 120</span>
      </div>
      <div ref={timelineRef} className="vrm-timeline-host" />
      <div className="vrm-editor-head">
        <span>F-Curve Graph Editor</span>
        <span>camera location / rotation / lens</span>
      </div>
      <div ref={graphRef} className="vrm-graph-host" />
    </div>
  );
}

function TimelineComposer({
  clips,
  selectedClipId,
  currentFrame,
  durationFrames,
  characters,
  animations,
  audios,
  onSelectClip,
  onUpdateClip,
  onDeleteClip,
  onDuplicateClip,
  onAddAvatarClip,
  onAddCameraClip,
  onAddAudioClip,
  onFrameChange,
  onExport,
  onImport,
}: {
  clips: TimelineClip[];
  selectedClipId: string | null;
  currentFrame: number;
  durationFrames: number;
  characters: CharacterItem[];
  animations: AnimationItem[];
  audios: AudioItem[];
  onSelectClip: (id: string) => void;
  onUpdateClip: (id: string, patch: Partial<TimelineClip>) => void;
  onDeleteClip: (id: string) => void;
  onDuplicateClip: (id: string) => void;
  onAddAvatarClip: () => void;
  onAddCameraClip: () => void;
  onAddAudioClip: () => void;
  onFrameChange: (frame: number) => void;
  onExport: () => void;
  onImport: (event: ChangeEvent<HTMLInputElement>) => void;
}) {
  const selectedClip = clips.find((clip) => clip.id === selectedClipId) ?? null;
  const avatarClips = clips.filter((clip) => clip.track === 'avatar');
  const cameraClips = clips.filter((clip) => clip.track === 'camera');
  const audioClips = clips.filter((clip) => clip.track === 'audio');
  const framePercent = `${(currentFrame / durationFrames) * 100}%`;

  const beginDrag = (
    event: React.PointerEvent<HTMLElement>,
    clip: TimelineClip,
    mode: 'move' | 'trim-start' | 'trim-end',
  ) => {
    event.stopPropagation();
    event.preventDefault();
    const target = event.currentTarget;
    try {
      target.setPointerCapture(event.pointerId);
    } catch {
      // ignore
    }
    const trackElement = target.closest('.vrm-edit-track') as HTMLElement | null;
    if (!trackElement) return;
    const trackRect = trackElement.getBoundingClientRect();
    const pxPerFrame = trackRect.width / Math.max(1, durationFrames);
    const startX = event.clientX;
    const startFrame = clip.startFrame;
    const startDuration = clip.durationFrames;
    let moved = false;
    onSelectClip(clip.id);

    const otherEdges: number[] = [currentFrame];
    for (const other of clips) {
      if (other.id === clip.id) continue;
      otherEdges.push(other.startFrame, other.startFrame + other.durationFrames);
    }
    const snapTo = (frame: number, tolerance = 3, disabled = false) => {
      if (disabled) return frame;
      let best = frame;
      let bestDist = tolerance + 1;
      for (const edge of otherEdges) {
        const dist = Math.abs(frame - edge);
        if (dist < bestDist) {
          best = edge;
          bestDist = dist;
        }
      }
      return best;
    };

    const move = (ev: PointerEvent) => {
      const deltaPx = ev.clientX - startX;
      if (Math.abs(deltaPx) > 2) moved = true;
      const deltaFrames = Math.round(deltaPx / Math.max(0.1, pxPerFrame));
      const disableSnap = ev.metaKey || ev.ctrlKey;
      if (mode === 'move') {
        const next = Math.max(1, snapTo(startFrame + deltaFrames, 3, disableSnap));
        onUpdateClip(clip.id, { startFrame: next });
      } else if (mode === 'trim-start') {
        const maxStart = startFrame + startDuration - 1;
        const raw = Math.max(1, Math.min(maxStart, startFrame + deltaFrames));
        const next = Math.min(maxStart, snapTo(raw, 3, disableSnap));
        const endFrame = startFrame + startDuration;
        onUpdateClip(clip.id, {
          startFrame: next,
          durationFrames: Math.max(1, endFrame - next),
          offsetFrame: (clip.offsetFrame ?? 0) + Math.max(0, next - startFrame),
        });
      } else {
        const minEnd = startFrame + 1;
        const raw = Math.max(minEnd, startFrame + startDuration + deltaFrames);
        const snapped = Math.max(minEnd, snapTo(raw, 3, disableSnap));
        onUpdateClip(clip.id, { durationFrames: Math.max(1, snapped - startFrame) });
      }
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      if (!moved) onSelectClip(clip.id);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  const renderTrack = (trackClips: TimelineClip[]) => (
    <div className="vrm-edit-track">
      {trackClips.map((clip) => {
        const left = `${((clip.startFrame - 1) / durationFrames) * 100}%`;
        const width = `${(clip.durationFrames / durationFrames) * 100}%`;
        return (
          <div
            key={clip.id}
            data-clip-id={clip.id}
            className={`vrm-edit-clip vrm-edit-clip--${clip.track}${clip.id === selectedClipId ? ' active' : ''}${clip.enabled ? '' : ' muted'}`}
            style={{ left, width }}
            tabIndex={0}
            title="拖动平移 · 左右边缘缩短/延长 · 按住 Cmd 关闭吸附"
            onPointerDown={(event) => beginDrag(event, clip, 'move')}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') onSelectClip(clip.id);
            }}
          >
            <span
              className="vrm-edit-clip__handle vrm-edit-clip__handle--left"
              onPointerDown={(event) => beginDrag(event, clip, 'trim-start')}
              aria-hidden
            />
            <span className="vrm-edit-clip__label">{clip.label}</span>
            <small className="vrm-edit-clip__sub">
              F{clip.startFrame}-{clip.startFrame + clip.durationFrames}
            </small>
            <span
              className="vrm-edit-clip__handle vrm-edit-clip__handle--right"
              onPointerDown={(event) => beginDrag(event, clip, 'trim-end')}
              aria-hidden
            />
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="vrm-composer">
      <div className="vrm-editor-head">
        <span>Motion + Camera Timeline</span>
        <span>Frame {currentFrame.toFixed(1)} / {durationFrames}</span>
      </div>
      <div className="vrm-composer-toolbar vrm-composer-toolbar--compact">
        <button onClick={onAddAvatarClip} title="Add motion clip at playhead">+ 动作</button>
        <button onClick={onAddCameraClip} title="Add camera clip at playhead">+ 镜头</button>
        <button onClick={onAddAudioClip} title="Add audio clip at playhead">+ 音频</button>
        <span className="vrm-composer-toolbar__sep" aria-hidden />
        <button onClick={onExport} title="Export timeline JSON">Export</button>
        <label className="vrm-mini-file" title="Import timeline JSON">
          <input type="file" accept=".json,application/json" onChange={onImport} />
          Import
        </label>
      </div>
      <div className="vrm-timeline-board">
        <div className="vrm-playhead" style={{ left: framePercent }} />
        <div className="vrm-track-label">Avatar</div>
        {renderTrack(avatarClips)}
        <div className="vrm-track-label">Camera</div>
        {renderTrack(cameraClips)}
        <div className="vrm-track-label">Audio</div>
        {renderTrack(audioClips)}
      </div>
      {selectedClip ? (
        <div className="vrm-clip-inspector">
          <div className="vrm-editor-head">
            <span>{selectedClip.track === 'avatar' ? 'Motion Clip' : selectedClip.track === 'audio' ? 'Audio Clip' : 'Camera Clip'}</span>
            <span>{selectedClip.label}</span>
          </div>
          <div className="vrm-clip-grid">
            <label>
              Label
              <input value={selectedClip.label} onChange={(event) => onUpdateClip(selectedClip.id, { label: event.target.value })} />
            </label>
            {selectedClip.track === 'avatar' ? (
              <>
                <label>
                  Character
                  <select
                    value={selectedClip.sourceCharacterId ?? characters[0]?.id ?? ''}
                    onChange={(event) => onUpdateClip(selectedClip.id, { sourceCharacterId: event.target.value })}
                  >
                    {characters.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                  </select>
                </label>
                <label>
                  Motion
                  <select
                    value={selectedClip.sourceAnimationId ?? animations[0]?.id ?? ''}
                    onChange={(event) => onUpdateClip(selectedClip.id, { sourceAnimationId: event.target.value })}
                  >
                    {animations.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                  </select>
                </label>
              </>
            ) : selectedClip.track === 'audio' ? (
              <>
                <label>
                  Audio
                  <select
                    value={selectedClip.sourceAudioId ?? audios[0]?.id ?? ''}
                    onChange={(event) => onUpdateClip(selectedClip.id, { sourceAudioId: event.target.value })}
                  >
                    {audios.length === 0 ? <option value="">(no audio in library)</option> : null}
                    {audios.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                  </select>
                </label>
                <NumberField label="Volume" value={selectedClip.volume ?? 1} step={0.05} onChange={(value) => onUpdateClip(selectedClip.id, { volume: Math.max(0, Math.min(1, value)) })} />
              </>
            ) : (
              <label>
                Camera
                <select
                  value={selectedClip.cameraMode === 'dollycurve' ? 'dollycurve' : selectedClip.cameraPreset ?? 'front'}
                  onChange={(event) => {
                    const value = event.target.value as CameraPreset | 'dollycurve';
                    onUpdateClip(selectedClip.id, {
                      cameraMode: value === 'dollycurve' ? 'dollycurve' : 'preset',
                      cameraPreset: value === 'dollycurve' ? 'dollycurve' : value,
                    });
                  }}
                >
                  <option value="dollycurve">Dollycurve Action</option>
                  <option value="front">Front</option>
                  <option value="orbit">Orbit 3/4</option>
                  <option value="left">Left</option>
                  <option value="right">Right</option>
                  <option value="top">Top</option>
                  <option value="bottom">Bottom</option>
                </select>
              </label>
            )}
            <NumberField label="Start" value={selectedClip.startFrame} step={1} onChange={(value) => onUpdateClip(selectedClip.id, { startFrame: value })} />
            <NumberField label="Duration" value={selectedClip.durationFrames} step={1} onChange={(value) => onUpdateClip(selectedClip.id, { durationFrames: value })} />
            <NumberField label="Offset" value={selectedClip.offsetFrame ?? 0} step={1} onChange={(value) => onUpdateClip(selectedClip.id, { offsetFrame: value })} />
            <NumberField label="Speed" value={selectedClip.speed ?? 1} step={0.05} onChange={(value) => onUpdateClip(selectedClip.id, { speed: value })} />
            <NumberField label="Blend In" value={selectedClip.blendIn ?? 0} step={1} onChange={(value) => onUpdateClip(selectedClip.id, { blendIn: value })} />
            <NumberField label="Blend Out" value={selectedClip.blendOut ?? 0} step={1} onChange={(value) => onUpdateClip(selectedClip.id, { blendOut: value })} />
          </div>
          <div className="vrm-button-row">
            <button className={selectedClip.enabled ? 'active' : ''} onClick={() => onUpdateClip(selectedClip.id, { enabled: !selectedClip.enabled })}>
              {selectedClip.enabled ? 'Enabled' : 'Muted'}
            </button>
            <button onClick={() => onDuplicateClip(selectedClip.id)}>Duplicate</button>
            <button onClick={() => onDeleteClip(selectedClip.id)}>Delete</button>
          </div>
        </div>
      ) : (
        <p className="vrm-panel-note">选择一个片段后可以编辑起始帧、长度、动作源、镜头 preset 或 dollycurve。</p>
      )}
    </div>
  );
}

function ControlRow({
  label,
  value,
  min,
  max,
  step = 0.01,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="vrm-control-row">
      <span>{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(event) => onChange(Number(event.target.value))} />
      <b>{value.toFixed(step >= 1 ? 0 : 2)}</b>
    </label>
  );
}

function NumberField({
  label,
  value,
  step = 0.01,
  onChange,
}: {
  label: string;
  value: number;
  step?: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="vrm-number-field">
      <span>{label}</span>
      <input type="number" step={step} value={Number(value.toFixed(3))} onChange={(event) => onChange(Number(event.target.value))} />
    </label>
  );
}

function generateLissajousPath() {
  let path = '';
  for (let i = 0; i <= 200; i++) {
    const t = (i / 200) * Math.PI * 2;
    const x = Math.sin(3 * t + 0.5) * 36 + 50;
    const y = Math.sin(4 * t) * 36 + 50;
    if (i === 0) path += `M ${x} ${y}`;
    else path += ` L ${x} ${y}`;
  }
  return path;
}

export default function VRMDressingRoom() {
  const revokeBag = useRef<string[]>([]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<BlobPart[]>([]);
  const timelineRecordingRef = useRef(false);
  useApplyLabTheme();
  const audios = useLibraryStore((state) => state.audios);
  const [characters, setCharacters] = useState<CharacterItem[]>(defaultCharacters);
  const [activeCharacterId, setActiveCharacterId] = useState(defaultCharacters[0].id);
  const [animations, setAnimations] = useState<AnimationItem[]>(defaultAnimations);
  const [activeAnimationId, setActiveAnimationId] = useState(defaultAnimations[0].id);
  const [playing, setPlaying] = useState(true);
  const [loop, setLoop] = useState(true);
  const [timeScale, setTimeScale] = useState(1);
  const [settings, setSettings] = useState(defaultRenderSettings);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('front');
  const [dollyEnabled, setDollyEnabled] = useState(false);
  const [currentFrame, setCurrentFrame] = useState(1);
  const [animationRevision, setAnimationRevision] = useState(0);
  const [report, setReport] = useState<RetargetReport | null>(null);
  const [bounds, setBounds] = useState<VrmBounds | null>(null);
  const [modelInfo, setModelInfo] = useState<VrmModelInfo | null>(null);
  const [cameraAction, setCameraAction] = useState(() => createDefaultCameraAction());
  const [timelineClips, setTimelineClips] = useState<TimelineClip[]>(defaultTimelineClips);
  const [selectedTimelineClipId, setSelectedTimelineClipId] = useState<string | null>(defaultTimelineClips[0].id);
  const [recording, setRecording] = useState(false);
  const [recordingMode, setRecordingMode] = useState<'manual' | 'timeline' | null>(null);
  const [recordingStatus, setRecordingStatus] = useState('Ready');
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('camera');
  const [timelineZoom, setTimelineZoom] = useState(1);
  const [gizmoMode, setGizmoMode] = useState<'translate' | 'rotate' | 'scale' | null>(null);
  const [timelineTab, setTimelineTab] = useState<TimelineTab>('timeline');
  const [isIntroActive, setIsIntroActive] = useState(true);
  const [introFadeOut, setIntroFadeOut] = useState(false);

  const timelineDuration = getTimelineDuration(timelineClips);
  const activeAvatarClip = findActiveTimelineClip(timelineClips, 'avatar', currentFrame);
  const activeCameraClip = findActiveTimelineClip(timelineClips, 'camera', currentFrame);
  const scheduledCharacterId = activeAvatarClip?.sourceCharacterId ?? activeCharacterId;
  const activeCharacter = characters.find((item) => item.id === scheduledCharacterId) ?? characters[0];
  const scheduledAnimationId = activeAvatarClip?.sourceAnimationId ?? activeAnimationId;
  const activeAnimation = animations.find((item) => item.id === scheduledAnimationId) ?? animations[0] ?? null;
  const activeTimelineSpeed = (activeAvatarClip?.speed ?? 1) * timeScale;
  const activeAnimationTimeSeconds = activeAvatarClip
    ? (((currentFrame - activeAvatarClip.startFrame) + (activeAvatarClip.offsetFrame ?? 0)) / cameraAction.fps) * (activeAvatarClip.speed ?? 1)
    : null;
  const effectiveCameraPreset = activeCameraClip?.cameraMode === 'preset' && activeCameraClip.cameraPreset ? activeCameraClip.cameraPreset : cameraPreset;
  const effectiveDollyEnabled = activeCameraClip ? activeCameraClip.cameraMode === 'dollycurve' : dollyEnabled;
  const dollyTime = currentFrame / cameraAction.fps;
  const cameraJson = exportCameraActionToJson(cameraAction);
  const activeClipLabel = activeAvatarClip?.label ?? 'No active motion clip';
  const inspectorTabs: { id: InspectorTab; label: string }[] = [
    { id: 'camera', label: 'Camera' },
    { id: 'model', label: 'Model' },
    { id: 'render', label: 'Render' },
    { id: 'fx', label: 'FX' },
    { id: 'export', label: 'Export' },
    { id: 'retarget', label: 'Rig' },
  ];
  const timelineTabs: { id: TimelineTab; label: string }[] = [
    { id: 'timeline', label: 'Timeline' },
    { id: 'curves', label: 'Camera Curves' },
  ];
  const sixViewPresets: { preset: CameraPreset; label: string }[] = [
    { preset: 'front', label: '正面 Front' },
    { preset: 'back', label: '背面 Back' },
    { preset: 'left', label: '左侧 Left' },
    { preset: 'right', label: '右侧 Right' },
    { preset: 'top', label: '俯视 Top' },
    { preset: 'bottom', label: '仰视 Bottom' },
  ];

  useEffect(() => {
    const timer = setTimeout(() => {
      setIntroFadeOut(true);
      const removeTimer = setTimeout(() => {
        setIsIntroActive(false);
      }, 800);
      return () => clearTimeout(removeTimer);
    }, 3800);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    return () => {
      for (const url of revokeBag.current) URL.revokeObjectURL(url);
      recorderRef.current?.stop();
    };
  }, []);

  const finishRecording = useCallback((mode: 'manual' | 'timeline') => {
    const mimeType = getSupportedVideoMimeType() || 'video/webm';
    const blob = new Blob(recordedChunksRef.current, { type: mimeType });
    recordedChunksRef.current = [];
    if (blob.size > 0) {
      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      downloadBlob(`echuu-${mode}-capture-${stamp}.webm`, blob);
      setRecordingStatus(`Saved ${Math.round(blob.size / 1024)} KB`);
    } else {
      setRecordingStatus('No video data captured');
    }
    setRecording(false);
    setRecordingMode(null);
    timelineRecordingRef.current = false;
  }, []);

  const stopRecording = useCallback(() => {
    const recorder = recorderRef.current;
    if (!recorder || recorder.state === 'inactive') return;
    recorder.stop();
  }, []);

  const startRecording = useCallback((mode: 'manual' | 'timeline') => {
    const canvas = canvasRef.current;
    if (!canvas || typeof MediaRecorder === 'undefined') {
      setRecordingStatus('MediaRecorder is unavailable');
      return false;
    }
    const stream = canvas.captureStream(cameraAction.fps);
    recordedChunksRef.current = [];
    const mimeType = getSupportedVideoMimeType();
    const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    recorderRef.current = recorder;
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) recordedChunksRef.current.push(event.data);
    };
    recorder.onstop = () => {
      stream.getTracks().forEach((track) => track.stop());
      finishRecording(mode);
    };
    recorder.start(250);
    setRecording(true);
    setRecordingMode(mode);
    setRecordingStatus(mode === 'timeline' ? 'Recording timeline...' : 'Recording preview...');
    return true;
  }, [cameraAction.fps, finishRecording]);

  const toggleManualRecording = () => {
    if (recording) {
      stopRecording();
      return;
    }
    timelineRecordingRef.current = false;
    startRecording('manual');
  };

  const recordTimeline = () => {
    if (recording) return;
    setLoop(false);
    setCurrentFrame(1);
    setPlaying(true);
    timelineRecordingRef.current = true;
    window.setTimeout(() => startRecording('timeline'), 120);
  };

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const delta = ((now - last) / 1000) * cameraAction.fps * timeScale;
      last = now;
      setCurrentFrame((frame) => {
        const next = frame + delta;
        if (next > timelineDuration) return loop ? 1 : timelineDuration;
        return next;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [cameraAction.fps, loop, playing, timeScale, timelineDuration]);

  useEffect(() => {
    if (!timelineRecordingRef.current || !recording || recordingMode !== 'timeline') return;
    if (currentFrame >= timelineDuration - 0.5) {
      setPlaying(false);
      stopRecording();
    }
  }, [currentFrame, recording, recordingMode, stopRecording, timelineDuration]);

  const updateSetting = useCallback(<K extends keyof RenderSettings>(key: K, value: RenderSettings[K]) => {
    setSettings((current) => ({ ...current, [key]: value }));
  }, []);

  const onModelUpload = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    if (!files.length) return;
    const next = files.map((file) => ({
      id: `${file.name}-${file.lastModified}-${Math.random().toString(36).slice(2, 6)}`,
      name: file.name,
      url: fileToObjectUrl(file, revokeBag),
    }));
    setCharacters((current) => [...current, ...next]);
    setActiveCharacterId(next[0].id);
    event.target.value = '';
  };

  const onAnimationUpload = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    if (!files.length) return;
    const next = files.map((file) => ({
      id: `${file.name}-${file.lastModified}`,
      name: file.name,
      url: fileToObjectUrl(file, revokeBag),
    }));
    setAnimations((current) => [...current, ...next]);
    setActiveAnimationId(next[0].id);
    event.target.value = '';
  };

  const activeCharacterIndex = Math.max(0, characters.findIndex((item) => item.id === activeCharacterId));

  const stepCharacter = (direction: -1 | 1) => {
    if (!characters.length) return;
    const nextIndex = (activeCharacterIndex + direction + characters.length) % characters.length;
    setActiveCharacterId(characters[nextIndex].id);
    setAnimationRevision((value) => value + 1);
  };

  const activeAnimationIndex = Math.max(0, animations.findIndex((item) => item.id === activeAnimationId));

  const moveAnimation = (direction: -1 | 1) => {
    setAnimations((current) => {
      const index = current.findIndex((item) => item.id === activeAnimationId);
      const nextIndex = index + direction;
      if (index < 0 || nextIndex < 0 || nextIndex >= current.length) return current;
      const next = [...current];
      [next[index], next[nextIndex]] = [next[nextIndex], next[index]];
      return next;
    });
  };

  const stepAnimation = (direction: -1 | 1) => {
    if (!animations.length) return;
    const nextIndex = (activeAnimationIndex + direction + animations.length) % animations.length;
    setActiveAnimationId(animations[nextIndex].id);
    setAnimationRevision((value) => value + 1);
  };

  const updateTimelineClip = (id: string, patch: Partial<TimelineClip>) => {
    setTimelineClips((current) => current.map((clip) => (
      clip.id === id ? normalizeTimelineClip({ ...clip, ...patch }) : clip
    )));
  };

  const addAvatarClip = () => {
    const sourceAnimation = animations.find((item) => item.id === activeAnimationId) ?? animations[0];
    const sourceCharacter = characters.find((item) => item.id === activeCharacterId) ?? characters[0];
    const clip: TimelineClip = normalizeTimelineClip({
      id: makeTimelineId('avatar'),
      track: 'avatar',
      label: `${sourceCharacter?.name.replace(/\.[^.]+$/, '') ?? 'Character'} / ${sourceAnimation?.name.replace(/\.[^.]+$/, '') ?? 'Motion'}`,
      sourceCharacterId: sourceCharacter?.id,
      sourceAnimationId: sourceAnimation?.id,
      startFrame: Math.round(currentFrame),
      durationFrames: 72,
      offsetFrame: 0,
      speed: 1,
      blendIn: 6,
      blendOut: 6,
      enabled: true,
    });
    setTimelineClips((current) => [...current, clip]);
    setSelectedTimelineClipId(clip.id);
  };

  const addCameraClip = () => {
    const clip: TimelineClip = normalizeTimelineClip({
      id: makeTimelineId('camera'),
      track: 'camera',
      label: dollyEnabled ? 'Dollycurve move' : `${cameraPreset} camera`,
      cameraMode: dollyEnabled ? 'dollycurve' : 'preset',
      cameraPreset: dollyEnabled ? 'dollycurve' : cameraPreset,
      startFrame: Math.round(currentFrame),
      durationFrames: 60,
      blendIn: 8,
      blendOut: 8,
      enabled: true,
    });
    setTimelineClips((current) => [...current, clip]);
    setSelectedTimelineClipId(clip.id);
  };

  const addAudioClip = () => {
    const firstAudio = audios[0];
    const fps = cameraAction.fps || 30;
    const durationFrames = firstAudio?.durationSeconds
      ? Math.max(1, Math.round(firstAudio.durationSeconds * fps))
      : 90;
    const clip: TimelineClip = normalizeTimelineClip({
      id: makeTimelineId('audio'),
      track: 'audio',
      label: firstAudio?.name.replace(/\.[^.]+$/, '') ?? 'Audio clip',
      sourceAudioId: firstAudio?.id,
      startFrame: Math.round(currentFrame),
      durationFrames,
      offsetFrame: 0,
      speed: 1,
      volume: 1,
      enabled: true,
    });
    setTimelineClips((current) => [...current, clip]);
    setSelectedTimelineClipId(clip.id);
  };

  const deleteTimelineClip = (id: string) => {
    setTimelineClips((current) => current.filter((clip) => clip.id !== id));
    setSelectedTimelineClipId((current) => (current === id ? null : current));
  };

  const duplicateTimelineClip = (id: string) => {
    const source = timelineClips.find((clip) => clip.id === id);
    if (!source) return;
    const copy = normalizeTimelineClip({
      ...source,
      id: makeTimelineId(source.track),
      label: `${source.label} copy`,
      startFrame: source.startFrame + source.durationFrames,
    });
    setTimelineClips((current) => [...current, copy]);
    setSelectedTimelineClipId(copy.id);
  };

  const jumpCameraKey = (frame: number) => {
    setCurrentFrame(frame);
    setDollyEnabled(true);
    setCameraPreset('dollycurve');
  };

  const importCameraJson = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const raw = JSON.parse(await file.text());
      setCameraAction(importCameraActionFromJson(raw));
      setCurrentFrame(1);
      setDollyEnabled(true);
      setCameraPreset('dollycurve');
    } catch (error) {
      console.error('Failed to import camera action', error);
    } finally {
      event.target.value = '';
    }
  };

  const exportCameraJson = () => {
    downloadJson('echuu-dollycurve-camera-action.json', cameraJson);
  };

  const buildTimelinePayload = () => ({
    kind: 'echuu-vrm-cinematic-timeline',
    version: 1,
    exportedAt: new Date().toISOString(),
    fps: cameraAction.fps,
    durationFrames: timelineDuration,
    currentFrame,
    activeAvatarClipId: activeAvatarClip?.id ?? null,
    activeCameraClipId: activeCameraClip?.id ?? null,
    clips: timelineClips.map(normalizeTimelineClip),
    assets: {
      activeCharacterId,
      characters: characters.map((item) => ({ id: item.id, name: item.name, url: item.url })),
      animations: animations.map((item) => ({ id: item.id, name: item.name, url: item.url })),
      hdr: { url: DEFAULT_HDR, backgroundRotation: [0, Math.PI / 2, 0] },
    },
    camera: {
      dollycurve: cameraJson,
      fallbackPreset: cameraPreset,
    },
    runtimeContract: {
      frameUnit: 'integer frame at fps',
      avatarSelection: 'Use the last enabled avatar clip whose [startFrame, startFrame + durationFrames) contains current frame.',
      cameraSelection: 'Use dollycurve when cameraMode is dollycurve; otherwise use cameraPreset.',
      clipLocalTime: '(currentFrame - startFrame + offsetFrame) / fps * speed',
    },
  });

  const exportTimelineJson = () => {
    downloadJson('echuu-vrm-cinematic-timeline.json', buildTimelinePayload());
  };

  const importTimelineJson = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const raw = JSON.parse(await file.text());
      const importedClips = Array.isArray(raw?.clips) ? raw.clips.map(normalizeTimelineClip) : [];
      if (Array.isArray(raw?.assets?.characters)) {
        setCharacters(raw.assets.characters);
        if (raw.assets.activeCharacterId) setActiveCharacterId(raw.assets.activeCharacterId);
      }
      if (Array.isArray(raw?.assets?.animations)) {
        setAnimations(raw.assets.animations);
        if (raw.assets.animations[0]?.id) setActiveAnimationId(raw.assets.animations[0].id);
      }
      if (importedClips.length) {
        setTimelineClips(importedClips);
        setSelectedTimelineClipId(importedClips[0].id);
      }
      if (typeof raw?.currentFrame === 'number') setCurrentFrame(raw.currentFrame);
      if (raw?.camera?.dollycurve) setCameraAction(importCameraActionFromJson(raw.camera.dollycurve));
      if (raw?.camera?.fallbackPreset) setCameraPreset(raw.camera.fallbackPreset);
    } catch (error) {
      console.error('Failed to import timeline json', error);
    } finally {
      event.target.value = '';
    }
  };

  const buildMigrationPayload = () => ({
    kind: 'echuu-vrm-dressing-room-migration',
    version: 1,
    exportedAt: new Date().toISOString(),
    target: {
      app: 'echuu-ux-r3f-vite',
      route: '/vrm-dressing-room',
      notes: [
        'VRM0 is normalized with VRMUtils.rotateVRM0; runtime expects avatar forward to be +Z.',
        'Keep vrm.update(delta) in the render loop after mixer.update(delta).',
        'Object URLs from uploaded files are session-local; copy the original assets into public assets before migration.',
      ],
    },
    assets: {
      activeCharacterId,
      characters: characters.map((item) => ({ id: item.id, name: item.name, url: item.url, isActive: item.id === activeCharacterId })),
      hdr: { url: DEFAULT_HDR, backgroundRotation: [0, Math.PI / 2, 0] },
      animations: animations.map((item, index) => ({
        index,
        id: item.id,
        name: item.name,
        url: item.url,
        isActive: item.id === activeAnimationId,
      })),
    },
    playback: {
      activeAnimationId,
      loop,
      timeScale,
      currentFrame,
      fps: cameraAction.fps,
    },
    timeline: buildTimelinePayload(),
    renderSettings: settings,
    model: {
      info: modelInfo,
      bounds,
      activeCharacter: activeCharacter ? { id: activeCharacter.id, name: activeCharacter.name, url: activeCharacter.url } : null,
      transform: {
        position: [settings.modelX, settings.modelY, settings.modelZ],
        rotationEuler: [settings.modelRotX, settings.modelRotY, settings.modelRotZ],
        scale: settings.modelScale,
      },
    },
    camera: {
      preset: cameraPreset,
      dollyEnabled,
      currentFrame,
      dollycurve: cameraJson,
    },
    retarget: {
      report,
      implementation: '../lib/vrmRetarget.ts',
    },
  });

  const extractBlenderFcurves = () => cameraJson.fcurves.map((curve) => ({
    dataPath: curve.rnaPath,
    arrayIndex: curve.arrayIndex,
    keyframes: curve.keyframes.map((key) => ({
      frame: key.vec[1][0],
      value: key.vec[1][1],
      interpolation: key.ipo,
      handleLeft: key.vec[0],
      handleRight: key.vec[2],
    })),
  }));

  const buildBlenderPayload = () => ({
    kind: 'echuu-blender-transfer',
    version: 1,
    exportedAt: new Date().toISOString(),
    coordinateSystem: {
      source: 'Three.js / R3F',
      avatarForward: '+Z after VRMUtils.rotateVRM0 normalization',
      rotationUnit: 'radians',
      scaleUnit: 'scene units',
      note: 'Blender import scripts should map Three camera/location axes according to the target scene convention.',
    },
    model: {
      vrmName: activeCharacter?.name ?? 'unknown',
      activeCharacterId: activeCharacter?.id ?? null,
      characters: characters.map((item) => ({ id: item.id, name: item.name, url: item.url })),
      transform: {
        location: [settings.modelX, settings.modelY, settings.modelZ],
        rotationEuler: [settings.modelRotX, settings.modelRotY, settings.modelRotZ],
        scale: [settings.modelScale, settings.modelScale, settings.modelScale],
      },
      vrmVersion: modelInfo?.version ?? 'unknown',
      normalizedFacing: modelInfo?.normalizedFacing ?? '+Z',
      bounds,
    },
    animationQueue: animations.map((item, index) => ({
      index,
      id: item.id,
      name: item.name,
      url: item.url,
      active: item.id === activeAnimationId,
    })),
    cameraAction: {
      fps: cameraAction.fps,
      currentFrame,
      fcurves: extractBlenderFcurves(),
      rawDollycurve: cameraJson,
    },
    timeline: {
      durationFrames: timelineDuration,
      clips: timelineClips.map(normalizeTimelineClip),
      activeAvatarClipId: activeAvatarClip?.id ?? null,
      activeCameraClipId: activeCameraClip?.id ?? null,
    },
    render: {
      exposure: settings.exposure,
      hdr: DEFAULT_HDR,
      hdrBackgroundRotation: [0, Math.PI / 2, 0],
      visualEffects: {
        mode: settings.avatarEffectMode,
        strength: settings.avatarEffectStrength,
        granularity: settings.avatarEffectGranularity,
        color: settings.avatarEffectColor,
      },
      lights: {
        environment: settings.envIntensity,
        ambient: settings.ambient,
        key: settings.key,
        rim: settings.rim,
      },
    },
  });

  const applyTransferJson = (raw: TransferJson) => {
    const nextSettings = Object.fromEntries(
      Object.entries({
        ...raw.renderSettings,
        ...raw.model?.transform,
      }).filter(([, value]) => value !== undefined)
    ) as Partial<RenderSettings>;
    setSettings((current) => ({ ...current, ...nextSettings }));
    if (typeof raw.playback?.loop === 'boolean') setLoop(raw.playback.loop);
    if (typeof raw.playback?.timeScale === 'number') setTimeScale(raw.playback.timeScale);
    if (raw.playback?.activeAnimationId) setActiveAnimationId(raw.playback.activeAnimationId);
    if (raw.camera?.preset) setCameraPreset(raw.camera.preset);
    if (typeof raw.camera?.dollyEnabled === 'boolean') setDollyEnabled(raw.camera.dollyEnabled);
    if (typeof raw.camera?.currentFrame === 'number') setCurrentFrame(raw.camera.currentFrame);
    if (raw.camera?.dollycurve) setCameraAction(importCameraActionFromJson(raw.camera.dollycurve));
    if (Array.isArray(raw.assets?.characters)) {
      setCharacters(raw.assets.characters);
      if (raw.assets.activeCharacterId) setActiveCharacterId(raw.assets.activeCharacterId);
    }
    if (Array.isArray(raw.assets?.animations)) {
      setAnimations(raw.assets.animations);
      if (raw.playback?.activeAnimationId) setActiveAnimationId(raw.playback.activeAnimationId);
    }
    if (Array.isArray(raw.timeline?.clips)) {
      const importedClips = raw.timeline.clips.map(normalizeTimelineClip);
      setTimelineClips(importedClips);
      setSelectedTimelineClipId(importedClips[0]?.id ?? null);
    }
  };

  const importTransferJson = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const raw = JSON.parse(await file.text());
      if (raw?.kind === 'echuu-blender-transfer') {
        applyTransferJson({
          camera: {
            dollycurve: raw.cameraAction?.rawDollycurve,
            currentFrame: raw.cameraAction?.currentFrame,
            preset: 'dollycurve',
            dollyEnabled: true,
          },
          assets: {
            characters: raw.model?.characters,
            activeCharacterId: raw.model?.activeCharacterId,
            animations: raw.animationQueue?.map((item: any) => ({
              id: item.id ?? item.name,
              name: item.name,
              url: item.url,
            })),
          },
          timeline: {
            durationFrames: raw.timeline?.durationFrames,
            clips: raw.timeline?.clips,
          },
          renderSettings: {
            avatarEffectMode: raw.render?.visualEffects?.mode,
            avatarEffectStrength: raw.render?.visualEffects?.strength,
            avatarEffectGranularity: raw.render?.visualEffects?.granularity,
            avatarEffectColor: raw.render?.visualEffects?.color,
          },
          model: {
            transform: {
              modelX: raw.model?.transform?.location?.[0],
              modelY: raw.model?.transform?.location?.[1],
              modelZ: raw.model?.transform?.location?.[2],
              modelRotX: raw.model?.transform?.rotationEuler?.[0],
              modelRotY: raw.model?.transform?.rotationEuler?.[1],
              modelRotZ: raw.model?.transform?.rotationEuler?.[2],
              modelScale: raw.model?.transform?.scale?.[0],
            },
          },
        });
      } else {
        applyTransferJson(raw);
      }
    } catch (error) {
      console.error('Failed to import transfer json', error);
    } finally {
      event.target.value = '';
    }
  };

  const exportMigrationJson = () => {
    downloadJson('echuu-vrm-dressing-room-migration.json', buildMigrationPayload());
  };

  const exportBlenderJson = () => {
    downloadJson('echuu-blender-transfer.json', buildBlenderPayload());
  };

  return (
    <>
      {isIntroActive && (
        <div className={`vrm-splash-gate ${introFadeOut ? 'fade-out' : ''}`} onPointerDown={(e) => e.stopPropagation()}>
          <div className="vrm-splash-gate__left" />
          <div className="vrm-splash-gate__right" />
          <div className="vrm-splash-content">
            <div className="vrm-splash-logo-wrap">
              <div className="vrm-splash-lissajous">
                <svg viewBox="0 0 100 100" className="vrm-splash-svg">
                  <path d={generateLissajousPath()} fill="none" stroke="#8bffea" strokeWidth="1.2" className="vrm-splash-path" />
                </svg>
              </div>
              <div className="vrm-splash-star font-puntino">✦</div>
            </div>
            
            <h2 className="vrm-splash-title font-futura">ECHUU // DRESSING_ROOM</h2>
            <span className="vrm-splash-version font-mondwest">SYSTEM BOOT v2.04 // BONE_MATRIX_ACTIVE</span>
            
            <div className="vrm-splash-progress-bar">
               <div className="vrm-splash-progress-fill" />
            </div>
            
            <div className="vrm-splash-logs font-mondwest">
              <span className="animate-pulse">LOADING CORE VRM RESOURCES... SUCCESS</span>
              <span>MAPPING SKELETON WITH MIXAMO RETARGETING... SUCCESS</span>
              <span>SYNCHRONIZING AUDIO CHANNELS WITH MOSS FREQUENCY... OK</span>
              <span className="text-[#8bffea] font-semibold">SYSTEM SECURE // CLICK TO ENTER DRESSING STUDIO</span>
            </div>

            <button
              type="button"
              className="vrm-splash-enter-btn font-futura"
              onClick={() => {
                setIntroFadeOut(true);
                setTimeout(() => setIsIntroActive(false), 800);
              }}
            >
              ENTER STUDIO →
            </button>
          </div>
        </div>
      )}

      <LabShell
        className="vrm-room"
      topbar={(
        <ChromeTopbar
          characterName={activeCharacter?.name ?? 'No character'}
          clipLabel={activeClipLabel}
          currentFrame={currentFrame}
          totalFrames={timelineDuration}
          onExportQuick={exportTimelineJson}
        />
      )}

      library={<LibraryRail />}

      viewport={(
        <>
        <AudioEngine
          playing={playing}
          currentFrame={currentFrame}
          fps={cameraAction.fps}
          clips={timelineClips
            .filter((clip) => clip.track === 'audio' && clip.enabled)
            .map((clip) => {
              const audio = audios.find((item) => item.id === clip.sourceAudioId);
              if (!audio) return null;
              return {
                id: clip.id,
                url: audio.url,
                startFrame: clip.startFrame,
                durationFrames: clip.durationFrames,
                offsetFrame: clip.offsetFrame,
                enabled: clip.enabled,
                volume: clip.volume,
              };
            })
            .filter(Boolean) as Parameters<typeof AudioEngine>[0]['clips']}
        />
        <PlayerFrame
          currentFrame={currentFrame}
          totalFrames={timelineDuration}
          fps={cameraAction.fps}
          badgeTitle={activeAnimation?.name ?? 'No animation'}
          badgeSubtitle={`${effectiveDollyEnabled ? `Dolly frame ${currentFrame.toFixed(1)}` : effectiveCameraPreset === 'free' ? 'Free observe' : `Camera ${effectiveCameraPreset}`}${settings.avatarEffectMode !== 'none' ? ` / FX ${settings.avatarEffectMode}` : ''}`}
          onSeek={(frame) => {
            setCurrentFrame(frame);
            setPlaying(false);
          }}
          overlays={<GizmoToolbar mode={gizmoMode} onChange={setGizmoMode} />}
        >
          <ViewportCanvas
            canvasRef={canvasRef}
            modelUrl={activeCharacter?.url ?? DEFAULT_VRM}
            animation={activeAnimation}
            playing={playing}
            timeScale={activeTimelineSpeed}
            loop={loop}
            animationTimeSeconds={activeAnimationTimeSeconds}
            settings={settings}
            cameraAction={cameraAction}
            cameraPreset={effectiveCameraPreset}
            dollyEnabled={effectiveDollyEnabled}
            dollyTime={dollyTime}
            restartSignal={animationRevision + (activeAvatarClip ? activeAvatarClip.startFrame + activeAvatarClip.durationFrames : 0)}
            bounds={bounds}
            hdrUrl={DEFAULT_HDR}
            overlayTitle=""
            overlaySubtitle=""
            gizmoMode={gizmoMode}
            onVrmLoaded={() => undefined}
            onModelInfo={setModelInfo}
            onBounds={setBounds}
            onReport={setReport}
            onSelectActor={() => setGizmoMode((mode) => mode ?? 'translate')}
            onTransformChange={(patch) => {
              setSettings((current) => ({ ...current, ...patch }));
            }}
          />
        </PlayerFrame>
        </>
      )}

      inspector={(
      <InspectorPanel2
        active={inspectorTab as InspectorTabId}
        onChange={(next) => setInspectorTab(next as InspectorTab)}
        camera={(
            <div className="vrm-panel-block">
              <h2>Camera</h2>
              <p className="vrm-panel-note">6 view keeps the avatar centered from current model transform.</p>
              <div className="vrm-camera-grid vrm-camera-grid--six">
                {sixViewPresets.map(({ preset, label }) => (
                  <button
                    key={preset}
                    className={!dollyEnabled && cameraPreset === preset ? 'active' : ''}
                    onClick={() => {
                      setDollyEnabled(false);
                      setCameraPreset(preset);
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="vrm-camera-grid vrm-camera-grid--utility">
                {(['free', 'orbit'] as CameraPreset[]).map((preset) => (
                  <button
                    key={preset}
                    className={!dollyEnabled && cameraPreset === preset ? 'active' : ''}
                    onClick={() => {
                      setDollyEnabled(false);
                      setCameraPreset(preset);
                    }}
                  >
                    {preset === 'free' ? 'Free Observe' : 'Orbit 3/4'}
                  </button>
                ))}
              </div>
              <ControlRow label="View Y" value={settings.viewAnchorY} min={-0.65} max={0.18} step={0.01} onChange={(value) => updateSetting('viewAnchorY', value)} />
              <ControlRow label="View dist" value={settings.viewDistance} min={1.8} max={4.4} step={0.05} onChange={(value) => updateSetting('viewDistance', value)} />
              <div className="vrm-button-row">
                <button className={dollyEnabled ? 'active' : ''} onClick={() => { setDollyEnabled((value) => !value); setCameraPreset('dollycurve'); }}>
                  Dollycurve
                </button>
                <button onClick={exportCameraJson}>Export JSON</button>
                <label className="vrm-mini-file">
                  <input type="file" accept=".json,application/json" onChange={importCameraJson} />
                  Import
                </label>
              </div>
              <div className="vrm-key-row">
                {[1, 55, 110].map((frame) => <button key={frame} onClick={() => jumpCameraKey(frame)}>F{frame}</button>)}
              </div>
            </div>
        )}
        model={(
            <div className="vrm-panel-block">
              <h2>Model</h2>
              <ControlRow label="Scale" value={settings.modelScale} min={0.45} max={1.8} step={0.01} onChange={(value) => updateSetting('modelScale', value)} />
              <ControlRow label="Y offset" value={settings.modelY} min={-2} max={2} step={0.01} onChange={(value) => updateSetting('modelY', value)} />
              <ControlRow label="Rotate Y" value={settings.modelRotY} min={-Math.PI} max={Math.PI} step={0.01} onChange={(value) => updateSetting('modelRotY', value)} />
              <div className="vrm-coordinate-grid">
                <NumberField label="X" value={settings.modelX} onChange={(value) => updateSetting('modelX', value)} />
                <NumberField label="Y" value={settings.modelY} onChange={(value) => updateSetting('modelY', value)} />
                <NumberField label="Z" value={settings.modelZ} onChange={(value) => updateSetting('modelZ', value)} />
                <NumberField label="Rot X" value={settings.modelRotX} onChange={(value) => updateSetting('modelRotX', value)} />
                <NumberField label="Rot Y" value={settings.modelRotY} onChange={(value) => updateSetting('modelRotY', value)} />
                <NumberField label="Rot Z" value={settings.modelRotZ} onChange={(value) => updateSetting('modelRotZ', value)} />
                <NumberField label="Scale" value={settings.modelScale} onChange={(value) => updateSetting('modelScale', value)} />
              </div>
              <div className="vrm-model-meta">
                <span>VRM {modelInfo?.version ?? 'loading'}</span>
                <span>Facing normalized to {modelInfo?.normalizedFacing ?? '+Z'}</span>
              </div>
              <div className="vrm-button-row">
                <button className={settings.showGrid ? 'active' : ''} onClick={() => updateSetting('showGrid', !settings.showGrid)}>Grid</button>
                <button className={settings.showStats ? 'active' : ''} onClick={() => updateSetting('showStats', !settings.showStats)}>Stats</button>
                <button className={settings.transparentBackground ? 'active' : ''} onClick={() => updateSetting('transparentBackground', !settings.transparentBackground)}>Alpha BG</button>
              </div>
            </div>
        )}
        render={(
            <div className="vrm-panel-block">
              <h2>Render</h2>
              <ControlRow label="Exposure" value={settings.exposure} min={0.4} max={1.8} step={0.05} onChange={(value) => updateSetting('exposure', value)} />
              <ControlRow label="HDR light" value={settings.envIntensity} min={0} max={3} step={0.05} onChange={(value) => updateSetting('envIntensity', value)} />
              <ControlRow label="Ambient" value={settings.ambient} min={0} max={2} step={0.05} onChange={(value) => updateSetting('ambient', value)} />
              <ControlRow label="Key light" value={settings.key} min={0} max={4} step={0.05} onChange={(value) => updateSetting('key', value)} />
              <ControlRow label="Rim light" value={settings.rim} min={0} max={3} step={0.05} onChange={(value) => updateSetting('rim', value)} />
            </div>
        )}
        fx={(
            <div className="vrm-panel-block">
              <h2>Visual FX</h2>
              <select
                value={settings.avatarEffectMode}
                onChange={(event) => updateSetting('avatarEffectMode', event.target.value as AvatarEffectMode)}
              >
                <option value="none">Original render</option>
                <option value="outline">Outer outline</option>
                <option value="poster">Purple poster silhouette</option>
                <option value="bitmap">Blue bitmap blocks</option>
                <option value="ascii">ASCII monitor</option>
                <option value="sprint">Sprint halftone</option>
              </select>
              <div className="vrm-color-field">
                <span>Color</span>
                <input
                  type="color"
                  value={settings.avatarEffectColor}
                  onChange={(event) => updateSetting('avatarEffectColor', event.target.value)}
                />
                <b>{settings.avatarEffectColor}</b>
              </div>
              <ControlRow label="Strength" value={settings.avatarEffectStrength} min={0} max={1} step={0.01} onChange={(value) => updateSetting('avatarEffectStrength', value)} />
              <ControlRow label="Granular" value={settings.avatarEffectGranularity} min={6} max={36} step={1} onChange={(value) => updateSetting('avatarEffectGranularity', value)} />
              <div className="vrm-effect-presets">
                <button
                  className={settings.avatarEffectMode === 'outline' ? 'active' : ''}
                  onClick={() => setSettings((current) => ({ ...current, avatarEffectMode: 'outline', avatarEffectColor: '#8bffea', avatarEffectStrength: 0.72, avatarEffectGranularity: 14 }))}
                >
                  Neon Edge
                </button>
                <button
                  className={settings.avatarEffectMode === 'sprint' ? 'active' : ''}
                  onClick={() => setSettings((current) => ({ ...current, avatarEffectMode: 'sprint', avatarEffectColor: '#3d0bc4', avatarEffectStrength: 0.82, avatarEffectGranularity: 24 }))}
                >
                  Sprint
                </button>
                <button
                  className={settings.avatarEffectMode === 'bitmap' ? 'active' : ''}
                  onClick={() => setSettings((current) => ({ ...current, avatarEffectMode: 'bitmap', avatarEffectColor: '#1599f5', avatarEffectStrength: 0.68, avatarEffectGranularity: 20 }))}
                >
                  Bitmap
                </button>
              </div>
            </div>
        )}
        exportPanel={(
            <div className="vrm-panel-block">
              <h2>Export / Transfer</h2>
              <div className="vrm-transfer-grid">
                <button className={recording ? 'active' : ''} onClick={toggleManualRecording}>
                  {recording ? 'Stop Recording' : 'Record Preview'}
                </button>
                <button onClick={recordTimeline} disabled={recording}>Record Timeline</button>
                <button onClick={exportMigrationJson}>Export Vite Config</button>
                <button onClick={exportBlenderJson}>Export Blender JSON</button>
                <label className="vrm-mini-file">
                  <input type="file" accept=".json,application/json" onChange={importTransferJson} />
                  Import Transfer
                </label>
              </div>
              <p className="vrm-room-copy">导出包含模型坐标、镜头曲线、动画队列、HDR/光照和 retarget 结果。视频拍摄会保存当前 canvas 为 WebM。</p>
              <p className="vrm-recording-status">{recordingStatus}</p>
            </div>
        )}
        retarget={(
            <div className="vrm-panel-block">
              <h2>Retarget</h2>
              {report ? (
                <dl className="vrm-report">
                  <div><dt>Clip</dt><dd>{report.clipName}</dd></div>
                  <div><dt>Raw tracks</dt><dd>{report.rawTracks}</dd></div>
                  <div><dt>Mapped</dt><dd>{report.mappedTracks}</dd></div>
                  <div><dt>Duration</dt><dd>{report.duration.toFixed(2)}s</dd></div>
                  {report.error ? <p>{report.error}</p> : null}
                </dl>
              ) : <p className="vrm-room-copy">等待 VRM 与 FBX 加载。</p>}
            </div>
        )}
      />
      )}

      timeline={(
      <div className="vrm-bottom-dock">
        <TimelineToolbar
          playing={playing}
          loop={loop}
          timeScale={timeScale}
          currentFrame={currentFrame}
          totalFrames={timelineDuration}
          fps={cameraAction.fps}
          recording={recording}
          recordingStatus={recording ? `Recording ${recordingMode}` : recordingStatus}
          onPlayToggle={() => setPlaying((value) => !value)}
          onRestart={() => setAnimationRevision((value) => value + 1)}
          onLoopToggle={() => setLoop((value) => !value)}
          onTimeScaleChange={setTimeScale}
          onStepFrame={(delta) => setCurrentFrame((frame) => Math.max(1, Math.min(timelineDuration, frame + delta)))}
          onManualRecord={toggleManualRecording}
          onTimelineRecord={recordTimeline}
          onExportTimeline={exportTimelineJson}
          onExportCamera={exportCameraJson}
          onExportBlender={exportBlenderJson}
          onExportMigration={exportMigrationJson}
          onImportTransfer={importTransferJson}
          onImportTimeline={importTimelineJson}
          onImportCamera={importCameraJson}
          zoom={timelineZoom}
          onZoomChange={setTimelineZoom}
        />
        <div className="vrm-bottom-head vrm-bottom-head--compact">
          <div className="vrm-tabs vrm-tabs--compact" role="tablist" aria-label="Timeline editors">
            {timelineTabs.map((tab) => (
              <button
                key={tab.id}
                className={timelineTab === tab.id ? 'active' : ''}
                onClick={() => setTimelineTab(tab.id)}
                role="tab"
                aria-selected={timelineTab === tab.id}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <div className="vrm-bottom-meta">
            <span>{timelineClips.length} clips</span>
            <span>{effectiveDollyEnabled ? 'Dolly active' : `View ${effectiveCameraPreset}`}</span>
          </div>
        </div>
        <div className="vrm-bottom-content">
          {timelineTab === 'timeline' ? (
            <TimelineComposer
              clips={timelineClips}
              selectedClipId={selectedTimelineClipId}
              currentFrame={currentFrame}
              durationFrames={timelineDuration}
              characters={characters}
              animations={animations}
              onSelectClip={setSelectedTimelineClipId}
              onUpdateClip={updateTimelineClip}
              onDeleteClip={deleteTimelineClip}
              onDuplicateClip={duplicateTimelineClip}
              onAddAvatarClip={addAvatarClip}
              onAddCameraClip={addCameraClip}
              onAddAudioClip={addAudioClip}
              audios={audios}
              onFrameChange={(frame) => {
                setCurrentFrame(frame);
                setPlaying(false);
              }}
              onExport={exportTimelineJson}
              onImport={importTimelineJson}
            />
          ) : (
            <DollyCurveEditors
              action={cameraAction}
              currentFrame={currentFrame}
              setCurrentFrame={setCurrentFrame}
              onChanged={() => undefined}
            />
          )}
        </div>
      </div>
      )}
    />
    </>
  );
}
