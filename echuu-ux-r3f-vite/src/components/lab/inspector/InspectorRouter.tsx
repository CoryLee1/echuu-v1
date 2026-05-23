import { useSelectionStore } from '../store/useSelectionStore';
import { ActorPanel } from './ActorPanel';
import { ClipPanel } from './ClipPanel';
import { ScenePanel } from './ScenePanel';

export function InspectorRouter() {
  const kind = useSelectionStore((state) => state.selection.kind);
  if (kind === 'actor') return <ActorPanel />;
  if (kind === 'clip') return <ClipPanel />;
  return <ScenePanel />;
}
