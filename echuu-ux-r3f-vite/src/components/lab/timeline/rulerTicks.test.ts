import { describe, expect, it } from 'vitest';
import { buildRulerTickMarks } from './rulerTicks';

describe('rulerTicks', () => {
  it('uses integer second labels only', () => {
    const marks = buildRulerTickMarks(132, 30, 2000);
    const labels = marks
      .map((mark) => mark.label)
      .filter((label): label is string => label != null);
    expect(labels.length).toBeGreaterThan(0);
    expect(labels.every((label) => /^\d{2}:\d{2}$/.test(label))).toBe(true);
    expect(labels).not.toContain('00:04.40');
  });

  it('keeps minor ticks when zooming in', () => {
    const wide = buildRulerTickMarks(120 * 30, 30, 8000);
    const narrow = buildRulerTickMarks(120 * 30, 30, 900);
    expect(wide.length).toBeGreaterThan(narrow.length);
    expect(wide.filter((mark) => mark.kind === 'minor').length).toBeGreaterThan(10);
  });
});
