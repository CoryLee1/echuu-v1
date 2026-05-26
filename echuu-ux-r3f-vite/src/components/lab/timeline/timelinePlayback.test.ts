import { describe, expect, it } from 'vitest';
import type { TimelineClip, TimelineTrack } from '../domain/types';
import { evaluateActiveBlendshapeValues, findActiveTimelineClip } from './timelinePlayback';

const tracks: TimelineTrack[] = [
  { id: 'avatar-cory', kind: 'avatar', label: 'Main', actorId: 'actor-cory', actorRole: 'motion' },
  { id: 'avatar-sample', kind: 'avatar', label: 'Guest', actorId: 'actor-sample', actorRole: 'motion' },
  { id: 'camera-top', kind: 'camera', label: 'Top Camera' },
  { id: 'camera-bottom', kind: 'camera', label: 'Bottom Camera' },
];

function clip(patch: Partial<TimelineClip>): TimelineClip {
  return {
    id: 'clip',
    trackKind: 'avatar',
    trackId: 'avatar-cory',
    label: 'motion',
    startFrame: 1,
    durationFrames: 60,
    enabled: true,
    ...patch,
  };
}

describe('timeline playback resolution', () => {
  it('keeps a secondary actor motion from replacing the primary actor motion', () => {
    const active = findActiveTimelineClip(
      [
        clip({ id: 'main', sourceAnimationId: 'idle' }),
        clip({ id: 'guest', trackId: 'avatar-sample', sourceAnimationId: 'running' }),
      ],
      tracks,
      'avatar',
      20,
      new Set(['avatar-cory']),
    );

    expect(active?.id).toBe('main');
  });

  it('prefers the upper visible track when shared camera clips overlap', () => {
    const active = findActiveTimelineClip(
      [
        clip({ id: 'top', trackKind: 'camera', trackId: 'camera-top' }),
        clip({ id: 'bottom', trackKind: 'camera', trackId: 'camera-bottom', startFrame: 10 }),
      ],
      tracks,
      'camera',
      20,
    );

    expect(active?.id).toBe('top');
  });

  it('evaluates blendshape values only from the target actor lanes', () => {
    const values = evaluateActiveBlendshapeValues(
      [
        clip({ id: 'main-smile', trackKind: 'blendshape', trackId: 'blend-cory', sourceBlendshape: 'happy', blendValue: 0.3 }),
        clip({ id: 'guest-smile', trackKind: 'blendshape', trackId: 'blend-sample', sourceBlendshape: 'happy', blendValue: 0.8 }),
      ],
      20,
      new Set(['blend-sample']),
    );

    expect(values).toEqual({ happy: 0.8 });
  });
});
