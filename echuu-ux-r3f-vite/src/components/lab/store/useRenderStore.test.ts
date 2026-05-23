import { beforeEach, describe, expect, it } from 'vitest';
import { useRenderStore } from './useRenderStore';

describe('useRenderStore', () => {
  beforeEach(() => useRenderStore.getState().reset());

  it('has all expected default settings', () => {
    const settings = useRenderStore.getState().settings;
    expect(settings.exposure).toBeGreaterThan(0);
    expect(settings.avatarEffectMode).toBe('none');
    expect(settings.showGrid).toBe(true);
  });

  it('updateSetting merges single key', () => {
    useRenderStore.getState().updateSetting('exposure', 2);
    expect(useRenderStore.getState().settings.exposure).toBe(2);
  });

  it('updateSettings merges multiple keys', () => {
    useRenderStore.getState().updateSettings({ exposure: 1.5, ambient: 0.8 });
    expect(useRenderStore.getState().settings.exposure).toBe(1.5);
    expect(useRenderStore.getState().settings.ambient).toBe(0.8);
  });
});
