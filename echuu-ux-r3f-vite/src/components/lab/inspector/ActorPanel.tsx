import { useSelectionStore } from '../store/useSelectionStore';

export function ActorPanel() {
  const selection = useSelectionStore((state) => state.selection);
  if (selection.kind !== 'actor') return null;

  return (
    <div className="p-3 text-xs text-[var(--lab-text-mute)]">
      <h2 className="mb-2 text-sm font-medium text-[var(--lab-text)]">Actor</h2>
      <p>Track: {selection.trackId}</p>
      <p>Model transform and animation overrides will move here in the B pass.</p>
    </div>
  );
}
