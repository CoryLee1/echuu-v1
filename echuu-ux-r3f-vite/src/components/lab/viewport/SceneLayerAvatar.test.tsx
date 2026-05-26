import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

describe('SceneLayerAvatar animation retarget wiring', () => {
  it('uses the VRM retarget shim that returns AnimationClip directly', () => {
    const source = readFileSync(resolve(__dirname, 'SceneLayerAvatar.tsx'), 'utf8');

    expect(source).toContain("from '../../../lib/vrmRetarget'");
    expect(source).toContain('const clip = remapAnimationToVrm(vrm, fbx)');
    expect(source).not.toContain('remapped?.clip');
  });

  it('updates the VRM after evaluating a secondary actor animation frame', () => {
    const source = readFileSync(resolve(__dirname, 'SceneLayerAvatar.tsx'), 'utf8');

    expect(source).toContain('vrm.update(safeDelta)');
  });

  it('applies actor-scoped blendshape values while updating a secondary avatar', () => {
    const source = readFileSync(resolve(__dirname, 'SceneLayerAvatar.tsx'), 'utf8');

    expect(source).toContain('blendshapeValues?: Record<string, number>');
    expect(source).toContain('expressionManager?.setValue');
  });

  it('normalizes secondary avatars without flattening facial material render order', () => {
    const source = readFileSync(resolve(__dirname, 'SceneLayerAvatar.tsx'), 'utf8');

    expect(source).toContain('<NormalizedAvatarRoot vrm={vrm}>');
    expect(source).not.toContain('mesh.renderOrder = renderOrder');
  });
});
