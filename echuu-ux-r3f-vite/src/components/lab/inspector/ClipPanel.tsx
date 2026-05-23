import { useSelectionStore } from '../store/useSelectionStore';
import { useTimelineStore } from '../store/useTimelineStore';

export function ClipPanel() {
  const selection = useSelectionStore((state) => state.selection);
  const clips = useTimelineStore((state) => state.clips);
  if (selection.kind !== 'clip') return null;

  const clip = clips.find((item) => item.id === selection.clipId);
  if (!clip) return null;

  return (
    <div className="p-3 text-xs">
      <h2 className="mb-2 text-sm font-medium text-[var(--lab-text)]">{clip.label}</h2>
      <p className="text-[var(--lab-text-mute)]">
        Frame {clip.startFrame} - {clip.startFrame + clip.durationFrames}
      </p>
    </div>
  );
}
