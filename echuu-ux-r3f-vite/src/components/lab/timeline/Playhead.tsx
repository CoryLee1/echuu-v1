import { getTimelineDuration } from '../domain/timelineUtils';
import { useTimelineStore } from '../store/useTimelineStore';

export function Playhead() {
  const currentFrame = useTimelineStore((state) => state.currentFrame);
  const clips = useTimelineStore((state) => state.clips);
  const totalFrames = getTimelineDuration(clips, 120);
  const left = `${(currentFrame / totalFrames) * 100}%`;

  return (
    <div
      className="pointer-events-none absolute bottom-0 top-0 z-10 w-px bg-[var(--lab-cyan)] shadow-[0_0_12px_var(--lab-cyan)]"
      style={{ left }}
    />
  );
}
