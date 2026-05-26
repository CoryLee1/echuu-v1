import { beforeEach, describe, expect, it } from 'vitest';
import { useTimelineStore } from './useTimelineStore';

describe('useTimelineStore', () => {
  beforeEach(() => useTimelineStore.getState().reset());

  it('starts with at least one avatar track and one camera track', () => {
    const { actors, tracks } = useTimelineStore.getState();
    expect(actors).toEqual([{ id: 'actor-cory', name: 'cory', modelId: 'cory' }]);
    expect(tracks.some((track) => track.kind === 'avatar')).toBe(true);
    expect(tracks.some((track) => track.kind === 'blendshape' && track.actorId === 'actor-cory')).toBe(true);
    expect(tracks.some((track) => track.kind === 'camera')).toBe(true);
  });

  it('insertTrack inserts at a middle index', () => {
    const store = useTimelineStore.getState();
    const before = store.tracks.map((track) => track.id);
    const id = store.addCameraTrack({ label: 'mid-cam', insertIndex: 1 });
    const after = useTimelineStore.getState().tracks;
    expect(after[1].id).toBe(id);
    expect(after.map((track) => track.id)).toEqual([before[0], id, ...before.slice(1)]);
  });

  it('addActor creates motion and blendshape child tracks', () => {
    const beforeTracks = useTimelineStore.getState().tracks.length;
    const result = useTimelineStore.getState().addActor({ modelId: 'sample', name: 'Sample' });
    const state = useTimelineStore.getState();
    expect(state.actors.find((actor) => actor.id === result.actorId)).toMatchObject({ modelId: 'sample', name: 'Sample' });
    expect(state.tracks.length).toBe(beforeTracks + 2);
    expect(state.tracks.find((track) => track.id === result.motionTrackId)).toMatchObject({
      actorId: result.actorId,
      actorRole: 'motion',
      characterId: 'sample',
    });
    expect(state.tracks.find((track) => track.id === result.blendshapeTrackId)).toMatchObject({
      actorId: result.actorId,
      actorRole: 'blendshape',
      characterId: 'sample',
    });
  });

  it('addAvatarTrack creates a track bound to a character', () => {
    const before = useTimelineStore.getState().tracks.length;
    const id = useTimelineStore.getState().addAvatarTrack({ characterId: 'cory', label: 'cory track' });
    const next = useTimelineStore.getState();
    expect(next.tracks.length).toBe(before + 1);
    expect(next.tracks.find((track) => track.id === id)?.characterId).toBe('cory');
  });

  it('addClip appends; removeClip removes', () => {
    const trackId = useTimelineStore.getState().tracks.find((track) => track.kind === 'avatar')!.id;
    const before = useTimelineStore.getState().clips.length;
    const clipId = useTimelineStore.getState().addClip({
      trackKind: 'avatar',
      trackId,
      label: 'L',
      startFrame: 1,
      durationFrames: 30,
      enabled: true,
      sourceAnimationId: 'running',
    });
    expect(useTimelineStore.getState().clips.length).toBe(before + 1);
    useTimelineStore.getState().removeClip(clipId);
    expect(useTimelineStore.getState().clips.length).toBe(before);
  });

  it('updateClip merges partial', () => {
    const trackId = useTimelineStore.getState().tracks.find((track) => track.kind === 'avatar')!.id;
    const id = useTimelineStore.getState().addClip({
      trackKind: 'avatar',
      trackId,
      label: 'L',
      startFrame: 1,
      durationFrames: 30,
      enabled: true,
    });
    useTimelineStore.getState().updateClip(id, { label: 'L2' });
    expect(useTimelineStore.getState().clips.find((clip) => clip.id === id)?.label).toBe('L2');
  });

  it('setCurrentFrame clamps to >= 1', () => {
    useTimelineStore.getState().setCurrentFrame(-3);
    expect(useTimelineStore.getState().currentFrame).toBe(1);
  });

  it('setTimelineZoom clamps preview zoom', () => {
    useTimelineStore.getState().setTimelineZoom(99);
    expect(useTimelineStore.getState().timelineZoom).toBe(6);
    useTimelineStore.getState().setTimelineZoom(0.01);
    expect(useTimelineStore.getState().timelineZoom).toBe(0.2);
  });

  it('splitClip divides a clip at a frame', () => {
    const id = useTimelineStore.getState().addClip({
      trackKind: 'avatar',
      trackId: 'avatar-cory',
      label: 'L',
      startFrame: 10,
      durationFrames: 30,
      enabled: true,
    });
    const nextId = useTimelineStore.getState().splitClip(id, 20);
    const clips = useTimelineStore.getState().clips;
    expect(nextId).not.toBeNull();
    expect(clips.find((clip) => clip.id === id)?.durationFrames).toBe(10);
    expect(clips.find((clip) => clip.id === nextId)?.startFrame).toBe(20);
  });

  it('moveTrack shifts a track up and down within bounds', () => {
    const store = useTimelineStore.getState();
    const initialIds = store.tracks.map((track) => track.id);
    expect(initialIds.length).toBeGreaterThanOrEqual(3);
    const last = initialIds[initialIds.length - 1];
    store.moveTrack(last, 'up');
    const afterUp = useTimelineStore.getState().tracks.map((t) => t.id);
    expect(afterUp[afterUp.length - 1]).not.toBe(last);
    expect(afterUp[afterUp.length - 2]).toBe(last);

    store.moveTrack(last, 'down');
    const afterDown = useTimelineStore.getState().tracks.map((t) => t.id);
    expect(afterDown[afterDown.length - 1]).toBe(last);

    const top = afterDown[0];
    store.moveTrack(top, 'up');
    expect(useTimelineStore.getState().tracks[0].id).toBe(top);
  });

  it('reorderTrack moves a track to an exact insert index', () => {
    const store = useTimelineStore.getState();
    const ids = store.tracks.map((track) => track.id);
    const tail = ids[ids.length - 1];
    store.reorderTrack(tail, 0);
    expect(useTimelineStore.getState().tracks[0].id).toBe(tail);
  });

  it('reorderTrack can append after the last track', () => {
    const store = useTimelineStore.getState();
    const ids = store.tracks.map((track) => track.id);
    const head = ids[0];
    const count = ids.length;
    store.reorderTrack(head, count);
    const next = useTimelineStore.getState().tracks;
    expect(next[next.length - 1].id).toBe(head);
  });
});
