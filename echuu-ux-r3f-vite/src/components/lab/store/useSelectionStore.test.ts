import { beforeEach, describe, expect, it } from 'vitest';
import { useSelectionStore } from './useSelectionStore';

describe('useSelectionStore', () => {
  beforeEach(() => useSelectionStore.getState().clear());

  it('starts as none', () => {
    expect(useSelectionStore.getState().selection.kind).toBe('none');
  });

  it('selectActor sets to actor', () => {
    useSelectionStore.getState().selectActor('avatar-cory');
    const selection = useSelectionStore.getState().selection;
    expect(selection.kind).toBe('actor');
    expect(selection.kind === 'actor' && selection.trackId).toBe('avatar-cory');
  });

  it('selectSceneObject sets to scene-object', () => {
    useSelectionStore.getState().selectSceneObject('object-layer-avatar-cory');
    const selection = useSelectionStore.getState().selection;
    expect(selection.kind).toBe('scene-object');
    expect(selection.kind === 'scene-object' && selection.objectId).toBe('object-layer-avatar-cory');
  });

  it('selectClip sets to clip', () => {
    useSelectionStore.getState().selectClip('clip-1');
    const selection = useSelectionStore.getState().selection;
    expect(selection.kind).toBe('clip');
    expect(selection.kind === 'clip' && selection.clipId).toBe('clip-1');
  });

  it('clear resets to none', () => {
    useSelectionStore.getState().selectClip('c');
    useSelectionStore.getState().clear();
    expect(useSelectionStore.getState().selection.kind).toBe('none');
  });
});
