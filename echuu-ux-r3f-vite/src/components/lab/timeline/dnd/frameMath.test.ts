import { describe, expect, it } from 'vitest';
import { dropEventToFrame } from './frameMath';

const makeRect = (): DOMRect =>
  ({
    left: 100,
    top: 0,
    width: 200,
    right: 300,
    bottom: 32,
    height: 32,
    x: 100,
    y: 0,
    toJSON: () => ({}),
  }) as DOMRect;

describe('dropEventToFrame', () => {
  it('maps clientX within track rect to frame number', () => {
    const rect = makeRect();
    expect(dropEventToFrame(100, rect, 100)).toBe(0);
    expect(dropEventToFrame(200, rect, 100)).toBe(50);
    expect(dropEventToFrame(300, rect, 100)).toBe(100);
  });

  it('clamps to [0, totalFrames]', () => {
    const rect = makeRect();
    expect(dropEventToFrame(50, rect, 100)).toBe(0);
    expect(dropEventToFrame(500, rect, 100)).toBe(100);
  });
});
