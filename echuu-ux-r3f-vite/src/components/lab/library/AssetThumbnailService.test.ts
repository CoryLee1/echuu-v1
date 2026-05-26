import { describe, expect, it } from 'vitest';
import { makeThumbnailCacheKey } from './AssetThumbnailService';

describe('AssetThumbnailService', () => {
  it('builds versioned preview keys for changed asset inputs', () => {
    expect(makeThumbnailCacheKey('character', 'cory', '/cory.vrm')).toBe('asset-thumbnail:v1:character:cory:/cory.vrm');
    expect(makeThumbnailCacheKey('motion', 'running', '/Running.fbx', '/cory.vrm')).toContain('/Running.fbx:/cory.vrm');
  });
});
