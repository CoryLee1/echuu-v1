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

const THUMBNAIL_VERSION = 'v1';
const inFlight = new Map<string, Promise<string | null>>();
const liveUrls = new Map<string, string>();
let renderQueue: Promise<void> = Promise.resolve();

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
  return { camera, normalization, renderer, scene };
}

function canvasToWebp(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', 0.88));
}

async function renderCharacterThumbnail(character: CharacterItem): Promise<Blob | null> {
  const vrm = await loadVrm(character.url);
  const { camera, normalization, renderer, scene } = createStage(vrm, 256, 256);
  const height = normalization.bounds.size[1];
  const faceY = height * 0.78;
  const distance = Math.max(0.8, normalization.bounds.size[0] * 2.3);
  camera.position.set(0, faceY, distance);
  camera.lookAt(0, faceY, 0);
  vrm.update(1 / 30);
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
  const { camera, normalization, renderer, scene } = createStage(vrm, 320, 180);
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
  vrm.update(1 / 30);

  const height = normalization.bounds.size[1];
  camera.position.set(height * 0.36, height * 0.48, height * 1.85);
  camera.lookAt(0, height * 0.48, 0);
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
