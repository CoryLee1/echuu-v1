import { Playhead } from './Playhead';
import { TimelineRuler } from './TimelineRuler';
import { TimelineTrack } from './TimelineTrack';
import { useTimelineStore } from '../store/useTimelineStore';

export function Timeline() {
  const tracks = useTimelineStore((state) => state.tracks);

  return (
    <div className="flex h-full min-h-0 flex-col bg-[var(--lab-panel-2)]">
      <TimelineRuler />
      <div className="relative min-h-0 flex-1 overflow-auto">
        <Playhead />
        {tracks.map((track) => (
          <TimelineTrack key={track.id} track={track} />
        ))}
      </div>
    </div>
  );
}
