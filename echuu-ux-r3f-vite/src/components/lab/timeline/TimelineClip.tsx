import { getTimelineDuration } from '../domain/timelineUtils';
import type { TimelineClip as TimelineClipType } from '../domain/types';
import { useSelectionStore } from '../store/useSelectionStore';
import { useTimelineStore } from '../store/useTimelineStore';
import { cn } from '../ui/utils';

export function TimelineClip({ clip }: { clip: TimelineClipType }) {
  const clips = useTimelineStore((state) => state.clips);
  const selection = useSelectionStore((state) => state.selection);
  const totalFrames = getTimelineDuration(clips, 120);
  const selected = selection.kind === 'clip' && selection.clipId === clip.id;
  const left = `${(clip.startFrame / totalFrames) * 100}%`;
  const width = `${(clip.durationFrames / totalFrames) * 100}%`;

  return (
    <button
      type="button"
      className={cn(
        'absolute top-1 h-8 min-w-8 overflow-hidden rounded-clip border px-2 text-left text-xs font-medium shadow-sm',
        clip.trackKind === 'camera'
          ? 'border-[rgba(180,142,173,0.55)] bg-[rgba(180,142,173,0.28)] text-[var(--lab-text)]'
          : 'border-[rgba(139,255,234,0.55)] bg-[rgba(139,255,234,0.18)] text-[var(--lab-text)]',
        !clip.enabled && 'opacity-45',
        selected && 'ring-2 ring-[var(--lab-cyan)]',
      )}
      style={{ left, width }}
      onClick={() => useSelectionStore.getState().selectClip(clip.id)}
      title={`${clip.label} (${clip.startFrame}-${clip.startFrame + clip.durationFrames})`}
    >
      <span className="block truncate">{clip.label}</span>
      <span className="block truncate text-[10px] text-[var(--lab-text-mute)]">
        F{clip.startFrame} - F{clip.startFrame + clip.durationFrames}
      </span>
    </button>
  );
}
