import { create } from 'zustand';
import { publicUrl } from '@/lib/publicUrl';
import { DEFAULT_CHARACTER_ANIMATIONS } from '@/data/characterAnimations';
import { VROID_ANIMATIONS, VROID_POSES } from '@/data/vroidAnimations';
import { DEFAULT_CHARACTER_MODELS } from '@/data/characterModels';
import { FLORAL_GLITCH_SOUND_EFFECTS } from '@/data/floralGlitchesSoundEffects';
import type { AnimationItem, AudioItem, CameraAsset, CharacterItem, SceneAsset, ThumbnailMetadata } from '../domain/types';

const DEFAULT_HDR = publicUrl('assets/loading/HDR_IntoTheClouds__38_.HDR');

const initialCharacters: CharacterItem[] = DEFAULT_CHARACTER_MODELS;
const initialAnimations: AnimationItem[] = [
  ...DEFAULT_CHARACTER_ANIMATIONS,
  ...VROID_ANIMATIONS,
  ...VROID_POSES,
];
const initialAudios: AudioItem[] = FLORAL_GLITCH_SOUND_EFFECTS;
const initialCameras: CameraAsset[] = [
  { id: 'front', name: 'Front', origin: 'builtin', cameraMode: 'preset', cameraPreset: 'front', durationFrames: 60, fps: 30 },
  { id: 'back', name: 'Back', origin: 'builtin', cameraMode: 'preset', cameraPreset: 'back', durationFrames: 60, fps: 30 },
  { id: 'left', name: 'Left', origin: 'builtin', cameraMode: 'preset', cameraPreset: 'left', durationFrames: 60, fps: 30 },
  { id: 'right', name: 'Right', origin: 'builtin', cameraMode: 'preset', cameraPreset: 'right', durationFrames: 60, fps: 30 },
  { id: 'top', name: 'Top', origin: 'builtin', cameraMode: 'preset', cameraPreset: 'top', durationFrames: 60, fps: 30 },
  { id: 'bottom', name: 'Bottom', origin: 'builtin', cameraMode: 'preset', cameraPreset: 'bottom', durationFrames: 60, fps: 30 },
  { id: 'orbit', name: 'Orbit 3/4', origin: 'builtin', cameraMode: 'preset', cameraPreset: 'orbit', durationFrames: 60, fps: 30 },
  { id: 'dollycurve', name: 'Dollycurve', origin: 'builtin', cameraMode: 'dollycurve', cameraPreset: 'dollycurve', durationFrames: 120, fps: 30 },
];

const initialSceneAssets: SceneAsset[] = [
  {
    id: 'hdr-clouds',
    name: 'Cloud stage HDR',
    kind: 'hdr',
    origin: 'builtin',
    url: DEFAULT_HDR,
    format: 'hdr',
    note: 'Default image-based lighting and background.',
  },
  {
    id: 'splat-supersplat-workflow',
    name: 'SuperSplat scene workflow',
    kind: 'gaussian-splat',
    origin: 'candidate',
    sourceUrl: 'https://dev.playcanvas.com/products/supersplat',
    license: 'Tool MIT; scene assets require per-capture license check',
    format: 'splat',
    note: 'Use SuperSplat to clean/export PLY, compressed PLY, SOG, or web-ready splat files.',
  },
  {
    id: 'splat-antimatter-workflow',
    name: 'Antimatter15 splat workflow',
    kind: 'gaussian-splat',
    origin: 'candidate',
    sourceUrl: 'https://github.com/antimatter15/splat',
    license: 'Renderer MIT; scene assets require per-file license check',
    format: 'splat',
    note: 'Compatible with the drei Splat-style web renderer after conversion to .splat.',
  },
];

type LibraryState = {
  characters: CharacterItem[];
  animations: AnimationItem[];
  audios: AudioItem[];
  cameras: CameraAsset[];
  sceneAssets: SceneAsset[];
  activeSceneAssetId: string;
  hdrUrl: string;
};

type LibraryActions = {
  addCharacter: (item: CharacterItem) => void;
  removeCharacter: (id: string) => void;
  addAnimation: (item: AnimationItem) => void;
  removeAnimation: (id: string) => void;
  reorderAnimation: (fromIndex: number, toIndex: number) => void;
  addAudio: (item: AudioItem) => void;
  removeAudio: (id: string) => void;
  addCameraAsset: (item: CameraAsset) => void;
  updateCameraAsset: (id: string, patch: Partial<Omit<CameraAsset, 'id' | 'origin'>>) => boolean;
  removeCameraAsset: (id: string) => void;
  addSceneAsset: (item: SceneAsset) => void;
  setActiveSceneAsset: (id: string) => void;
  removeSceneAsset: (id: string) => void;
  setCharacterThumbnail: (id: string, thumbnail: ThumbnailMetadata) => void;
  setAnimationThumbnail: (id: string, thumbnail: ThumbnailMetadata) => void;
  setCameraPreview: (id: string, preview: CameraAsset['preview']) => void;
  setHdrUrl: (url: string) => void;
  reset: () => void;
};

export const useLibraryStore = create<LibraryState & LibraryActions>((set) => ({
  characters: initialCharacters,
  animations: initialAnimations,
  audios: initialAudios,
  cameras: initialCameras,
  sceneAssets: initialSceneAssets,
  activeSceneAssetId: 'hdr-clouds',
  hdrUrl: DEFAULT_HDR,

  addCharacter: (item) => set((state) => ({ characters: [...state.characters, item] })),
  removeCharacter: (id) => set((state) => ({ characters: state.characters.filter((character) => character.id !== id) })),
  addAnimation: (item) => set((state) => ({ animations: [...state.animations, item] })),
  removeAnimation: (id) => set((state) => ({ animations: state.animations.filter((animation) => animation.id !== id) })),
  reorderAnimation: (fromIndex, toIndex) =>
    set((state) => {
      const next = [...state.animations];
      const [moved] = next.splice(fromIndex, 1);
      if (!moved) return {};
      next.splice(toIndex, 0, moved);
      return { animations: next };
    }),
  addAudio: (item) => set((state) => ({ audios: [...state.audios, item] })),
  removeAudio: (id) => set((state) => ({ audios: state.audios.filter((audio) => audio.id !== id) })),
  addCameraAsset: (item) => set((state) => ({ cameras: [...state.cameras, item] })),
  updateCameraAsset: (id, patch) => {
    let updated = false;
    set((state) => ({
      cameras: state.cameras.map((camera) => {
        if (camera.id !== id || camera.origin !== 'user') return camera;
        updated = true;
        return {
          ...camera,
          ...patch,
          preview: { ...camera.preview, status: 'idle', url: undefined },
        };
      }),
    }));
    return updated;
  },
  removeCameraAsset: (id) => set((state) => ({ cameras: state.cameras.filter((camera) => camera.id !== id || camera.origin === 'builtin') })),
  addSceneAsset: (item) => set((state) => ({
    sceneAssets: [...state.sceneAssets.filter((scene) => scene.id !== item.id), item],
    activeSceneAssetId: item.id,
    ...(item.kind === 'hdr' && item.url ? { hdrUrl: item.url } : {}),
  })),
  setActiveSceneAsset: (id) => set((state) => {
    const scene = state.sceneAssets.find((item) => item.id === id);
    if (!scene) return {};
    return {
      activeSceneAssetId: id,
      ...(scene.kind === 'hdr' && scene.url ? { hdrUrl: scene.url } : {}),
    };
  }),
  removeSceneAsset: (id) => set((state) => {
    const nextScenes = state.sceneAssets.filter((scene) => scene.id !== id || scene.origin !== 'user');
    const activeSceneAssetId = state.activeSceneAssetId === id ? 'hdr-clouds' : state.activeSceneAssetId;
    const activeScene = nextScenes.find((scene) => scene.id === activeSceneAssetId);
    return {
      sceneAssets: nextScenes,
      activeSceneAssetId,
      hdrUrl: activeScene?.kind === 'hdr' && activeScene.url ? activeScene.url : state.hdrUrl,
    };
  }),
  setCharacterThumbnail: (id, thumbnail) => set((state) => ({
    characters: state.characters.map((character) => (character.id === id ? { ...character, thumbnail } : character)),
  })),
  setAnimationThumbnail: (id, thumbnail) => set((state) => ({
    animations: state.animations.map((animation) => (animation.id === id ? { ...animation, thumbnail } : animation)),
  })),
  setCameraPreview: (id, preview) => set((state) => ({
    cameras: state.cameras.map((camera) => (camera.id === id ? { ...camera, preview } : camera)),
  })),
  setHdrUrl: (url) => set({ hdrUrl: url }),
  reset: () =>
    set({
      characters: initialCharacters,
      animations: initialAnimations,
      audios: initialAudios,
      cameras: initialCameras,
      sceneAssets: initialSceneAssets,
      activeSceneAssetId: 'hdr-clouds',
      hdrUrl: DEFAULT_HDR,
    }),
}));
