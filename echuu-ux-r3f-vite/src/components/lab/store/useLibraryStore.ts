import { create } from 'zustand';
import { publicUrl } from '@/lib/publicUrl';
import type { AnimationItem, AudioItem, CharacterItem } from '../domain/types';

const DEFAULT_VRM = publicUrl('assets/loading/corynorootbone.vrm');
const DEFAULT_FBX = publicUrl('assets/loading/Running.fbx');
const DEFAULT_HDR = publicUrl('assets/loading/HDR_IntoTheClouds__38_.HDR');

const initialCharacters: CharacterItem[] = [{ id: 'cory', name: 'corynorootbone.vrm', url: DEFAULT_VRM }];
const initialAnimations: AnimationItem[] = [{ id: 'running', name: 'Running.fbx', url: DEFAULT_FBX }];
const initialAudios: AudioItem[] = [];

type LibraryState = {
  characters: CharacterItem[];
  animations: AnimationItem[];
  audios: AudioItem[];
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
  setHdrUrl: (url: string) => void;
  reset: () => void;
};

export const useLibraryStore = create<LibraryState & LibraryActions>((set) => ({
  characters: initialCharacters,
  animations: initialAnimations,
  audios: initialAudios,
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
  setHdrUrl: (url) => set({ hdrUrl: url }),
  reset: () =>
    set({
      characters: initialCharacters,
      animations: initialAnimations,
      audios: initialAudios,
      hdrUrl: DEFAULT_HDR,
    }),
}));
