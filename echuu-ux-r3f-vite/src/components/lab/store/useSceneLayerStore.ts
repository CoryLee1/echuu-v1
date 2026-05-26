import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import {
  DEFAULT_LAYER_TRANSFORM,
  type LayerTransform,
  type SceneBlendMode,
  type SceneEffectMode,
  type SceneLayer,
  type SceneLayerKind,
  flattenLayersTopDown,
  getLayerChildren,
  makeSceneLayerId,
} from '../domain/sceneLayer';

const initialLayers: SceneLayer[] = [
  {
    id: 'layer-avatar-cory',
    kind: 'avatar',
    name: 'cory',
    visible: true,
    locked: false,
    opacity: 1,
    blendMode: 'normal',
    trackId: 'avatar-cory',
    characterId: 'cory',
  },
  {
    id: 'layer-camera-main',
    kind: 'camera',
    name: 'Camera',
    visible: true,
    locked: false,
    opacity: 1,
    blendMode: 'normal',
    trackId: 'camera-main',
  },
  {
    id: 'layer-hdr',
    kind: 'hdr',
    name: 'Environment',
    visible: true,
    locked: false,
    opacity: 1,
    blendMode: 'normal',
  },
];

type SceneLayerState = {
  layers: SceneLayer[];
};

type AddLayerInput = Omit<SceneLayer, 'id'> & { id?: string; insertIndex?: number };

type SceneLayerActions = {
  addLayer: (input: AddLayerInput) => string;
  removeLayer: (id: string) => void;
  updateLayer: (id: string, patch: Partial<SceneLayer>) => void;
  reorderLayer: (id: string, toIndex: number) => void;
  moveLayer: (id: string, direction: 'up' | 'down') => void;
  setVisibility: (id: string, visible: boolean) => void;
  setLocked: (id: string, locked: boolean) => void;
  setOpacity: (id: string, opacity: number) => void;
  setBlendMode: (id: string, blendMode: SceneBlendMode) => void;
  rename: (id: string, name: string) => void;
  setTransform: (id: string, patch: Partial<LayerTransform>) => void;
  resetTransform: (id: string) => void;
  setEffectMode: (id: string, effectMode: SceneEffectMode) => void;
  setEffectColor: (id: string, effectColor: string) => void;
  duplicateLayer: (id: string) => string | null;
  groupLayers: (ids: string[], name?: string) => string | null;
  ungroupLayer: (groupId: string) => void;
  toggleCollapsed: (groupId: string) => void;
  findByTrackId: (trackId: string) => SceneLayer | undefined;
  resolveZOrder: () => SceneLayer[];
  reset: () => void;
};

export const useSceneLayerStore = create<SceneLayerState & SceneLayerActions>()(
  subscribeWithSelector((set, get) => ({
    layers: initialLayers,

    addLayer: ({ id, insertIndex, ...input }) => {
      const layerId = id ?? makeSceneLayerId(input.kind);
      const next: SceneLayer = { id: layerId, ...input };
      set((state) => {
        const list = [...state.layers];
        const target = insertIndex === undefined || insertIndex < 0 || insertIndex > list.length ? 0 : insertIndex;
        list.splice(target, 0, next);
        return { layers: list };
      });
      return layerId;
    },

    removeLayer: (id) =>
      set((state) => ({
        layers: state.layers.filter((layer) => layer.id !== id && layer.parentId !== id),
      })),

    updateLayer: (id, patch) =>
      set((state) => ({
        layers: state.layers.map((layer) => (layer.id === id ? { ...layer, ...patch } : layer)),
      })),

    reorderLayer: (id, toIndex) =>
      set((state) => {
        const fromIndex = state.layers.findIndex((layer) => layer.id === id);
        if (fromIndex < 0) return state;
        const clamped = Math.max(0, Math.min(state.layers.length - 1, toIndex));
        if (clamped === fromIndex) return state;
        const next = [...state.layers];
        const [moved] = next.splice(fromIndex, 1);
        next.splice(clamped, 0, moved);
        return { layers: next };
      }),

    moveLayer: (id, direction) =>
      set((state) => {
        const fromIndex = state.layers.findIndex((layer) => layer.id === id);
        if (fromIndex < 0) return state;
        const toIndex = direction === 'up' ? fromIndex - 1 : fromIndex + 1;
        if (toIndex < 0 || toIndex >= state.layers.length) return state;
        const next = [...state.layers];
        const [moved] = next.splice(fromIndex, 1);
        next.splice(toIndex, 0, moved);
        return { layers: next };
      }),

    setVisibility: (id, visible) =>
      set((state) => ({
        layers: state.layers.map((layer) => (layer.id === id ? { ...layer, visible } : layer)),
      })),

    setLocked: (id, locked) =>
      set((state) => ({
        layers: state.layers.map((layer) => (layer.id === id ? { ...layer, locked } : layer)),
      })),

    setOpacity: (id, opacity) =>
      set((state) => ({
        layers: state.layers.map((layer) =>
          layer.id === id ? { ...layer, opacity: Math.max(0, Math.min(1, opacity)) } : layer,
        ),
      })),

    setBlendMode: (id, blendMode) =>
      set((state) => ({
        layers: state.layers.map((layer) => (layer.id === id ? { ...layer, blendMode } : layer)),
      })),

    rename: (id, name) =>
      set((state) => ({
        layers: state.layers.map((layer) => (layer.id === id ? { ...layer, name } : layer)),
      })),

    setTransform: (id, patch) =>
      set((state) => ({
        layers: state.layers.map((layer) => {
          if (layer.id !== id) return layer;
          const current = layer.transform ?? DEFAULT_LAYER_TRANSFORM;
          return { ...layer, transform: { ...current, ...patch } };
        }),
      })),

    resetTransform: (id) =>
      set((state) => ({
        layers: state.layers.map((layer) =>
          layer.id === id ? { ...layer, transform: { ...DEFAULT_LAYER_TRANSFORM } } : layer,
        ),
      })),

    setEffectMode: (id, effectMode) =>
      set((state) => ({
        layers: state.layers.map((layer) => (layer.id === id ? { ...layer, effectMode } : layer)),
      })),

    setEffectColor: (id, effectColor) =>
      set((state) => ({
        layers: state.layers.map((layer) => (layer.id === id ? { ...layer, effectColor } : layer)),
      })),

    duplicateLayer: (id) => {
      const source = get().layers.find((layer) => layer.id === id);
      if (!source) return null;
      const nextId = makeSceneLayerId(source.kind);
      const copy: SceneLayer = { ...source, id: nextId, name: `${source.name} copy` };
      set((state) => {
        const idx = state.layers.findIndex((layer) => layer.id === id);
        const list = [...state.layers];
        list.splice(idx >= 0 ? idx + 1 : list.length, 0, copy);
        return { layers: list };
      });
      return nextId;
    },

    groupLayers: (ids, name) => {
      if (ids.length === 0) return null;
      const state = get();
      const targets = state.layers.filter((layer) => ids.includes(layer.id));
      if (targets.length === 0) return null;
      const firstIndex = state.layers.findIndex((layer) => layer.id === targets[0].id);
      const groupId = makeSceneLayerId('group');
      const group: SceneLayer = {
        id: groupId,
        kind: 'group',
        name: name ?? `Group ${state.layers.filter((l) => l.kind === 'group').length + 1}`,
        visible: true,
        locked: false,
        opacity: 1,
        blendMode: 'normal',
      };
      set((current) => {
        const remaining = current.layers.filter((layer) => !ids.includes(layer.id));
        const updated: SceneLayer[] = [];
        let inserted = false;
        for (let i = 0; i < remaining.length; i += 1) {
          if (!inserted && i === firstIndex) {
            updated.push(group, ...targets.map((target) => ({ ...target, parentId: groupId })));
            inserted = true;
          }
          updated.push(remaining[i]);
        }
        if (!inserted) updated.push(group, ...targets.map((target) => ({ ...target, parentId: groupId })));
        return { layers: updated };
      });
      return groupId;
    },

    ungroupLayer: (groupId) =>
      set((state) => {
        const group = state.layers.find((layer) => layer.id === groupId);
        if (!group || group.kind !== 'group') return state;
        return {
          layers: state.layers
            .filter((layer) => layer.id !== groupId)
            .map((layer) => (layer.parentId === groupId ? { ...layer, parentId: undefined } : layer)),
        };
      }),

    toggleCollapsed: (groupId) =>
      set((state) => ({
        layers: state.layers.map((layer) =>
          layer.id === groupId ? { ...layer, collapsed: !layer.collapsed } : layer,
        ),
      })),

    findByTrackId: (trackId) => get().layers.find((layer) => layer.trackId === trackId),

    resolveZOrder: () => flattenLayersTopDown(get().layers),

    reset: () => set({ layers: initialLayers }),
  })),
);

export type SceneLayerStoreType = typeof useSceneLayerStore;
export { getLayerChildren };
