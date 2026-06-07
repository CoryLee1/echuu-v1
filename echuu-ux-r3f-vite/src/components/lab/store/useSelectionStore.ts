import { create } from 'zustand';
import type { Selection } from '../domain/types';

type SelectionState = {
  selection: Selection;
};

type SelectionActions = {
  selectSceneObject: (objectId: string) => void;
  selectActor: (trackId: string) => void;
  selectClip: (clipId: string) => void;
  selectTrack: (trackId: string) => void;
  selectOverlay: (overlayId: string) => void;
  clear: () => void;
};

export const useSelectionStore = create<SelectionState & SelectionActions>((set) => ({
  selection: { kind: 'none' },
  selectSceneObject: (objectId) => set({ selection: { kind: 'scene-object', objectId } }),
  selectActor: (trackId) => set({ selection: { kind: 'actor', trackId } }),
  selectClip: (clipId) => set({ selection: { kind: 'clip', clipId } }),
  selectTrack: (trackId) => set({ selection: { kind: 'track', trackId } }),
  selectOverlay: (overlayId) => set({ selection: { kind: 'overlay', overlayId } }),
  clear: () => set({ selection: { kind: 'none' } }),
}));
