import { useEffect } from 'react';
import { useSelectionStore } from '../store/useSelectionStore';
import { useTimelineStore } from '../store/useTimelineStore';

export function useTimelineShortcuts() {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const selection = useSelectionStore.getState().selection;
      if (selection.kind !== 'clip') return;

      const timeline = useTimelineStore.getState();
      if (event.key === 'Delete' || event.key === 'Backspace') {
        event.preventDefault();
        timeline.removeClip(selection.clipId);
        useSelectionStore.getState().clear();
        return;
      }

      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'd') {
        event.preventDefault();
        const nextId = timeline.duplicateClip(selection.clipId);
        if (nextId) useSelectionStore.getState().selectClip(nextId);
        return;
      }

      if (event.key.toLowerCase() === 'x') {
        event.preventDefault();
        const nextId = timeline.splitClip(selection.clipId, timeline.currentFrame);
        if (nextId) useSelectionStore.getState().selectClip(nextId);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
}
