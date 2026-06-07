import { describe, expect, it } from 'vitest';
import {
  getCharacterThumbnailCamera,
  getCameraThumbnailCamera,
  getBlendshapeThumbnailCamera,
  getMotionThumbnailCamera,
  makeThumbnailCacheKey,
  THUMBNAIL_SETTLE_SECONDS,
} from './AssetThumbnailService';

describe('AssetThumbnailService', () => {
  it('invalidates cached preview blobs when framing and settle behavior changes', () => {
    expect(makeThumbnailCacheKey('character', 'cory', '/cory.vrm')).toBe('asset-thumbnail:v5:character:cory:/cory.vrm');
    expect(makeThumbnailCacheKey('motion', 'running', '/Running.fbx', '/cory.vrm')).toContain('/Running.fbx:/cory.vrm');
    expect(makeThumbnailCacheKey('camera', 'push-in', 'camera-json-v1', '/cory.vrm')).toContain(
      'camera:push-in:camera-json-v1:/cory.vrm',
    );
    expect(makeThumbnailCacheKey('blendshape', 'happy@0.95', '/cory.vrm')).toContain(
      'blendshape:happy@0.95:/cory.vrm',
    );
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
    expect(camera.lookAt[1]).toBeGreaterThan(1.69);
    expect(camera.position[2]).toBeLessThan(0.8);
  });

  it('frames blendshape previews as face portraits', () => {
    const camera = getBlendshapeThumbnailCamera({
      height: 1.8,
      width: 0.7,
      head: [0.02, 1.62, 0],
    });
    expect(camera.lookAt[1]).toBeGreaterThan(1.69);
    expect(camera.position[0]).toBe(0.02);
    expect(camera.position[2]).toBeLessThan(0.8);
  });

  it('centers and fits a posed full body using its current visible bounds', () => {
    const camera = getMotionThumbnailCamera({
      center: [0.42, 1.15, -0.1],
      size: [1.45, 2.1, 0.3],
      aspect: 16 / 9,
    });
    expect(camera.lookAt).toEqual([0.42, 1.15, -0.1]);
    expect(camera.position[0]).toBe(0.42);
    expect(camera.position[2]).toBeGreaterThan(5);
    expect(camera.position[2]).toBeLessThan(5.4);
  });

  it('frames a camera asset using a real full-body scene view', () => {
    const camera = getCameraThumbnailCamera({
      center: [0, 1.1, 0],
      size: [0.85, 2.2, 0.4],
      aspect: 1,
      preset: 'right',
    });
    expect(camera.lookAt).toEqual([0, 1.1, 0]);
    expect(camera.position[0]).toBeGreaterThan(4);
    expect(camera.position[1]).toBe(1.1);
  });
});
