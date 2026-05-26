import { useSelectionStore } from '../store/useSelectionStore';
import { LayerPanel } from '../sceneLayers/LayerPanel';
import { useSceneLayerSync } from '../sceneLayers/useSceneLayerSync';
import { ActorPanel } from './ActorPanel';
import { ClipPanel } from './ClipPanel';
import { OverlayPanel } from './OverlayPanel';
import { ScenePanel } from './ScenePanel';

export function InspectorRouter() {
  const kind = useSelectionStore((state) => state.selection.kind);
  useSceneLayerSync();

  const Detail =
    kind === 'actor'
      ? ActorPanel
      : kind === 'clip'
      ? ClipPanel
      : kind === 'overlay'
      ? OverlayPanel
      : ScenePanel;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="h-[42%] min-h-[180px] shrink-0 overflow-hidden border-b border-[var(--lab-border)]">
        <LayerPanel />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <Detail />
      </div>
    </div>
  );
}
