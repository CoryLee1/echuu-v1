import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('VrmActor normalization wiring', () => {
  it('keeps stage placement outside the feet-centered avatar root', () => {
    const source = readFileSync(resolve(__dirname, 'VrmActor.tsx'), 'utf8');

    expect(source).toContain('<NormalizedAvatarRoot vrm={vrm} />');
    expect(source).toContain('actorRoot.position.set');
    expect(source).not.toContain('vrm.scene.position.set(settings.modelX');
  });
});
