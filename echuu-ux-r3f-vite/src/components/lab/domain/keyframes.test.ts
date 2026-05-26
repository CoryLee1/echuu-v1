import { describe, expect, it } from 'vitest';
import { findKeyAt, removeKeyAt, sampleTrack, upsertKey } from './keyframes';

describe('keyframes', () => {
  it('upsertKey inserts and replaces', () => {
    let track = upsertKey([], { frame: 10, value: 1 });
    track = upsertKey(track, { frame: 30, value: 3 });
    track = upsertKey(track, { frame: 20, value: 2 });
    track = upsertKey(track, { frame: 20, value: 2.5 });
    expect(track.map((k) => k.frame)).toEqual([10, 20, 30]);
    expect(findKeyAt(track, 20)?.value).toBe(2.5);
  });

  it('removeKeyAt drops the matching frame', () => {
    let track = upsertKey([], { frame: 10, value: 1 });
    track = upsertKey(track, { frame: 30, value: 3 });
    expect(removeKeyAt(track, 30)).toHaveLength(1);
  });

  it('sampleTrack returns null for empty', () => {
    expect(sampleTrack([], 5)).toBeNull();
  });

  it('sampleTrack returns single key value', () => {
    expect(sampleTrack([{ frame: 10, value: 7 }], 5)).toBe(7);
    expect(sampleTrack([{ frame: 10, value: 7 }], 100)).toBe(7);
  });

  it('sampleTrack clamps before-first and after-last', () => {
    const t = [
      { frame: 10, value: 1 },
      { frame: 20, value: 2 },
    ];
    expect(sampleTrack(t, 5)).toBe(1);
    expect(sampleTrack(t, 25)).toBe(2);
  });

  it('sampleTrack linearly interpolates', () => {
    const t = [
      { frame: 10, value: 0 },
      { frame: 20, value: 1 },
    ];
    expect(sampleTrack(t, 15)).toBeCloseTo(0.5);
  });

  it('sampleTrack hold interp uses previous value', () => {
    const t = [
      { frame: 10, value: 0, interp: 'hold' as const },
      { frame: 20, value: 1 },
    ];
    expect(sampleTrack(t, 15)).toBe(0);
  });
});
