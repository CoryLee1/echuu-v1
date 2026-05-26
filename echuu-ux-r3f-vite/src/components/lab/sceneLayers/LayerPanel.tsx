import { useMemo } from 'react';
import { Camera, Image as ImageIcon, Layers, Plus, Trash2, Type, UserRound } from 'lucide-react';
import { Button } from '../ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu';
import { LayerRow } from './LayerRow';
import { flattenLayersTopDown } from '../domain/sceneLayer';
import { useSceneLayerStore } from '../store/useSceneLayerStore';
import { useSelectionStore } from '../store/useSelectionStore';
import { useI18n } from '../../../hooks/use-i18n';

export function LayerPanel() {
  const { t } = useI18n();
  const layers = useSceneLayerStore((state) => state.layers);
  const selection = useSelectionStore((state) => state.selection);

  const flat = useMemo(() => flattenLayersTopDown(layers), [layers]);
  const childCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const layer of layers) {
      if (layer.parentId) counts[layer.parentId] = (counts[layer.parentId] ?? 0) + 1;
    }
    return counts;
  }, [layers]);

  const selectedTrackId =
    selection.kind === 'track' || selection.kind === 'actor' ? selection.trackId : null;

  const handleDelete = () => {
    if (!selectedTrackId) return;
    const layer = useSceneLayerStore.getState().findByTrackId(selectedTrackId)
      ?? layers.find((entry) => entry.id === selectedTrackId);
    if (layer) useSceneLayerStore.getState().removeLayer(layer.id);
  };

  const addLayer = (kind: 'avatar' | 'overlay-2d' | 'hdr' | 'group', name: string) => {
    useSceneLayerStore.getState().addLayer({
      kind,
      name,
      visible: true,
      locked: false,
      opacity: 1,
      blendMode: 'normal',
      insertIndex: 0,
    });
  };

  const depthOf = (parentId?: string): number => {
    if (!parentId) return 0;
    const parent = layers.find((layer) => layer.id === parentId);
    if (!parent) return 0;
    return 1 + depthOf(parent.parentId);
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex items-center justify-between border-b border-[var(--lab-border)] px-2 py-1.5 text-[11px] text-[var(--lab-text-mute)]">
        <div className="flex items-center gap-1.5">
          <Layers size={12} aria-hidden />
          <span>{t('layers')} ({layers.length})</span>
        </div>
        <div className="flex items-center gap-0.5">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="lab-timeline-icon-button h-6 w-6"
                title={t('add_layer') || 'Add layer'}
              >
                <Plus size={12} />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="text-xs">
              <DropdownMenuItem onSelect={() => addLayer('avatar', 'New Avatar')}>
                <UserRound size={12} className="mr-2" />
                Avatar layer
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => addLayer('overlay-2d', 'New Overlay')}>
                <Type size={12} className="mr-2" />
                Overlay (2D)
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => addLayer('hdr', 'Environment')}>
                <ImageIcon size={12} className="mr-2" />
                HDR / Environment
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => addLayer('group', 'New Group')}>
                <Layers size={12} className="mr-2" />
                Group
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={() => {
                  useSceneLayerStore.getState().addLayer({
                    kind: 'camera',
                    name: 'Camera',
                    visible: true,
                    locked: false,
                    opacity: 1,
                    blendMode: 'normal',
                    insertIndex: 0,
                  });
                }}
              >
                <Camera size={12} className="mr-2" />
                Camera
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button
            variant="ghost"
            size="icon"
            className="lab-timeline-icon-button h-6 w-6"
            title={t('delete_selected_layer')}
            onClick={handleDelete}
            disabled={!selectedTrackId}
          >
            <Trash2 size={12} />
          </Button>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto">
        {flat.length === 0 ? (
          <div className="px-3 py-6 text-center text-[10px] text-[var(--lab-text-mute)]">
            {t('no_layers')}
          </div>
        ) : (
          flat.map((layer) => {
            const flatIndex = layers.findIndex((entry) => entry.id === layer.id);
            const depth = depthOf(layer.parentId);
            const childCount = layer.kind === 'group' ? (childCounts[layer.id] ?? 0) : 0;
            return (
              <LayerRow
                key={layer.id}
                layer={layer}
                index={flatIndex}
                depth={depth}
                childCount={childCount}
              />
            );
          })
        )}
      </div>

      <footer className="border-t border-[var(--lab-border)] px-2 py-1 text-[9px] text-[var(--lab-text-mute)]">
        {t('layer_order_hint')}
      </footer>
    </div>
  );
}
