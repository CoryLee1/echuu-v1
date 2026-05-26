import { describe, expect, it } from 'vitest';
import { captureCanvasThumbnail, findActiveR3FCanvas } from './captureCanvasThumbnail';

describe('captureCanvasThumbnail', () => {
  it('returns null when source has zero width', async () => {
    const source = document.createElement('canvas');
    source.width = 0;
    source.height = 0;
    const blob = await captureCanvasThumbnail(source);
    expect(blob).toBeNull();
  });

  it('exports a function signature compatible with HTMLCanvasElement source', () => {
    expect(typeof captureCanvasThumbnail).toBe('function');
    expect(captureCanvasThumbnail.length).toBeGreaterThanOrEqual(1);
  });

  it('findActiveR3FCanvas returns null when no canvas in DOM', () => {
    expect(findActiveR3FCanvas()).toBeNull();
  });

  it('findActiveR3FCanvas picks the largest canvas when present', () => {
    const small = document.createElement('canvas');
    small.width = 100;
    small.height = 100;
    small.id = 'small-c';
    document.body.appendChild(small);
    const big = document.createElement('canvas');
    big.width = 500;
    big.height = 300;
    big.id = 'big-c';
    document.body.appendChild(big);

    const active = findActiveR3FCanvas();
    expect(active?.id).toBe('big-c');

    document.body.removeChild(small);
    document.body.removeChild(big);
  });
});
