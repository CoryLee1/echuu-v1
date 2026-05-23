import { create } from 'zustand';
import { makeTimelineId, normalizeTimelineClip } from '../domain/timelineUtils';
import type { TimelineClip, TimelineTrack } from '../domain/types';

const initialTracks: TimelineTrack[] = [
  { id: 'avatar-cory', kind: 'avatar', label: 'cory', characterId: 'cory' },
  { id: 'camera-main', kind: 'camera', label: 'camera' },
  { id: 'audio-main', kind: 'audio', label: 'audio' },
];

type TimelineState = {
  tracks: TimelineTrack[];
  clips: TimelineClip[];
  currentFrame: number;
  playing: boolean;
  loop: boolean;
  timeScale: number;
  fps: number;
};

type TimelineActions = {
  addAvatarTrack: (input: { characterId: string; label?: string }) => string;
  addCameraTrack: (input?: { label?: string }) => string;
  addAudioTrack: (input?: { label?: string }) => string;
  removeTrack: (id: string) => void;
  updateTrack: (id: string, patch: Partial<TimelineTrack>) => void;
  addClip: (input: Omit<TimelineClip, 'id'>) => string;
  updateClip: (id: string, patch: Partial<TimelineClip>) => void;
  removeClip: (id: string) => void;
  duplicateClip: (id: string) => string | null;
  splitClip: (id: string, frame: number) => string | null;
  setCurrentFrame: (frame: number) => void;
  setPlaying: (playing: boolean) => void;
  setLoop: (loop: boolean) => void;
  setTimeScale: (scale: number) => void;
  reset: () => void;
};

export const useTimelineStore = create<TimelineState & TimelineActions>((set, get) => ({
  tracks: initialTracks,
  clips: [],
  currentFrame: 1,
  playing: true,
  loop: true,
  timeScale: 1,
  fps: 30,

  addAvatarTrack: ({ characterId, label }) => {
    const id = makeTimelineId('avatar');
    set((state) => ({
      tracks: [...state.tracks, { id, kind: 'avatar', label: label ?? characterId, characterId }],
    }));
    return id;
  },
  addCameraTrack: ({ label } = {}) => {
    const id = makeTimelineId('camera');
    set((state) => ({ tracks: [...state.tracks, { id, kind: 'camera', label: label ?? 'camera' }] }));
    return id;
  },
  addAudioTrack: ({ label } = {}) => {
    const id = makeTimelineId('audio');
    set((state) => ({ tracks: [...state.tracks, { id, kind: 'audio', label: label ?? 'audio' }] }));
    return id;
  },
  removeTrack: (id) =>
    set((state) => ({
      tracks: state.tracks.filter((track) => track.id !== id),
      clips: state.clips.filter((clip) => clip.trackId !== id),
    })),
  updateTrack: (id, patch) =>
    set((state) => ({
      tracks: state.tracks.map((track) => (track.id === id ? { ...track, ...patch } : track)),
    })),
  addClip: (input) => {
    const id = makeTimelineId(input.trackKind);
    set((state) => ({ clips: [...state.clips, normalizeTimelineClip({ id, ...input })] }));
    return id;
  },
  updateClip: (id, patch) =>
    set((state) => ({
      clips: state.clips.map((clip) => (clip.id === id ? normalizeTimelineClip({ ...clip, ...patch }) : clip)),
    })),
  removeClip: (id) => set((state) => ({ clips: state.clips.filter((clip) => clip.id !== id) })),
  duplicateClip: (id) => {
    const source = get().clips.find((clip) => clip.id === id);
    if (!source) return null;
    const nextId = makeTimelineId(source.trackKind);
    const copy = normalizeTimelineClip({
      ...source,
      id: nextId,
      startFrame: source.startFrame + source.durationFrames,
      label: `${source.label} copy`,
    });
    set((state) => ({ clips: [...state.clips, copy] }));
    return nextId;
  },
  splitClip: (id, frame) => {
    const source = get().clips.find((clip) => clip.id === id);
    if (!source) return null;
    const splitFrame = Math.round(frame);
    const endFrame = source.startFrame + source.durationFrames;
    if (splitFrame <= source.startFrame || splitFrame >= endFrame) return null;

    const nextId = makeTimelineId(source.trackKind);
    const left = normalizeTimelineClip({
      ...source,
      durationFrames: splitFrame - source.startFrame,
      blendOut: Math.min(source.blendOut ?? 0, Math.max(0, splitFrame - source.startFrame)),
    });
    const right = normalizeTimelineClip({
      ...source,
      id: nextId,
      label: `${source.label} split`,
      startFrame: splitFrame,
      durationFrames: endFrame - splitFrame,
      offsetFrame: (source.offsetFrame ?? 0) + splitFrame - source.startFrame,
      blendIn: Math.min(source.blendIn ?? 0, Math.max(0, endFrame - splitFrame)),
    });

    set((state) => ({
      clips: state.clips.flatMap((clip) => (clip.id === id ? [left, right] : [clip])),
    }));
    return nextId;
  },
  setCurrentFrame: (frame) => set({ currentFrame: Math.max(1, Math.round(frame)) }),
  setPlaying: (playing) => set({ playing }),
  setLoop: (loop) => set({ loop }),
  setTimeScale: (scale) => set({ timeScale: Math.max(0.05, scale) }),
  reset: () =>
    set({
      tracks: initialTracks,
      clips: [],
      currentFrame: 1,
      playing: true,
      loop: true,
      timeScale: 1,
      fps: 30,
    }),
}));
