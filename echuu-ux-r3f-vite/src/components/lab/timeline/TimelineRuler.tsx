import { useCallback, useMemo } from 'react';
import { getTimelineDuration } from '../domain/timelineUtils';
import { useTimelineStore } from '../store/useTimelineStore';
import { dropEventToFrame } from './dnd/frameMath';
import { getTimelineContentWidthPx } from './timelineLayout';
import { buildRulerTickMarks, TIMELINE_RULER_HEIGHT_PX, type RulerTickKind } from './rulerTicks';

function tickHeightClass(kind: RulerTickKind) {
  if (kind === 'major') return 'h-3 bg-[var(--lab-border-strong)]';
  if (kind === 'mid') return 'h-2 bg-[var(--lab-border)]';
  return 'h-1.5 bg-[var(--lab-border)]/80';
}

export function TimelineRuler() {
  const clips = useTimelineStore((state) => state.clips);
  const fps = useTimelineStore((state) => state.fps);
  const zoom = useTimelineStore((state) => state.timelineZoom);
  const duration = getTimelineDuration(clips, 120);
  const laneWidthPx = getTimelineContentWidthPx(duration, zoom);
  const marks = useMemo(() => buildRulerTickMarks(duration, fps, laneWidthPx), [duration, fps, laneWidthPx]);

  const scrubToClientX = useCallback((clientX: number, lane: HTMLElement) => {
    const frame = dropEventToFrame(clientX, lane.getBoundingClientRect(), duration);
    useTimelineStore.getState().setCurrentFrame(frame);
  }, [duration]);

  const handlePointerDown = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    const lane = event.currentTarget;
    scrubToClientX(event.clientX, lane);

    const onMove = (moveEvent: PointerEvent) => scrubToClientX(moveEvent.clientX, lane);
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  }, [scrubToClientX]);

  return (
    <div
      className="sticky top-0 z-20 w-full shrink-0 cursor-ew-resize select-none overflow-hidden border-b border-[var(--lab-border-strong)] bg-[var(--lab-panel)]"
      style={{ height: TIMELINE_RULER_HEIGHT_PX }}
      onPointerDown={handlePointerDown}
    >
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 z-0 h-px bg-[var(--lab-border-strong)]"
        aria-hidden
      />
      {marks.map((mark) => (
        <div
          key={`${mark.kind}-${mark.frame}`}
          className="pointer-events-none absolute inset-y-0 z-[1]"
          style={{ left: `${mark.leftPercent}%` }}
        >
          {mark.label ? (
            <span className="absolute top-[3px] -translate-x-1/2 whitespace-nowrap font-sans text-[10px] font-medium leading-none tabular-nums text-[var(--lab-text-mute)]">
              {mark.label}
            </span>
          ) : null}
          <div
            className={`absolute bottom-0 w-px -translate-x-1/2 ${tickHeightClass(mark.kind)}`}
            aria-hidden
          />
        </div>
      ))}
    </div>
  );
}
