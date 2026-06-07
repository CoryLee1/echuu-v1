import { useSelectionStore } from '../store/useSelectionStore';
import { useSceneLayerSync } from '../sceneLayers/useSceneLayerSync';
import { SceneOutliner } from '../sceneObjects/SceneOutliner';
import { useSceneObjectBridge } from '../sceneObjects/useSceneObjectBridge';
import { ActorPanel } from './ActorPanel';
import { ClipPanel } from './ClipPanel';
import { OverlayPanel } from './OverlayPanel';
import { ScenePanel } from './ScenePanel';
import { SelectionProperties } from './SelectionProperties';

export function InspectorRouter() {
  const kind = useSelectionStore((state) => state.selection.kind);
  useSceneLayerSync();
  useSceneObjectBridge();

  const Detail =
    kind === 'scene-object'
      ? SelectionProperties
      : kind === 'actor'
      ? ActorPanel
      : kind === 'clip'
      ? ClipPanel
      : kind === 'overlay'
      ? OverlayPanel
      : ScenePanel;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="h-[44%] min-h-[190px] shrink-0 overflow-hidden border-b border-[var(--lab-border)]">
        <SceneOutliner />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <Detail />
      </div>
    </div>
  );
}
