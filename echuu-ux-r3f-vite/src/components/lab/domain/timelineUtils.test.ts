import { describe, expect, it } from 'vitest';
import {
  findActiveClipForTrack,
  getTimelineDuration,
  makeTimelineId,
  normalizeTimelineClip,
} from './timelineUtils';
import type { TimelineClip } from './types';

const baseClip = (overrides: Partial<TimelineClip>): TimelineClip => ({
  id: 'c1',
  trackKind: 'avatar',
  trackId: 't1',
  label: 'L',
  startFrame: 1,
  durationFrames: 30,
  enabled: true,
  ...overrides,
});

describe('makeTimelineId', () => {
  it('returns a string starting with the prefix', () => {
    expect(makeTimelineId('avatar')).toMatch(/^avatar-/);
  });
});

describe('getTimelineDuration', () => {
  it('returns fallback when no clips', () => {
    expect(getTimelineDuration([], 120)).toBe(120);
  });

  it('returns max end frame among clips', () => {
    const clips = [
      baseClip({ startFrame: 1, durationFrames: 50 }),
      baseClip({ id: 'c2', startFrame: 30, durationFrames: 60 }),
    ];
    expect(getTimelineDuration(clips, 120)).toBe(120);
    expect(getTimelineDuration(clips, 50)).toBe(90);
  });
});

describe('findActiveClipForTrack', () => {
  it('returns the last enabled clip that contains the frame on the given trackId', () => {
    const clips = [
      baseClip({ id: 'a', trackId: 't1', startFrame: 1, durationFrames: 50 }),
      baseClip({ id: 'b', trackId: 't1', startFrame: 20, durationFrames: 50 }),
      baseClip({ id: 'c', trackId: 't2', startFrame: 20, durationFrames: 50 }),
    ];
    expect(findActiveClipForTrack(clips, 't1', 30)?.id).toBe('b');
    expect(findActiveClipForTrack(clips, 't2', 30)?.id).toBe('c');
    expect(findActiveClipForTrack(clips, 't1', 200)).toBeNull();
  });

  it('skips disabled clips', () => {
    const clips = [
      baseClip({ id: 'a', trackId: 't1', startFrame: 1, durationFrames: 100 }),
      baseClip({ id: 'b', trackId: 't1', startFrame: 20, durationFrames: 50, enabled: false }),
    ];
    expect(findActiveClipForTrack(clips, 't1', 30)?.id).toBe('a');
  });
});

describe('normalizeTimelineClip', () => {
  it('clamps startFrame to >= 1 and durationFrames to >= 1', () => {
    const clip = normalizeTimelineClip(baseClip({ startFrame: 0, durationFrames: 0 }));
    expect(clip.startFrame).toBe(1);
    expect(clip.durationFrames).toBe(1);
  });

  it('defaults offsetFrame to 0 and speed to 1', () => {
    const clip = normalizeTimelineClip(baseClip({}));
    expect(clip.offsetFrame).toBe(0);
    expect(clip.speed).toBe(1);
  });
});
