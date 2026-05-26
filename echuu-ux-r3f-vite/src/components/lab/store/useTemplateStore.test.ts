import { describe, expect, it } from 'vitest';
import { useTemplateStore } from './useTemplateStore';
import { BUILT_IN_TEMPLATES } from '../../../data/templates';

describe('useTemplateStore', () => {
  it('exposes built-in templates', () => {
    const templates = useTemplateStore.getState().builtIn;
    expect(templates.length).toBe(BUILT_IN_TEMPLATES.length);
    expect(templates.find((t) => t.id === 'scene-idol-arena')).toBeTruthy();
  });

  it('filterByCategory partitions correctly', () => {
    const sceneOnes = useTemplateStore.getState().filterByCategory('scene');
    expect(sceneOnes.every((t) => t.category === 'scene')).toBe(true);
    expect(sceneOnes.length).toBeGreaterThan(0);
  });

  it('listAll merges builtin and user', () => {
    const list = useTemplateStore.getState().listAll();
    expect(list.length).toBeGreaterThanOrEqual(BUILT_IN_TEMPLATES.length);
  });
});
