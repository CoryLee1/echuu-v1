import { useEffect } from 'react';
import { useOverlayStore } from './useOverlayStore';
import { useProjectStore } from './useProjectStore';
import { useRenderStore } from './useRenderStore';
import { useSceneLayerStore } from './useSceneLayerStore';
import { useTimelineStore } from './useTimelineStore';

type Unsubscribe = () => void;

let cleanupDirtyTracking: Unsubscribe | null = null;
let installCount = 0;

function markDirty() {
  const project = useProjectStore.getState();
  if (!project.isDirty) project.markDirty();
}

function beforeUnloadPrompt(event: BeforeUnloadEvent) {
  if (!useProjectStore.getState().isDirty) return;
  event.preventDefault();
  event.returnValue = '';
}

export function installDirtyTracking(): Unsubscribe {
  installCount += 1;

  if (!cleanupDirtyTracking) {
    const unsubscribers: Unsubscribe[] = [
      useTimelineStore.subscribe((state, previous) => {
        if (
          state.tracks !== previous.tracks ||
          state.clips !== previous.clips ||
          state.fps !== previous.fps
        ) {
          markDirty();
        }
      }),
      useSceneLayerStore.subscribe((state) => state.layers, markDirty),
      useOverlayStore.subscribe((state) => state.overlays, markDirty),
      useRenderStore.subscribe((state, previous) => {
        if (state.settings !== previous.settings) markDirty();
      }),
    ];

    if (typeof window !== 'undefined') {
      window.addEventListener('beforeunload', beforeUnloadPrompt);
      unsubscribers.push(() => window.removeEventListener('beforeunload', beforeUnloadPrompt));
    }

    cleanupDirtyTracking = () => {
      for (const unsubscribe of unsubscribers) unsubscribe();
      cleanupDirtyTracking = null;
    };
  }

  return () => {
    installCount = Math.max(0, installCount - 1);
    if (installCount === 0) cleanupDirtyTracking?.();
  };
}

export function useDirtyTracking(): void {
  useEffect(() => installDirtyTracking(), []);
}
