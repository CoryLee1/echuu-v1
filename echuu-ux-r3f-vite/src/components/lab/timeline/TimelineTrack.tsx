import { dropEventToFrame } from './dnd/frameMath';
import { TrackHeader } from './TrackHeader';
import { TimelineClip } from './TimelineClip';
import type { TimelineTrack as TimelineTrackType } from '../domain/types';
import { getTimelineDuration } from '../domain/timelineUtils';
import { useTimelineStore } from '../store/useTimelineStore';

export function TimelineTrack({ track }: { track: TimelineTrackType }) {
  const clips = useTimelineStore((state) => state.clips);
  const totalFrames = getTimelineDuration(clips, 120);
  const trackClips = clips.filter((clip) => clip.trackId === track.id);

  return (
    <div className="grid h-11 grid-cols-[112px_minmax(0,1fr)] border-b border-[var(--lab-border)]">
      <TrackHeader track={track} />
      <div
        data-timeline-track-body="true"
        className="relative min-w-0 bg-[rgba(255,255,255,0.015)]"
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault();
          const rect = event.currentTarget.getBoundingClientRect();
          const frame = dropEventToFrame(event.clientX, rect, totalFrames);
          useTimelineStore.getState().setCurrentFrame(Math.max(1, frame));
        }}
      >
        {trackClips.map((clip) => (
          <TimelineClip key={clip.id} clip={clip} />
        ))}
      </div>
    </div>
  );
}
