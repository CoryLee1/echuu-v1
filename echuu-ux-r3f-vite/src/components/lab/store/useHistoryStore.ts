import { useEffect } from 'react';
import { create } from 'zustand';
import { useSceneLayerStore } from './useSceneLayerStore';
import { useTimelineStore } from './useTimelineStore';
import { useOverlayStore } from './useOverlayStore';
import { useRenderStore } from './useRenderStore';

type Snapshot = {
  timestamp: number;
  label: string;
  sceneLayers: ReturnType<typeof useSceneLayerStore.getState>['layers'];
  timeline: {
    tracks: ReturnType<typeof useTimelineStore.getState>['tracks'];
    clips: ReturnType<typeof useTimelineStore.getState>['clips'];
  };
  overlays: ReturnType<typeof useOverlayStore.getState>['overlays'];
  renderSettings: ReturnType<typeof useRenderStore.getState>['settings'];
};

const MAX_HISTORY = 30;

type HistoryState = {
  past: Snapshot[];
  future: Snapshot[];
  enabled: boolean;
};

type HistoryActions = {
  setEnabled: (enabled: boolean) => void;
  capture: (label?: string) => void;
  undo: () => boolean;
  redo: () => boolean;
  canUndo: () => boolean;
  canRedo: () => boolean;
  clear: () => void;
};

function takeSnapshot(label = 'edit'): Snapshot {
  return {
    timestamp: Date.now(),
    label,
    sceneLayers: [...useSceneLayerStore.getState().layers],
    timeline: {
      tracks: [...useTimelineStore.getState().tracks],
      clips: [...useTimelineStore.getState().clips],
    },
    overlays: [...useOverlayStore.getState().overlays],
    renderSettings: { ...useRenderStore.getState().settings },
  };
}

function restoreSnapshot(snapshot: Snapshot): void {
  useSceneLayerStore.setState({ layers: snapshot.sceneLayers });
  useTimelineStore.setState((state) => ({
    ...state,
    tracks: snapshot.timeline.tracks,
    clips: snapshot.timeline.clips,
  }));
  useOverlayStore.setState({ overlays: snapshot.overlays });
  useRenderStore.setState({ settings: snapshot.renderSettings });
}

export const useHistoryStore = create<HistoryState & HistoryActions>((set, get) => ({
  past: [],
  future: [],
  enabled: true,

  setEnabled: (enabled) => set({ enabled }),

  capture: (label = 'edit') => {
    if (!get().enabled) return;
    set((state) => {
      const past = [...state.past, takeSnapshot(label)];
      if (past.length > MAX_HISTORY) past.shift();
      return { past, future: [] };
    });
  },

  undo: () => {
    const { past, enabled } = get();
    if (!enabled || past.length === 0) return false;
    const previous = past[past.length - 1];
    const current = takeSnapshot('redo-point');
    set({ enabled: false });
    try {
      restoreSnapshot(previous);
      set((state) => ({
        past: state.past.slice(0, -1),
        future: [...state.future, current],
      }));
    } finally {
      set({ enabled: true });
    }
    return true;
  },

  redo: () => {
    const { future, enabled } = get();
    if (!enabled || future.length === 0) return false;
    const next = future[future.length - 1];
    const current = takeSnapshot('undo-point');
    set({ enabled: false });
    try {
      restoreSnapshot(next);
      set((state) => ({
        future: state.future.slice(0, -1),
        past: [...state.past, current],
      }));
    } finally {
      set({ enabled: true });
    }
    return true;
  },

  canUndo: () => get().past.length > 0,
  canRedo: () => get().future.length > 0,

  clear: () => set({ past: [], future: [] }),
}));

export function useHistoryShortcuts() {
  useEffect(() => {
    function handler(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA' || target?.isContentEditable) return;
      const isUndo = (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z' && !event.shiftKey;
      const isRedo =
        ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z' && event.shiftKey) ||
        ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'y');
      if (isUndo) {
        event.preventDefault();
        useHistoryStore.getState().undo();
      } else if (isRedo) {
        event.preventDefault();
        useHistoryStore.getState().redo();
      }
    }
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);
}
