import { VRMLoaderPlugin, type VRM, type VRMHumanBoneName } from '@pixiv/three-vrm';
import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { CameraTrackBinding, importCameraActionFromJson } from 'dollycurve';
import { remapAnimationToVrm } from '../../../lib/vrmRetarget';
import type { AnimationItem, CameraAsset, CharacterItem, CameraPreset } from '../domain/types';
import { idbGet, idbSet } from '../store/idb';
import { computeAvatarNormalization } from '../viewport/avatarNormalization';
import { selectRepresentativeCandidate } from './motionThumbnailFrame';

type ThumbnailKind = 'character' | 'motion' | 'camera' | 'blendshape';

const THUMBNAIL_VERSION = 'v5';
export const THUMBNAIL_SETTLE_SECONDS = 3;
const THUMBNAIL_SETTLE_FPS = 60;
const inFlight = new Map<string, Promise<string | null>>();
const liveUrls = new Map<string, string>();
let renderQueue: Promise<void> = Promise.resolve();

type ThumbnailCameraFrame = {
  position: [number, number, number];
  lookAt: [number, number, number];
};

export function getCharacterThumbnailCamera(input: {
  height: number;
  width: number;
  head: [number, number, number];
}): ThumbnailCameraFrame {
  const targetY = input.head[1] + input.height * 0.045;
  const distance = Math.max(0.42, input.height * 0.38);
  return {
    position: [input.head[0], targetY, input.head[2] + distance],
    lookAt: [input.head[0], targetY, input.head[2]],
  };
}

export function getBlendshapeThumbnailCamera(input: {
  height: number;
  width: number;
  head: [number, number, number];
}): ThumbnailCameraFrame {
  return getCharacterThumbnailCamera(input);
}

export function getMotionThumbnailCamera(input: {
  center: [number, number, number];
  size: [number, number, number];
  aspect: number;
}): ThumbnailCameraFrame {
  const fov = THREE.MathUtils.degToRad(27);
  const verticalDistance = input.size[1] / (2 * Math.tan(fov / 2));
  const horizontalFov = 2 * Math.atan(Math.tan(fov / 2) * input.aspect);
  const horizontalDistance = input.size[0] / (2 * Math.tan(horizontalFov / 2));
  const distance = Math.max(verticalDistance, horizontalDistance) * 1.14 + input.size[2] * 0.5;
  return {
    position: [input.center[0], input.center[1], input.center[2] + distance],
    lookAt: input.center,
  };
}

export function getCameraThumbnailCamera(input: {
  center: [number, number, number];
  size: [number, number, number];
  aspect: number;
  preset: CameraPreset;
}): ThumbnailCameraFrame {
  const fitted = getMotionThumbnailCamera(input);
  const [cx, cy, cz] = input.center;
  const distance = Math.abs(fitted.position[2] - cz);
  if (input.preset === 'back') return { position: [cx, cy, cz - distance], lookAt: input.center };
  if (input.preset === 'left') return { position: [cx - distance, cy, cz], lookAt: input.center };
  if (input.preset === 'right') return { position: [cx + distance, cy, cz], lookAt: input.center };
  if (input.preset === 'top') return { position: [cx, cy + distance, cz], lookAt: input.center };
  if (input.preset === 'bottom') return { position: [cx, cy - distance, cz], lookAt: input.center };
  if (input.preset === 'orbit' || input.preset === 'dollycurve') {
    return { position: [cx + distance * 0.62, cy + input.size[1] * 0.08, cz + distance * 0.78], lookAt: input.center };
  }
  return fitted;
}

export function makeThumbnailCacheKey(kind: ThumbnailKind, id: string, sourceUrl: string, previewAvatarUrl?: string): string {
  return ['asset-thumbnail', THUMBNAIL_VERSION, kind, id, sourceUrl, previewAvatarUrl].filter(Boolean).join(':');
}

function blobUrlFor(key: string, blob: Blob): string {
  const existing = liveUrls.get(key);
  if (existing) return existing;
  const url = URL.createObjectURL(blob);
  liveUrls.set(key, url);
  return url;
}

function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const result = renderQueue.then(task, task);
  renderQueue = result.then(() => undefined, () => undefined);
  return result;
}

async function getOrGenerate(key: string, render: () => Promise<Blob | null>): Promise<string | null> {
  const existingUrl = liveUrls.get(key);
  if (existingUrl) return existingUrl;
  const pending = inFlight.get(key);
  if (pending) return pending;

  const request = (async () => {
    const cached = await idbGet<Blob>('thumbnails', key);
    if (cached) return blobUrlFor(key, cached);
    const blob = await enqueue(render);
    if (!blob) return null;
    await idbSet('thumbnails', key, blob);
    return blobUrlFor(key, blob);
  })().finally(() => {
    inFlight.delete(key);
  });
  inFlight.set(key, request);
  return request;
}

function loadVrm(url: string): Promise<VRM> {
  const loader = new GLTFLoader();
  loader.register((parser) => new VRMLoaderPlugin(parser));
  return loader.loadAsync(url).then((gltf) => (gltf.userData as { vrm: VRM }).vrm);
}

function createStage(vrm: VRM, width: number, height: number) {
  const normalization = computeAvatarNormalization(vrm);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#dfecef');
  scene.add(new THREE.HemisphereLight('#ffffff', '#cad7dc', 2.3));
  const key = new THREE.DirectionalLight('#ffffff', 2.5);
  key.position.set(1.8, 3, 3.5);
  scene.add(key);
  const group = new THREE.Group();
  group.position.fromArray(normalization.offset);
  group.add(vrm.scene);
  scene.add(group);

  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(width, height, false);
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const camera = new THREE.PerspectiveCamera(27, width / height, 0.01, 100);
  return { camera, group, normalization, renderer, scene };
}

function canvasToWebp(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', 0.88));
}

async function settleVrmSpringBones(vrm: VRM): Promise<void> {
  const totalFrames = Math.ceil(THUMBNAIL_SETTLE_SECONDS * THUMBNAIL_SETTLE_FPS);
  for (let frame = 0; frame < totalFrames; frame += 1) {
    vrm.update(1 / THUMBNAIL_SETTLE_FPS);
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  }
}

function getVisibleBounds(root: THREE.Object3D): { center: [number, number, number]; size: [number, number, number] } {
  root.updateWorldMatrix(true, true);
  const bounds = new THREE.Box3().setFromObject(root);
  const center = bounds.getCenter(new THREE.Vector3());
  const size = bounds.getSize(new THREE.Vector3());
  return {
    center: [center.x, center.y, center.z],
    size: [size.x, size.y, size.z],
  };
}

async function renderCharacterThumbnail(character: CharacterItem): Promise<Blob | null> {
  const vrm = await loadVrm(character.url);
  const { camera, group, normalization, renderer, scene } = createStage(vrm, 384, 384);
  const height = normalization.bounds.size[1];
  group.updateWorldMatrix(true, true);
  const headPosition = vrm.humanoid?.getNormalizedBoneNode('head')?.getWorldPosition(new THREE.Vector3());
  const frame = getCharacterThumbnailCamera({
    height,
    width: normalization.bounds.size[0],
    head: headPosition
      ? [headPosition.x, headPosition.y, headPosition.z]
      : [0, height * 0.84, 0],
  });
  camera.position.fromArray(frame.position);
  camera.lookAt(...frame.lookAt);
  await settleVrmSpringBones(vrm);
  renderer.render(scene, camera);
  const blob = await canvasToWebp(renderer.domElement);
  renderer.dispose();
  return blob;
}

function snapshotPose(vrm: VRM): THREE.Quaternion[] {
  const trackedBones: VRMHumanBoneName[] = ['hips', 'spine', 'head', 'leftUpperArm', 'rightUpperArm', 'leftUpperLeg', 'rightUpperLeg'];
  return trackedBones
    .map((name) => vrm.humanoid?.getNormalizedBoneNode(name)?.quaternion.clone())
    .filter((rotation): rotation is THREE.Quaternion => !!rotation);
}

async function renderMotionThumbnail(animation: AnimationItem, previewCharacter: CharacterItem): Promise<Blob | null> {
  const [vrm, source] = await Promise.all([loadVrm(previewCharacter.url), new FBXLoader().loadAsync(animation.url)]);
  const { camera, group, renderer, scene } = createStage(vrm, 480, 270);
  const clip = remapAnimationToVrm(vrm, source);
  if (!clip) {
    renderer.dispose();
    return null;
  }
  const mixer = new THREE.AnimationMixer(vrm.scene);
  mixer.clipAction(clip).play();
  mixer.setTime(0);
  const baseline = snapshotPose(vrm);
  const fractions = [0.2, 0.45, 0.7];
  const scores = fractions.map((fraction) => {
    mixer.setTime(clip.duration * fraction);
    const pose = snapshotPose(vrm);
    return pose.reduce((sum, rotation, index) => sum + rotation.angleTo(baseline[index] ?? rotation), 0);
  });
  const selected = selectRepresentativeCandidate(scores, fractions);
  mixer.setTime(clip.duration * selected);
  await settleVrmSpringBones(vrm);

  const posedBounds = getVisibleBounds(group);
  const frame = getMotionThumbnailCamera({ ...posedBounds, aspect: 480 / 270 });
  camera.position.fromArray(frame.position);
  camera.lookAt(...frame.lookAt);
  renderer.render(scene, camera);
  const blob = await canvasToWebp(renderer.domElement);
  mixer.stopAllAction();
  renderer.dispose();
  return blob;
}

async function renderCameraThumbnail(asset: CameraAsset, previewCharacter: CharacterItem): Promise<Blob | null> {
  const vrm = await loadVrm(previewCharacter.url);
  const { camera, group, renderer, scene } = createStage(vrm, 384, 384);
  await settleVrmSpringBones(vrm);
  const bounds = getVisibleBounds(group);
  const frame = getCameraThumbnailCamera({ ...bounds, aspect: 1, preset: asset.cameraPreset });
  camera.position.fromArray(frame.position);
  camera.lookAt(...frame.lookAt);

  if (asset.cameraMode === 'dollycurve' && asset.actionJson) {
    try {
      const action = importCameraActionFromJson(asset.actionJson);
      const binding = new CameraTrackBinding(camera, action);
      binding.evaluate(Math.min(asset.durationFrames / asset.fps, 1));
      camera.lookAt(...frame.lookAt);
      camera.updateProjectionMatrix();
    } catch {
      // A malformed personal asset still gets the normalized fallback camera frame.
    }
  }

  renderer.render(scene, camera);
  const blob = await canvasToWebp(renderer.domElement);
  renderer.dispose();
  return blob;
}

function applyExpression(vrm: VRM, name: string, value: number): void {
  const expressionManager = (vrm as VRM & {
    expressionManager?: { setValue?: (expressionName: string, expressionValue: number) => void; update?: () => void };
    blendShapeProxy?: { setValue?: (expressionName: string, expressionValue: number) => void; update?: () => void };
  }).expressionManager;
  expressionManager?.setValue?.(name, value);
  expressionManager?.update?.();

  const blendShapeProxy = (vrm as VRM & {
    blendShapeProxy?: { setValue?: (expressionName: string, expressionValue: number) => void; update?: () => void };
  }).blendShapeProxy;
  blendShapeProxy?.setValue?.(name, value);
  blendShapeProxy?.update?.();
}

async function renderBlendshapeThumbnail(character: CharacterItem, expressionName: string, value: number): Promise<Blob | null> {
  const vrm = await loadVrm(character.url);
  const { camera, group, normalization, renderer, scene } = createStage(vrm, 384, 384);
  applyExpression(vrm, expressionName, value);
  await settleVrmSpringBones(vrm);
  applyExpression(vrm, expressionName, value);

  const height = normalization.bounds.size[1];
  group.updateWorldMatrix(true, true);
  const headPosition = vrm.humanoid?.getNormalizedBoneNode('head')?.getWorldPosition(new THREE.Vector3());
  const frame = getBlendshapeThumbnailCamera({
    height,
    width: normalization.bounds.size[0],
    head: headPosition
      ? [headPosition.x, headPosition.y, headPosition.z]
      : [0, height * 0.84, 0],
  });
  camera.position.fromArray(frame.position);
  camera.lookAt(...frame.lookAt);
  renderer.render(scene, camera);
  const blob = await canvasToWebp(renderer.domElement);
  renderer.dispose();
  return blob;
}

export function requestCharacterThumbnail(character: CharacterItem): Promise<string | null> {
  const key = makeThumbnailCacheKey('character', character.id, character.url);
  return getOrGenerate(key, () => renderCharacterThumbnail(character));
}

export function requestMotionThumbnail(animation: AnimationItem, previewCharacter: CharacterItem): Promise<string | null> {
  const key = makeThumbnailCacheKey('motion', animation.id, animation.url, previewCharacter.url);
  return getOrGenerate(key, () => renderMotionThumbnail(animation, previewCharacter));
}

export function requestCameraThumbnail(asset: CameraAsset, previewCharacter: CharacterItem): Promise<string | null> {
  const assetSignature = JSON.stringify({
    mode: asset.cameraMode,
    preset: asset.cameraPreset,
    durationFrames: asset.durationFrames,
    action: asset.actionJson ?? null,
  });
  const key = makeThumbnailCacheKey('camera', asset.id, assetSignature, previewCharacter.url);
  return getOrGenerate(key, () => renderCameraThumbnail(asset, previewCharacter));
}

export function requestBlendshapeThumbnail(
  character: CharacterItem,
  expressionName: string,
  previewValue = 0.95,
): Promise<string | null> {
  const normalizedValue = Math.max(0, Math.min(1, previewValue));
  const id = `${expressionName}@${normalizedValue.toFixed(2)}`;
  const key = makeThumbnailCacheKey('blendshape', id, character.url);
  return getOrGenerate(key, () => renderBlendshapeThumbnail(character, expressionName, normalizedValue));
}
