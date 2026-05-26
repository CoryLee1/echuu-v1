import { create } from 'zustand';
import { publicUrl } from '@/lib/publicUrl';
import { DEFAULT_CHARACTER_ANIMATIONS } from '@/data/characterAnimations';
import { DEFAULT_CHARACTER_MODELS } from '@/data/characterModels';
import { FLORAL_GLITCH_SOUND_EFFECTS } from '@/data/floralGlitchesSoundEffects';
import type { AnimationItem, AudioItem, CharacterItem, ThumbnailMetadata } from '../domain/types';

const DEFAULT_HDR = publicUrl('assets/loading/HDR_IntoTheClouds__38_.HDR');

const initialCharacters: CharacterItem[] = DEFAULT_CHARACTER_MODELS;
const initialAnimations: AnimationItem[] = DEFAULT_CHARACTER_ANIMATIONS;
const initialAudios: AudioItem[] = FLORAL_GLITCH_SOUND_EFFECTS;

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
  setCharacterThumbnail: (id: string, thumbnail: ThumbnailMetadata) => void;
  setAnimationThumbnail: (id: string, thumbnail: ThumbnailMetadata) => void;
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
  setCharacterThumbnail: (id, thumbnail) => set((state) => ({
    characters: state.characters.map((character) => (character.id === id ? { ...character, thumbnail } : character)),
  })),
  setAnimationThumbnail: (id, thumbnail) => set((state) => ({
    animations: state.animations.map((animation) => (animation.id === id ? { ...animation, thumbnail } : animation)),
  })),
  setHdrUrl: (url) => set({ hdrUrl: url }),
  reset: () =>
    set({
      characters: initialCharacters,
      animations: initialAnimations,
      audios: initialAudios,
      hdrUrl: DEFAULT_HDR,
    }),
}));
