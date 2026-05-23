import { useCallback, type RefObject } from 'react';
import { useTimelineStore } from '../store/useTimelineStore';

export function useTimelineZoomWheel(lanesRef: RefObject<HTMLDivElement | null>) {
  const adjustTimelineZoom = useTimelineStore((state) => state.adjustTimelineZoom);

  return useCallback((event: React.WheelEvent<HTMLDivElement>) => {
    const lanes = lanesRef.current;
    if (!lanes) return;

    if (event.shiftKey) {
      lanes.scrollLeft += event.deltaY;
      event.preventDefault();
      return;
    }

    event.preventDefault();
    const factor = Math.pow(1.002, -event.deltaY);
    adjustTimelineZoom(factor, lanes, event.clientX);
  }, [adjustTimelineZoom, lanesRef]);
}
