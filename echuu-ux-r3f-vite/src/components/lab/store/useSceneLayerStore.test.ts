import { beforeEach, describe, expect, it } from 'vitest';
import { useSceneLayerStore } from './useSceneLayerStore';

describe('useSceneLayerStore', () => {
  beforeEach(() => useSceneLayerStore.getState().reset());

  it('starts with the default avatar / camera / hdr layers', () => {
    const { layers } = useSceneLayerStore.getState();
    expect(layers.length).toBeGreaterThanOrEqual(3);
    expect(layers[0].kind).toBe('avatar');
    expect(layers.some((layer) => layer.kind === 'camera')).toBe(true);
    expect(layers.some((layer) => layer.kind === 'hdr')).toBe(true);
  });

  it('addLayer inserts at given index and returns id', () => {
    const before = useSceneLayerStore.getState().layers.length;
    const id = useSceneLayerStore.getState().addLayer({
      kind: 'overlay-2d',
      name: 'Title',
      visible: true,
      locked: false,
      opacity: 1,
      blendMode: 'normal',
      insertIndex: 0,
    });
    const next = useSceneLayerStore.getState().layers;
    expect(next.length).toBe(before + 1);
    expect(next[0].id).toBe(id);
    expect(next[0].kind).toBe('overlay-2d');
  });

  it('removeLayer also removes children', () => {
    const groupId = useSceneLayerStore.getState().addLayer({
      kind: 'group',
      name: 'g1',
      visible: true,
      locked: false,
      opacity: 1,
      blendMode: 'normal',
      insertIndex: 0,
    });
    useSceneLayerStore.getState().addLayer({
      kind: 'avatar',
      name: 'child',
      visible: true,
      locked: false,
      opacity: 1,
      blendMode: 'normal',
      parentId: groupId,
      insertIndex: 1,
    });
    const before = useSceneLayerStore.getState().layers.length;
    useSceneLayerStore.getState().removeLayer(groupId);
    const next = useSceneLayerStore.getState().layers;
    expect(next.length).toBe(before - 2);
  });

  it('updateLayer patches fields', () => {
    const layer = useSceneLayerStore.getState().layers[0];
    useSceneLayerStore.getState().updateLayer(layer.id, { name: 'Renamed', opacity: 0.5 });
    const after = useSceneLayerStore.getState().layers.find((l) => l.id === layer.id);
    expect(after?.name).toBe('Renamed');
    expect(after?.opacity).toBe(0.5);
  });

  it('reorderLayer moves a layer to the given index', () => {
    const ids = useSceneLayerStore.getState().layers.map((layer) => layer.id);
    const last = ids[ids.length - 1];
    useSceneLayerStore.getState().reorderLayer(last, 0);
    const next = useSceneLayerStore.getState().layers;
    expect(next[0].id).toBe(last);
  });

  it('moveLayer up/down respects bounds', () => {
    const store = useSceneLayerStore.getState();
    const first = store.layers[0].id;
    store.moveLayer(first, 'up');
    expect(useSceneLayerStore.getState().layers[0].id).toBe(first);
    store.moveLayer(first, 'down');
    expect(useSceneLayerStore.getState().layers[1].id).toBe(first);
  });

  it('setOpacity clamps to 0..1', () => {
    const id = useSceneLayerStore.getState().layers[0].id;
    useSceneLayerStore.getState().setOpacity(id, 2);
    expect(useSceneLayerStore.getState().layers[0].opacity).toBe(1);
    useSceneLayerStore.getState().setOpacity(id, -0.5);
    expect(useSceneLayerStore.getState().layers[0].opacity).toBe(0);
  });

  it('groupLayers wraps children and inserts the group at the first index', () => {
    const layers = useSceneLayerStore.getState().layers;
    const ids = [layers[0].id, layers[1].id];
    const groupId = useSceneLayerStore.getState().groupLayers(ids, 'My Group');
    expect(groupId).toBeTruthy();
    const next = useSceneLayerStore.getState().layers;
    const group = next.find((l) => l.id === groupId);
    expect(group?.kind).toBe('group');
    expect(group?.name).toBe('My Group');
    const children = next.filter((l) => l.parentId === groupId);
    expect(children.map((c) => c.id).sort()).toEqual([...ids].sort());
  });

  it('ungroupLayer removes the group and clears parentId on children', () => {
    const layers = useSceneLayerStore.getState().layers;
    const groupId = useSceneLayerStore.getState().groupLayers([layers[0].id, layers[1].id]);
    expect(groupId).not.toBeNull();
    if (!groupId) return;
    useSceneLayerStore.getState().ungroupLayer(groupId);
    const next = useSceneLayerStore.getState().layers;
    expect(next.find((l) => l.id === groupId)).toBeUndefined();
    expect(next.every((l) => !l.parentId)).toBe(true);
  });

  it('findByTrackId locates the bound layer', () => {
    const layer = useSceneLayerStore.getState().findByTrackId('camera-main');
    expect(layer?.kind).toBe('camera');
  });

  it('resolveZOrder returns flattened top→bottom list', () => {
    const layers = useSceneLayerStore.getState().layers;
    const groupId = useSceneLayerStore.getState().groupLayers([layers[0].id, layers[1].id]);
    if (!groupId) throw new Error('group failed');
    const ordered = useSceneLayerStore.getState().resolveZOrder();
    expect(ordered[0].id).toBe(groupId);
  });

  it('setTransform patches transform partial', () => {
    const id = useSceneLayerStore.getState().layers[0].id;
    useSceneLayerStore.getState().setTransform(id, { positionX: 1.5, scale: 0.5 });
    const layer = useSceneLayerStore.getState().layers.find((l) => l.id === id);
    expect(layer?.transform?.positionX).toBe(1.5);
    expect(layer?.transform?.scale).toBe(0.5);
    expect(layer?.transform?.positionY).toBe(0);
  });

  it('resetTransform clears modifications', () => {
    const id = useSceneLayerStore.getState().layers[0].id;
    useSceneLayerStore.getState().setTransform(id, { positionX: 2 });
    useSceneLayerStore.getState().resetTransform(id);
    const layer = useSceneLayerStore.getState().layers.find((l) => l.id === id);
    expect(layer?.transform?.positionX).toBe(0);
  });

  it('setEffectMode + setEffectColor stick', () => {
    const id = useSceneLayerStore.getState().layers[0].id;
    useSceneLayerStore.getState().setEffectMode(id, 'silhouette-white');
    useSceneLayerStore.getState().setEffectColor(id, '#ff00ff');
    const layer = useSceneLayerStore.getState().layers.find((l) => l.id === id);
    expect(layer?.effectMode).toBe('silhouette-white');
    expect(layer?.effectColor).toBe('#ff00ff');
  });
});
