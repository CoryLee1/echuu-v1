import { useEffect } from 'react';
import { useKeyframeStore } from '../store/useKeyframeStore';
import { useTimelineStore } from '../store/useTimelineStore';

export function useKeyframePlayback() {
  useEffect(() => {
    const apply = (frame: number) => useKeyframeStore.getState().applyFrame(frame);
    let last = useTimelineStore.getState().currentFrame;
    apply(last);
    const unsub = useTimelineStore.subscribe((state) => {
      if (state.currentFrame !== last) {
        last = state.currentFrame;
        apply(last);
      }
    });
    return unsub;
  }, []);
}
