import type { TimelineTrack as TimelineTrackType } from '../domain/types';
import { useSelectionStore } from '../store/useSelectionStore';

export function TrackHeader({ track }: { track: TimelineTrackType }) {
  return (
    <button
      type="button"
      className="flex h-full w-28 flex-col justify-center border-r border-[var(--lab-border)] px-3 text-left text-xs hover:bg-[var(--lab-panel)]"
      onClick={() => useSelectionStore.getState().selectTrack(track.id)}
    >
      <span className="font-medium text-[var(--lab-text)]">{track.label}</span>
      <span className="text-[10px] uppercase tracking-wide text-[var(--lab-text-dim)]">{track.kind}</span>
    </button>
  );
}
