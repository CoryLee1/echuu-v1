import { describe, expect, it } from 'vitest';
import {
  getCharacterThumbnailCamera,
  getMotionThumbnailCamera,
  makeThumbnailCacheKey,
  THUMBNAIL_SETTLE_SECONDS,
} from './AssetThumbnailService';

describe('AssetThumbnailService', () => {
  it('invalidates cached preview blobs when framing and settle behavior changes', () => {
    expect(makeThumbnailCacheKey('character', 'cory', '/cory.vrm')).toBe('asset-thumbnail:v2:character:cory:/cory.vrm');
    expect(makeThumbnailCacheKey('motion', 'running', '/Running.fbx', '/cory.vrm')).toContain('/Running.fbx:/cory.vrm');
  });

  it('lets spring bones settle for at least three seconds before capture', () => {
    expect(THUMBNAIL_SETTLE_SECONDS).toBeGreaterThanOrEqual(3);
  });

  it('frames a character portrait tightly around the head rather than the torso', () => {
    const camera = getCharacterThumbnailCamera({
      height: 1.8,
      width: 0.7,
      head: [0, 1.63, 0],
    });
    expect(camera.lookAt[1]).toBeGreaterThan(1.45);
    expect(camera.position[2]).toBeLessThan(1.2);
  });

  it('frames a motion thumbnail with enough distance for the entire body', () => {
    const camera = getMotionThumbnailCamera({ height: 1.8, width: 0.7 });
    expect(camera.position[2]).toBeGreaterThan(3.8);
    expect(camera.lookAt[1]).toBeCloseTo(0.9, 1);
  });
});
