import { create } from 'zustand';
import type { Selection } from '../domain/types';

type SelectionState = {
  selection: Selection;
};

type SelectionActions = {
  selectActor: (trackId: string) => void;
  selectClip: (clipId: string) => void;
  selectTrack: (trackId: string) => void;
  clear: () => void;
};

export const useSelectionStore = create<SelectionState & SelectionActions>((set) => ({
  selection: { kind: 'none' },
  selectActor: (trackId) => set({ selection: { kind: 'actor', trackId } }),
  selectClip: (clipId) => set({ selection: { kind: 'clip', clipId } }),
  selectTrack: (trackId) => set({ selection: { kind: 'track', trackId } }),
  clear: () => set({ selection: { kind: 'none' } }),
}));
