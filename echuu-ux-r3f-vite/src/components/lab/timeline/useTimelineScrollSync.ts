import { useCallback, useRef, type RefObject } from 'react';

export function useTimelineScrollSync(
  labelsRef: RefObject<HTMLDivElement | null>,
  lanesRef: RefObject<HTMLDivElement | null>,
) {
  const locking = useRef<'labels' | 'lanes' | null>(null);

  const fromLabels = useCallback(() => {
    if (locking.current === 'lanes') return;
    locking.current = 'labels';
    const labels = labelsRef.current;
    const lanes = lanesRef.current;
    if (labels && lanes) lanes.scrollTop = labels.scrollTop;
    locking.current = null;
  }, [labelsRef, lanesRef]);

  const fromLanes = useCallback(() => {
    if (locking.current === 'labels') return;
    locking.current = 'lanes';
    const labels = labelsRef.current;
    const lanes = lanesRef.current;
    if (labels && lanes) labels.scrollTop = lanes.scrollTop;
    locking.current = null;
  }, [labelsRef, lanesRef]);

  return { fromLabels, fromLanes };
}
