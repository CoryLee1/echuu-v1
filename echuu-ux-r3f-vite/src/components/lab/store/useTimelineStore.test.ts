import { beforeEach, describe, expect, it } from 'vitest';
import { useTimelineStore } from './useTimelineStore';

describe('useTimelineStore', () => {
  beforeEach(() => useTimelineStore.getState().reset());

  it('starts with at least one avatar track and one camera track', () => {
    const { tracks } = useTimelineStore.getState();
    expect(tracks.some((track) => track.kind === 'avatar')).toBe(true);
    expect(tracks.some((track) => track.kind === 'camera')).toBe(true);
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
});
