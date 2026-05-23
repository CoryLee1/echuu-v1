import { describe, expect, it } from 'vitest';
import { clampFrame, frameToSeconds, frameToX, secondsToFrame, xToFrame } from './frame';

describe('frame math', () => {
  it('frameToSeconds converts at fps', () => {
    expect(frameToSeconds(30, 30)).toBeCloseTo(1);
    expect(frameToSeconds(45, 30)).toBeCloseTo(1.5);
  });

  it('secondsToFrame inverts frameToSeconds', () => {
    expect(secondsToFrame(1.5, 30)).toBe(45);
  });

  it('xToFrame maps pixel x to frame given track width and total frames', () => {
    expect(xToFrame(50, 100, 100)).toBe(50);
    expect(xToFrame(0, 100, 100)).toBe(0);
    expect(xToFrame(100, 100, 100)).toBe(100);
  });

  it('frameToX inverts xToFrame', () => {
    expect(frameToX(50, 100, 100)).toBe(50);
  });

  it('clampFrame respects [min, max] inclusive', () => {
    expect(clampFrame(-5, 0, 100)).toBe(0);
    expect(clampFrame(150, 0, 100)).toBe(100);
    expect(clampFrame(42, 0, 100)).toBe(42);
  });
});
