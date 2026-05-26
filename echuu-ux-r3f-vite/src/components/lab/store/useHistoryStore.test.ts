import { beforeEach, describe, expect, it } from 'vitest';
import { useHistoryStore } from './useHistoryStore';
import { useSceneLayerStore } from './useSceneLayerStore';

describe('useHistoryStore', () => {
  beforeEach(() => {
    useHistoryStore.getState().clear();
    useSceneLayerStore.getState().reset();
  });

  it('capture then undo restores previous layer state', () => {
    const before = useSceneLayerStore.getState().layers.length;
    useHistoryStore.getState().capture('initial');
    useSceneLayerStore.getState().addLayer({
      kind: 'overlay-2d',
      name: 'extra',
      visible: true,
      locked: false,
      opacity: 1,
      blendMode: 'normal',
    });
    expect(useSceneLayerStore.getState().layers.length).toBe(before + 1);
    expect(useHistoryStore.getState().undo()).toBe(true);
    expect(useSceneLayerStore.getState().layers.length).toBe(before);
  });

  it('redo replays the next snapshot', () => {
    useHistoryStore.getState().capture('a');
    useSceneLayerStore.getState().addLayer({
      kind: 'overlay-2d',
      name: 'extra',
      visible: true,
      locked: false,
      opacity: 1,
      blendMode: 'normal',
    });
    const after = useSceneLayerStore.getState().layers.length;
    useHistoryStore.getState().undo();
    useHistoryStore.getState().redo();
    expect(useSceneLayerStore.getState().layers.length).toBe(after);
  });

  it('canUndo / canRedo correctly track stacks', () => {
    expect(useHistoryStore.getState().canUndo()).toBe(false);
    useHistoryStore.getState().capture();
    expect(useHistoryStore.getState().canUndo()).toBe(true);
    useHistoryStore.getState().undo();
    expect(useHistoryStore.getState().canRedo()).toBe(true);
  });

  it('clear empties both stacks', () => {
    useHistoryStore.getState().capture();
    useHistoryStore.getState().capture();
    useHistoryStore.getState().clear();
    expect(useHistoryStore.getState().past.length).toBe(0);
    expect(useHistoryStore.getState().future.length).toBe(0);
  });
});
