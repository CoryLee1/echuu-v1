import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

describe('SceneCompositor actor playback wiring', () => {
  it('passes actor-scoped blendshape values to secondary avatars', () => {
    const source = readFileSync(resolve(__dirname, 'SceneCompositor.tsx'), 'utf8');

    expect(source).toContain('evaluateActiveBlendshapeValues');
    expect(source).toContain('blendshapeValues={blendshapeValues}');
  });
});
