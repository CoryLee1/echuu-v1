import { useCallback, useRef } from 'react';
import { getTimelineDuration } from '../domain/timelineUtils';
import { useTimelineStore } from '../store/useTimelineStore';
import { dropEventToFrame } from './dnd/frameMath';
import { playheadLeftPercent } from './timelineLayout';
import { TIMELINE_RULER_HEIGHT_PX } from './rulerTicks';
import { useI18n } from '../../../hooks/use-i18n';

const HANDLE_HEIGHT_PX = 15;

export function Playhead() {
  const { t } = useI18n();
  const currentFrame = useTimelineStore((state) => state.currentFrame);
  const clips = useTimelineStore((state) => state.clips);
  const totalFrames = getTimelineDuration(clips, 120);
  const left = playheadLeftPercent(currentFrame, totalFrames);
  const hitRef = useRef<HTMLDivElement>(null);

  const scrubToClientX = useCallback((clientX: number) => {
    const lane = hitRef.current
      ?.closest('[data-playhead-scope]')
      ?.querySelector('[data-timeline-lane-content]') as HTMLElement | null;
    if (!lane) return;
    const frame = dropEventToFrame(clientX, lane.getBoundingClientRect(), totalFrames);
    useTimelineStore.getState().setCurrentFrame(frame);
  }, [totalFrames]);

  const handlePointerDown = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    const target = event.currentTarget;
    try {
      target.setPointerCapture(event.pointerId);
    } catch {
      // ignore
    }
    scrubToClientX(event.clientX);

    const onMove = (moveEvent: PointerEvent) => scrubToClientX(moveEvent.clientX);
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
      className="pointer-events-none absolute inset-0 z-30"
      aria-hidden
    >
      <div
        className="absolute top-0 bottom-0 -translate-x-1/2"
        style={{ left }}
      >
        <div
          ref={hitRef}
          role="slider"
          aria-label={t('playhead')}
          aria-valuemin={1}
          aria-valuemax={totalFrames}
          aria-valuenow={currentFrame}
          title={t('drag_playhead')}
          className="pointer-events-auto absolute left-1/2 top-0 z-[3] w-5 -translate-x-1/2 cursor-ew-resize touch-none"
          style={{ height: TIMELINE_RULER_HEIGHT_PX }}
          onPointerDown={handlePointerDown}
        />
        <div
          className="pointer-events-none absolute left-1/2 top-0 z-[2] w-3 -translate-x-1/2 bg-[var(--lab-cyan)] [clip-path:polygon(6%_0%,94%_0%,94%_70%,50%_100%,6%_70%)] shadow-[0_1px_3px_rgba(18,36,33,0.2)]"
          style={{ height: HANDLE_HEIGHT_PX }}
        />
        <div
          className="pointer-events-none absolute left-1/2 z-[1] w-px -translate-x-1/2 bg-[var(--lab-cyan)]"
          style={{
            top: HANDLE_HEIGHT_PX - 1,
            bottom: 0,
          }}
        />
      </div>
    </div>
  );
}
