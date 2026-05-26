import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import {
  type Keyframe,
  type KeyframeTrack,
  findKeyAt,
  removeKeyAt,
  sampleTrack,
  upsertKey,
} from '../domain/keyframes';

export type KeyframeBindingSetter = (value: number) => void;

type KeyframeState = {
  tracks: Record<string, KeyframeTrack>;
  bindings: Record<string, KeyframeBindingSetter>;
  autoKeyframe: boolean;
};

type KeyframeActions = {
  setAutoKeyframe: (on: boolean) => void;
  toggleAutoKeyframe: () => void;
  setKey: (id: string, frame: number, value: number) => void;
  removeKey: (id: string, frame: number) => void;
  clearTrack: (id: string) => void;
  registerBinding: (id: string, setter: KeyframeBindingSetter) => void;
  unregisterBinding: (id: string) => void;
  hasKeyAt: (id: string, frame: number) => boolean;
  sampleAt: (id: string, frame: number) => number | null;
  applyFrame: (frame: number) => void;
  reset: () => void;
};

export const useKeyframeStore = create<KeyframeState & KeyframeActions>()(
  subscribeWithSelector((set, get) => ({
    tracks: {},
    bindings: {},
    autoKeyframe: false,

    setAutoKeyframe: (on) => set({ autoKeyframe: on }),
    toggleAutoKeyframe: () => set((state) => ({ autoKeyframe: !state.autoKeyframe })),

    setKey: (id, frame, value) =>
      set((state) => {
        const next: Keyframe = { frame, value };
        const track = state.tracks[id] ?? [];
        return { tracks: { ...state.tracks, [id]: upsertKey(track, next) } };
      }),

    removeKey: (id, frame) =>
      set((state) => {
        const track = state.tracks[id];
        if (!track) return state;
        const nextTrack = removeKeyAt(track, frame);
        if (nextTrack.length === 0) {
          const { [id]: _omit, ...rest } = state.tracks;
          return { tracks: rest };
        }
        return { tracks: { ...state.tracks, [id]: nextTrack } };
      }),

    clearTrack: (id) =>
      set((state) => {
        const { [id]: _omit, ...rest } = state.tracks;
        return { tracks: rest };
      }),

    registerBinding: (id, setter) =>
      set((state) => ({ bindings: { ...state.bindings, [id]: setter } })),

    unregisterBinding: (id) =>
      set((state) => {
        const { [id]: _omit, ...rest } = state.bindings;
        return { bindings: rest };
      }),

    hasKeyAt: (id, frame) => {
      const track = get().tracks[id];
      return track ? findKeyAt(track, frame) !== undefined : false;
    },

    sampleAt: (id, frame) => {
      const track = get().tracks[id];
      if (!track) return null;
      return sampleTrack(track, frame);
    },

    applyFrame: (frame) => {
      const { tracks, bindings } = get();
      for (const id of Object.keys(tracks)) {
        const value = sampleTrack(tracks[id], frame);
        if (value !== null) bindings[id]?.(value);
      }
    },

    reset: () => set({ tracks: {}, autoKeyframe: false }),
  })),
);
