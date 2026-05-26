import { useSelectionStore } from '../store/useSelectionStore';
import { useTimelineStore } from '../store/useTimelineStore';

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

export function ClipPanel() {
  const selection = useSelectionStore((state) => state.selection);
  const clips = useTimelineStore((state) => state.clips);
  if (selection.kind !== 'clip') return null;

  const clip = clips.find((item) => item.id === selection.clipId);
  if (!clip) return null;

  const updateClip = (patch: Parameters<typeof useTimelineStore.getState> extends never ? never : Partial<typeof clip>) => {
    useTimelineStore.getState().updateClip(clip.id, patch);
  };

  return (
    <div className="space-y-3 p-3 text-xs">
      <h2 className="mb-2 text-sm font-medium text-[var(--lab-text)]">{clip.label}</h2>
      <p className="text-[var(--lab-text-mute)]">
        Frame {clip.startFrame} - {clip.startFrame + clip.durationFrames}
      </p>
      {clip.trackKind === 'blendshape' ? (
        <section className="space-y-2 rounded-md border border-[var(--lab-border)] bg-[var(--lab-panel-2)] p-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] uppercase tracking-wider text-[var(--lab-text-mute)]">Blendshape</span>
            <span className="font-mono text-[10px] text-[var(--lab-text-mute)]">
              {clip.sourceBlendshape ?? 'unknown'}
            </span>
          </div>
          <label className="flex flex-col gap-1 text-[10px] text-[var(--lab-text-mute)]">
            Blendshape value
            <div className="flex items-center gap-2">
              <input
                aria-label="Blendshape value"
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={clip.blendValue ?? 1}
                onChange={(event) => updateClip({ blendValue: clamp01(Number(event.target.value)) })}
                className="min-w-0 flex-1 accent-[var(--lab-cyan)]"
              />
              <input
                type="number"
                min={0}
                max={1}
                step={0.01}
                value={clip.blendValue ?? 1}
                onChange={(event) => updateClip({ blendValue: clamp01(Number(event.target.value)) })}
                className="h-7 w-16 rounded border border-[var(--lab-border)] bg-[var(--lab-bg)] px-2 text-[11px] text-[var(--lab-text)] focus:border-[var(--lab-cyan)] focus:outline-none"
              />
            </div>
          </label>
        </section>
      ) : null}
    </div>
  );
}
