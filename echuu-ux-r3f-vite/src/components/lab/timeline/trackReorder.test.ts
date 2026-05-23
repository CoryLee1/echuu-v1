import { describe, expect, it } from 'vitest';
import { resolveInsertIndexFromTrackRow, resolveLibraryDropInsertIndex } from './trackReorder';

describe('resolveInsertIndexFromTrackRow', () => {
  const rect = { top: 100, height: 40, bottom: 140, left: 0, right: 100, width: 100, x: 0, y: 100, toJSON: () => ({}) };

  it('returns track index for top half when no source bias', () => {
    expect(resolveInsertIndexFromTrackRow(110, 2, rect as DOMRect)).toBe(2);
  });

  it('returns track index + 1 for bottom half when no source bias', () => {
    expect(resolveInsertIndexFromTrackRow(130, 2, rect as DOMRect)).toBe(3);
  });

  it('biases upward when source is below target row', () => {
    expect(resolveInsertIndexFromTrackRow(130, 1, rect as DOMRect, 2)).toBe(1);
  });

  it('still allows insert after when dragging up but near row bottom', () => {
    expect(resolveInsertIndexFromTrackRow(135, 1, rect as DOMRect, 2)).toBe(2);
  });
});

describe('resolveLibraryDropInsertIndex', () => {
  const rect = { top: 100, height: 40, bottom: 140, left: 0, right: 100, width: 100, x: 0, y: 100, toJSON: () => ({}) };

  it('inserts before track for top half', () => {
    expect(resolveLibraryDropInsertIndex(110, 1, rect as DOMRect)).toBe(1);
  });

  it('inserts after track for bottom half (default new track)', () => {
    expect(resolveLibraryDropInsertIndex(130, 1, rect as DOMRect)).toBe(2);
  });
});
