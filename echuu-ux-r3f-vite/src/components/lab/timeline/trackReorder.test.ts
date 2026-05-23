import { describe, expect, it } from 'vitest';
import { resolveInsertIndexFromTrackRow } from './trackReorder';

describe('resolveInsertIndexFromTrackRow', () => {
  const rect = { top: 100, height: 40, bottom: 140, left: 0, right: 100, width: 100, x: 0, y: 100, toJSON: () => ({}) };

  it('returns track index for top half', () => {
    expect(resolveInsertIndexFromTrackRow(110, 2, rect as DOMRect)).toBe(2);
  });

  it('returns track index + 1 for bottom half', () => {
    expect(resolveInsertIndexFromTrackRow(130, 2, rect as DOMRect)).toBe(3);
  });
});
