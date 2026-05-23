import { getTimelineDuration } from '../domain/timelineUtils';
import { useTimelineStore } from '../store/useTimelineStore';

export function TimelineRuler() {
  const clips = useTimelineStore((state) => state.clips);
  const fps = useTimelineStore((state) => state.fps);
  const duration = getTimelineDuration(clips, 120);
  const seconds = Math.max(1, Math.ceil(duration / fps));

  return (
    <div className="relative ml-28 h-7 border-b border-[var(--lab-border)] text-[10px] text-[var(--lab-text-mute)]">
      {Array.from({ length: seconds + 1 }, (_, second) => {
        const frame = second * fps;
        return (
          <button
            key={second}
            type="button"
            className="absolute top-0 h-full -translate-x-1/2 border-l border-[var(--lab-border)] pl-1 text-left"
            style={{ left: `${(frame / duration) * 100}%` }}
            onClick={() => useTimelineStore.getState().setCurrentFrame(frame || 1)}
          >
            {second}s
          </button>
        );
      })}
    </div>
  );
}
