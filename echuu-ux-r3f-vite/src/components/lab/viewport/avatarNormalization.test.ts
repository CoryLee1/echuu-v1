import { describe, expect, it } from 'vitest';
import { computeAvatarNormalizationOffset, getDefaultActorPositionX } from './avatarNormalization';

describe('avatarNormalization', () => {
  it('moves the lowest model point onto stage ground and centers the feet', () => {
    expect(computeAvatarNormalizationOffset({
      min: [-0.4, -0.12, -0.1],
      max: [0.6, 1.9, 0.2],
      footCenter: [0.08, 0, 0.03],
    })).toEqual([-0.08, 0.12, -0.03]);
  });

  it('falls back to bounds center when foot bones cannot be measured', () => {
    const offset = computeAvatarNormalizationOffset({
      min: [-0.4, -0.12, -0.1],
      max: [0.6, 1.9, 0.3],
      footCenter: null,
    });
    expect(offset[0]).toBeCloseTo(-0.1);
    expect(offset[1]).toBeCloseTo(0.12);
    expect(offset[2]).toBeCloseTo(-0.1);
  });

  it('assigns readable alternating positions to additional actors', () => {
    expect([0, 1, 2, 3, 4].map(getDefaultActorPositionX)).toEqual([0, 1.1, -1.1, 2.2, -2.2]);
  });
});
