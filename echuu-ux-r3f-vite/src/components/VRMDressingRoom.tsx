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
import { ChevronDown, ChevronUp, GripVertical } from 'lucide-react';
import { Fragment, type ChangeEvent, type CSSProperties, type MutableRefObject, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BlendFunction, KernelSize } from 'postprocessing';
import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { LUTCubeLoader } from 'three/examples/jsm/loaders/LUTCubeLoader.js';
import { LUT3dlLoader } from 'three/examples/jsm/loaders/LUT3dlLoader.js';
import { driver } from 'driver.js';
import 'driver.js/dist/driver.css';
import * as ColorWheel from 'react-hsv-ring';
import { remapAnimationToVrm } from '../lib/vrmRetarget';
import { publicUrl } from '../lib/publicUrl';
import { LabShell } from './lab/shell/LabShell';
import { ChromeTopbar } from './lab/topbar/ChromeTopbar';
import { LabProductDialogs } from './lab/topbar/LabProductDialogs';
import { TimelineToolbar } from './lab/topbar/TimelineToolbar';
import { UpdateReminder } from './lab/topbar/UpdateReminder';
import { LibraryRail } from './lab/library/LibraryRail';
import {
  isEchuuAssetDrag,
  readAssetPayload,
  readDragPayload,
  targetTrackKindFor,
  writeAssetPayload,
  type AssetPayload,
} from './lab/timeline/dnd/payloadDrop';
import { dropEventToFrame } from './lab/timeline/dnd/frameMath';
import { Timeline as LabTimeline } from './lab/timeline/Timeline';
import { useLabTimelineBridge } from './lab/timeline/useLabTimelineBridge';
import {
  evaluateActiveBlendshapeValues as evaluateActiveLabBlendshapeValues,
  findActiveTimelineClip as findActiveLabTimelineClip,
} from './lab/timeline/timelinePlayback';
import { useTimelineStore } from './lab/store/useTimelineStore';
import { InspectorPanel2, type InspectorTabId } from './lab/inspector/InspectorPanel2';
import { SelectionProperties } from './lab/inspector/SelectionProperties';
import { SceneOutliner } from './lab/sceneObjects/SceneOutliner';
import { useSceneObjectBridge } from './lab/sceneObjects/useSceneObjectBridge';
import { createSceneContentFromPayload } from './lab/sceneObjects/viewportAssetDrop';
import { useLibraryStore } from './lab/store/useLibraryStore';
import { useSceneObjectStore } from './lab/store/useSceneObjectStore';
import { useSelectionStore } from './lab/store/useSelectionStore';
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
import { cloneCameraActionWithCapturedKey, type CameraKeySnapshot } from './lab/viewport/cameraKeyframes';
import { useI18n } from '../hooks/use-i18n';
import { Player as RemotionPlayer } from '@remotion/player';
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

type TimelineTrack = 'avatar' | 'camera' | 'audio' | 'blendshape';

type TimelineRow = {
  id: string;
  kind: TimelineTrack;
  label: string;
  characterId?: string;
};

type TimelineClip = {
  id: string;
  track: TimelineTrack;
  trackRowId?: string;
  label: string;
  startFrame: number;
  durationFrames: number;
  enabled: boolean;
  sourceCharacterId?: string;
  sourceAnimationId?: string;
  sourceAudioId?: string;
  sourceBlendshape?: string;
  blendValue?: number;
  bezierInX?: number;
  bezierInY?: number;
  bezierOutX?: number;
  bezierOutY?: number;
  cameraPreset?: CameraPreset;
  cameraMode?: 'preset' | 'dollycurve';
  sourceCameraAssetId?: string;
  cameraActionJson?: unknown;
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
  postProcessingEnabled: boolean;
  ppAvatarFxEnabled: boolean;
  ppColorAdjustEnabled: boolean;
  ppCurveLutEnabled: boolean;
  ppImportedLutEnabled: boolean;
  cssBrightness: number;
  cssContrast: number;
  cssSaturation: number;
  cssHueRotate: number;
  cssSepia: number;
  ppHue: number;
  ppSaturation: number;
  ppBrightness: number;
  ppContrast: number;
  curveEnabled: boolean;
  curveMaster: number;
  curveR: number;
  curveG: number;
  curveB: number;
  curveA: number;
  curvePointsMaster: number[];
  curvePointsR: number[];
  curvePointsG: number[];
  curvePointsB: number[];
  liftX: number;
  liftY: number;
  liftStrength: number;
  gammaX: number;
  gammaY: number;
  gammaStrength: number;
  gainX: number;
  gainY: number;
  gainStrength: number;
  lutEnabled: boolean;
  lutTetrahedral: boolean;
};

type AvatarEffectMode = 'none' | 'outline' | 'poster' | 'bitmap' | 'ascii' | 'sprint';
type CameraPreset = 'free' | 'orbit' | 'front' | 'back' | 'left' | 'right' | 'top' | 'bottom' | 'dollycurve';
type DrivenCameraPreset = Exclude<CameraPreset, 'free' | 'dollycurve'>;
type InspectorTab = 'camera' | 'layers' | 'model' | 'render' | 'fx' | 'export' | 'retarget';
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
    cameras?: import('./lab/domain/types').CameraAsset[];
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

type EchuuProjectPackage = {
  kind: 'echuu-project-package';
  version: 1;
  schemaVersion: 'echuu.project.v1';
  exportedAt: string;
  fileExtension: '.echuu';
  mimeType: 'application/vnd.echuu+json';
  integrity?: {
    algorithm: 'SHA-256';
    hash: string;
    covers: 'package-without-integrity';
  };
  manifest: {
    app: 'echuu-ux-r3f-vite';
    route: '/vrm-dressing-room';
    rights: string;
    title: string;
    activeCharacterId: string | null;
    activeAnimationId: string | null;
    fps: number;
    durationFrames: number;
    clipCount: number;
    effects: {
      postProcessingEnabled: boolean;
      curveEnabled: boolean;
      importedLutEnabled: boolean;
      avatarFxEnabled: boolean;
    };
    ecosystemTargets: Array<'echuu' | 'vite-r3f' | 'blender'>;
  };
  aiReconstruction: {
    goal: string;
    entryComponent: string;
    rules: string[];
    requiredRuntime: string[];
    r3fReplayContract: {
      canvas: Record<string, unknown>;
      frameEvaluation: Record<string, string>;
      avatar: Record<string, unknown>;
      camera: Record<string, unknown>;
      render: Record<string, unknown>;
      postProcessing: Record<string, unknown>;
    };
  };
  scene: {
    transfer: TransferJson;
    timeline: unknown;
    migration: unknown;
    blender: unknown;
  };
};

const DEFAULT_VRM = publicUrl('assets/loading/corynorootbone.vrm');
const DEFAULT_FBX = publicUrl('assets/loading/Running.fbx');
const DEFAULT_HDR = publicUrl('assets/loading/HDR_IntoTheClouds__38_.HDR');
const DRESSING_ROOM_TOUR_KEY = 'echuu-vrm-dressing-room-tour-v1';
const ECHUU_PROJECT_KIND = 'echuu-project-package';
const ECHUU_SCHEMA_VERSION = 'echuu.project.v1';

const defaultAnimations: AnimationItem[] = [
  { id: 'running', name: 'Running.fbx', url: DEFAULT_FBX },
];

const defaultCharacters: CharacterItem[] = [
  { id: 'cory', name: 'corynorootbone.vrm', url: DEFAULT_VRM },
];

const defaultTimelineRows: TimelineRow[] = [
  { id: 'row-avatar', kind: 'avatar', label: 'Avatar', characterId: 'cory' },
  { id: 'row-camera', kind: 'camera', label: 'Camera' },
  { id: 'row-audio', kind: 'audio', label: 'Audio' },
  { id: 'row-blend', kind: 'blendshape', label: 'Blend' },
];

const defaultTimelineClips: TimelineClip[] = [
  {
    id: 'avatar-running-intro',
    track: 'avatar',
    trackRowId: 'row-avatar',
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
    trackRowId: 'row-camera',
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

const defaultBlendshapeOptions = [
  'aa',
  'ih',
  'ou',
  'ee',
  'oh',
  'blink',
  'happy',
  'angry',
  'sad',
  'relaxed',
] as const;

const defaultBlendshapePriority = new Map<string, number>(defaultBlendshapeOptions.map((name, index) => [name, index]));

function isUsefulBlendshapeName(name: string) {
  const trimmed = name.trim();
  return trimmed.length > 0 && !/^\d+$/.test(trimmed);
}

function sortBlendshapeOptions(names: Iterable<string>) {
  return [...new Set([...names].map((name) => name.trim()).filter(isUsefulBlendshapeName))].sort((a, b) => {
    const priorityA = defaultBlendshapePriority.get(a);
    const priorityB = defaultBlendshapePriority.get(b);
    if (priorityA !== undefined || priorityB !== undefined) {
      return (priorityA ?? Number.MAX_SAFE_INTEGER) - (priorityB ?? Number.MAX_SAFE_INTEGER);
    }
    return a.localeCompare(b);
  });
}

function collectVrmBlendshapeOptions(vrm: VRM) {
  const names = new Set<string>(defaultBlendshapeOptions);
  const manager = (vrm as unknown as {
    expressionManager?: {
      expressionMap?: Record<string, unknown> | Map<string, unknown>;
      expressions?: Array<{ expressionName?: string; presetName?: string; name?: string }>;
    };
    blendShapeProxy?: {
      blendShapeGroups?: Array<{ name?: string; presetName?: string }>;
      _blendShapeGroups?: Array<{ name?: string; presetName?: string }>;
    };
  });

  const expressionMap = manager.expressionManager?.expressionMap;
  if (expressionMap instanceof Map) {
    expressionMap.forEach((_, key) => names.add(key));
  } else if (expressionMap) {
    Object.keys(expressionMap).forEach((key) => names.add(key));
  }

  (manager.expressionManager?.expressions ?? []).forEach((expression) => {
    const name = expression.expressionName ?? expression.presetName ?? expression.name;
    if (name) names.add(name);
  });

  const blendShapeGroups = [
    ...(manager.blendShapeProxy?.blendShapeGroups ?? []),
    ...(manager.blendShapeProxy?._blendShapeGroups ?? []),
  ];
  blendShapeGroups.forEach((group) => {
    if (group.name) names.add(group.name);
    if (group.presetName) names.add(group.presetName);
  });

  vrm.scene.traverse((object) => {
    const mesh = object as THREE.Mesh & { morphTargetDictionary?: Record<string, number> };
    Object.keys(mesh.morphTargetDictionary ?? {}).forEach((name) => names.add(name));
  });

  return sortBlendshapeOptions(names);
}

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
  postProcessingEnabled: true,
  ppAvatarFxEnabled: true,
  ppColorAdjustEnabled: true,
  ppCurveLutEnabled: true,
  ppImportedLutEnabled: true,
  cssBrightness: 100,
  cssContrast: 100,
  cssSaturation: 100,
  cssHueRotate: 0,
  cssSepia: 0,
  ppHue: 0,
  ppSaturation: 0,
  ppBrightness: 0,
  ppContrast: 0,
  curveEnabled: false,
  curveMaster: 1,
  curveR: 1,
  curveG: 1,
  curveB: 1,
  curveA: 1,
  curvePointsMaster: [0, 0.25, 0.5, 0.75, 1],
  curvePointsR: [0, 0.25, 0.5, 0.75, 1],
  curvePointsG: [0, 0.25, 0.5, 0.75, 1],
  curvePointsB: [0, 0.25, 0.5, 0.75, 1],
  liftX: 0,
  liftY: 0,
  liftStrength: 0,
  gammaX: 0,
  gammaY: 0,
  gammaStrength: 0,
  gainX: 0,
  gainY: 0,
  gainStrength: 0,
  lutEnabled: false,
  lutTetrahedral: true,
};

function applyCurveGamma(value: number, gamma: number) {
  const safe = Math.max(0.05, gamma);
  return Math.pow(THREE.MathUtils.clamp(value, 0, 1), 1 / safe);
}

function sampleCurvePoints(points: number[], t: number) {
  const safeT = THREE.MathUtils.clamp(t, 0, 1);
  if (!Array.isArray(points) || points.length < 2) return safeT;
  const maxIndex = points.length - 1;
  const scaled = safeT * maxIndex;
  const i = Math.floor(scaled);
  const frac = scaled - i;
  const i0 = Math.max(0, i - 1);
  const i1 = Math.max(0, Math.min(i, maxIndex));
  const i2 = Math.max(0, Math.min(i + 1, maxIndex));
  const i3 = Math.max(0, Math.min(i + 2, maxIndex));
  const p0 = THREE.MathUtils.clamp(points[i0] ?? safeT, 0, 1);
  const p1 = THREE.MathUtils.clamp(points[i1] ?? safeT, 0, 1);
  const p2 = THREE.MathUtils.clamp(points[i2] ?? safeT, 0, 1);
  const p3 = THREE.MathUtils.clamp(points[i3] ?? safeT, 0, 1);
  const frac2 = frac * frac;
  const frac3 = frac2 * frac;
  const out = 0.5 * (
    (2 * p1)
    + (-p0 + p2) * frac
    + (2 * p0 - 5 * p1 + 4 * p2 - p3) * frac2
    + (-p0 + 3 * p1 - 3 * p2 + p3) * frac3
  );
  return THREE.MathUtils.clamp(out, 0, 1);
}

function hsvToRgb01(h: number, s: number, v: number): [number, number, number] {
  const hh = ((h % 1) + 1) % 1;
  const c = v * s;
  const x = c * (1 - Math.abs(((hh * 6) % 2) - 1));
  const m = v - c;
  let r = 0;
  let g = 0;
  let b = 0;
  if (hh < 1 / 6) [r, g, b] = [c, x, 0];
  else if (hh < 2 / 6) [r, g, b] = [x, c, 0];
  else if (hh < 3 / 6) [r, g, b] = [0, c, x];
  else if (hh < 4 / 6) [r, g, b] = [0, x, c];
  else if (hh < 5 / 6) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return [r + m, g + m, b + m];
}

function wheelTint(x: number, y: number) {
  const sat = THREE.MathUtils.clamp(Math.sqrt(x * x + y * y), 0, 1);
  if (sat < 1e-4) return [1, 1, 1] as const;
  const hue = ((Math.atan2(y, x) / (Math.PI * 2)) + 1) % 1;
  const [r, g, b] = hsvToRgb01(hue, sat, 1);
  return [r, g, b] as const;
}

function wheelXYToHex(x: number, y: number) {
  const sat = THREE.MathUtils.clamp(Math.sqrt(x * x + y * y), 0, 1);
  if (sat < 1e-4) return '#ffffff';
  const hue = ((Math.atan2(y, x) / (Math.PI * 2)) + 1) % 1;
  const [r, g, b] = hsvToRgb01(hue, sat, 1);
  return `#${new THREE.Color(r, g, b).getHexString()}`;
}

function wheelHexToXY(hex: string): [number, number] {
  const color = new THREE.Color(hex);
  const hsl = { h: 0, s: 0, l: 0 };
  color.getHSL(hsl);
  const sat = THREE.MathUtils.clamp(hsl.s, 0, 1);
  if (sat < 1e-4) return [0, 0];
  const angle = hsl.h * Math.PI * 2;
  return [Math.cos(angle) * sat, Math.sin(angle) * sat];
}

function createRgbaCurveLutTexture(settings: RenderSettings, size = 32) {
  const total = size * size * size * 4;
  const data = new Uint8Array(total);
  const liftTint = wheelTint(settings.liftX, settings.liftY);
  const gammaTint = wheelTint(settings.gammaX, settings.gammaY);
  const gainTint = wheelTint(settings.gainX, settings.gainY);
  let ptr = 0;
  for (let b = 0; b < size; b += 1) {
    for (let g = 0; g < size; g += 1) {
      for (let r = 0; r < size; r += 1) {
        const rf = r / (size - 1);
        const gf = g / (size - 1);
        const bf = b / (size - 1);
        const af = 1;
        const master = Math.max(0.05, settings.curveMaster);
        const masterR = sampleCurvePoints(settings.curvePointsMaster, rf);
        const masterG = sampleCurvePoints(settings.curvePointsMaster, gf);
        const masterB = sampleCurvePoints(settings.curvePointsMaster, bf);
        const curveR = sampleCurvePoints(settings.curvePointsR, masterR);
        const curveG = sampleCurvePoints(settings.curvePointsG, masterG);
        const curveB = sampleCurvePoints(settings.curvePointsB, masterB);
        const outR = applyCurveGamma(applyCurveGamma(curveR, settings.curveR), master);
        const outG = applyCurveGamma(applyCurveGamma(curveG, settings.curveG), master);
        const outB = applyCurveGamma(applyCurveGamma(curveB, settings.curveB), master);
        const outA = applyCurveGamma(af, settings.curveA);
        let lggR = outR + (liftTint[0] - 1) * settings.liftStrength * 0.35;
        let lggG = outG + (liftTint[1] - 1) * settings.liftStrength * 0.35;
        let lggB = outB + (liftTint[2] - 1) * settings.liftStrength * 0.35;

        const gammaR = THREE.MathUtils.clamp(1 + (gammaTint[0] - 1) * settings.gammaStrength * 0.7, 0.05, 8);
        const gammaG = THREE.MathUtils.clamp(1 + (gammaTint[1] - 1) * settings.gammaStrength * 0.7, 0.05, 8);
        const gammaB = THREE.MathUtils.clamp(1 + (gammaTint[2] - 1) * settings.gammaStrength * 0.7, 0.05, 8);
        lggR = Math.pow(Math.max(lggR, 0.0001), 1 / gammaR);
        lggG = Math.pow(Math.max(lggG, 0.0001), 1 / gammaG);
        lggB = Math.pow(Math.max(lggB, 0.0001), 1 / gammaB);

        const gainR = 1 + (gainTint[0] - 1) * settings.gainStrength * 0.7;
        const gainG = 1 + (gainTint[1] - 1) * settings.gainStrength * 0.7;
        const gainB = 1 + (gainTint[2] - 1) * settings.gainStrength * 0.7;
        lggR *= gainR;
        lggG *= gainG;
        lggB *= gainB;

        data[ptr] = Math.round(THREE.MathUtils.clamp(lggR, 0, 1) * 255);
        data[ptr + 1] = Math.round(THREE.MathUtils.clamp(lggG, 0, 1) * 255);
        data[ptr + 2] = Math.round(THREE.MathUtils.clamp(lggB, 0, 1) * 255);
        data[ptr + 3] = Math.round(THREE.MathUtils.clamp(outA, 0, 1) * 255);
        ptr += 4;
      }
    }
  }
  const texture = new THREE.Data3DTexture(data, size, size, size);
  texture.format = THREE.RGBAFormat;
  texture.type = THREE.UnsignedByteType;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.unpackAlignment = 1;
  texture.needsUpdate = true;
  return texture;
}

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

function evaluateBlendshapeValues(clips: TimelineClip[], frame: number) {
  const blendshapeClips = clips
    .filter((clip) => clip.enabled && clip.track === 'blendshape' && clip.sourceBlendshape)
    .map((clip) => ({
      frame: clip.startFrame,
      end: clip.startFrame + clip.durationFrames,
      name: clip.sourceBlendshape as string,
      value: THREE.MathUtils.clamp(Number(clip.blendValue ?? 0), 0, 1),
      bezierInX: THREE.MathUtils.clamp(Number(clip.bezierInX ?? 0.33), 0.05, 0.95),
      bezierInY: THREE.MathUtils.clamp(Number(clip.bezierInY ?? 0), -1, 1),
      bezierOutX: THREE.MathUtils.clamp(Number(clip.bezierOutX ?? 0.33), 0.05, 0.95),
      bezierOutY: THREE.MathUtils.clamp(Number(clip.bezierOutY ?? 0), -1, 1),
    }));

  if (blendshapeClips.length === 0) return {} as Record<string, number>;

  const groups = new Map<string, Array<{
    frame: number;
    end: number;
    value: number;
    bezierInX: number;
    bezierInY: number;
    bezierOutX: number;
    bezierOutY: number;
  }>>();
  for (const item of blendshapeClips) {
    const bucket = groups.get(item.name) ?? [];
    bucket.push({
      frame: item.frame,
      end: item.end,
      value: item.value,
      bezierInX: item.bezierInX,
      bezierInY: item.bezierInY,
      bezierOutX: item.bezierOutX,
      bezierOutY: item.bezierOutY,
    });
    groups.set(item.name, bucket);
  }

  const result: Record<string, number> = {};
  for (const [name, points] of groups.entries()) {
    points.sort((a, b) => a.frame - b.frame);
    const active = points.find((item) => frame >= item.frame && frame < item.end);
    if (active) {
      result[name] = active.value;
      continue;
    }

    const prev = [...points].reverse().find((item) => item.frame <= frame);
    const next = points.find((item) => item.frame > frame);
    if (prev && next && next.frame > prev.frame) {
      const delta = next.frame - prev.frame;
      const xTarget = frame - prev.frame;
      const p0x = 0;
      const p0y = prev.value;
      const p1x = delta * prev.bezierOutX;
      const p1y = THREE.MathUtils.clamp(prev.value + prev.bezierOutY, 0, 1);
      const p2x = delta - (delta * next.bezierInX);
      const p2y = THREE.MathUtils.clamp(next.value + next.bezierInY, 0, 1);
      const p3x = delta;
      const p3y = next.value;
      let low = 0;
      let high = 1;
      for (let i = 0; i < 14; i += 1) {
        const mid = (low + high) * 0.5;
        const inv = 1 - mid;
        const xAtMid = (
          inv * inv * inv * p0x
          + 3 * inv * inv * mid * p1x
          + 3 * inv * mid * mid * p2x
          + mid * mid * mid * p3x
        );
        if (xAtMid < xTarget) low = mid;
        else high = mid;
      }
      const t = (low + high) * 0.5;
      const inv = 1 - t;
      const y = (
        inv * inv * inv * p0y
        + 3 * inv * inv * t * p1y
        + 3 * inv * t * t * p2y
        + t * t * t * p3y
      );
      result[name] = THREE.MathUtils.clamp(y, 0, 1);
    } else if (prev) {
      result[name] = prev.value;
    }
  }
  return result;
}

function textToBlendshapeFrames(input: string, language: 'zh' | 'en' | 'ja') {
  const text = input.trim();
  if (!text) return [] as Array<{ blendshape: string; duration: number; value: number }>;
  const languagePresets = {
    zh: ['aa', 'oh', 'ee', 'ih', 'ou'],
    en: ['aa', 'ih', 'ee', 'oh', 'ou'],
    ja: ['aa', 'ih', 'ee', 'oh', 'ou'],
  } as const;
  const items: Array<{ blendshape: string; duration: number; value: number }> = [];
  const cycle = languagePresets[language];
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    const lower = ch.toLowerCase();
    let blendshape = cycle[i % cycle.length];
    if (language === 'en') {
      if (/[iiy]/.test(lower)) blendshape = 'ih';
      else if (/[u]/.test(lower)) blendshape = 'ou';
      else if (/[wo]/.test(lower)) blendshape = 'oh';
      else if (/[e]/.test(lower)) blendshape = 'ee';
      else if (/[a]/.test(lower)) blendshape = 'aa';
      else if (/[mnbp]/.test(lower)) blendshape = 'ou';
    } else if (language === 'zh') {
      if (/[a]/.test(lower)) blendshape = 'aa';
      else if (/[e]/.test(lower)) blendshape = 'ee';
      else if (/[i]/.test(lower)) blendshape = 'ih';
      else if (/[o]/.test(lower)) blendshape = 'oh';
      else if (/[uüv]/.test(lower)) blendshape = 'ou';
      else if (/[\u4e00-\u9fff]/.test(ch)) blendshape = cycle[i % cycle.length];
    } else if (language === 'ja') {
      if (/[あア]/.test(ch)) blendshape = 'aa';
      else if (/[いイ]/.test(ch)) blendshape = 'ih';
      else if (/[うウ]/.test(ch)) blendshape = 'ou';
      else if (/[えエ]/.test(ch)) blendshape = 'ee';
      else if (/[おオ]/.test(ch)) blendshape = 'oh';
      else if (/[ぁぃぅぇぉゃゅょ]/.test(ch)) blendshape = cycle[(i + 1) % cycle.length];
    }
    items.push({ blendshape, duration: 4, value: 0.85 });
  }
  return items;
}

async function decodeAudioEnergyFrames(url: string, fps: number) {
  const Ctx = window.AudioContext || (window as any).webkitAudioContext;
  if (!Ctx) throw new Error('AudioContext is not supported');
  const context = new Ctx();
  try {
    const response = await fetch(url);
    const bufferRaw = await response.arrayBuffer();
    const audioBuffer = await context.decodeAudioData(bufferRaw);
    const channel = audioBuffer.getChannelData(0);
    const samplesPerFrame = Math.max(1, Math.floor(audioBuffer.sampleRate / Math.max(1, fps)));
    const energies: number[] = [];
    for (let offset = 0; offset < channel.length; offset += samplesPerFrame) {
      const end = Math.min(channel.length, offset + samplesPerFrame);
      let sum = 0;
      for (let i = offset; i < end; i += 1) {
        const sample = channel[i];
        sum += sample * sample;
      }
      const rms = Math.sqrt(sum / Math.max(1, end - offset));
      energies.push(rms);
    }
    const sorted = [...energies].sort((a, b) => a - b);
    const p95 = sorted[Math.max(0, Math.floor(sorted.length * 0.95) - 1)] ?? 1;
    const safeScale = p95 > 1e-6 ? p95 : 1;
    return energies.map((value) => THREE.MathUtils.clamp(value / safeScale, 0, 1));
  } finally {
    void context.close();
  }
}

function defaultRowIdForTrack(track: TimelineTrack) {
  if (track === 'avatar') return 'row-avatar';
  if (track === 'camera') return 'row-camera';
  if (track === 'audio') return 'row-audio';
  return 'row-blend';
}

function clipBelongsToRow(clip: TimelineClip, row: TimelineRow) {
  return (clip.trackRowId ?? defaultRowIdForTrack(clip.track)) === row.id;
}

function normalizeTimelineClip(clip: TimelineClip): TimelineClip {
  return {
    ...clip,
    trackRowId: clip.trackRowId ?? defaultRowIdForTrack(clip.track),
    startFrame: Math.max(1, Math.round(clip.startFrame || 1)),
    durationFrames: Math.max(1, Math.round(clip.durationFrames || 1)),
    offsetFrame: Math.max(0, Math.round(clip.offsetFrame ?? 0)),
    speed: Math.max(0.05, Number(clip.speed ?? 1)),
    blendIn: Math.max(0, Math.round(clip.blendIn ?? 0)),
    blendOut: Math.max(0, Math.round(clip.blendOut ?? 0)),
    blendValue: THREE.MathUtils.clamp(Number(clip.blendValue ?? 0), 0, 1),
    bezierInX: THREE.MathUtils.clamp(Number(clip.bezierInX ?? 0.33), 0.05, 0.95),
    bezierInY: THREE.MathUtils.clamp(Number(clip.bezierInY ?? 0), -1, 1),
    bezierOutX: THREE.MathUtils.clamp(Number(clip.bezierOutX ?? 0.33), 0.05, 0.95),
    bezierOutY: THREE.MathUtils.clamp(Number(clip.bezierOutY ?? 0), -1, 1),
    enabled: clip.enabled !== false,
  };
}

function downloadJson(filename: string, payload: unknown, mimeType = 'application/json') {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: mimeType });
  downloadBlob(filename, blob);
}

function downloadText(filename: string, source: string, type = 'text/plain') {
  const blob = new Blob([source], { type });
  downloadBlob(filename, blob);
}

async function sha256Hex(source: string) {
  if (typeof crypto === 'undefined' || !crypto.subtle) return '';
  const data = new TextEncoder().encode(source);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

function withoutIntegrity(payload: EchuuProjectPackage): EchuuProjectPackage {
  const { integrity: _integrity, ...rest } = payload;
  return rest as EchuuProjectPackage;
}

async function attachEchuuIntegrity(payload: EchuuProjectPackage): Promise<EchuuProjectPackage> {
  const hash = await sha256Hex(JSON.stringify(withoutIntegrity(payload)));
  if (!hash) return payload;
  return {
    ...payload,
    integrity: {
      algorithm: 'SHA-256',
      hash,
      covers: 'package-without-integrity',
    },
  };
}

async function verifyEchuuIntegrity(payload: EchuuProjectPackage) {
  if (!payload.integrity?.hash) return true;
  const hash = await sha256Hex(JSON.stringify(withoutIntegrity(payload)));
  return !hash || hash === payload.integrity.hash;
}

function buildViteR3FCompositionSource() {
  return `import { Canvas, useFrame } from '@react-three/fiber';
import { Environment } from '@react-three/drei';
import { VRMLoaderPlugin, VRMUtils, type VRM } from '@pixiv/three-vrm';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { Suspense, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';

type EchuuClip = {
  track: 'avatar' | 'camera' | 'audio' | 'blendshape';
  label: string;
  startFrame: number;
  durationFrames: number;
  sourceCharacterId?: string;
  sourceAnimationId?: string;
  sourceBlendshape?: string;
  blendValue?: number;
  cameraMode?: 'preset' | 'dollycurve';
  cameraPreset?: string;
  offsetFrame?: number;
  speed?: number;
  enabled?: boolean;
};

export type EchuuCompositionConfig = {
  fps: number;
  durationFrames: number;
  assets: {
    activeCharacterId: string;
    characters: Array<{ id: string; name: string; url: string }>;
    animations: Array<{ id: string; name: string; url: string }>;
    hdr: { url: string; backgroundRotation: [number, number, number] };
  };
  timeline: { clips: EchuuClip[] };
  renderSettings: {
    modelX: number;
    modelY: number;
    modelZ: number;
    modelRotX: number;
    modelRotY: number;
    modelRotZ: number;
    modelScale: number;
    envIntensity: number;
    ambient: number;
    key: number;
    rim: number;
    exposure: number;
  };
};

function useCurrentAvatarClip(config: EchuuCompositionConfig, frame: number) {
  return useMemo(() => {
    return [...config.timeline.clips]
      .filter((clip) => clip.enabled !== false && clip.track === 'avatar' && frame >= clip.startFrame && frame < clip.startFrame + clip.durationFrames)
      .sort((a, b) => b.startFrame - a.startFrame)[0] ?? null;
  }, [config, frame]);
}

function Avatar({ config, frame }: { config: EchuuCompositionConfig; frame: number }) {
  const group = useRef<THREE.Group>(null);
  const mixer = useRef<THREE.AnimationMixer | null>(null);
  const vrmRef = useRef<VRM | null>(null);
  const clip = useCurrentAvatarClip(config, frame);
  const character = config.assets.characters.find((item) => item.id === (clip?.sourceCharacterId ?? config.assets.activeCharacterId)) ?? config.assets.characters[0];
  const motion = config.assets.animations.find((item) => item.id === clip?.sourceAnimationId) ?? config.assets.animations[0];

  useEffect(() => {
    let disposed = false;
    const loader = new GLTFLoader();
    loader.register((parser) => new VRMLoaderPlugin(parser));
    loader.load(character.url, (gltf) => {
      if (disposed) return;
      const vrm = gltf.userData.vrm as VRM;
      VRMUtils.rotateVRM0(vrm);
      vrm.scene.position.set(config.renderSettings.modelX, config.renderSettings.modelY, config.renderSettings.modelZ);
      vrm.scene.rotation.set(config.renderSettings.modelRotX, config.renderSettings.modelRotY, config.renderSettings.modelRotZ);
      vrm.scene.scale.setScalar(config.renderSettings.modelScale);
      group.current?.clear();
      group.current?.add(vrm.scene);
      vrmRef.current = vrm;
      mixer.current = new THREE.AnimationMixer(vrm.scene);
    });
    return () => {
      disposed = true;
      mixer.current?.stopAllAction();
      group.current?.clear();
    };
  }, [character.url, config.renderSettings]);

  useEffect(() => {
    if (!motion?.url || !mixer.current) return;
    const loader = new FBXLoader();
    loader.load(motion.url, (fbx) => {
      const sourceClip = fbx.animations[0];
      if (!sourceClip || !mixer.current) return;
      mixer.current.stopAllAction();
      mixer.current.clipAction(sourceClip).reset().play();
    });
  }, [motion?.url]);

  useFrame((_, delta) => {
    const localTime = clip ? ((frame - clip.startFrame + (clip.offsetFrame ?? 0)) / config.fps) * (clip.speed ?? 1) : frame / config.fps;
    if (mixer.current) mixer.current.setTime(localTime);
    vrmRef.current?.update(delta);
  });

  return <group ref={group} />;
}

export function EchuuVrmComposition({ config, frame }: { config: EchuuCompositionConfig; frame: number }) {
  return (
    <Canvas camera={{ position: [0, 1.45, 4.15], fov: 34 }} gl={{ alpha: true, antialias: true }}>
      <color attach="background" args={['#dff7ff']} />
      <ambientLight intensity={config.renderSettings.ambient} />
      <directionalLight position={[2, 4, 3]} intensity={config.renderSettings.key} />
      <directionalLight position={[-2, 2, -2]} intensity={config.renderSettings.rim} />
      <Suspense fallback={null}>
        <Environment files={config.assets.hdr.url} background backgroundRotation={config.assets.hdr.backgroundRotation} environmentIntensity={config.renderSettings.envIntensity} />
        <Avatar config={config} frame={frame} />
      </Suspense>
    </Canvas>
  );
}
`;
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

type TimelineRowBand = {
  rowId: string;
  rowIndex: number;
  top: number;
  bottom: number;
};

function collectTimelineRowBands(board: HTMLElement, rows: TimelineRow[]): TimelineRowBand[] {
  return rows.map((row, rowIndex) => {
    const label = board.querySelector<HTMLElement>(`.vrm-track-label[data-row-id="${row.id}"]`);
    const track = board.querySelector<HTMLElement>(`.vrm-edit-track[data-row-id="${row.id}"]`);
    const r1 = label?.getBoundingClientRect();
    const r2 = track?.getBoundingClientRect();
    if (!r1 && !r2) {
      return { rowId: row.id, rowIndex, top: 0, bottom: 0 };
    }
    const top = Math.min(r1?.top ?? Number.POSITIVE_INFINITY, r2?.top ?? Number.POSITIVE_INFINITY);
    const bottom = Math.max(r1?.bottom ?? Number.NEGATIVE_INFINITY, r2?.bottom ?? Number.NEGATIVE_INFINITY);
    return { rowId: row.id, rowIndex, top, bottom };
  });
}

function resolveInsertIndexFromClientY(clientY: number, bands: TimelineRowBand[]): number {
  if (bands.length === 0) return 0;
  for (const band of bands) {
    if (band.bottom <= band.top) continue;
    const mid = band.top + (band.bottom - band.top) / 2;
    if (clientY < mid) return band.rowIndex;
  }
  return bands.length;
}

type AssetDropIntent =
  | { mode: 'insert'; insertIndex: number }
  | { mode: 'clip'; row: TimelineRow };

function resolveAssetDropIntent(
  clientY: number,
  rows: TimelineRow[],
  payload: { kind: string; id: string },
  bands: TimelineRowBand[],
): AssetDropIntent {
  const expectedKind = payload.kind === 'blendshape'
    ? 'blendshape'
    : targetTrackKindFor(payload as AssetPayload);

  if (!expectedKind || bands.length === 0) {
    return { mode: 'insert', insertIndex: rows.length };
  }

  for (const band of bands) {
    if (band.bottom <= band.top) continue;
    if (clientY < band.top) {
      return { mode: 'insert', insertIndex: band.rowIndex };
    }
    if (clientY <= band.bottom) {
      const row = rows[band.rowIndex];
      const height = band.bottom - band.top;
      const ratio = height > 0 ? (clientY - band.top) / height : 0.5;
      if (row.kind === expectedKind && ratio >= 0.25 && ratio <= 0.75) {
        return { mode: 'clip', row };
      }
      if (ratio < 0.5) return { mode: 'insert', insertIndex: band.rowIndex };
      return { mode: 'insert', insertIndex: band.rowIndex + 1 };
    }
  }

  return { mode: 'insert', insertIndex: rows.length };
}

function resolveRowHoverFromClientY(clientY: number, bands: TimelineRowBand[]): string | null {
  for (const band of bands) {
    if (band.bottom <= band.top) continue;
    if (clientY < band.top || clientY > band.bottom) continue;
    const height = band.bottom - band.top;
    const ratio = height > 0 ? (clientY - band.top) / height : 0.5;
    if (ratio >= 0.25 && ratio <= 0.75) return band.rowId;
    return null;
  }
  return null;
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
  onAddBlendshapeClip,
  onFrameChange,
  onExport,
  onImport,
  activeCharacterId,
  activeAnimationId,
  setTimelineClips,
  timelineRows,
  setTimelineRows,
  fps,
  blendshapeOptions,
  splitToolActive,
  onSplitAtFrame,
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
  onAddBlendshapeClip: () => void;
  onFrameChange: (frame: number) => void;
  onExport: () => void;
  onImport: (event: ChangeEvent<HTMLInputElement>) => void;
  activeCharacterId: string;
  activeAnimationId: string;
  setTimelineClips: React.Dispatch<React.SetStateAction<TimelineClip[]>>;
  timelineRows: TimelineRow[];
  setTimelineRows: React.Dispatch<React.SetStateAction<TimelineRow[]>>;
  fps: number;
  blendshapeOptions: readonly string[];
  splitToolActive: boolean;
  onSplitAtFrame: (track: TimelineTrack, frame: number) => boolean;
}) {
  const { t } = useI18n();
  const timelineBoardRef = useRef<HTMLDivElement>(null);
  const selectedClip = clips.find((clip) => clip.id === selectedClipId) ?? null;
  const [dragHoverRowId, setDragHoverRowId] = useState<string | null>(null);
  const [newTrackHover, setNewTrackHover] = useState(false);
  const [assetInsertIndex, setAssetInsertIndex] = useState<number | null>(null);
  const [trackReorderEdge, setTrackReorderEdge] = useState<{ rowId: string; edge: 'top' | 'bottom' } | null>(null);
  const [rowReorderActive, setRowReorderActive] = useState(false);
  const rowReorderSourceRef = useRef<string | null>(null);
  const trackColumnOffsetPx = 56;
  const boardPaddingPx = 6;
  const rulerHeightPx = 28;
  const playheadHandleHeightPx = 15;
  const playheadRatio = Math.max(0, Math.min(1, (currentFrame - 1) / Math.max(1, durationFrames)));
  const playheadLeft = `calc(${trackColumnOffsetPx}px + ${boardPaddingPx}px + (100% - ${trackColumnOffsetPx + boardPaddingPx * 2}px) * ${playheadRatio})`;

  const formatRulerClock = (frame: number, timelineFps: number) => {
    const totalSeconds = Math.max(0, Math.floor(frame / timelineFps));
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  };

  const ticks = [];
  const timelineFps = fps || 30;
  for (let frame = 0; frame <= durationFrames; frame += 10) {
    const leftPercent = `${(frame / durationFrames) * 100}%`;
    const isSecond = frame % timelineFps === 0;
    ticks.push(
      <div
        key={`tick-${frame}`}
        className={`vrm-ruler-tick ${isSecond ? 'vrm-ruler-tick--second' : 'vrm-ruler-tick--sub'}`}
        style={{ left: leftPercent }}
      />
    );
    if (isSecond) {
      ticks.push(
        <div
          key={`label-${frame}`}
          className="vrm-ruler-tick-label"
          style={{ left: leftPercent }}
        >
          {formatRulerClock(frame, timelineFps)}
        </div>
      );
    }
  }

  const scrubToClientX = useCallback((clientX: number, rect: DOMRect) => {
    const px = clientX - rect.left;
    const ratio = Math.max(0, Math.min(1, px / Math.max(1, rect.width)));
    onFrameChange(Math.max(1, Math.round(ratio * durationFrames)));
  }, [durationFrames, onFrameChange]);

  const getScrubRect = useCallback(() => {
    const board = timelineBoardRef.current;
    const ruler = board?.querySelector('.vrm-timeline-ruler') as HTMLElement | null;
    return ruler?.getBoundingClientRect() ?? board?.getBoundingClientRect();
  }, []);

  const beginTimelineScrub = useCallback((clientX: number) => {
    const rect = getScrubRect();
    if (!rect) return;
    scrubToClientX(clientX, rect);
    const handlePointerMove = (moveEvent: PointerEvent) => scrubToClientX(moveEvent.clientX, rect);
    const handlePointerUp = () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
  }, [getScrubRect, scrubToClientX]);

  const handleRulerPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    beginTimelineScrub(event.clientX);
  };

  const handlePlayheadPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    beginTimelineScrub(event.clientX);
  };

  const insertRowAt = useCallback((row: TimelineRow, insertIndex: number) => {
    setTimelineRows((current) => {
      const index = Math.max(0, Math.min(current.length, insertIndex));
      return [...current.slice(0, index), row, ...current.slice(index)];
    });
  }, [setTimelineRows]);

  const reorderRow = useCallback((sourceId: string, toIndex: number) => {
    setTimelineRows((current) => {
      const fromIndex = current.findIndex((row) => row.id === sourceId);
      if (fromIndex < 0) return current;
      let target = Math.max(0, Math.min(current.length, toIndex));
      if (fromIndex < target) target -= 1;
      if (target === fromIndex) return current;
      const next = [...current];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(target, 0, moved);
      return next;
    });
  }, [setTimelineRows]);

  const moveRow = useCallback((rowId: string, direction: 'up' | 'down') => {
    setTimelineRows((current) => {
      const fromIndex = current.findIndex((row) => row.id === rowId);
      if (fromIndex < 0) return current;
      const toIndex = direction === 'up' ? fromIndex - 1 : fromIndex + 1;
      if (toIndex < 0 || toIndex >= current.length) return current;
      const next = [...current];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
  }, [setTimelineRows]);

  const beginRowReorderPointer = useCallback((event: React.PointerEvent<HTMLElement>, rowId: string) => {
    event.preventDefault();
    event.stopPropagation();
    const grip = event.currentTarget;
    try {
      grip.setPointerCapture(event.pointerId);
    } catch {
      // ignore
    }
    rowReorderSourceRef.current = rowId;
    setRowReorderActive(true);

    const onMove = (moveEvent: PointerEvent) => {
      const board = timelineBoardRef.current;
      if (!board) return;
      const bands = collectTimelineRowBands(board, timelineRows);
      const insertIndex = resolveInsertIndexFromClientY(moveEvent.clientY, bands);
      setAssetInsertIndex(insertIndex);
      if (bands.length === 0) {
        setTrackReorderEdge(null);
        return;
      }
      const edgeRowIndex = insertIndex >= bands.length ? bands.length - 1 : insertIndex;
      const edgeRow = bands[edgeRowIndex];
      setTrackReorderEdge({
        rowId: edgeRow.rowId,
        edge: insertIndex > edgeRow.rowIndex ? 'bottom' : 'top',
      });
    };

    const onUp = (upEvent: PointerEvent) => {
      const board = timelineBoardRef.current;
      const sourceId = rowReorderSourceRef.current;
      if (board && sourceId) {
        const bands = collectTimelineRowBands(board, timelineRows);
        const target = resolveInsertIndexFromClientY(upEvent.clientY, bands);
        reorderRow(sourceId, target);
      }
      rowReorderSourceRef.current = null;
      setRowReorderActive(false);
      setAssetInsertIndex(null);
      setTrackReorderEdge(null);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    onMove(event.nativeEvent);
  }, [reorderRow, timelineRows]);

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

  const allowAssetDrag = (event: React.DragEvent) => {
    if (!isEchuuAssetDrag(event.dataTransfer.types)) return false;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
    return true;
  };

  const applyDropPayload = useCallback((
    row: TimelineRow,
    payload: { kind: string; id: string },
    frame: number,
  ) => {
    if (row.kind === 'avatar') {
      if (payload.kind === 'character') {
        const char = characters.find((item) => item.id === payload.id) ?? characters[0];
        setTimelineRows((current) => current.map((item) => (
          item.id === row.id
            ? {
              ...item,
              characterId: payload.id,
              label: char?.name.replace(/\.[^.]+$/, '') ?? item.label,
            }
            : item
        )));
        const sourceAnimation = animations.find((item) => item.id === (selectedClip?.sourceAnimationId ?? activeAnimationId)) ?? animations[0];
        const clip: TimelineClip = normalizeTimelineClip({
          id: makeTimelineId('avatar'),
          track: 'avatar',
          trackRowId: row.id,
          label: `${char?.name.replace(/\.[^.]+$/, '') ?? 'Character'} / ${sourceAnimation?.name.replace(/\.[^.]+$/, '') ?? 'Motion'}`,
          sourceCharacterId: payload.id,
          sourceAnimationId: sourceAnimation?.id,
          startFrame: frame,
          durationFrames: 72,
          offsetFrame: 0,
          speed: 1,
          blendIn: 6,
          blendOut: 6,
          enabled: true,
        });
        setTimelineClips((current) => [...current, clip]);
        onSelectClip(clip.id);
        return;
      }
      if (payload.kind === 'motion') {
        const motion = animations.find((item) => item.id === payload.id) ?? animations[0];
        const sourceCharacter = characters.find((item) => item.id === (row.characterId ?? selectedClip?.sourceCharacterId ?? activeCharacterId)) ?? characters[0];
        const clip: TimelineClip = normalizeTimelineClip({
          id: makeTimelineId('avatar'),
          track: 'avatar',
          trackRowId: row.id,
          label: `${sourceCharacter?.name.replace(/\.[^.]+$/, '') ?? 'Character'} / ${motion?.name.replace(/\.[^.]+$/, '') ?? 'Motion'}`,
          sourceCharacterId: sourceCharacter?.id,
          sourceAnimationId: payload.id,
          startFrame: frame,
          durationFrames: 72,
          offsetFrame: 0,
          speed: 1,
          blendIn: 6,
          blendOut: 6,
          enabled: true,
        });
        setTimelineClips((current) => [...current, clip]);
        onSelectClip(clip.id);
      }
      return;
    }

    if (row.kind === 'camera' && payload.kind === 'camera-preset') {
      const preset = payload.id;
      const clip: TimelineClip = normalizeTimelineClip({
        id: makeTimelineId('camera'),
        track: 'camera',
        trackRowId: row.id,
        label: preset === 'dollycurve' ? 'Dollycurve move' : `${preset} camera`,
        cameraMode: preset === 'dollycurve' ? 'dollycurve' : 'preset',
        cameraPreset: preset as CameraPreset,
        startFrame: frame,
        durationFrames: 60,
        blendIn: 8,
        blendOut: 8,
        enabled: true,
      });
      setTimelineClips((current) => [...current, clip]);
      onSelectClip(clip.id);
      return;
    }

    if (row.kind === 'audio' && payload.kind === 'audio') {
      const audio = audios.find((item) => item.id === payload.id);
      const trackFps = fps || 30;
      const clipDuration = audio?.durationSeconds
        ? Math.max(1, Math.round(audio.durationSeconds * trackFps))
        : 90;
      const clip: TimelineClip = normalizeTimelineClip({
        id: makeTimelineId('audio'),
        track: 'audio',
        trackRowId: row.id,
        label: audio?.name.replace(/\.[^.]+$/, '') ?? 'Audio clip',
        sourceAudioId: payload.id,
        startFrame: frame,
        durationFrames: clipDuration,
        offsetFrame: 0,
        speed: 1,
        volume: 1,
        enabled: true,
      });
      setTimelineClips((current) => [...current, clip]);
      onSelectClip(clip.id);
      return;
    }

    if (row.kind === 'blendshape' && payload.kind === 'blendshape') {
      const clip: TimelineClip = normalizeTimelineClip({
        id: makeTimelineId('blendshape'),
        track: 'blendshape',
        trackRowId: row.id,
        label: `${payload.id} Keyframe`,
        sourceBlendshape: payload.id,
        blendValue: 0.8,
        bezierInX: 0.33,
        bezierInY: 0,
        bezierOutX: 0.33,
        bezierOutY: 0,
        startFrame: frame,
        durationFrames: 4,
        enabled: true,
      });
      setTimelineClips((current) => [...current, clip]);
      onSelectClip(clip.id);
    }
  }, [
    activeAnimationId,
    activeCharacterId,
    animations,
    audios,
    characters,
    fps,
    onSelectClip,
    selectedClip?.sourceAnimationId,
    selectedClip?.sourceCharacterId,
    setTimelineClips,
    setTimelineRows,
  ]);

  const createRowFromPayload = useCallback((
    payload: { kind: string; id: string },
    frame: number,
    insertIndex = timelineRows.length,
  ) => {
    if (payload.kind === 'blendshape') {
      const rowId = makeTimelineId('blendshape');
      const row: TimelineRow = { id: rowId, kind: 'blendshape', label: payload.id };
      insertRowAt(row, insertIndex);
      applyDropPayload(row, payload, frame);
      return;
    }

    const assetPayload = payload as AssetPayload;
    const kind = targetTrackKindFor(assetPayload);
    if (!kind) return;
    if (kind === 'overlay') return;

    if (kind === 'avatar') {
      const characterId = assetPayload.kind === 'character'
        ? assetPayload.id
        : (characters.find((item) => item.id === activeCharacterId)?.id ?? characters[0]?.id);
      if (!characterId) return;
      const character = characters.find((item) => item.id === characterId);
      const rowId = makeTimelineId('avatar');
      const row: TimelineRow = {
        id: rowId,
        kind: 'avatar',
        label: character?.name.replace(/\.[^.]+$/, '') ?? 'Avatar',
        characterId,
      };
      insertRowAt(row, insertIndex);
      applyDropPayload(row, payload, frame);
      return;
    }

    const rowId = makeTimelineId(kind);
    const row: TimelineRow = {
      id: rowId,
      kind,
      label: kind === 'camera' ? 'Camera' : 'Audio',
    };
    insertRowAt(row, insertIndex);
    applyDropPayload(row, payload, frame);
  }, [activeCharacterId, applyDropPayload, characters, insertRowAt, timelineRows.length]);

  const resolveDropFrame = useCallback((clientX: number, board: HTMLElement) => {
    const ruler = board.querySelector('.vrm-timeline-ruler') as HTMLElement | null;
    const trackLane = board.querySelector('.vrm-edit-track') as HTMLElement | null;
    const rect = (ruler ?? trackLane ?? board).getBoundingClientRect();
    return Math.max(1, dropEventToFrame(clientX, rect, durationFrames));
  }, [durationFrames]);

  const commitAssetDrop = useCallback((
    payload: { kind: string; id: string },
    frame: number,
    row: TimelineRow | null,
    createNewRow: boolean,
    insertIndex?: number,
  ) => {
    if (createNewRow || !row) {
      createRowFromPayload(payload, frame, insertIndex ?? timelineRows.length);
      return;
    }

    const expectedKind = payload.kind === 'blendshape'
      ? 'blendshape'
      : targetTrackKindFor(payload as AssetPayload);
    if (expectedKind && expectedKind !== row.kind) {
      const rowIndex = timelineRows.findIndex((item) => item.id === row.id);
      createRowFromPayload(payload, frame, rowIndex >= 0 ? rowIndex + 1 : timelineRows.length);
      return;
    }

    applyDropPayload(row, payload, frame);
  }, [applyDropPayload, createRowFromPayload, timelineRows]);

  const handleAssetDrop = useCallback((
    event: React.DragEvent<HTMLElement>,
    row: TimelineRow | null,
    createNewRow: boolean,
  ) => {
    event.preventDefault();
    setDragHoverRowId(null);
    setNewTrackHover(false);
    const payload = readDragPayload(event.dataTransfer);
    if (!payload) return;

    const board = event.currentTarget.closest('.vrm-timeline-board') as HTMLElement | null;
    const frame = board
      ? resolveDropFrame(event.clientX, board)
      : Math.max(1, dropEventToFrame(event.clientX, event.currentTarget.getBoundingClientRect(), durationFrames));

    commitAssetDrop(payload, frame, row, createNewRow);
  }, [commitAssetDrop, resolveDropFrame]);

  const handleBoardDragOverCapture = useCallback((event: React.DragEvent<HTMLDivElement>) => {
    if (rowReorderActive) return;
    if (!allowAssetDrag(event)) return;
    const board = timelineBoardRef.current;
    if (!board) return;

    const bands = collectTimelineRowBands(board, timelineRows);
    const insertIndex = resolveInsertIndexFromClientY(event.clientY, bands);
    setAssetInsertIndex(insertIndex);
    setDragHoverRowId(resolveRowHoverFromClientY(event.clientY, bands));

    const hit = document.elementFromPoint(event.clientX, event.clientY);
    setNewTrackHover(Boolean(hit?.closest('[data-new-track]')));
  }, [allowAssetDrag, rowReorderActive, timelineRows]);

  const handleBoardDropCapture = useCallback((event: React.DragEvent<HTMLDivElement>) => {
    if (rowReorderActive) return;
    if (!isEchuuAssetDrag(event.dataTransfer.types)) return;
    event.preventDefault();
    event.stopPropagation();
    setDragHoverRowId(null);
    setNewTrackHover(false);
    setAssetInsertIndex(null);

    const payload = readDragPayload(event.dataTransfer);
    if (!payload) return;

    const board = event.currentTarget;
    const frame = resolveDropFrame(event.clientX, board);
    const bands = collectTimelineRowBands(board, timelineRows);
    const intent = resolveAssetDropIntent(event.clientY, timelineRows, payload, bands);

    if (intent.mode === 'insert') {
      createRowFromPayload(payload, frame, intent.insertIndex);
      return;
    }

    commitAssetDrop(payload, frame, intent.row, false);
  }, [commitAssetDrop, createRowFromPayload, resolveDropFrame, rowReorderActive, timelineRows]);

  const handleInsertZoneDragOver = useCallback((event: React.DragEvent<HTMLElement>, index: number) => {
    if (!allowAssetDrag(event)) return;
    event.preventDefault();
    event.stopPropagation();
    setAssetInsertIndex(index);
    setDragHoverRowId(null);
    setNewTrackHover(false);
  }, [allowAssetDrag]);

  const handleInsertZoneDrop = useCallback((event: React.DragEvent<HTMLElement>, index: number) => {
    event.preventDefault();
    event.stopPropagation();
    setAssetInsertIndex(null);
    setNewTrackHover(false);
    const payload = readDragPayload(event.dataTransfer);
    if (!payload) return;
    const board = timelineBoardRef.current;
    const frame = board ? resolveDropFrame(event.clientX, board) : 1;
    createRowFromPayload(payload, frame, index);
  }, [createRowFromPayload, resolveDropFrame]);

  const renderInsertZone = (index: number) => {
    const active = assetInsertIndex === index;
    return (
      <Fragment key={`insert-${index}`}>
        <div
          data-insert-index={index}
          className={`vrm-track-insert vrm-track-insert--label${active ? ' is-active' : ''}`}
          onDragOver={(event) => handleInsertZoneDragOver(event, index)}
          onDragLeave={() => setAssetInsertIndex((current) => (current === index ? null : current))}
          onDrop={(event) => handleInsertZoneDrop(event, index)}
        />
        <div
          data-insert-index={index}
          className={`vrm-track-insert vrm-track-insert--lane${active ? ' is-active' : ''}`}
          onDragOver={(event) => handleInsertZoneDragOver(event, index)}
          onDragLeave={() => setAssetInsertIndex((current) => (current === index ? null : current))}
          onDrop={(event) => handleInsertZoneDrop(event, index)}
        />
      </Fragment>
    );
  };

  const trackKindLabel = (kind: TimelineTrack) => {
    if (kind === 'avatar') return 'AVATAR';
    if (kind === 'camera') return 'CAMERA';
    if (kind === 'audio') return 'AUDIO';
    return 'BLEND';
  };

  const renderTrack = (
    trackClips: TimelineClip[],
    trackName: TimelineTrack,
    rowId?: string,
    rowIndex = 0,
  ) => {
    const frameFromClientX = (clientX: number, element: HTMLElement) => {
      const rect = element.getBoundingClientRect();
      const px = clientX - rect.left;
      const ratio = Math.max(0, Math.min(1, px / Math.max(1, rect.width)));
      return Math.max(1, Math.round(ratio * durationFrames));
    };

    const handleScissorPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
      if (!splitToolActive) return;
      event.preventDefault();
      event.stopPropagation();
      const frame = frameFromClientX(event.clientX, event.currentTarget);
      onFrameChange(frame);
      onSplitAtFrame(trackName, frame);
    };

    const row = timelineRows.find((item) => item.id === rowId);

    const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
      if (allowAssetDrag(event) && rowId) setDragHoverRowId(rowId);
    };

    const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
      if (row) handleAssetDrop(event, row, false);
    };

    const reorderEdgeActive = trackReorderEdge?.rowId === rowId;

    return (
      <div
        key={`${rowId ?? trackName}-track`}
        data-row-id={rowId}
        className={`vrm-edit-track${splitToolActive ? ' vrm-edit-track--scissor' : ''}${dragHoverRowId === rowId ? ' vrm-edit-track--drop' : ''}`}
        onPointerDownCapture={handleScissorPointerDown}
        onDragOver={handleDragOver}
        onDragLeave={() => {
          setDragHoverRowId((current) => (current === rowId ? null : current));
        }}
        onDrop={handleDrop}
      >
        {reorderEdgeActive ? (
          <div
            className={`vrm-track-reorder-edge${trackReorderEdge?.edge === 'top' ? ' vrm-track-reorder-edge--top' : ' vrm-track-reorder-edge--bottom'}`}
            aria-hidden
          />
        ) : null}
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
              title={splitToolActive ? '剪刀工具：点击片段内任意位置裁剪' : '拖动平移 · 左右边缘缩短/延长 · 按住 Cmd 关闭吸附'}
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
  };

  return (
    <div className={`vrm-composer${splitToolActive ? ' vrm-composer--scissor' : ''}${rowReorderActive ? ' vrm-composer--row-reorder' : ''}`}>
      <div className="vrm-editor-head">
        <span>Motion + Camera Timeline</span>
        <span>Frame {currentFrame.toFixed(1)} / {durationFrames}</span>
      </div>
      <div className="vrm-composer-toolbar vrm-composer-toolbar--compact flex items-center justify-between">
        <span className="text-[10.5px] text-[var(--vrm-muted)] font-futura tracking-wide mr-auto select-none font-bold">
          {t('timeline_drag_hint')}
        </span>
        <div className="flex items-center gap-1.5 shrink-0">
          <button onClick={onAddBlendshapeClip} title="Add blendshape keyframe">+ Keyframe</button>
          <button onClick={onExport} title="Export timeline JSON">Export</button>
          <label className="vrm-mini-file" title="Import timeline JSON">
            <input type="file" accept=".json,application/json" onChange={onImport} />
            Import
          </label>
        </div>
      </div>
      <div
        ref={timelineBoardRef}
        className={`vrm-timeline-board${newTrackHover || dragHoverRowId != null || assetInsertIndex != null || rowReorderActive ? ' vrm-timeline-board--drop' : ''}`}
        onDragOverCapture={handleBoardDragOverCapture}
        onDropCapture={handleBoardDropCapture}
        onDragLeave={(event) => {
          if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
          setNewTrackHover(false);
          setDragHoverRowId(null);
          setAssetInsertIndex(null);
          setTrackReorderEdge(null);
        }}
      >
        <div
          className="vrm-playhead"
          style={{
            left: playheadLeft,
            '--vrm-playhead-ruler-top': `${boardPaddingPx}px`,
            '--vrm-playhead-ruler-height': `${rulerHeightPx}px`,
            '--vrm-playhead-handle-height': `${playheadHandleHeightPx}px`,
          } as CSSProperties}
          title="拖动播放头"
        >
          <div
            className="vrm-playhead-hit"
            onPointerDown={handlePlayheadPointerDown}
            aria-label="拖动播放头"
          />
          <div className="vrm-playhead-handle" aria-hidden />
          <div className="vrm-playhead-line" aria-hidden />
        </div>
        <div className="vrm-track-label select-none text-[8.5px] uppercase tracking-wider text-[var(--vrm-muted)] font-futura font-bold flex items-center gap-0.5">
          <span>🕒</span> TIME
        </div>
        <div
          className="vrm-timeline-ruler"
          onPointerDown={handleRulerPointerDown}
        >
          {ticks}
        </div>
        {timelineRows.map((row, rowIndex) => {
          const rowClips = clips.filter((clip) => clipBelongsToRow(clip, row));
          const isFirst = rowIndex === 0;
          const isLast = rowIndex === timelineRows.length - 1;
          const reorderEdgeActive = trackReorderEdge?.rowId === row.id;
          return (
            <Fragment key={row.id}>
              {renderInsertZone(rowIndex)}
              <div
                data-row-id={row.id}
                className={`vrm-track-label${dragHoverRowId === row.id ? ' vrm-track-label--drop' : ''}`}
                onDragOver={(event) => {
                  if (allowAssetDrag(event)) setDragHoverRowId(row.id);
                }}
                onDragLeave={() => {
                  setDragHoverRowId((current) => (current === row.id ? null : current));
                }}
                onDrop={(event) => handleAssetDrop(event, row, false)}
              >
                {reorderEdgeActive ? (
                  <div
                    className={`vrm-track-reorder-edge${trackReorderEdge?.edge === 'top' ? ' vrm-track-reorder-edge--top' : ' vrm-track-reorder-edge--bottom'}`}
                    aria-hidden
                  />
                ) : null}
                <div
                  role="button"
                  aria-label="拖拽重排轨道"
                  title="拖拽调整轨道上下顺序"
                  className="vrm-track-label__grip"
                  onPointerDown={(event) => beginRowReorderPointer(event, row.id)}
                >
                  <GripVertical size={12} aria-hidden />
                </div>
                <div className="vrm-track-label__meta min-w-0 flex-1">
                  <span className="vrm-track-label__name truncate">{row.label}</span>
                  <span className="vrm-track-label__kind">{trackKindLabel(row.kind)}</span>
                </div>
                <div className="vrm-track-label__nudge">
                  <button
                    type="button"
                    aria-label="上移轨道"
                    title="上移"
                    disabled={isFirst}
                    onClick={() => moveRow(row.id, 'up')}
                  >
                    <ChevronUp size={10} aria-hidden />
                  </button>
                  <button
                    type="button"
                    aria-label="下移轨道"
                    title="下移"
                    disabled={isLast}
                    onClick={() => moveRow(row.id, 'down')}
                  >
                    <ChevronDown size={10} aria-hidden />
                  </button>
                </div>
              </div>
              {renderTrack(rowClips, row.kind, row.id, rowIndex)}
            </Fragment>
          );
        })}
        {renderInsertZone(timelineRows.length)}
        <div
          data-new-track="true"
          data-insert-index={timelineRows.length}
          className={`vrm-track-label vrm-track-label--new${newTrackHover ? ' vrm-track-label--drop' : ''}`}
        >
          + Track
        </div>
        <div
          data-new-track="true"
          data-insert-index={timelineRows.length}
          className={`vrm-edit-track vrm-edit-track--new${newTrackHover ? ' vrm-edit-track--drop' : ''}`}
          onDragOver={(event) => {
            if (allowAssetDrag(event)) {
              setNewTrackHover(true);
              setAssetInsertIndex(timelineRows.length);
            }
          }}
          onDragLeave={() => {
            setNewTrackHover(false);
            setAssetInsertIndex((current) => (current === timelineRows.length ? null : current));
          }}
          onDrop={(event) => handleAssetDrop(event, null, true)}
        >
          <span className="vrm-edit-track__hint">从左侧拖入资源；拖到轨道上半/下半插入新轨，拖到轨道中间加入片段</span>
        </div>
      </div>
      {selectedClip ? (
        <div className="vrm-clip-inspector">
          <div className="vrm-editor-head">
            <span>
              {selectedClip.track === 'avatar'
                ? 'Motion Clip'
                : selectedClip.track === 'audio'
                  ? 'Audio Clip'
                  : selectedClip.track === 'blendshape'
                    ? 'Blendshape Clip'
                    : 'Camera Clip'}
            </span>
            <span>{selectedClip.label}</span>
          </div>
          <div className="vrm-clip-grid">
            <label>
              Label
              <input value={selectedClip.label} onChange={(event) => onUpdateClip(selectedClip.id, { label: event.target.value })} />
            </label>
            {selectedClip.track === 'avatar' ? (
              <div className="col-span-2 flex flex-col gap-2 rounded-lg border border-[var(--vrm-border)] bg-[rgba(18,36,33,0.02)] p-2 mb-1">
                <div className="text-[10px] text-[var(--vrm-accent-2)] font-bold font-futura uppercase tracking-wider flex items-center gap-1 mb-1 select-none">
                  <span>✦</span> {t('motion_assignment')}
                </div>
                <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                  <label className="flex flex-col gap-1">
                    <span className="text-[10px] text-[var(--vrm-muted)] font-medium">{t('target_character')}</span>
                    <select
                      value={selectedClip.sourceCharacterId ?? characters[0]?.id ?? ''}
                      onChange={(event) => onUpdateClip(selectedClip.id, { sourceCharacterId: event.target.value })}
                      className="w-full"
                    >
                      {characters.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                    </select>
                  </label>
                  <div className="text-[var(--vrm-accent-2)] font-bold text-center self-end pb-1.5 text-xs select-none" aria-hidden>
                    ◄───
                  </div>
                  <label className="flex flex-col gap-1">
                    <span className="text-[10px] text-[var(--vrm-muted)] font-medium">{t('assigned_motion')}</span>
                    <select
                      value={selectedClip.sourceAnimationId ?? animations[0]?.id ?? ''}
                      onChange={(event) => onUpdateClip(selectedClip.id, { sourceAnimationId: event.target.value })}
                      className="w-full"
                    >
                      {animations.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                    </select>
                  </label>
                </div>
              </div>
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
            ) : selectedClip.track === 'blendshape' ? (
              <>
                <label>
                  BlendShape
                  <select
                    value={selectedClip.sourceBlendshape ?? blendshapeOptions[0]}
                    onChange={(event) => onUpdateClip(selectedClip.id, {
                      sourceBlendshape: event.target.value,
                      label: `${event.target.value} Keyframe`,
                    })}
                  >
                    {blendshapeOptions.map((name) => <option key={name} value={name}>{name}</option>)}
                  </select>
                </label>
                <NumberField
                  label="Value"
                  value={selectedClip.blendValue ?? 0.8}
                  step={0.01}
                  onChange={(value) => onUpdateClip(selectedClip.id, { blendValue: THREE.MathUtils.clamp(value, 0, 1) })}
                />
                <NumberField
                  label="In X"
                  value={selectedClip.bezierInX ?? 0.33}
                  step={0.01}
                  onChange={(value) => onUpdateClip(selectedClip.id, { bezierInX: value })}
                />
                <NumberField
                  label="In Y"
                  value={selectedClip.bezierInY ?? 0}
                  step={0.01}
                  onChange={(value) => onUpdateClip(selectedClip.id, { bezierInY: value })}
                />
                <NumberField
                  label="Out X"
                  value={selectedClip.bezierOutX ?? 0.33}
                  step={0.01}
                  onChange={(value) => onUpdateClip(selectedClip.id, { bezierOutX: value })}
                />
                <NumberField
                  label="Out Y"
                  value={selectedClip.bezierOutY ?? 0}
                  step={0.01}
                  onChange={(value) => onUpdateClip(selectedClip.id, { bezierOutY: value })}
                />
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
        <p className="vrm-panel-note">{t('timeline_note')}</p>
      )}
    </div>
  );
}

function ColorWheelControl({
  label,
  x,
  y,
  strength,
  onChangeXY,
  onChangeStrength,
  onReset,
}: {
  label: string;
  x: number;
  y: number;
  strength: number;
  onChangeXY: (x: number, y: number) => void;
  onChangeStrength: (value: number) => void;
  onReset: () => void;
}) {
  const [wheelHex, setWheelHex] = useState(() => wheelXYToHex(x, y));
  useEffect(() => {
    setWheelHex(wheelXYToHex(x, y));
  }, [x, y]);

  const handleWheelChange = useCallback((nextHex: string) => {
    setWheelHex(nextHex);
    const [nextX, nextY] = wheelHexToXY(nextHex);
    onChangeXY(nextX, nextY);
  }, [onChangeXY]);

  return (
    <div className="vrm-color-wheel-card">
      <div className="vrm-color-wheel-head">
        <span className="vrm-color-wheel-title">{label}</span>
        <button type="button" className="vrm-color-wheel-reset" onClick={onReset}>Reset</button>
      </div>
      <div className="vrm-color-wheel-shell">
        <ColorWheel.Root value={wheelHex} onValueChange={handleWheelChange}>
          <ColorWheel.Wheel size={116} ringWidth={16} className="vrm-hsv-wheel">
            <ColorWheel.HueRing />
            <ColorWheel.HueThumb />
            <ColorWheel.Area />
            <ColorWheel.AreaThumb />
          </ColorWheel.Wheel>
        </ColorWheel.Root>
        <div className="vrm-color-wheel-chip-row">
          <span className="vrm-color-wheel-chip" style={{ backgroundColor: wheelHex }} />
          <code>{wheelHex.toUpperCase()}</code>
        </div>
      </div>
      <ControlRow label="Strength" value={strength} min={-1} max={1} step={0.01} onChange={onChangeStrength} />
    </div>
  );
}

function CurveEditor({
  label,
  color,
  points,
  onChange,
  onReset,
}: {
  label: string;
  color: string;
  points: number[];
  onChange: (next: number[]) => void;
  onReset: () => void;
}) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const safePoints = (points?.length ?? 0) >= 2 ? points : [0, 0.25, 0.5, 0.75, 1];
  const pointCount = safePoints.length;

  const updateByClientY = useCallback((clientY: number, index: number) => {
    const rect = hostRef.current?.getBoundingClientRect();
    if (!rect) return;
    const y = THREE.MathUtils.clamp((clientY - rect.top) / rect.height, 0, 1);
    const nextValue = 1 - y;
    const next = [...safePoints];
    next[index] = THREE.MathUtils.clamp(nextValue, 0, 1);
    onChange(next);
  }, [onChange, safePoints]);

  const startDrag = (event: React.PointerEvent<HTMLButtonElement>, index: number) => {
    event.preventDefault();
    setDragIndex(index);
    updateByClientY(event.clientY, index);
  };

  const nudgePoint = useCallback((index: number, delta: number) => {
    const next = [...safePoints];
    next[index] = THREE.MathUtils.clamp(next[index] + delta, 0, 1);
    onChange(next);
  }, [onChange, safePoints]);

  useEffect(() => {
    if (dragIndex === null) return;
    const handleMove = (event: PointerEvent) => {
      updateByClientY(event.clientY, dragIndex);
    };
    const handleUp = () => {
      setDragIndex(null);
    };
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };
  }, [dragIndex, updateByClientY]);

  const sampledPolyline = Array.from({ length: 49 }, (_, sampleIndex) => {
    const t = sampleIndex / 48;
    const x = t * 100;
    const y = (1 - sampleCurvePoints(safePoints, t)) * 100;
    return `${x},${y}`;
  }).join(' ');

  const anchorPolyline = safePoints
    .map((value, idx) => {
      const x = (idx / (pointCount - 1)) * 100;
      const y = (1 - THREE.MathUtils.clamp(value, 0, 1)) * 100;
      return `${x},${y}`;
    })
    .join(' ');

  return (
    <div className="vrm-curve-editor">
      <div className="vrm-curve-editor__head">
        <span className="vrm-curve-editor__title" style={{ color }}>{label}</span>
        <button className="vrm-curve-editor__reset" onClick={onReset} type="button">Reset</button>
      </div>
      <div ref={hostRef} className="vrm-curve-editor__canvas">
        <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
          {Array.from({ length: 5 }, (_, idx) => {
            const p = idx * 25;
            return (
              <g key={`${label}-grid-${idx}`}>
                <line x1="0" y1={p} x2="100" y2={p} stroke="rgba(18,36,33,0.08)" strokeWidth={idx === 2 ? 0.85 : 0.45} />
                <line x1={p} y1="0" x2={p} y2="100" stroke="rgba(18,36,33,0.08)" strokeWidth={idx === 2 ? 0.85 : 0.45} />
              </g>
            );
          })}
          <line x1="0" y1="100" x2="100" y2="0" stroke="rgba(18,36,33,0.12)" strokeDasharray="2 2" strokeWidth="0.8" />
          <polyline
            points={sampledPolyline}
            fill="none"
            stroke={color}
            strokeWidth="2.2"
            strokeLinejoin="round"
            strokeLinecap="round"
            filter="drop-shadow(0 0 4px rgba(0,0,0,0.1))"
          />
          <polyline points={anchorPolyline} fill="none" stroke="rgba(18,36,33,0.2)" strokeWidth="0.7" strokeDasharray="2 2" />
        </svg>
        {safePoints.map((value, idx) => {
          const left = `${(idx / (pointCount - 1)) * 100}%`;
          const top = `${(1 - THREE.MathUtils.clamp(value, 0, 1)) * 100}%`;
          const isActive = dragIndex === idx || hoverIndex === idx;
          return (
            <button
              key={`${label}-${idx}`}
              type="button"
              className="vrm-curve-editor__point"
              style={{ left, top, background: color }}
              onPointerDown={(event) => startDrag(event, idx)}
              onPointerEnter={() => setHoverIndex(idx)}
              onPointerLeave={() => setHoverIndex((current) => (current === idx ? null : current))}
              onFocus={() => setHoverIndex(idx)}
              onBlur={() => setHoverIndex((current) => (current === idx ? null : current))}
              onKeyDown={(event) => {
                if (event.key === 'ArrowUp' || event.key === 'ArrowRight') {
                  event.preventDefault();
                  nudgePoint(idx, event.shiftKey ? 0.05 : 0.01);
                }
                if (event.key === 'ArrowDown' || event.key === 'ArrowLeft') {
                  event.preventDefault();
                  nudgePoint(idx, event.shiftKey ? -0.05 : -0.01);
                }
              }}
              aria-label={`${label} point ${idx + 1}`}
              aria-valuemin={0}
              aria-valuemax={1}
              aria-valuenow={Number(value.toFixed(3))}
              aria-valuetext={`${Math.round(value * 100)}%`}
              title={`${label} P${idx + 1}: ${(value * 100).toFixed(0)}%`}
            >
              {isActive ? (
                <span className="vrm-curve-editor__tooltip">
                  {(value * 100).toFixed(0)}%
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
      <div className="vrm-curve-editor__legend">
        {safePoints.map((value, idx) => (
          <button
            key={`${label}-legend-${idx}`}
            type="button"
            className="vrm-curve-editor__legend-chip"
            onClick={() => nudgePoint(idx, 0)}
            onFocus={() => setHoverIndex(idx)}
            onBlur={() => setHoverIndex((current) => (current === idx ? null : current))}
            title={`P${idx + 1}: ${(value * 100).toFixed(0)}%`}
          >
            <span>P{idx + 1}</span>
            <b>{(value * 100).toFixed(0)}</b>
            <small>%</small>
          </button>
        ))}
      </div>
    </div>
  );
}

function BlendshapeBezierEditor({
  clips,
  selectedClipId,
  onSelectClip,
  onUpdateClip,
  durationFrames,
  currentFrame,
  onFrameChange,
}: {
  clips: TimelineClip[];
  selectedClipId: string | null;
  onSelectClip: (id: string) => void;
  onUpdateClip: (id: string, patch: Partial<TimelineClip>) => void;
  durationFrames: number;
  currentFrame: number;
  onFrameChange: (frame: number) => void;
}) {
  const selected = clips.find((clip) => clip.id === selectedClipId && clip.track === 'blendshape');
  const selectedName = selected?.sourceBlendshape ?? clips.find((clip) => clip.track === 'blendshape')?.sourceBlendshape;
  const points = clips
    .filter((clip) => clip.track === 'blendshape' && clip.sourceBlendshape === selectedName)
    .map(normalizeTimelineClip)
    .sort((a, b) => a.startFrame - b.startFrame);

  if (!selectedName || points.length === 0) {
    return <div className="vrm-panel-block"><p className="vrm-panel-note">先选中一个 Blendshape 片段，再切到曲线编辑器。</p></div>;
  }

  const toX = (frame: number) => THREE.MathUtils.clamp((frame / Math.max(1, durationFrames)) * 100, 0, 100);
  const toY = (value: number) => THREE.MathUtils.clamp((1 - value) * 100, 0, 100);
  const toFrame = (x: number) => Math.max(1, Math.round((x / 100) * durationFrames));
  const toValue = (y: number) => THREE.MathUtils.clamp(1 - (y / 100), 0, 1);

  const paths: JSX.Element[] = [];
  const handles: JSX.Element[] = [];
  const keyNodes: JSX.Element[] = [];

  points.forEach((point, idx) => {
    const x = toX(point.startFrame);
    const y = toY(point.blendValue ?? 0);
    const prev = points[idx - 1];
    const next = points[idx + 1];
    const inX = point.bezierInX ?? 0.33;
    const inY = point.bezierInY ?? 0;
    const outX = point.bezierOutX ?? 0.33;
    const outY = point.bezierOutY ?? 0;

    if (next) {
      const nx = toX(next.startFrame);
      const ny = toY(next.blendValue ?? 0);
      const c1x = x + (nx - x) * outX;
      const c1y = toY(THREE.MathUtils.clamp((point.blendValue ?? 0) + outY, 0, 1));
      const c2x = nx - (nx - x) * (next.bezierInX ?? 0.33);
      const c2y = toY(THREE.MathUtils.clamp((next.blendValue ?? 0) + (next.bezierInY ?? 0), 0, 1));
      paths.push(
        <path
          key={`curve-${point.id}-${next.id}`}
          d={`M ${x} ${y} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${nx} ${ny}`}
          fill="none"
          stroke="rgba(21,153,245,0.85)"
          strokeWidth="2"
        />,
      );
    }

    if (prev) {
      const px = toX(prev.startFrame);
      const hx = x - (x - px) * inX;
      const hy = toY(THREE.MathUtils.clamp((point.blendValue ?? 0) + inY, 0, 1));
      handles.push(
        <g key={`in-${point.id}`}>
          <line x1={x} y1={y} x2={hx} y2={hy} stroke="rgba(18,36,33,0.35)" strokeWidth="0.8" />
          <circle
            cx={hx}
            cy={hy}
            r="1.9"
            fill="#fff"
            stroke="rgba(18,36,33,0.65)"
            strokeWidth="0.7"
            onPointerDown={(event) => {
              event.preventDefault();
              const rect = (event.currentTarget.ownerSVGElement as SVGElement).getBoundingClientRect();
              const move = (e: PointerEvent) => {
                const nx = ((e.clientX - rect.left) / rect.width) * 100;
                const ny = ((e.clientY - rect.top) / rect.height) * 100;
                const dx = THREE.MathUtils.clamp((x - nx) / Math.max(1, (x - px)), 0.05, 0.95);
                const dy = THREE.MathUtils.clamp(toValue(ny) - (point.blendValue ?? 0), -1, 1);
                onUpdateClip(point.id, { bezierInX: dx, bezierInY: dy });
              };
              const up = () => {
                window.removeEventListener('pointermove', move);
                window.removeEventListener('pointerup', up);
              };
              window.addEventListener('pointermove', move);
              window.addEventListener('pointerup', up);
            }}
          />
        </g>,
      );
    }

    if (next) {
      const nx = toX(next.startFrame);
      const hx = x + (nx - x) * outX;
      const hy = toY(THREE.MathUtils.clamp((point.blendValue ?? 0) + outY, 0, 1));
      handles.push(
        <g key={`out-${point.id}`}>
          <line x1={x} y1={y} x2={hx} y2={hy} stroke="rgba(18,36,33,0.35)" strokeWidth="0.8" />
          <circle
            cx={hx}
            cy={hy}
            r="1.9"
            fill="#fff"
            stroke="rgba(18,36,33,0.65)"
            strokeWidth="0.7"
            onPointerDown={(event) => {
              event.preventDefault();
              const rect = (event.currentTarget.ownerSVGElement as SVGElement).getBoundingClientRect();
              const move = (e: PointerEvent) => {
                const nx2 = ((e.clientX - rect.left) / rect.width) * 100;
                const ny2 = ((e.clientY - rect.top) / rect.height) * 100;
                const dx = THREE.MathUtils.clamp((nx2 - x) / Math.max(1, (nx - x)), 0.05, 0.95);
                const dy = THREE.MathUtils.clamp(toValue(ny2) - (point.blendValue ?? 0), -1, 1);
                onUpdateClip(point.id, { bezierOutX: dx, bezierOutY: dy });
              };
              const up = () => {
                window.removeEventListener('pointermove', move);
                window.removeEventListener('pointerup', up);
              };
              window.addEventListener('pointermove', move);
              window.addEventListener('pointerup', up);
            }}
          />
        </g>,
      );
    }

    keyNodes.push(
      <circle
        key={`key-${point.id}`}
        cx={x}
        cy={y}
        r={selectedClipId === point.id ? '2.7' : '2.2'}
        fill={selectedClipId === point.id ? '#1599f5' : '#123'}
        stroke="#fff"
        strokeWidth="0.9"
        onClick={() => {
          onSelectClip(point.id);
          onFrameChange(point.startFrame);
        }}
        onPointerDown={(event) => {
          event.preventDefault();
          onSelectClip(point.id);
          const rect = (event.currentTarget.ownerSVGElement as SVGElement).getBoundingClientRect();
          const prevFrame = prev?.startFrame ?? 1;
          const nextFrame = next?.startFrame ?? durationFrames;
          const move = (e: PointerEvent) => {
            const nx3 = ((e.clientX - rect.left) / rect.width) * 100;
            const ny3 = ((e.clientY - rect.top) / rect.height) * 100;
            const frame = THREE.MathUtils.clamp(toFrame(nx3), prevFrame + 1, nextFrame - 1);
            const value = toValue(ny3);
            onUpdateClip(point.id, { startFrame: frame, blendValue: value });
          };
          const up = () => {
            window.removeEventListener('pointermove', move);
            window.removeEventListener('pointerup', up);
          };
          window.addEventListener('pointermove', move);
          window.addEventListener('pointerup', up);
        }}
      />,
    );
  });

  const playheadX = toX(currentFrame);

  return (
    <div className="vrm-panel-block">
      <h2>Blendshape Bezier Curves</h2>
      <p className="vrm-panel-note">当前通道：{selectedName}。可拖动关键帧点和左右手柄，形成真实 Bezier 口型曲线。</p>
      <div className="relative h-[240px] rounded-md border border-[var(--vrm-border)] bg-[rgba(255,255,255,0.58)]">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
          {Array.from({ length: 5 }, (_, i) => {
            const p = i * 25;
            return (
              <g key={`grid-${p}`}>
                <line x1="0" y1={p} x2="100" y2={p} stroke="rgba(18,36,33,0.08)" strokeWidth="0.5" />
                <line x1={p} y1="0" x2={p} y2="100" stroke="rgba(18,36,33,0.08)" strokeWidth="0.5" />
              </g>
            );
          })}
          <line x1={playheadX} y1="0" x2={playheadX} y2="100" stroke="rgba(21,153,245,0.4)" strokeWidth="0.8" />
          {paths}
          {handles}
          {keyNodes}
        </svg>
      </div>
      {selected ? (
        <div className="grid grid-cols-4 gap-2 mt-2">
          <NumberField label="In X" value={selected.bezierInX ?? 0.33} step={0.01} onChange={(value) => onUpdateClip(selected.id, { bezierInX: value })} />
          <NumberField label="In Y" value={selected.bezierInY ?? 0} step={0.01} onChange={(value) => onUpdateClip(selected.id, { bezierInY: value })} />
          <NumberField label="Out X" value={selected.bezierOutX ?? 0.33} step={0.01} onChange={(value) => onUpdateClip(selected.id, { bezierOutX: value })} />
          <NumberField label="Out Y" value={selected.bezierOutY ?? 0} step={0.01} onChange={(value) => onUpdateClip(selected.id, { bezierOutY: value })} />
        </div>
      ) : null}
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

function RemotionPreviewComposition({ modelUrl, animation, settings }: { modelUrl: string; animation: any; settings: any }) {
  return (
    <div style={{
      width: '100%',
      height: '100%',
      background: 'linear-gradient(135deg, #f0f6f6 0%, #e3eff0 50%, #eff5f6 100%)',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      color: '#122421',
      fontFamily: 'Futura PT Book, FZLanTingHei, sans-serif',
      position: 'relative',
      overflow: 'hidden',
    }}>
      {/* Radiant glows */}
      <div style={{
        position: 'absolute',
        width: '500px',
        height: '500px',
        background: 'radial-gradient(circle, rgba(139, 255, 234, 0.4) 0%, transparent 70%)',
        top: '-10%',
        left: '20%',
        pointerEvents: 'none',
      }} />

      {/* Floating Y2K Star */}
      <div style={{
        fontSize: '40px',
        color: '#0b4d3e',
        marginBottom: '16px',
      }}>✦</div>

      <h1 style={{
        fontSize: '20px',
        letterSpacing: '0.2em',
        fontWeight: 'bold',
        margin: '0 0 8px',
        textTransform: 'uppercase',
      }}>ECHUU PREVIEW PLAYER</h1>
      
      <p style={{
        fontSize: '9.5px',
        color: '#7a8e89',
        margin: '0 0 24px',
        fontFamily: 'monospace',
        letterSpacing: '0.08em',
      }}>REMOTION_COMPOSITION_ACTIVE // FPS_30 // TIMELINE_SYNC</p>

      {/* Glass Panel overlay */}
      <div style={{
        width: '80%',
        maxWidth: '480px',
        padding: '20px',
        borderRadius: '16px',
        background: 'rgba(255, 255, 255, 0.55)',
        border: '1px solid rgba(18, 36, 33, 0.08)',
        backdropFilter: 'blur(32px)',
        textAlign: 'center',
        boxShadow: '0 8px 32px rgba(18, 36, 33, 0.04)',
      }}>
        <div style={{ fontSize: '12px', fontWeight: 'bold', marginBottom: '6px' }}>
          Active Character: {modelUrl?.split('/').pop() || 'corynorootbone.vrm'}
        </div>
        <div style={{ fontSize: '11px', color: '#425651' }}>
          Motion Target: {animation?.name || 'Running.fbx'}
        </div>
        <div style={{ fontSize: '10px', color: '#7a8e89', marginTop: '12px', fontFamily: 'monospace' }}>
          FX Mode: {settings?.avatarEffectMode || 'none'}
        </div>
      </div>
    </div>
  );
}

export default function VRMDressingRoom() {
  const { locale, t } = useI18n();
  const revokeBag = useRef<string[]>([]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<BlobPart[]>([]);
  const timelineRecordingRef = useRef(false);
  useApplyLabTheme();
  useSceneObjectBridge();
  const libraryCharacters = useLibraryStore((state) => state.characters);
  const libraryAnimations = useLibraryStore((state) => state.animations);
  const audios = useLibraryStore((state) => state.audios);
  const cameraAssets = useLibraryStore((state) => state.cameras);
  const sceneAssets = useLibraryStore((state) => state.sceneAssets);
  const activeSceneAssetId = useLibraryStore((state) => state.activeSceneAssetId);
  const addCameraAsset = useLibraryStore((state) => state.addCameraAsset);
  const updateCameraAsset = useLibraryStore((state) => state.updateCameraAsset);
  const [characters, setCharacters] = useState<CharacterItem[]>(defaultCharacters);
  const [activeCharacterId, setActiveCharacterId] = useState(defaultCharacters[0].id);
  const [animations, setAnimations] = useState<AnimationItem[]>(defaultAnimations);
  const [activeAnimationId, setActiveAnimationId] = useState(defaultAnimations[0].id);
  const [playing, setPlaying] = useState(false);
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
  const cameraSnapshotRef = useRef<CameraKeySnapshot | null>(null);
  const [cameraControlMode, setCameraControlMode] = useState<'free' | 'track'>('track');
  const [cameraActionNotice, setCameraActionNotice] = useState<string | null>(null);
  const [timelineClips, setTimelineClips] = useState<TimelineClip[]>(defaultTimelineClips);
  const [timelineRows, setTimelineRows] = useState<TimelineRow[]>(defaultTimelineRows);
  const [selectedTimelineClipId, setSelectedTimelineClipId] = useState<string | null>(defaultTimelineClips[0].id);
  const [recording, setRecording] = useState(false);
  const [recordingMode, setRecordingMode] = useState<'manual' | 'timeline' | null>(null);
  const [recordingStatus, setRecordingStatus] = useState('Ready');
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('layers');
  const timelineZoom = useTimelineStore((state) => state.timelineZoom);
  const setTimelineZoom = useTimelineStore((state) => state.setTimelineZoom);
  const labTimelineTracks = useTimelineStore((state) => state.tracks);
  const labTimelineClips = useTimelineStore((state) => state.clips);
  const [gizmoMode, setGizmoMode] = useState<'translate' | 'rotate' | 'scale' | null>(null);
  const [timelineTab, setTimelineTab] = useState<TimelineTab>('timeline');
  const [splitToolActive, setSplitToolActive] = useState(false);
  const selection = useSelectionStore((state) => state.selection);

  useLabTimelineBridge({
    currentFrame,
    setCurrentFrame,
    playing,
    setPlaying,
    loop,
    setLoop,
    timeScale,
    setTimeScale,
    fps: cameraAction.fps,
    timelineClips,
    setTimelineClips,
  });
  const [preferencesDialogOpen, setPreferencesDialogOpen] = useState(false);
  const [aboutDialogOpen, setAboutDialogOpen] = useState(false);
  const [privacyDialogOpen, setPrivacyDialogOpen] = useState(false);
  const [agreementDialogOpen, setAgreementDialogOpen] = useState(false);
  const [donateDialogOpen, setDonateDialogOpen] = useState(false);
  const [isIntroActive, setIsIntroActive] = useState(true);
  const [introFadeOut, setIntroFadeOut] = useState(false);
  const [previewMode, setPreviewMode] = useState<'realtime' | 'remotion'>('realtime');
  const [lutTexture, setLutTexture] = useState<THREE.Data3DTexture | null>(null);
  const [lutName, setLutName] = useState<string>('');
  const [blendshapeName, setBlendshapeName] = useState<string>('aa');
  const [blendshapeValue, setBlendshapeValue] = useState<number>(0.8);
  const [characterBlendshapeOptions, setCharacterBlendshapeOptions] = useState<string[]>([...defaultBlendshapeOptions]);
  const [lipsyncText, setLipsyncText] = useState<string>('');
  const [lipsyncLanguage, setLipsyncLanguage] = useState<'zh' | 'en' | 'ja'>('zh');
  const [speechListening, setSpeechListening] = useState(false);
  const [audioLipsyncBusy, setAudioLipsyncBusy] = useState(false);
  const timelineContentRef = useRef<HTMLDivElement | null>(null);
  const [showTimelineScrollHint, setShowTimelineScrollHint] = useState(false);
  const curveLutTexture = useMemo(() => createRgbaCurveLutTexture(settings), [
    settings.curveMaster,
    settings.curveR,
    settings.curveG,
    settings.curveB,
    settings.curveA,
    settings.curvePointsMaster,
    settings.curvePointsR,
    settings.curvePointsG,
    settings.curvePointsB,
    settings.liftX,
    settings.liftY,
    settings.liftStrength,
    settings.gammaX,
    settings.gammaY,
    settings.gammaStrength,
    settings.gainX,
    settings.gainY,
    settings.gainStrength,
  ]);
  const activeSceneAsset = useMemo(
    () => sceneAssets.find((scene) => scene.id === activeSceneAssetId) ?? null,
    [activeSceneAssetId, sceneAssets],
  );

  useEffect(() => {
    if (!cameraActionNotice) return undefined;
    const timeout = window.setTimeout(() => setCameraActionNotice(null), 1800);
    return () => window.clearTimeout(timeout);
  }, [cameraActionNotice]);

  useEffect(() => {
    if (selection.kind === 'scene-object') {
      setInspectorTab('layers');
    }
  }, [selection.kind]);

  const startQuickGuide = useCallback((force = false) => {
    if (typeof window === 'undefined') return;
    if (!force && window.localStorage.getItem(DRESSING_ROOM_TOUR_KEY) === 'done') return;

    const selectors = ['[data-tour="library"]', '[data-tour="viewport"]', '[data-tour="inspector"]', '[data-tour="timeline"]'];
    const ready = selectors.every((selector) => document.querySelector(selector));
    if (!ready) return;

    window.localStorage.setItem(DRESSING_ROOM_TOUR_KEY, 'done');
    const tour = driver({
      showProgress: true,
      allowClose: true,
      nextBtnText: '下一步',
      prevBtnText: '上一步',
      doneBtnText: '开始使用',
      steps: [
        {
          element: '[data-tour="library"]',
          popover: {
            title: '第 1 步：选素材',
            description: '先在左侧选角色、动作、音频。要排片时，把素材拖到下方时间线。',
            side: 'right',
            align: 'start',
          },
        },
        {
          element: '[data-tour="viewport"]',
          popover: {
            title: '第 2 步：看预览',
            description: '中间就是预览区。点播放看效果，拖进度条可快速定位到任意帧。',
            side: 'bottom',
            align: 'center',
          },
        },
        {
          element: '[data-tour="inspector"]',
          popover: {
            title: '第 3 步：做微调',
            description: '右侧用于调镜头、模型和特效。改完会立刻看到结果。',
            side: 'left',
            align: 'start',
          },
        },
        {
          element: '[data-tour="timeline"]',
          popover: {
            title: '第 4 步：排时间线并导出',
            description: '在底部安排片段顺序和时长，确认后点击导出，保存你的成片设置。',
            side: 'top',
            align: 'center',
          },
        },
      ],
    });
    tour.drive();
  }, []);

  const timelineDuration = getTimelineDuration(timelineClips);
  const handleViewportAssetDrop = useCallback((payload: AssetPayload) => {
    const result = createSceneContentFromPayload(payload, {
      currentFrame,
      durationFrames: Math.max(60, timelineDuration - currentFrame + 1),
    });
    if (result.activeCharacterId) {
      setActiveCharacterId(result.activeCharacterId);
    }
    if (result.status !== 'rejected') {
      setInspectorTab('layers');
      setGizmoMode((mode) => mode ?? 'translate');
    }
    setCameraActionNotice(result.message);
  }, [currentFrame, timelineDuration]);
  const primaryMotionTrack = labTimelineTracks.find((track) => track.id === 'avatar-cory')
    ?? labTimelineTracks.find((track) => track.kind === 'avatar' && track.actorRole === 'motion')
    ?? labTimelineTracks.find((track) => track.kind === 'avatar');
  const primaryMotionTrackIds = primaryMotionTrack ? new Set([primaryMotionTrack.id]) : undefined;
  const labActiveAvatarClip = findActiveLabTimelineClip(labTimelineClips, labTimelineTracks, 'avatar', Math.round(currentFrame), primaryMotionTrackIds);
  const labActiveCameraClip = findActiveLabTimelineClip(labTimelineClips, labTimelineTracks, 'camera', Math.round(currentFrame));
  const activeAvatarClip = labActiveAvatarClip ?? findActiveTimelineClip(timelineClips, 'avatar', currentFrame);
  const activeCameraClip = labActiveCameraClip ?? findActiveTimelineClip(timelineClips, 'camera', currentFrame);
  const scheduledCharacterId = primaryMotionTrack?.characterId ?? activeAvatarClip?.sourceCharacterId ?? activeCharacterId;
  const activeCharacter = characters.find((item) => item.id === scheduledCharacterId) ?? characters[0];
  const scheduledAnimationId = activeAvatarClip?.sourceAnimationId ?? activeAnimationId;
  const activeAnimation = animations.find((item) => item.id === scheduledAnimationId) ?? animations[0] ?? null;
  const activeTimelineSpeed = (activeAvatarClip?.speed ?? 1) * timeScale;
  const activeAnimationTimeSeconds = activeAvatarClip
    ? (((currentFrame - activeAvatarClip.startFrame) + (activeAvatarClip.offsetFrame ?? 0)) / cameraAction.fps) * (activeAvatarClip.speed ?? 1)
    : null;
  const activeCameraAction = useMemo(() => {
    if (!activeCameraClip?.cameraActionJson) return cameraAction;
    try {
      return importCameraActionFromJson(activeCameraClip.cameraActionJson);
    } catch {
      return cameraAction;
    }
  }, [activeCameraClip?.cameraActionJson, cameraAction]);
  const effectiveCameraPreset = cameraControlMode === 'free'
    ? 'free'
    : activeCameraClip?.cameraMode === 'preset' && activeCameraClip.cameraPreset
      ? activeCameraClip.cameraPreset
      : cameraPreset;
  const effectiveDollyEnabled = cameraControlMode === 'track'
    && (activeCameraClip ? activeCameraClip.cameraMode === 'dollycurve' : dollyEnabled);
  const dollyTime = currentFrame / cameraAction.fps;
  const cameraJson = exportCameraActionToJson(cameraAction);
  const activeClipLabel = activeAvatarClip?.label ?? 'No active motion clip';
  const primaryBlendshapeClips = useMemo(() => {
    const primaryActorId = primaryMotionTrack?.actorId;
    const trackIds = new Set(labTimelineTracks
      .filter((track) => (
        track.kind === 'blendshape'
        && (primaryActorId ? track.actorId === primaryActorId : track.characterId === scheduledCharacterId)
      ))
      .map((track) => track.id));
    return evaluateActiveLabBlendshapeValues(labTimelineClips, Math.round(currentFrame), trackIds);
  }, [currentFrame, labTimelineClips, labTimelineTracks, primaryMotionTrack?.actorId, scheduledCharacterId]);
  const activeBlendshapeValues = useMemo(() => (
    Object.keys(primaryBlendshapeClips).length > 0
      ? primaryBlendshapeClips
      : evaluateBlendshapeValues(timelineClips, Math.round(currentFrame))
  ), [currentFrame, primaryBlendshapeClips, timelineClips]);
  const activeBlendshapeEntries = useMemo(
    () => Object.entries(activeBlendshapeValues).sort((a, b) => b[1] - a[1]),
    [activeBlendshapeValues],
  );
  const selectedTimelineClip = useMemo(
    () => timelineClips.find((clip) => clip.id === selectedTimelineClipId) ?? null,
    [selectedTimelineClipId, timelineClips],
  );
  const effectiveBlendshapeOptions = useMemo(
    () => (characterBlendshapeOptions.length > 0 ? characterBlendshapeOptions : [...defaultBlendshapeOptions]),
    [characterBlendshapeOptions],
  );
  const previewCssFilter = [
    `brightness(${settings.cssBrightness}%)`,
    `contrast(${settings.cssContrast}%)`,
    `saturate(${settings.cssSaturation}%)`,
    `hue-rotate(${settings.cssHueRotate}deg)`,
    `sepia(${settings.cssSepia}%)`,
  ].join(' ');

  const handleVrmLoaded = useCallback((vrm: VRM | null) => {
    if (!vrm) {
      setCharacterBlendshapeOptions([...defaultBlendshapeOptions]);
      return;
    }
    const next = collectVrmBlendshapeOptions(vrm);
    setCharacterBlendshapeOptions(next.length > 0 ? next : [...defaultBlendshapeOptions]);
  }, []);

  const importLutFile = useCallback(async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const lutUrl = fileToObjectUrl(file, revokeBag);
    const ext = file.name.toLowerCase();

    try {
      if (ext.endsWith('.cube')) {
        const result = await new LUTCubeLoader().loadAsync(lutUrl);
        setLutTexture(result.texture3D);
      } else if (ext.endsWith('.3dl')) {
        const result = await new LUT3dlLoader().loadAsync(lutUrl);
        setLutTexture(result.texture3D);
      } else {
        console.warn('Unsupported LUT format:', file.name);
        return;
      }
      setLutName(file.name);
      setSettings((current) => ({ ...current, lutEnabled: true }));
    } catch (error) {
      console.error('Failed to import LUT file', error);
    } finally {
      event.target.value = '';
    }
  }, []);
  const inspectorTabs: { id: InspectorTab; label: string }[] = [
    { id: 'camera', label: t('camera') },
    { id: 'layers', label: t('layers') },
    { id: 'model', label: t('character') },
    { id: 'render', label: t('hdr') },
    { id: 'fx', label: 'FX' },
    { id: 'export', label: t('export_btn') },
    { id: 'retarget', label: t('rig') },
  ];
  const sixViewPresets: { preset: CameraPreset; label: string }[] = [
    { preset: 'front', label: t('cam_front') },
    { preset: 'back', label: t('cam_back') },
    { preset: 'left', label: t('cam_left') },
    { preset: 'right', label: t('cam_right') },
    { preset: 'top', label: t('cam_top') },
    { preset: 'bottom', label: t('cam_bottom') },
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
    if (isIntroActive) return;
    if (typeof window === 'undefined') return;

    const timer = window.setTimeout(() => {
      if (window.localStorage.getItem(DRESSING_ROOM_TOUR_KEY) === 'done') return;
      const selectors = ['[data-tour="library"]', '[data-tour="viewport"]', '[data-tour="inspector"]', '[data-tour="timeline"]'];
      const ready = selectors.every((selector) => document.querySelector(selector));
      if (ready) {
        startQuickGuide(false);
        return;
      }
      window.setTimeout(() => {
        startQuickGuide(false);
      }, 500);
    }, 240);

    return () => window.clearTimeout(timer);
  }, [isIntroActive, startQuickGuide]);

  useEffect(() => {
    return () => {
      for (const url of revokeBag.current) URL.revokeObjectURL(url);
      recorderRef.current?.stop();
    };
  }, []);

  useEffect(() => {
    setCharacters(libraryCharacters);
    setActiveCharacterId((current) => (
      libraryCharacters.some((item) => item.id === current)
        ? current
        : libraryCharacters[0]?.id ?? current
    ));
  }, [libraryCharacters]);

  useEffect(() => {
    setAnimations(libraryAnimations);
    setActiveAnimationId((current) => (
      libraryAnimations.some((item) => item.id === current)
        ? current
        : libraryAnimations[0]?.id ?? current
    ));
  }, [libraryAnimations]);

  useEffect(() => {
    setCharacterBlendshapeOptions([...defaultBlendshapeOptions]);
  }, [activeCharacterId]);

  useEffect(() => {
    if (!effectiveBlendshapeOptions.includes(blendshapeName)) {
      setBlendshapeName(effectiveBlendshapeOptions[0] ?? 'aa');
    }
  }, [blendshapeName, effectiveBlendshapeOptions]);

  useEffect(() => {
    return () => {
      curveLutTexture.dispose();
    };
  }, [curveLutTexture]);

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

  useEffect(() => {
    const container = timelineContentRef.current;
    if (!container) return;
    // Timeline tab scrolls inside board, curves tab may scroll on wrapper.
    const target = (container.querySelector('.vrm-timeline-board') as HTMLElement | null) ?? container;
    const refresh = () => {
      const hasOverflow = target.scrollHeight - target.clientHeight > 12;
      const nearBottom = target.scrollTop + target.clientHeight >= target.scrollHeight - 8;
      setShowTimelineScrollHint(hasOverflow && !nearBottom);
    };
    const onResize = () => refresh();

    refresh();
    target.addEventListener('scroll', refresh, { passive: true });
    window.addEventListener('resize', onResize);
    const raf = window.requestAnimationFrame(refresh);
    return () => {
      window.cancelAnimationFrame(raf);
      target.removeEventListener('scroll', refresh);
      window.removeEventListener('resize', onResize);
    };
  }, [timelineTab, selectedTimelineClipId, timelineClips.length, timelineDuration, timelineZoom]);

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
    useLibraryStore.setState((state) => ({ characters: [...state.characters, ...next] }));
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
    useLibraryStore.setState((state) => ({ animations: [...state.animations, ...next] }));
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

  const splitTimelineClip = useCallback((target: TimelineClip, frame: number) => {
    const leftDuration = frame - target.startFrame;
    const rightDuration = target.durationFrames - leftDuration;
    if (leftDuration < 1 || rightDuration < 1) return false;

    const rightClip = normalizeTimelineClip({
      ...target,
      id: makeTimelineId(target.track),
      label: `${target.label} B`,
      startFrame: frame,
      durationFrames: rightDuration,
      offsetFrame: (target.offsetFrame ?? 0) + leftDuration,
    });
    const leftClip = normalizeTimelineClip({
      ...target,
      label: `${target.label} A`,
      durationFrames: leftDuration,
    });

    setTimelineClips((current) => current.flatMap((clip) => (clip.id === target.id ? [leftClip, rightClip] : [clip])));
    setSelectedTimelineClipId(rightClip.id);
    return true;
  }, []);

  const splitTimelineClipAtFrame = useCallback((track: TimelineTrack | null, frameInput: number) => {
    const frame = Math.round(frameInput);
    const selected = selectedTimelineClipId
      ? timelineClips.find((clip) => clip.id === selectedTimelineClipId)
      : null;
    const selectedContainsFrame = selected
      && (!track || selected.track === track)
      && frame > selected.startFrame
      && frame < selected.startFrame + selected.durationFrames;
    const fallback = [...timelineClips]
      .filter((clip) => (
        clip.enabled
        && (!track || clip.track === track)
        && frame > clip.startFrame
        && frame < clip.startFrame + clip.durationFrames
      ))
      .sort((a, b) => b.startFrame - a.startFrame)[0];
    const target = selectedContainsFrame ? selected : fallback;
    return target ? splitTimelineClip(target, frame) : false;
  }, [selectedTimelineClipId, splitTimelineClip, timelineClips]);

  const toggleSplitTool = useCallback(() => {
    setTimelineTab('timeline');
    setSplitToolActive((value) => !value);
  }, []);

  useEffect(() => {
    if (!splitToolActive) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSplitToolActive(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [splitToolActive]);

  const createNewProject = useCallback(() => {
    setTimelineClips(defaultTimelineClips.map(normalizeTimelineClip));
    setTimelineRows(defaultTimelineRows);
    setSelectedTimelineClipId(defaultTimelineClips[0]?.id ?? null);
    setCurrentFrame(1);
    setPlaying(true);
    setLoop(true);
    setTimeScale(1);
    setSettings(defaultRenderSettings);
    setLutTexture(null);
    setLutName('');
    setInspectorTab('camera');
    setTimelineTab('timeline');
  }, []);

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

  const addBlendshapeClip = useCallback((name = blendshapeName, value = blendshapeValue, startFrame = Math.round(currentFrame)) => {
    const clip: TimelineClip = normalizeTimelineClip({
      id: makeTimelineId('blendshape'),
      track: 'blendshape',
      label: `${name} Keyframe`,
      sourceBlendshape: name,
      blendValue: THREE.MathUtils.clamp(value, 0, 1),
      bezierInX: 0.33,
      bezierInY: 0,
      bezierOutX: 0.33,
      bezierOutY: 0,
      startFrame,
      durationFrames: 2,
      enabled: true,
    });
    setTimelineClips((current) => [...current, clip]);
    setSelectedTimelineClipId(clip.id);
  }, [blendshapeName, blendshapeValue, currentFrame]);

  const addCameraKey = useCallback(() => {
    const snapshot = cameraSnapshotRef.current;
    if (!snapshot) {
      setCameraActionNotice('Camera view is still warming up');
      return;
    }
    const sourceAction = activeCameraClip?.cameraActionJson ? activeCameraAction : cameraAction;
    const frame = Math.round(currentFrame);
    const nextAction = cloneCameraActionWithCapturedKey(sourceAction, frame, snapshot);
    const nextJson = exportCameraActionToJson(nextAction);
    setCameraAction(nextAction);
    if (activeCameraClip) {
      setTimelineClips((current) => current.map((clip) => (
        clip.id === activeCameraClip.id
          ? { ...clip, cameraMode: 'dollycurve', cameraPreset: 'dollycurve', cameraActionJson: nextJson }
          : clip
      )));
      useTimelineStore.getState().updateClip(activeCameraClip.id, {
        cameraMode: 'dollycurve',
        cameraPreset: 'dollycurve',
        cameraActionJson: nextJson,
      });
    }
    setCameraActionNotice(`Camera key added at F${frame}`);
  }, [activeCameraAction, activeCameraClip, cameraAction, currentFrame]);

  const saveCameraAsset = useCallback(() => {
    const fallbackName = activeCameraClip?.label ?? `Camera move F${Math.round(currentFrame)}`;
    const name = window.prompt('镜头素材名称', fallbackName)?.trim();
    if (!name) return;
    const id = makeTimelineId('camera-asset');
    const actionJson = exportCameraActionToJson(
      activeCameraClip?.cameraActionJson ? activeCameraAction : cameraAction,
    );
    addCameraAsset({
      id,
      name,
      origin: 'user',
      cameraMode: 'dollycurve',
      cameraPreset: 'dollycurve',
      durationFrames: activeCameraClip?.durationFrames ?? 120,
      fps: cameraAction.fps,
      actionJson,
      preview: { status: 'idle', version: 'camera-preview-v1' },
    });
    if (activeCameraClip) {
      useTimelineStore.getState().updateClip(activeCameraClip.id, {
        sourceCameraAssetId: id,
        cameraMode: 'dollycurve',
        cameraPreset: 'dollycurve',
        cameraActionJson: actionJson,
      });
    }
  }, [activeCameraAction, activeCameraClip, addCameraAsset, cameraAction, currentFrame]);

  const activeUserCameraAsset = activeCameraClip?.sourceCameraAssetId
    ? cameraAssets.find((asset) => asset.id === activeCameraClip.sourceCameraAssetId && asset.origin === 'user')
    : undefined;

  const updateSavedCameraAsset = useCallback(() => {
    if (!activeUserCameraAsset) return;
    updateCameraAsset(activeUserCameraAsset.id, {
      actionJson: exportCameraActionToJson(
        activeCameraClip?.cameraActionJson ? activeCameraAction : cameraAction,
      ),
      durationFrames: activeCameraClip?.durationFrames ?? activeUserCameraAsset.durationFrames,
      fps: cameraAction.fps,
    });
  }, [activeCameraAction, activeCameraClip, activeUserCameraAsset, cameraAction, updateCameraAsset]);

  const generateTextLipsyncClips = useCallback((input: string) => {
    const frames = textToBlendshapeFrames(input, lipsyncLanguage);
    if (!frames.length) return;
    let cursor = Math.round(currentFrame);
    const clips = frames.map((entry) => {
      const clip: TimelineClip = normalizeTimelineClip({
        id: makeTimelineId('blendshape'),
        track: 'blendshape',
        label: `${entry.blendshape} lip`,
        sourceBlendshape: entry.blendshape,
        blendValue: entry.value,
        bezierInX: 0.33,
        bezierInY: 0,
        bezierOutX: 0.33,
        bezierOutY: 0,
        startFrame: cursor,
        durationFrames: entry.duration,
        enabled: true,
      });
      cursor += entry.duration;
      return clip;
    });
    setTimelineClips((current) => [...current, ...clips]);
    setSelectedTimelineClipId(clips[0]?.id ?? null);
  }, [currentFrame, lipsyncLanguage]);

  const generateAudioLipsyncClips = useCallback(async () => {
    if (audioLipsyncBusy) return;
    const preferred = timelineClips.find((clip) => clip.track === 'audio' && clip.enabled && currentFrame >= clip.startFrame && currentFrame < clip.startFrame + clip.durationFrames)
      ?? timelineClips.find((clip) => clip.track === 'audio' && clip.enabled)
      ?? null;
    if (!preferred?.sourceAudioId) {
      window.alert('请先在时间线里放一个音频片段。');
      return;
    }
    const audio = audios.find((item) => item.id === preferred.sourceAudioId);
    if (!audio?.url) {
      window.alert('未找到音频资源，无法生成口型。');
      return;
    }
    setAudioLipsyncBusy(true);
    try {
      const fps = Math.max(1, cameraAction.fps || 30);
      const energies = await decodeAudioEnergyFrames(audio.url, fps);
      const textSeeds = textToBlendshapeFrames(lipsyncText || audio.name.replace(/\.[^.]+$/, ''), lipsyncLanguage);
      const seed = textSeeds.map((item) => item.blendshape);
      const fallback = lipsyncLanguage === 'en'
        ? ['aa', 'ih', 'ee', 'oh', 'ou']
        : lipsyncLanguage === 'ja'
          ? ['aa', 'ih', 'ee', 'oh', 'ou']
          : ['aa', 'oh', 'ee', 'ih', 'ou'];
      const stride = 2;
      const gate = 0.1;
      const generated: TimelineClip[] = [];
      for (let i = 0; i < energies.length; i += stride) {
        const energy = energies[i];
        if (energy < gate) continue;
        const blendshape = seed.length ? seed[i % seed.length] : fallback[i % fallback.length];
        const clip = normalizeTimelineClip({
          id: makeTimelineId('blendshape'),
          track: 'blendshape',
          label: `${blendshape} auto`,
          sourceBlendshape: blendshape,
          blendValue: THREE.MathUtils.clamp((energy - gate) / (1 - gate), 0, 1),
          bezierInX: 0.28,
          bezierInY: 0,
          bezierOutX: 0.28,
          bezierOutY: 0,
          startFrame: preferred.startFrame + i,
          durationFrames: stride,
          enabled: true,
        });
        generated.push(clip);
      }
      if (!generated.length) {
        window.alert('音频能量过低，未生成有效口型关键帧。');
        return;
      }
      setTimelineClips((current) => [...current, ...generated]);
      setSelectedTimelineClipId(generated[0]?.id ?? null);
      setTimelineTab('curves');
    } catch (error) {
      console.error('Failed to generate audio lipsync', error);
      window.alert('音频口型生成失败，请检查音频格式。');
    } finally {
      setAudioLipsyncBusy(false);
    }
  }, [audioLipsyncBusy, audios, cameraAction.fps, currentFrame, lipsyncLanguage, lipsyncText, timelineClips]);

  const startSpeechLipsync = useCallback(() => {
    if (typeof window === 'undefined') return;
    const SpeechCtor = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechCtor) {
      window.alert('当前浏览器不支持语音识别，请先用文本生成 lipsync。');
      return;
    }
    const recognition = new SpeechCtor();
    recognition.lang = lipsyncLanguage === 'zh' ? 'zh-CN' : lipsyncLanguage === 'ja' ? 'ja-JP' : 'en-US';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    setSpeechListening(true);
    recognition.onresult = (event: any) => {
      const transcript = event?.results?.[0]?.[0]?.transcript ?? '';
      if (transcript) {
        setLipsyncText(transcript);
        generateTextLipsyncClips(transcript);
      }
    };
    recognition.onerror = () => {
      setSpeechListening(false);
    };
    recognition.onend = () => {
      setSpeechListening(false);
    };
    recognition.start();
  }, [generateTextLipsyncClips, lipsyncLanguage]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat) return;
      if (event.key.toLowerCase() !== 'k') return;
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
      event.preventDefault();
      if (cameraControlMode === 'free') {
        addCameraKey();
      } else {
        addBlendshapeClip();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [addBlendshapeClip, addCameraKey, cameraControlMode]);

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
      cameras: cameraAssets,
      hdr: { url: DEFAULT_HDR, backgroundRotation: [0, Math.PI / 2, 0] },
    },
    camera: {
      dollycurve: cameraJson,
      fallbackPreset: cameraPreset,
    },
    render: {
      settings,
      previewCssFilter,
      lut: {
        enabled: settings.lutEnabled,
        name: lutName || null,
        note: 'Imported LUT texture is runtime-generated from .cube/.3dl; preserve the original LUT asset beside this package for exact external replay.',
      },
      blendshapeOptions: effectiveBlendshapeOptions,
    },
    runtimeContract: {
      frameUnit: 'integer frame at fps',
      avatarSelection: 'Use the last enabled avatar clip whose [startFrame, startFrame + durationFrames) contains current frame.',
      cameraSelection: 'Use dollycurve when cameraMode is dollycurve; otherwise use cameraPreset.',
      clipLocalTime: '(currentFrame - startFrame + offsetFrame) / fps * speed',
      blendshapeEvaluation: 'Evaluate enabled blendshape clips by sourceBlendshape; use bezierIn/Out handles between adjacent clips for the same expression.',
      renderParity: 'Apply model transform, camera dollycurve/preset, lights, Environment HDR, CSS filter, then R3F postprocessing modules in SceneEffects order.',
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
        useLibraryStore.setState({ characters: raw.assets.characters });
        setCharacters(raw.assets.characters);
        if (raw.assets.activeCharacterId) setActiveCharacterId(raw.assets.activeCharacterId);
      }
      if (Array.isArray(raw?.assets?.animations)) {
        useLibraryStore.setState({ animations: raw.assets.animations });
        setAnimations(raw.assets.animations);
        if (raw.assets.animations[0]?.id) setActiveAnimationId(raw.assets.animations[0].id);
      }
      if (Array.isArray(raw?.assets?.cameras)) {
        useLibraryStore.setState({ cameras: raw.assets.cameras });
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
    viteR3F: {
      entryFile: 'src/components/EchuuVrmComposition.tsx',
      configFile: 'src/data/echuu-composition.json',
      usage: 'Import EchuuVrmComposition, pass this JSON payload as config, and drive the frame prop from your Vite/Remotion timeline.',
      generatedFiles: [
        {
          path: 'src/components/EchuuVrmComposition.tsx',
          language: 'tsx',
          source: buildViteR3FCompositionSource(),
        },
        {
          path: 'src/data/echuu-composition.json',
          language: 'json',
          source: '__THIS_EXPORT_JSON__',
        },
      ],
      resourcesToCopy: [
        ...characters.map((item) => ({ kind: 'vrm', id: item.id, from: item.url, recommendedPublicPath: `/assets/characters/${item.name}` })),
        ...animations.map((item) => ({ kind: 'motion', id: item.id, from: item.url, recommendedPublicPath: `/assets/motions/${item.name}` })),
        { kind: 'hdr', id: 'sky-hdr', from: DEFAULT_HDR, recommendedPublicPath: '/assets/hdr/HDR_IntoTheClouds__38_.HDR' },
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

  const buildTransferPayload = (): TransferJson => ({
    kind: ECHUU_PROJECT_KIND,
    assets: {
      activeCharacterId,
      characters: characters.map((item) => ({ id: item.id, name: item.name, url: item.url })),
      animations: animations.map((item) => ({ id: item.id, name: item.name, url: item.url })),
      cameras: cameraAssets,
    },
    renderSettings: settings,
    playback: {
      activeAnimationId,
      loop,
      timeScale,
    },
    camera: {
      preset: cameraPreset,
      dollyEnabled,
      currentFrame,
      dollycurve: cameraJson,
    },
    timeline: {
      durationFrames: timelineDuration,
      clips: timelineClips.map(normalizeTimelineClip),
    },
    model: {
      transform: {
        modelX: settings.modelX,
        modelY: settings.modelY,
        modelZ: settings.modelZ,
        modelRotX: settings.modelRotX,
        modelRotY: settings.modelRotY,
        modelRotZ: settings.modelRotZ,
        modelScale: settings.modelScale,
      },
    },
  });

  const buildEchuuProjectPayload = (): EchuuProjectPackage => {
    const timelinePayload = buildTimelinePayload();
    const migrationPayload = buildMigrationPayload();
    const blenderPayload = buildBlenderPayload();
    const transferPayload = buildTransferPayload();
    return {
      kind: ECHUU_PROJECT_KIND,
      version: 1,
      schemaVersion: ECHUU_SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      fileExtension: '.echuu',
      mimeType: 'application/vnd.echuu+json',
      manifest: {
        app: 'echuu-ux-r3f-vite',
        route: '/vrm-dressing-room',
        rights: 'Copyrights belongs to Anngel LLC & Echuu.',
        title: `${activeCharacter?.name ?? 'Untitled'} · ${activeAnimation?.name ?? 'NoMotion'}`,
        activeCharacterId: activeCharacterId ?? null,
        activeAnimationId: activeAnimationId ?? null,
        fps: cameraAction.fps,
        durationFrames: timelineDuration,
        clipCount: timelineClips.length,
        effects: {
          postProcessingEnabled: settings.postProcessingEnabled,
          curveEnabled: settings.curveEnabled,
          importedLutEnabled: settings.lutEnabled,
          avatarFxEnabled: settings.avatarEffectMode !== 'none',
        },
        ecosystemTargets: ['echuu', 'vite-r3f', 'blender'],
      },
      aiReconstruction: {
        goal: 'Recreate this Echuu scene as a React Three Fiber composition with frame-accurate timeline, camera, avatar transform, lighting, CSS color filter, postprocessing, LUT metadata, and blendshape animation.',
        entryComponent: 'EchuuVrmComposition',
        rules: [
          'Use scene.timeline as the source of truth for clip timing.',
          'Use scene.transfer.renderSettings for visual parity; do not invent missing colors, camera values, or effect strengths.',
          'Use scene.timeline.runtimeContract for avatar/camera/blendshape frame evaluation.',
          'If an asset url is blob: or object URL, ask the user for the original VRM/FBX/audio/LUT file before claiming exact restoration.',
          'Preserve VRMUtils.rotateVRM0(vrm), then apply model transform from renderSettings.',
          'Apply postprocessing only when postProcessingEnabled and the specific pp* module switch are enabled.',
        ],
        requiredRuntime: [
          'react',
          '@react-three/fiber',
          '@react-three/drei',
          '@react-three/postprocessing',
          'three',
          '@pixiv/three-vrm',
          'dollycurve camera JSON importer or equivalent FCurve evaluator',
        ],
        r3fReplayContract: {
          canvas: {
            camera: { fov: 34, alpha: true, antialias: true },
            background: settings.transparentBackground ? 'transparent' : '#dff7ff',
            environment: { hdr: DEFAULT_HDR, backgroundRotation: [0, Math.PI / 2, 0], intensity: settings.envIntensity },
          },
          frameEvaluation: {
            fps: 'manifest.fps',
            durationFrames: 'manifest.durationFrames',
            avatarClip: 'last enabled avatar clip containing frame',
            cameraClip: 'last enabled camera clip containing frame; dollycurve clips read scene.camera.dollycurve',
            localTime: '(frame - clip.startFrame + (clip.offsetFrame ?? 0)) / fps * (clip.speed ?? 1)',
          },
          avatar: {
            activeCharacterId,
            transform: {
              position: [settings.modelX, settings.modelY, settings.modelZ],
              rotationEuler: [settings.modelRotX, settings.modelRotY, settings.modelRotZ],
              scale: settings.modelScale,
            },
            expressionManager: 'Apply evaluated blendshape values with setValue(name, value), then update().',
          },
          camera: {
            fallbackPreset: cameraPreset,
            dollyEnabled,
            dollycurve: cameraJson,
            viewAnchorY: settings.viewAnchorY,
            viewDistance: settings.viewDistance,
          },
          render: {
            lighting: { ambient: settings.ambient, key: settings.key, rim: settings.rim, exposure: settings.exposure },
            cssFilter: previewCssFilter,
            fullSettings: settings,
          },
          postProcessing: {
            enabled: settings.postProcessingEnabled,
            modules: {
              avatarFx: settings.ppAvatarFxEnabled,
              colorAdjust: settings.ppColorAdjustEnabled,
              curveLut: settings.ppCurveLutEnabled,
              importedLut: settings.ppImportedLutEnabled,
            },
            lut: { enabled: settings.lutEnabled, name: lutName || null },
          },
        },
      },
      scene: {
        transfer: transferPayload,
        timeline: timelinePayload,
        migration: migrationPayload,
        blender: blenderPayload,
      },
    };
  };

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
      useLibraryStore.setState({ characters: raw.assets.characters });
      setCharacters(raw.assets.characters);
      if (raw.assets.activeCharacterId) setActiveCharacterId(raw.assets.activeCharacterId);
    }
    if (Array.isArray(raw.assets?.animations)) {
      useLibraryStore.setState({ animations: raw.assets.animations });
      setAnimations(raw.assets.animations);
      if (raw.playback?.activeAnimationId) setActiveAnimationId(raw.playback.activeAnimationId);
    }
    if (Array.isArray(raw.assets?.cameras)) {
      useLibraryStore.setState({ cameras: raw.assets.cameras });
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
      if (raw?.kind === ECHUU_PROJECT_KIND) {
        if (raw.schemaVersion && raw.schemaVersion !== ECHUU_SCHEMA_VERSION) {
          console.warn(`Unsupported .echuu schema ${raw.schemaVersion}; attempting best-effort import.`);
        }
        const verified = await verifyEchuuIntegrity(raw as EchuuProjectPackage);
        if (!verified) {
          window.alert('.echuu 文件校验失败：内容可能被修改。将继续尝试导入可恢复部分。');
        }
        const transfer = raw?.scene?.transfer ?? raw?.scene?.migration;
        if (transfer) {
          applyTransferJson(transfer);
        } else {
          console.warn('Invalid .echuu package: missing scene.transfer');
        }
      } else if (raw?.kind === 'echuu-blender-transfer') {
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
    const payload = buildMigrationPayload();
    downloadJson('echuu-vrm-dressing-room-migration.json', payload);
    downloadText('EchuuVrmComposition.tsx', buildViteR3FCompositionSource(), 'text/typescript');
  };

  const exportBlenderJson = () => {
    downloadJson('echuu-blender-transfer.json', buildBlenderPayload());
  };

  const exportEchuuProject = async () => {
    const payload = await attachEchuuIntegrity(buildEchuuProjectPayload());
    const safeName = (activeCharacter?.name ?? 'echuu-project').replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9-_]+/g, '-');
    downloadJson(`${safeName || 'echuu-project'}.echuu`, payload, 'application/vnd.echuu+json');
  };

  const fxLutControls = (
    <>
      <div className="vrm-button-row">
        <button
          className={settings.lutEnabled ? 'active' : ''}
          onClick={() => updateSetting('lutEnabled', !settings.lutEnabled)}
          disabled={!lutTexture}
        >
          {settings.lutEnabled ? 'LUT On' : 'LUT Off'}
        </button>
        <button onClick={() => { setLutTexture(null); setLutName(''); }} disabled={!lutTexture}>
          Clear LUT
        </button>
        <label className="vrm-mini-file">
          <input type="file" accept=".cube,.3dl,text/plain" onChange={importLutFile} />
          Import LUT
        </label>
      </div>
      <p className="vrm-panel-note">
        {lutTexture ? `LUT: ${lutName || 'Loaded'}` : '未加载 LUT（支持 .cube / .3dl）'}
      </p>
      <div className="vrm-button-row">
        <button
          className={settings.lutTetrahedral ? 'active' : ''}
          onClick={() => updateSetting('lutTetrahedral', !settings.lutTetrahedral)}
          disabled={!lutTexture}
        >
          {settings.lutTetrahedral ? 'Tetrahedral' : 'Trilinear'}
        </button>
      </div>
    </>
  );

  const fxCurveControls = (
    <>
      <div className="vrm-button-row">
        <button
          className={settings.curveEnabled ? 'active' : ''}
          onClick={() => updateSetting('curveEnabled', !settings.curveEnabled)}
        >
          {settings.curveEnabled ? 'RGBA Curve On' : 'RGBA Curve Off'}
        </button>
      </div>
      <p className="vrm-panel-note">DaVinci 风格：拖动控制点直接改 RGB 曲线响应。</p>
      <div className="space-y-2">
        <CurveEditor
          label="Master Curve"
          color="#e5e7eb"
          points={settings.curvePointsMaster}
          onChange={(next) => updateSetting('curvePointsMaster', next)}
          onReset={() => updateSetting('curvePointsMaster', [0, 0.25, 0.5, 0.75, 1])}
        />
        <CurveEditor
          label="Red Curve"
          color="#ef4444"
          points={settings.curvePointsR}
          onChange={(next) => updateSetting('curvePointsR', next)}
          onReset={() => updateSetting('curvePointsR', [0, 0.25, 0.5, 0.75, 1])}
        />
        <CurveEditor
          label="Green Curve"
          color="#22c55e"
          points={settings.curvePointsG}
          onChange={(next) => updateSetting('curvePointsG', next)}
          onReset={() => updateSetting('curvePointsG', [0, 0.25, 0.5, 0.75, 1])}
        />
        <CurveEditor
          label="Blue Curve"
          color="#3b82f6"
          points={settings.curvePointsB}
          onChange={(next) => updateSetting('curvePointsB', next)}
          onReset={() => updateSetting('curvePointsB', [0, 0.25, 0.5, 0.75, 1])}
        />
      </div>
      <ControlRow label="Curve Master Gamma" value={settings.curveMaster} min={0.2} max={2.5} step={0.01} onChange={(value) => updateSetting('curveMaster', value)} />
      <ControlRow label="Curve A" value={settings.curveA} min={0.2} max={2.5} step={0.01} onChange={(value) => updateSetting('curveA', value)} />
      <p className="vrm-panel-note">注：A 曲线主要影响透明通道，当前不透明背景场景里视觉影响较弱。</p>
      <div className="grid grid-cols-3 gap-2">
        <ColorWheelControl
          label="Lift"
          x={settings.liftX}
          y={settings.liftY}
          strength={settings.liftStrength}
          onChangeXY={(x, y) => setSettings((current) => ({ ...current, liftX: x, liftY: y }))}
          onChangeStrength={(value) => updateSetting('liftStrength', value)}
          onReset={() => setSettings((current) => ({ ...current, liftX: 0, liftY: 0, liftStrength: 0 }))}
        />
        <ColorWheelControl
          label="Gamma"
          x={settings.gammaX}
          y={settings.gammaY}
          strength={settings.gammaStrength}
          onChangeXY={(x, y) => setSettings((current) => ({ ...current, gammaX: x, gammaY: y }))}
          onChangeStrength={(value) => updateSetting('gammaStrength', value)}
          onReset={() => setSettings((current) => ({ ...current, gammaX: 0, gammaY: 0, gammaStrength: 0 }))}
        />
        <ColorWheelControl
          label="Gain"
          x={settings.gainX}
          y={settings.gainY}
          strength={settings.gainStrength}
          onChangeXY={(x, y) => setSettings((current) => ({ ...current, gainX: x, gainY: y }))}
          onChangeStrength={(value) => updateSetting('gainStrength', value)}
          onReset={() => setSettings((current) => ({ ...current, gainX: 0, gainY: 0, gainStrength: 0 }))}
        />
      </div>
      <div className="vrm-button-row">
        <button
          onClick={() => setSettings((current) => ({
            ...current,
            curveMaster: 1,
            curveR: 1,
            curveG: 1,
            curveB: 1,
            curveA: 1,
            liftX: 0,
            liftY: 0,
            liftStrength: 0,
            gammaX: 0,
            gammaY: 0,
            gammaStrength: 0,
            gainX: 0,
            gainY: 0,
            gainStrength: 0,
            curvePointsMaster: [0, 0.25, 0.5, 0.75, 1],
            curvePointsR: [0, 0.25, 0.5, 0.75, 1],
            curvePointsG: [0, 0.25, 0.5, 0.75, 1],
            curvePointsB: [0, 0.25, 0.5, 0.75, 1],
          }))}
        >
          Reset RGBA Curve
        </button>
      </div>
    </>
  );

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
            
            <h2 className="vrm-splash-title font-futura">ECHUU LAB</h2>
            <span className="vrm-splash-version font-mondwest">VTUBER CREATION STUDIO</span>
            
            <div className="vrm-splash-progress-bar">
               <div className="vrm-splash-progress-fill" />
            </div>
            
            <div className="vrm-splash-logs font-mondwest">
              <span className="animate-pulse">READY FOR CHARACTER MOTION</span>
              <span className="text-[#8bffea] font-semibold">Copyrights belongs to Anngel LLC & Echuu.</span>
            </div>

            <button
              type="button"
              className="vrm-splash-enter-btn font-futura"
              aria-label="Enter Oshi Stage"
              onClick={() => {
                setIntroFadeOut(true);
                setTimeout(() => setIsIntroActive(false), 800);
              }}
            >
              ENTER →
            </button>
          </div>
        </div>
      )}

      <div
        className={`vrm-room-app-shell ${isIntroActive ? 'is-intro-blocked' : ''}`}
        aria-hidden={isIntroActive ? true : undefined}
      >
      <LabProductDialogs
        preferencesOpen={preferencesDialogOpen}
        aboutOpen={aboutDialogOpen}
        privacyOpen={privacyDialogOpen}
        agreementOpen={agreementDialogOpen}
        donateOpen={donateDialogOpen}
        onPreferencesOpenChange={setPreferencesDialogOpen}
        onAboutOpenChange={setAboutDialogOpen}
        onPrivacyOpenChange={setPrivacyDialogOpen}
        onAgreementOpenChange={setAgreementDialogOpen}
        onDonateOpenChange={setDonateDialogOpen}
        onOpenModel={() => setInspectorTab('model')}
        onOpenRender={() => setInspectorTab('render')}
        onOpenFx={() => setInspectorTab('fx')}
        onOpenExport={() => setInspectorTab('export')}
        onReplayGuide={() => startQuickGuide(true)}
      />
      <UpdateReminder />

      <LabShell
        className="vrm-room"
      topbar={(
        <ChromeTopbar
          characterName={activeCharacter?.name ?? 'No character'}
          clipLabel={activeClipLabel}
          currentFrame={currentFrame}
          totalFrames={timelineDuration}
          onExportQuick={exportEchuuProject}
          onNewProject={createNewProject}
          onOpenProject={importTransferJson}
          onPreferences={() => setPreferencesDialogOpen(true)}
          onAbout={() => setAboutDialogOpen(true)}
          onPrivacy={() => setPrivacyDialogOpen(true)}
          onAgreement={() => setAgreementDialogOpen(true)}
          onDonate={() => setDonateDialogOpen(true)}
          onReplayGuide={() => startQuickGuide(true)}
        />
      )}

      library={(
        <LibraryRail
          activeCharacterId={activeCharacterId}
          blendshapeOptions={effectiveBlendshapeOptions}
          selectedBlendshapeName={blendshapeName}
          blendshapeValue={blendshapeValue}
          onSelectBlendshape={setBlendshapeName}
          onBlendshapeValueChange={setBlendshapeValue}
          onAddBlendshapeKeyframe={addBlendshapeClip}
          onSelectCharacter={(id) => {
            setActiveCharacterId(id);
            setAnimationRevision((value) => value + 1);
          }}
        />
      )}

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
          badgeSubtitle={`${effectiveDollyEnabled ? `Dolly frame ${currentFrame.toFixed(1)}` : effectiveCameraPreset === 'free' ? 'Manual camera' : `Camera ${effectiveCameraPreset}`}${settings.avatarEffectMode !== 'none' ? ` / FX ${settings.avatarEffectMode}` : ''}`}
          onSeek={(frame) => {
            setCurrentFrame(frame);
            setPlaying(false);
          }}
          overlays={(
            <>
              {previewMode === 'realtime' ? <GizmoToolbar mode={gizmoMode} onChange={setGizmoMode} /> : null}
              {cameraActionNotice ? (
                <div className="vrm-action-toast" role="status" aria-live="polite">
                  {cameraActionNotice}
                </div>
              ) : null}
            </>
          )}
          previewMode={previewMode}
          onPreviewModeChange={setPreviewMode}
          cameraControlMode={cameraControlMode}
          onCameraControlModeChange={setCameraControlMode}
          onAddCameraKey={cameraControlMode === 'free' ? addCameraKey : undefined}
          previewCssFilter={previewCssFilter}
          onViewportAssetDrop={handleViewportAssetDrop}
        >
          {previewMode === 'remotion' ? (
            <RemotionPlayer
              component={RemotionPreviewComposition}
              inputProps={{
                modelUrl: activeCharacter?.url || DEFAULT_VRM,
                animation: activeAnimation,
                settings: settings,
              }}
              durationInFrames={timelineDuration}
              fps={cameraAction.fps}
              compositionWidth={1280}
              compositionHeight={720}
              style={{
                width: '100%',
                height: '100%',
                background: '#f5faf9',
              }}
              controls
              loop
              autoPlay
            />
          ) : (
            <ViewportCanvas
              canvasRef={canvasRef}
              modelUrl={activeCharacter?.url ?? DEFAULT_VRM}
              animation={activeAnimation}
              playing={playing}
              timeScale={activeTimelineSpeed}
              loop={loop}
              animationTimeSeconds={activeAnimationTimeSeconds}
              settings={settings}
              cameraAction={cameraControlMode === 'track' ? activeCameraAction : cameraAction}
              cameraPreset={effectiveCameraPreset}
              dollyEnabled={effectiveDollyEnabled}
              dollyTime={dollyTime}
              restartSignal={animationRevision + (activeAvatarClip ? activeAvatarClip.startFrame + activeAvatarClip.durationFrames : 0)}
              bounds={bounds}
              hdrUrl={DEFAULT_HDR}
              sceneAsset={activeSceneAsset}
              lutTexture={lutTexture}
              curveLutTexture={curveLutTexture}
              blendshapeValues={activeBlendshapeValues}
              overlayTitle=""
              overlaySubtitle=""
              gizmoMode={gizmoMode}
              onVrmLoaded={handleVrmLoaded}
              onModelInfo={setModelInfo}
              onBounds={setBounds}
              onReport={setReport}
              onSelectActor={() => {
                const object = useSceneObjectStore.getState().findByTrackId('avatar-cory')
                  ?? useSceneObjectStore.getState().findBySource('layer', 'layer-avatar-cory');
                if (object) {
                  useSelectionStore.getState().selectSceneObject(object.id);
                  setInspectorTab('layers');
                }
                setGizmoMode((mode) => mode ?? 'translate');
              }}
              onTransformChange={(patch) => {
                setSettings((current) => ({ ...current, ...patch }));
              }}
              onCameraSnapshot={(snapshot) => {
                cameraSnapshotRef.current = {
                  location: [...snapshot.location],
                  rotationEuler: [...snapshot.rotationEuler],
                  lens: snapshot.lens,
                };
              }}
            />
          )}
        </PlayerFrame>
        </>
      )}

      inspector={(
      <InspectorPanel2
        active={inspectorTab as InspectorTabId}
        onChange={(next) => setInspectorTab(next as InspectorTab)}
        layers={(
          <div className="flex h-full min-h-0 flex-col">
            <div className="min-h-[250px] flex-1 overflow-y-auto border-b border-[var(--lab-border)]">
              <SelectionProperties />
            </div>
            <div className="min-h-[170px] flex-[0_0_36%] overflow-hidden">
              <SceneOutliner />
            </div>
          </div>
        )}
        camera={(
            <div className="vrm-panel-block">
              <h2>{t('camera')}</h2>
              <p className="vrm-panel-note">{t('camera_note')}</p>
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
                    {preset === 'free' ? t('cam_free') : t('cam_orbit')}
                  </button>
                ))}
              </div>
              <ControlRow label={t('view_y')} value={settings.viewAnchorY} min={-0.65} max={0.18} step={0.01} onChange={(value) => updateSetting('viewAnchorY', value)} />
              <ControlRow label={t('view_dist')} value={settings.viewDistance} min={1.8} max={4.4} step={0.05} onChange={(value) => updateSetting('viewDistance', value)} />
              <div className="vrm-button-row">
                <button className={dollyEnabled ? 'active' : ''} onClick={() => { setDollyEnabled((value) => !value); setCameraPreset('dollycurve'); }}>
                  {t('dollycurve')}
                </button>
                <button onClick={addCameraKey} disabled={cameraControlMode !== 'free'} title="Manual Camera 下记录当前位置（K）">
                  Key Camera
                </button>
                <button onClick={saveCameraAsset}>Save as Camera Asset</button>
                {activeUserCameraAsset ? <button onClick={updateSavedCameraAsset}>Update Asset</button> : null}
                <button onClick={exportCameraJson}>{t('export_json')}</button>
                <label className="vrm-mini-file">
                  <input type="file" accept=".json,application/json" onChange={importCameraJson} />
                  {t('import_json')}
                </label>
              </div>
              <div className="vrm-key-row">
                {[1, 55, 110].map((frame) => <button key={frame} onClick={() => jumpCameraKey(frame)}>F{frame}</button>)}
              </div>
            </div>
        )}
        model={(
            <div className="vrm-panel-block">
              <h2>{t('character')}</h2>
              <ControlRow label={t('scale')} value={settings.modelScale} min={0.45} max={1.8} step={0.01} onChange={(value) => updateSetting('modelScale', value)} />
              <ControlRow label={t('y_offset')} value={settings.modelY} min={-2} max={2} step={0.01} onChange={(value) => updateSetting('modelY', value)} />
              <ControlRow label={t('rotate_y')} value={settings.modelRotY} min={-Math.PI} max={Math.PI} step={0.01} onChange={(value) => updateSetting('modelRotY', value)} />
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
                <span>{t('model_version')} {modelInfo?.version ?? 'loading'}</span>
                <span>{t('model_facing')} {modelInfo?.normalizedFacing ?? '+Z'}</span>
              </div>
              <div className="vrm-button-row">
                <button className={settings.showGrid ? 'active' : ''} onClick={() => updateSetting('showGrid', !settings.showGrid)}>{t('grid')}</button>
                <button className={settings.showStats ? 'active' : ''} onClick={() => updateSetting('showStats', !settings.showStats)}>{t('stats')}</button>
                <button className={settings.transparentBackground ? 'active' : ''} onClick={() => updateSetting('transparentBackground', !settings.transparentBackground)}>{t('alpha_bg')}</button>
              </div>
              <h2>Property / BlendShape</h2>
              <p className="vrm-panel-note">BlendShape 是角色属性：在这里做属性查看、口型生成和关键帧录入。</p>
              <div className="vrm-model-meta">
                {activeBlendshapeEntries.length > 0
                  ? activeBlendshapeEntries.slice(0, 8).map(([name, value]) => (
                    <span key={name}>{name}: {value.toFixed(2)}</span>
                  ))
                  : <span>当前帧无激活 BlendShape（值为 0）</span>}
              </div>
              <p className="vrm-panel-note">可直接拖拽下面任意 BlendShape 到时间线 Blend 轨道，生成触发关键帧。</p>
              <div className="vrm-button-row">
                {effectiveBlendshapeOptions.slice(0, 18).map((name) => (
                  <button
                    key={`blendshape-dnd-${name}`}
                    draggable
                    onDragStart={(event) => {
                      writeAssetPayload(event.dataTransfer, { kind: 'blendshape', id: name });
                    }}
                    onClick={() => setBlendshapeName(name)}
                    className={blendshapeName === name ? 'active' : ''}
                    title={`拖拽到时间线 Blend 轨道: ${name}`}
                  >
                    {name}
                  </button>
                ))}
              </div>
              <label>
                BlendShape
                <select value={blendshapeName} onChange={(event) => setBlendshapeName(event.target.value)}>
                  {effectiveBlendshapeOptions.map((name) => <option key={name} value={name}>{name}</option>)}
                </select>
              </label>
              <ControlRow label="Blend Value" value={blendshapeValue} min={0} max={1} step={0.01} onChange={setBlendshapeValue} />
              <div className="vrm-button-row">
                <button onClick={() => addBlendshapeClip()} title="快捷键 K">添加关键帧 (K)</button>
                <button onClick={() => setTimelineTab('timeline')}>打开时间线轨道</button>
              </div>
              <label>
                LipSync 文本
                <textarea
                  value={lipsyncText}
                  onChange={(event) => setLipsyncText(event.target.value)}
                  rows={3}
                  placeholder="输入台词后生成口型轨道，例如：你好，欢迎来到 Echuu"
                />
              </label>
              <label>
                字典语言
                <select
                  value={lipsyncLanguage}
                  onChange={(event) => setLipsyncLanguage(event.target.value as 'zh' | 'en' | 'ja')}
                >
                  <option value="zh">中文</option>
                  <option value="en">English</option>
                  <option value="ja">日本語</option>
                </select>
              </label>
              <div className="vrm-button-row">
                <button onClick={() => generateTextLipsyncClips(lipsyncText)}>文本生成口型</button>
                <button onClick={() => { void generateAudioLipsyncClips(); }} disabled={audioLipsyncBusy}>
                  {audioLipsyncBusy ? '音频分析中...' : '按音频能量生成口型'}
                </button>
                <button onClick={startSpeechLipsync} className={speechListening ? 'active' : ''}>
                  {speechListening ? '语音识别中...' : '语音生成口型'}
                </button>
              </div>
            </div>
        )}
        render={(
            <div className="vrm-panel-block">
              <h2>{t('hdr')}</h2>
              <ControlRow label={t('exposure')} value={settings.exposure} min={0.4} max={1.8} step={0.05} onChange={(value) => updateSetting('exposure', value)} />
              <ControlRow label={t('hdr_light')} value={settings.envIntensity} min={0} max={3} step={0.05} onChange={(value) => updateSetting('envIntensity', value)} />
              <ControlRow label={t('ambient')} value={settings.ambient} min={0} max={2} step={0.05} onChange={(value) => updateSetting('ambient', value)} />
              <ControlRow label={t('key_light')} value={settings.key} min={0} max={4} step={0.05} onChange={(value) => updateSetting('key', value)} />
              <ControlRow label={t('rim_light')} value={settings.rim} min={0} max={3} step={0.05} onChange={(value) => updateSetting('rim', value)} />
              <h2>CSS Filter (预览层)</h2>
              <p className="vrm-panel-note">零依赖，实时调色；仅全局预览，不做 shadows/highlights 分离。</p>
              <ControlRow label="Brightness" value={settings.cssBrightness} min={50} max={150} step={1} onChange={(value) => updateSetting('cssBrightness', value)} />
              <ControlRow label="Contrast" value={settings.cssContrast} min={50} max={150} step={1} onChange={(value) => updateSetting('cssContrast', value)} />
              <ControlRow label="Saturation" value={settings.cssSaturation} min={0} max={200} step={1} onChange={(value) => updateSetting('cssSaturation', value)} />
              <ControlRow label="Hue Rotate" value={settings.cssHueRotate} min={-180} max={180} step={1} onChange={(value) => updateSetting('cssHueRotate', value)} />
              <ControlRow label="Sepia" value={settings.cssSepia} min={0} max={100} step={1} onChange={(value) => updateSetting('cssSepia', value)} />
              <div className="vrm-button-row">
                <button
                  onClick={() => setSettings((current) => ({
                    ...current,
                    cssBrightness: 100,
                    cssContrast: 100,
                    cssSaturation: 100,
                    cssHueRotate: 0,
                    cssSepia: 0,
                  }))}
                >
                  Reset CSS Filter
                </button>
              </div>
              <details open className="mt-2 rounded-md border border-[var(--vrm-border)] bg-[rgba(255,255,255,0.45)] px-2 py-1">
                <summary className="cursor-pointer text-[11px] font-semibold">调色区 / Curves & Wheels</summary>
                {fxCurveControls}
              </details>
            </div>
        )}
        fx={(
            <div className="vrm-panel-block">
              <h2>{t('fx')}</h2>
              <details open className="rounded-md border border-[var(--vrm-border)] bg-[rgba(255,255,255,0.45)] px-2 py-1">
                <summary className="cursor-pointer text-[11px] font-semibold">Post</summary>
                <p className="vrm-panel-note">统一管理 @react-three/postprocessing 的总开关和模块开关。</p>
                <div className="vrm-button-row">
                  <button
                    className={settings.postProcessingEnabled ? 'active' : ''}
                    onClick={() => updateSetting('postProcessingEnabled', !settings.postProcessingEnabled)}
                  >
                    {settings.postProcessingEnabled ? 'Post ON' : 'Post OFF'}
                  </button>
                  <button
                    className={settings.ppAvatarFxEnabled ? 'active' : ''}
                    onClick={() => updateSetting('ppAvatarFxEnabled', !settings.ppAvatarFxEnabled)}
                    disabled={!settings.postProcessingEnabled}
                  >
                    {settings.ppAvatarFxEnabled ? 'Avatar FX ON' : 'Avatar FX OFF'}
                  </button>
                  <button
                    className={settings.ppColorAdjustEnabled ? 'active' : ''}
                    onClick={() => updateSetting('ppColorAdjustEnabled', !settings.ppColorAdjustEnabled)}
                    disabled={!settings.postProcessingEnabled}
                  >
                    {settings.ppColorAdjustEnabled ? 'Color Adjust ON' : 'Color Adjust OFF'}
                  </button>
                </div>
                <div className="vrm-button-row">
                  <button
                    className={settings.ppCurveLutEnabled ? 'active' : ''}
                    onClick={() => updateSetting('ppCurveLutEnabled', !settings.ppCurveLutEnabled)}
                    disabled={!settings.postProcessingEnabled}
                  >
                    {settings.ppCurveLutEnabled ? 'Curve LUT ON' : 'Curve LUT OFF'}
                  </button>
                  <button
                    className={settings.ppImportedLutEnabled ? 'active' : ''}
                    onClick={() => updateSetting('ppImportedLutEnabled', !settings.ppImportedLutEnabled)}
                    disabled={!settings.postProcessingEnabled}
                  >
                    {settings.ppImportedLutEnabled ? 'Imported LUT ON' : 'Imported LUT OFF'}
                  </button>
                </div>
                <ControlRow label="PP Hue" value={settings.ppHue} min={-1} max={1} step={0.01} onChange={(value) => updateSetting('ppHue', value)} />
                <ControlRow label="PP Saturation" value={settings.ppSaturation} min={-1} max={1} step={0.01} onChange={(value) => updateSetting('ppSaturation', value)} />
                <ControlRow label="PP Brightness" value={settings.ppBrightness} min={-1} max={1} step={0.01} onChange={(value) => updateSetting('ppBrightness', value)} />
                <ControlRow label="PP Contrast" value={settings.ppContrast} min={-1} max={1} step={0.01} onChange={(value) => updateSetting('ppContrast', value)} />
                <div className="vrm-button-row">
                  <button
                    onClick={() => setSettings((current) => ({
                      ...current,
                      ppHue: 0,
                      ppSaturation: 0,
                      ppBrightness: 0,
                      ppContrast: 0,
                    }))}
                  >
                    Reset PP Color
                  </button>
                </div>
                <p className="vrm-panel-note">
                  Composer：{settings.postProcessingEnabled ? '开' : '关'} / AvatarFX：{settings.ppAvatarFxEnabled ? '开' : '关'} /
                  ColorAdjust：{settings.ppColorAdjustEnabled ? '开' : '关'} / CurveLUT：{settings.ppCurveLutEnabled ? '开' : '关'} /
                  LUT：{settings.ppImportedLutEnabled ? '开' : '关'}
                </p>
              </details>
              <details open className="mt-2 rounded-md border border-[var(--vrm-border)] bg-[rgba(255,255,255,0.45)] px-2 py-1">
                <summary className="cursor-pointer text-[11px] font-semibold">AvatarFX</summary>
                <select
                  value={settings.avatarEffectMode}
                  onChange={(event) => updateSetting('avatarEffectMode', event.target.value as AvatarEffectMode)}
                  disabled={!settings.postProcessingEnabled || !settings.ppAvatarFxEnabled}
                >
                  <option value="none">{t('original_render')}</option>
                  <option value="outline">{t('outer_outline')}</option>
                  <option value="poster">{t('poster_silhouette')}</option>
                  <option value="bitmap">{t('bitmap_blocks')}</option>
                  <option value="ascii">{t('ascii_monitor')}</option>
                  <option value="sprint">{t('sprint_halftone')}</option>
                </select>
                <div className="vrm-color-field">
                  <span>{t('color')}</span>
                  <input
                    type="color"
                    value={settings.avatarEffectColor}
                    onChange={(event) => updateSetting('avatarEffectColor', event.target.value)}
                    disabled={!settings.postProcessingEnabled || !settings.ppAvatarFxEnabled}
                  />
                  <b>{settings.avatarEffectColor}</b>
                </div>
                <ControlRow label={t('strength')} value={settings.avatarEffectStrength} min={0} max={1} step={0.01} onChange={(value) => updateSetting('avatarEffectStrength', value)} />
                <ControlRow label={t('granular')} value={settings.avatarEffectGranularity} min={6} max={36} step={1} onChange={(value) => updateSetting('avatarEffectGranularity', value)} />
                <div className="vrm-effect-presets">
                  <button
                    className={settings.avatarEffectMode === 'outline' ? 'active' : ''}
                    onClick={() => setSettings((current) => ({ ...current, avatarEffectMode: 'outline', avatarEffectColor: '#8bffea', avatarEffectStrength: 0.72, avatarEffectGranularity: 14 }))}
                  >
                    {t('preset_neon')}
                  </button>
                  <button
                    className={settings.avatarEffectMode === 'sprint' ? 'active' : ''}
                    onClick={() => setSettings((current) => ({ ...current, avatarEffectMode: 'sprint', avatarEffectColor: '#3d0bc4', avatarEffectStrength: 0.82, avatarEffectGranularity: 24 }))}
                  >
                    {t('preset_sprint')}
                  </button>
                  <button
                    className={settings.avatarEffectMode === 'bitmap' ? 'active' : ''}
                    onClick={() => setSettings((current) => ({ ...current, avatarEffectMode: 'bitmap', avatarEffectColor: '#1599f5', avatarEffectStrength: 0.68, avatarEffectGranularity: 20 }))}
                  >
                    {t('preset_bitmap')}
                  </button>
                </div>
              </details>
              <details open className="mt-2 rounded-md border border-[var(--vrm-border)] bg-[rgba(255,255,255,0.45)] px-2 py-1">
                <summary className="cursor-pointer text-[11px] font-semibold">LUT</summary>
                {fxLutControls}
              </details>
            </div>
        )}
        exportPanel={(
            <div className="vrm-panel-block">
              <h2>{t('export_btn')} / Transfer</h2>
              <div className="vrm-transfer-grid">
                <button className={recording ? 'active' : ''} onClick={toggleManualRecording}>
                  {recording ? t('stop_recording') : t('record_preview')}
                </button>
                <button onClick={recordTimeline} disabled={recording}>{t('record_timeline')}</button>
                <button onClick={exportEchuuProject}>Export .echuu</button>
                <button onClick={exportMigrationJson}>{t('export_vite')}</button>
                <button onClick={exportBlenderJson}>{t('export_blender')}</button>
                <label className="vrm-mini-file">
                  <input type="file" accept=".echuu,.json,application/json" onChange={importTransferJson} />
                  {t('import_transfer')}
                </label>
              </div>
              <p className="vrm-room-copy">{t('transfer_note')}</p>
              <p className="vrm-recording-status">{recordingStatus === 'Ready' ? t('ready') : recordingStatus}</p>
            </div>
        )}
        retarget={(
            <div className="vrm-panel-block">
              <h2>{t('report_title')}</h2>
              {report ? (
                <dl className="vrm-report">
                  <div><dt>{t('report_clip')}</dt><dd>{report.clipName}</dd></div>
                  <div><dt>{t('report_raw_tracks')}</dt><dd>{report.rawTracks}</dd></div>
                  <div><dt>{t('report_mapped')}</dt><dd>{report.mappedTracks}</dd></div>
                  <div><dt>{t('report_duration')}</dt><dd>{report.duration.toFixed(2)}s</dd></div>
                  {report.error ? <p>{report.error}</p> : null}
                </dl>
              ) : <p className="vrm-room-copy">{t('report_waiting')}</p>}
            </div>
        )}
      />
      )}

      timeline={(
      <div className="vrm-bottom-dock">
        <TimelineToolbar
          timelineTab={timelineTab}
          onTimelineTabChange={setTimelineTab}
          timelineLabel={t('timeline')}
          curvesLabel={t('camera_curves')}
          clipsLabel={t('clips')}
          clipCount={timelineClips.length}
          cameraSummary={effectiveDollyEnabled ? t('dolly_active') : `${t('view')} ${effectiveCameraPreset}`}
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
          onSplitClip={toggleSplitTool}
          splitToolActive={splitToolActive}
          onExportProject={exportEchuuProject}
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
        <div ref={timelineContentRef} className="vrm-bottom-content">
          {timelineTab === 'timeline' ? (
            <LabTimeline />
          ) : (
            <div className="grid grid-cols-1 gap-2 p-2">
              {selectedTimelineClip?.track === 'blendshape' ? (
                <BlendshapeBezierEditor
                  clips={timelineClips}
                  selectedClipId={selectedTimelineClipId}
                  onSelectClip={setSelectedTimelineClipId}
                  onUpdateClip={updateTimelineClip}
                  durationFrames={timelineDuration}
                  currentFrame={currentFrame}
                  onFrameChange={setCurrentFrame}
                />
              ) : (
                <p className="vrm-panel-note px-2">提示：先在时间线选中一个 Blendshape 片段，可进入 Bezier 口型曲线编辑。</p>
              )}
              <DollyCurveEditors
                action={cameraAction}
                currentFrame={currentFrame}
                setCurrentFrame={setCurrentFrame}
                onChanged={() => undefined}
              />
            </div>
          )}
        </div>
        {showTimelineScrollHint ? (
          <div className="vrm-timeline-scroll-indicator" aria-hidden>
            ↓ 下滑查看更多
          </div>
        ) : null}
      </div>
      )}
    />
      </div>
    </>
  );
}
