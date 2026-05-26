import { create } from 'zustand';
import { getTimelineDuration, makeTimelineId, normalizeTimelineClip } from '../domain/timelineUtils';
import type { ActorInstance, TimelineClip, TimelineTrack } from '../domain/types';
import {
  clampTimelineZoom,
  getTimelineContentWidthPx,
} from '../timeline/timelineLayout';
import { DEFAULT_LAB_CLIPS } from '../timeline/timelineBridgeSync';

const initialTracks: TimelineTrack[] = [
  { id: 'avatar-cory', kind: 'avatar', label: 'Motion', characterId: 'cory', actorId: 'actor-cory', actorRole: 'motion' },
  { id: 'blend-cory', kind: 'blendshape', label: 'Blendshape', characterId: 'cory', actorId: 'actor-cory', actorRole: 'blendshape' },
  { id: 'camera-main', kind: 'camera', label: 'camera' },
  { id: 'audio-main', kind: 'audio', label: 'audio' },
];

const initialActors: ActorInstance[] = [
  { id: 'actor-cory', name: 'cory', modelId: 'cory' },
];

function insertTrack(tracks: TimelineTrack[], track: TimelineTrack, insertIndex?: number): TimelineTrack[] {
  if (insertIndex === undefined || insertIndex < 0) {
    return [...tracks, track];
  }
  const clamped = Math.min(insertIndex, tracks.length);
  return [...tracks.slice(0, clamped), track, ...tracks.slice(clamped)];
}

type TimelineState = {
  actors: ActorInstance[];
  tracks: TimelineTrack[];
  clips: TimelineClip[];
  currentFrame: number;
  playing: boolean;
  loop: boolean;
  timeScale: number;
  /** Preview zoom for timeline lane width (does not change clip frame data). */
  timelineZoom: number;
  fps: number;
};

type TimelineActions = {
  addActor: (input: { modelId: string; name?: string; insertIndex?: number }) => { actorId: string; motionTrackId: string; blendshapeTrackId: string };
  removeActor: (actorId: string) => void;
  toggleActorCollapsed: (actorId: string) => void;
  addAvatarTrack: (input: { characterId: string; label?: string; insertIndex?: number }) => string;
  addCameraTrack: (input?: { label?: string; insertIndex?: number }) => string;
  addAudioTrack: (input?: { label?: string; insertIndex?: number }) => string;
  addBlendshapeTrack: (input?: { characterId?: string; label?: string; insertIndex?: number }) => string;
  addOverlayTrack: (input?: { label?: string; insertIndex?: number }) => string;
  removeTrack: (id: string) => void;
  updateTrack: (id: string, patch: Partial<TimelineTrack>) => void;
  moveTrack: (id: string, direction: 'up' | 'down') => void;
  reorderTrack: (id: string, toIndex: number) => void;
  addClip: (input: Omit<TimelineClip, 'id'>) => string;
  updateClip: (id: string, patch: Partial<TimelineClip>) => void;
  removeClip: (id: string) => void;
  duplicateClip: (id: string) => string | null;
  splitClip: (id: string, frame: number) => string | null;
  setCurrentFrame: (frame: number) => void;
  setPlaying: (playing: boolean) => void;
  setLoop: (loop: boolean) => void;
  setTimeScale: (scale: number) => void;
  setTimelineZoom: (zoom: number) => void;
  adjustTimelineZoom: (
    factor: number,
    scrollEl?: HTMLElement | null,
    anchorClientX?: number,
  ) => void;
  reset: () => void;
};

export const useTimelineStore = create<TimelineState & TimelineActions>((set, get) => ({
  actors: initialActors,
  tracks: initialTracks,
  clips: DEFAULT_LAB_CLIPS,
  currentFrame: 1,
  playing: false,
  loop: true,
  timeScale: 1,
  timelineZoom: 1,
  fps: 30,

  addActor: ({ modelId, name, insertIndex }) => {
    const actorId = makeTimelineId('actor');
    const motionTrackId = makeTimelineId('avatar');
    const blendshapeTrackId = makeTimelineId('blendshape');
    const actorName = name ?? modelId;
    const motionTrack: TimelineTrack = {
      id: motionTrackId,
      kind: 'avatar',
      label: 'Motion',
      characterId: modelId,
      actorId,
      actorRole: 'motion',
    };
    const blendshapeTrack: TimelineTrack = {
      id: blendshapeTrackId,
      kind: 'blendshape',
      label: 'Blendshape',
      characterId: modelId,
      actorId,
      actorRole: 'blendshape',
    };
    set((state) => ({
      actors: [...state.actors, { id: actorId, name: actorName, modelId }],
      tracks: insertTrack(insertTrack(state.tracks, motionTrack, insertIndex), blendshapeTrack, (insertIndex ?? state.tracks.length) + 1),
    }));
    return { actorId, motionTrackId, blendshapeTrackId };
  },
  removeActor: (actorId) =>
    set((state) => {
      const trackIds = new Set(state.tracks.filter((track) => track.actorId === actorId).map((track) => track.id));
      return {
        actors: state.actors.filter((actor) => actor.id !== actorId),
        tracks: state.tracks.filter((track) => track.actorId !== actorId),
        clips: state.clips.filter((clip) => !trackIds.has(clip.trackId)),
      };
    }),
  toggleActorCollapsed: (actorId) =>
    set((state) => ({
      actors: state.actors.map((actor) => (
        actor.id === actorId ? { ...actor, collapsed: !actor.collapsed } : actor
      )),
    })),

  addAvatarTrack: ({ characterId, label, insertIndex }) => {
    const id = makeTimelineId('avatar');
    set((state) => ({
      tracks: insertTrack(state.tracks, { id, kind: 'avatar', label: label ?? characterId, characterId }, insertIndex),
    }));
    return id;
  },
  addCameraTrack: ({ label, insertIndex } = {}) => {
    const id = makeTimelineId('camera');
    set((state) => ({
      tracks: insertTrack(state.tracks, { id, kind: 'camera', label: label ?? 'camera' }, insertIndex),
    }));
    return id;
  },
  addAudioTrack: ({ label, insertIndex } = {}) => {
    const id = makeTimelineId('audio');
    set((state) => ({
      tracks: insertTrack(state.tracks, { id, kind: 'audio', label: label ?? 'audio' }, insertIndex),
    }));
    return id;
  },
  addBlendshapeTrack: ({ characterId, label, insertIndex } = {}) => {
    const id = makeTimelineId('blendshape');
    set((state) => ({
      tracks: insertTrack(
        state.tracks,
        { id, kind: 'blendshape', label: label ?? 'blendshape', characterId },
        insertIndex,
      ),
    }));
    return id;
  },
  addOverlayTrack: ({ label, insertIndex } = {}) => {
    const id = makeTimelineId('overlay');
    set((state) => ({
      tracks: insertTrack(state.tracks, { id, kind: 'overlay', label: label ?? 'overlay' }, insertIndex),
    }));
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
  moveTrack: (id, direction) =>
    set((state) => {
      const fromIndex = state.tracks.findIndex((track) => track.id === id);
      if (fromIndex < 0) return state;
      const toIndex = direction === 'up' ? fromIndex - 1 : fromIndex + 1;
      if (toIndex < 0 || toIndex >= state.tracks.length) return state;
      const next = [...state.tracks];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return { tracks: next };
    }),
  reorderTrack: (id, insertIndex) =>
    set((state) => {
      const fromIndex = state.tracks.findIndex((track) => track.id === id);
      if (fromIndex < 0) return state;
      const clamped = Math.max(0, Math.min(state.tracks.length, insertIndex));
      if (clamped === fromIndex || clamped === fromIndex + 1) return state;
      const next = [...state.tracks];
      const [moved] = next.splice(fromIndex, 1);
      let insertAt = clamped;
      if (fromIndex < insertAt) insertAt -= 1;
      next.splice(insertAt, 0, moved);
      return { tracks: next };
    }),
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
  setTimelineZoom: (zoom) => set({ timelineZoom: clampTimelineZoom(zoom) }),
  adjustTimelineZoom: (factor, scrollEl, anchorClientX) => {
    const state = get();
    const totalFrames = getTimelineDuration(state.clips, 120);
    const oldZoom = state.timelineZoom;
    const newZoom = clampTimelineZoom(oldZoom * factor);
    if (newZoom === oldZoom) return;

    set({ timelineZoom: newZoom });

    if (!scrollEl || anchorClientX === undefined) return;

    const rect = scrollEl.getBoundingClientRect();
    const laneX = anchorClientX - rect.left + scrollEl.scrollLeft;
    const oldWidth = getTimelineContentWidthPx(totalFrames, oldZoom);
    const frameRatio = oldWidth > 0 ? laneX / oldWidth : 0;
    const newWidth = getTimelineContentWidthPx(totalFrames, newZoom);
    const nextScrollLeft = Math.max(0, frameRatio * newWidth - (anchorClientX - rect.left));

    queueMicrotask(() => {
      scrollEl.scrollLeft = nextScrollLeft;
    });
  },
  reset: () =>
    set({
      actors: initialActors,
      tracks: initialTracks,
      clips: DEFAULT_LAB_CLIPS,
      currentFrame: 1,
      playing: false,
      loop: true,
      timeScale: 1,
      timelineZoom: 1,
      fps: 30,
    }),
}));
