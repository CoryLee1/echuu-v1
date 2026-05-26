import { VRMLoaderPlugin, type VRM, type VRMHumanBoneName } from '@pixiv/three-vrm';
import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { remapAnimationToVrm } from '../../../lib/vrmRetarget';
import type { AnimationItem, CharacterItem } from '../domain/types';
import { idbGet, idbSet } from '../store/idb';
import { computeAvatarNormalization } from '../viewport/avatarNormalization';
import { selectRepresentativeCandidate } from './motionThumbnailFrame';

type ThumbnailKind = 'character' | 'motion';

const THUMBNAIL_VERSION = 'v4';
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

function settleVrmSpringBones(vrm: VRM): void {
  const totalFrames = Math.ceil(THUMBNAIL_SETTLE_SECONDS * THUMBNAIL_SETTLE_FPS);
  for (let frame = 0; frame < totalFrames; frame += 1) {
    vrm.update(1 / THUMBNAIL_SETTLE_FPS);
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
  settleVrmSpringBones(vrm);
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
  settleVrmSpringBones(vrm);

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

export function requestCharacterThumbnail(character: CharacterItem): Promise<string | null> {
  const key = makeThumbnailCacheKey('character', character.id, character.url);
  return getOrGenerate(key, () => renderCharacterThumbnail(character));
}

export function requestMotionThumbnail(animation: AnimationItem, previewCharacter: CharacterItem): Promise<string | null> {
  const key = makeThumbnailCacheKey('motion', animation.id, animation.url, previewCharacter.url);
  return getOrGenerate(key, () => renderMotionThumbnail(animation, previewCharacter));
}
