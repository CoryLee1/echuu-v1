import { describe, expect, it } from 'vitest';
import { selectRepresentativeCandidate } from './motionThumbnailFrame';

describe('selectRepresentativeCandidate', () => {
  it('picks the candidate with the strongest motion delta', () => {
    expect(selectRepresentativeCandidate([0.08, 0.62, 0.21], [0.2, 0.45, 0.7])).toBe(0.45);
  });

  it('falls back to the middle candidate when no pose can be scored', () => {
    expect(selectRepresentativeCandidate([], [0.2, 0.45, 0.7])).toBe(0.45);
  });
});
