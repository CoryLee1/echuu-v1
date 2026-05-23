import { describe, expect, it } from 'vitest';
import { getClipEdgeAnchors, snapFrame } from './snap';
import type { TimelineClip } from './types';

const clip = (id: string, startFrame: number, durationFrames: number): TimelineClip => ({
  id,
  trackKind: 'avatar',
  trackId: 'avatar-cory',
  label: id,
  startFrame,
  durationFrames,
  enabled: true,
});

describe('snapFrame', () => {
  it('snaps to nearby anchor within tolerance', () => {
    expect(snapFrame(28, [30], 3)).toEqual({ frame: 30, snapped: true, anchor: 30 });
  });

  it('does not snap outside tolerance', () => {
    expect(snapFrame(25, [30], 3)).toEqual({ frame: 25, snapped: false });
  });
});

describe('getClipEdgeAnchors', () => {
  it('returns start and end frames excluding selected clip', () => {
    expect(getClipEdgeAnchors([clip('a', 10, 20), clip('b', 40, 10)], 'a')).toEqual([40, 50]);
  });
});
