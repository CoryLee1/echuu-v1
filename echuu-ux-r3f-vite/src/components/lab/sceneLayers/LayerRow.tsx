import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronRight,
  Copy,
  Eye,
  EyeOff,
  Film,
  GripVertical,
  Image,
  Layers,
  Lock,
  RotateCcw,
  Sparkles,
  Trash2,
  Type,
  Unlock,
  UserRound,
} from 'lucide-react';
import { Slider } from '../ui/slider';
import { Button } from '../ui/button';
import { ColorChip } from '../ui/color-chip';
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from '../ui/context-menu';
import {
  DEFAULT_LAYER_TRANSFORM,
  SCENE_BLEND_MODES,
  SCENE_EFFECT_MODES,
  type SceneBlendMode,
  type SceneEffectMode,
  type SceneLayer,
  type SceneLayerKind,
} from '../domain/sceneLayer';
import { useSceneLayerStore } from '../store/useSceneLayerStore';
import { useSelectionStore } from '../store/useSelectionStore';
import { cn } from '../ui/utils';
import { useI18n } from '../../../hooks/use-i18n';

export const LAYER_REORDER_MIME = 'application/x-echuu-layer-reorder';

const KIND_ICON: Record<SceneLayerKind, typeof UserRound> = {
  avatar: UserRound,
  camera: Camera,
  hdr: Image,
  'overlay-2d': Type,
  group: Layers,
};

type Props = {
  layer: SceneLayer;
  index: number;
  depth?: number;
  childCount?: number;
};

function transformLabel(value: number, digits = 2): string {
  return value.toFixed(digits);
}

export function LayerRow({ layer, index, depth = 0, childCount = 0 }: Props) {
  const { t } = useI18n();
  const [dragging, setDragging] = useState(false);
  const [dropEdge, setDropEdge] = useState<'top' | 'bottom' | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const Icon = KIND_ICON[layer.kind] ?? Film;
  const isGroup = layer.kind === 'group';
  const transform = layer.transform ?? DEFAULT_LAYER_TRANSFORM;
  const effectMode: SceneEffectMode = layer.effectMode ?? 'none';
  const effectColor = layer.effectColor ?? '#ffffff';

  useEffect(() => {
    if (editingName && nameInputRef.current) {
      nameInputRef.current.focus();
      nameInputRef.current.select();
    }
  }, [editingName]);

  const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    if (!event.dataTransfer.types.includes(LAYER_REORDER_MIME)) return;
    event.preventDefault();
    event.stopPropagation();
    event.dataTransfer.dropEffect = 'move';
    const rect = event.currentTarget.getBoundingClientRect();
    const edge = event.clientY - rect.top < rect.height / 2 ? 'top' : 'bottom';
    if (edge !== dropEdge) setDropEdge(edge);
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    const sourceId = event.dataTransfer.getData(LAYER_REORDER_MIME);
    setDropEdge(null);
    if (!sourceId || sourceId === layer.id) return;
    event.preventDefault();
    event.stopPropagation();
    const target = dropEdge === 'bottom' ? index + 1 : index;
    useSceneLayerStore.getState().reorderLayer(sourceId, target);
  };

  const commitName = (next: string) => {
    const trimmed = next.trim();
    if (trimmed && trimmed !== layer.name) {
      useSceneLayerStore.getState().rename(layer.id, trimmed);
    }
    setEditingName(false);
  };

  const supportsEffect = layer.kind === 'avatar';

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>
        <div
          className={cn(
            'group relative flex flex-col gap-1 border-b border-[var(--lab-border)] px-1 py-1 text-[11px] transition-colors hover:bg-[var(--lab-panel)]',
            dragging && 'opacity-50',
          )}
          style={{ paddingLeft: `${4 + depth * 12}px` }}
          draggable={!editingName}
          onDragStart={(event) => {
            if (editingName) return;
            event.dataTransfer.setData(LAYER_REORDER_MIME, layer.id);
            event.dataTransfer.effectAllowed = 'move';
            setDragging(true);
          }}
          onDragEnd={() => setDragging(false)}
          onDragOver={handleDragOver}
          onDragLeave={() => setDropEdge(null)}
          onDrop={handleDrop}
          onClick={() => useSelectionStore.getState().selectTrack(layer.trackId ?? layer.id)}
        >
          {dropEdge ? (
            <div
              className={cn(
                'pointer-events-none absolute inset-x-1 h-0.5 bg-[var(--lab-cyan)]',
                dropEdge === 'top' ? 'top-0' : 'bottom-0',
              )}
            />
          ) : null}

          <div className="flex items-center gap-1">
            <GripVertical
              size={10}
              className="shrink-0 cursor-grab text-[var(--lab-text-mute)] opacity-50 group-hover:opacity-100"
            />

            {isGroup ? (
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  useSceneLayerStore.getState().toggleCollapsed(layer.id);
                }}
                className="lab-timeline-icon-button flex h-5 w-5 shrink-0 items-center justify-center text-[var(--lab-text-mute)] hover:text-[var(--lab-cyan)]"
                aria-label={layer.collapsed ? t('expand') : t('collapse')}
              >
                <ChevronRight size={13} className={cn('transition-transform', !layer.collapsed && 'rotate-90')} />
              </button>
            ) : (
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  setExpanded((value) => !value);
                }}
                className="lab-timeline-icon-button flex h-5 w-5 shrink-0 items-center justify-center text-[var(--lab-text-mute)] hover:text-[var(--lab-cyan)]"
                aria-label={expanded ? 'collapse' : 'expand'}
              >
                {expanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
              </button>
            )}

            <Icon
              size={12}
              className={cn(
                'shrink-0',
                layer.visible && !layer.locked ? 'text-[var(--lab-text)]' : 'opacity-40',
              )}
              aria-hidden
            />

            {editingName ? (
              <input
                ref={nameInputRef}
                defaultValue={layer.name}
                onClick={(event) => event.stopPropagation()}
                onBlur={(event) => commitName(event.currentTarget.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    commitName((event.target as HTMLInputElement).value);
                  } else if (event.key === 'Escape') {
                    event.preventDefault();
                    setEditingName(false);
                  }
                }}
                className="min-w-0 flex-1 rounded border border-[var(--lab-cyan)] bg-[var(--lab-bg)] px-1 text-[11px] font-medium text-[var(--lab-text)] focus:outline-none"
              />
            ) : (
              <span
                className="min-w-0 flex-1 truncate font-medium text-[var(--lab-text)]"
                onDoubleClick={(event) => {
                  event.stopPropagation();
                  setEditingName(true);
                }}
              >
                {layer.name}
                {isGroup && childCount > 0 ? (
                  <span className="ml-1 text-[10px] text-[var(--lab-text-mute)]">({childCount})</span>
                ) : null}
              </span>
            )}

            <button
              type="button"
              aria-label={layer.visible ? t('hide') : t('show')}
              onClick={(event) => {
                event.stopPropagation();
                useSceneLayerStore.getState().setVisibility(layer.id, !layer.visible);
              }}
              className="lab-timeline-icon-button flex h-5 w-5 shrink-0 items-center justify-center text-[var(--lab-text-mute)] hover:text-[var(--lab-cyan)]"
            >
              {layer.visible ? <Eye size={13} /> : <EyeOff size={13} className="text-[var(--lab-cyan)]" />}
            </button>
            <button
              type="button"
              aria-label={layer.locked ? t('unlock') : t('lock')}
              onClick={(event) => {
                event.stopPropagation();
                useSceneLayerStore.getState().setLocked(layer.id, !layer.locked);
              }}
              className="lab-timeline-icon-button flex h-5 w-5 shrink-0 items-center justify-center text-[var(--lab-text-mute)] hover:text-[var(--lab-cyan)]"
            >
              {layer.locked ? <Lock size={13} className="text-[var(--lab-cyan)]" /> : <Unlock size={13} />}
            </button>
            <span
              className="ml-0.5 flex h-4 min-w-[28px] items-center justify-center rounded text-[9px] tabular-nums text-[var(--lab-text-mute)]"
              title={`${t('opacity')} ${(layer.opacity * 100).toFixed(0)}%`}
            >
              {(layer.opacity * 100).toFixed(0)}%
            </span>
          </div>

          {expanded ? (
            <div
              className="ml-5 mr-1 flex flex-col gap-2 rounded border border-[var(--lab-border)] bg-[var(--lab-bg)] p-2"
              onClick={(event) => event.stopPropagation()}
            >
              {/* Opacity + Blend */}
              <div className="flex items-center gap-2">
                <span className="w-12 text-[9px] uppercase tracking-wide text-[var(--lab-text-mute)]">Opacity</span>
                <Slider
                  min={0}
                  max={1}
                  step={0.01}
                  value={[layer.opacity]}
                  onValueChange={([next]) => useSceneLayerStore.getState().setOpacity(layer.id, next ?? layer.opacity)}
                  className="flex-1"
                />
                <select
                  value={layer.blendMode}
                  onChange={(event) =>
                    useSceneLayerStore.getState().setBlendMode(layer.id, event.target.value as SceneBlendMode)
                  }
                  className="h-5 rounded border border-[var(--lab-border)] bg-[var(--lab-bg)] px-1 text-[9px] text-[var(--lab-text)] focus:border-[var(--lab-cyan)] focus:outline-none"
                >
                  {SCENE_BLEND_MODES.map((mode) => (
                    <option key={mode} value={mode}>
                      {mode}
                    </option>
                  ))}
                </select>
              </div>

              {supportsEffect ? (
                <div className="flex items-center gap-2">
                  <Sparkles size={10} className="shrink-0 text-[var(--lab-text-mute)]" />
                  <select
                    value={effectMode}
                    onChange={(event) =>
                      useSceneLayerStore
                        .getState()
                        .setEffectMode(layer.id, event.target.value as SceneEffectMode)
                    }
                    className="h-5 flex-1 rounded border border-[var(--lab-border)] bg-[var(--lab-bg)] px-1 text-[9px] text-[var(--lab-text)] focus:border-[var(--lab-cyan)] focus:outline-none"
                  >
                    {SCENE_EFFECT_MODES.map((mode) => (
                      <option key={mode} value={mode}>
                        {mode}
                      </option>
                    ))}
                  </select>
                  <ColorChip
                    color={effectColor}
                    size={14}
                    onChange={(next) => useSceneLayerStore.getState().setEffectColor(layer.id, next)}
                    title="Effect color"
                  />
                </div>
              ) : null}

              {/* Transform */}
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[9px] uppercase tracking-wide text-[var(--lab-text-mute)]">Transform</span>
                  <button
                    type="button"
                    title="Reset transform"
                    onClick={() => useSceneLayerStore.getState().resetTransform(layer.id)}
                    className="lab-timeline-icon-button flex h-5 w-5 items-center justify-center text-[var(--lab-text-mute)] hover:text-[var(--lab-cyan)]"
                  >
                    <RotateCcw size={12} />
                  </button>
                </div>
                <TransformRow
                  label="Pos"
                  values={[transform.positionX, transform.positionY, transform.positionZ]}
                  step={0.05}
                  min={-10}
                  max={10}
                  onChange={(axis, value) => {
                    const key = (['positionX', 'positionY', 'positionZ'] as const)[axis];
                    useSceneLayerStore.getState().setTransform(layer.id, { [key]: value });
                  }}
                />
                <TransformRow
                  label="Rot"
                  values={[transform.rotationX, transform.rotationY, transform.rotationZ]}
                  step={1}
                  min={-180}
                  max={180}
                  formatter={(value) => `${Math.round(value)}°`}
                  onChange={(axis, value) => {
                    const key = (['rotationX', 'rotationY', 'rotationZ'] as const)[axis];
                    useSceneLayerStore.getState().setTransform(layer.id, { [key]: value });
                  }}
                />
                <div className="flex items-center gap-2">
                  <span className="w-12 text-[9px] uppercase tracking-wide text-[var(--lab-text-mute)]">Scale</span>
                  <Slider
                    min={0.05}
                    max={4}
                    step={0.01}
                    value={[transform.scale]}
                    onValueChange={([next]) =>
                      useSceneLayerStore.getState().setTransform(layer.id, { scale: next ?? transform.scale })
                    }
                    className="flex-1"
                  />
                  <span className="w-10 text-right text-[9px] tabular-nums text-[var(--lab-text-mute)]">
                    {transformLabel(transform.scale, 2)}×
                  </span>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </ContextMenuTrigger>
      <ContextMenuContent>
        <ContextMenuItem onSelect={() => setEditingName(true)}>{t('rename') || 'Rename'}</ContextMenuItem>
        <ContextMenuItem
          onSelect={() => {
            useSceneLayerStore.getState().duplicateLayer(layer.id);
          }}
        >
          <Copy size={12} className="mr-2" />
          Duplicate
        </ContextMenuItem>
        <ContextMenuSeparator />
        {layer.kind === 'group' ? (
          <ContextMenuItem onSelect={() => useSceneLayerStore.getState().ungroupLayer(layer.id)}>
            Ungroup
          </ContextMenuItem>
        ) : (
          <ContextMenuItem
            onSelect={() => useSceneLayerStore.getState().groupLayers([layer.id], 'New group')}
          >
            <Layers size={12} className="mr-2" />
            Group
          </ContextMenuItem>
        )}
        <ContextMenuItem
          onSelect={() => useSceneLayerStore.getState().setVisibility(layer.id, !layer.visible)}
        >
          Toggle visibility
        </ContextMenuItem>
        <ContextMenuItem onSelect={() => useSceneLayerStore.getState().setLocked(layer.id, !layer.locked)}>
          Toggle lock
        </ContextMenuItem>
        <ContextMenuSeparator />
        <ContextMenuItem
          onSelect={() => useSceneLayerStore.getState().removeLayer(layer.id)}
          className="text-[var(--lab-red)]"
        >
          <Trash2 size={12} className="mr-2" />
          Delete
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
}

type TransformRowProps = {
  label: string;
  values: [number, number, number];
  min: number;
  max: number;
  step: number;
  formatter?: (value: number) => string;
  onChange: (axis: 0 | 1 | 2, value: number) => void;
};

function TransformRow({ label, values, min, max, step, formatter, onChange }: TransformRowProps) {
  return (
    <div className="grid grid-cols-[3rem_repeat(3,minmax(0,1fr))] items-center gap-1">
      <span className="text-[9px] uppercase tracking-wide text-[var(--lab-text-mute)]">{label}</span>
      {([0, 1, 2] as const).map((axis) => {
        const value = values[axis];
        const display = formatter ? formatter(value) : transformLabel(value, 2);
        return (
          <label
            key={axis}
            className="flex items-center gap-1 rounded border border-[var(--lab-border)] bg-[var(--lab-bg)] px-1 text-[9px]"
            title={`${['X', 'Y', 'Z'][axis]} ${display}`}
          >
            <span className="text-[var(--lab-text-mute)]">{['X', 'Y', 'Z'][axis]}</span>
            <input
              type="number"
              min={min}
              max={max}
              step={step}
              value={Number.isFinite(value) ? value : 0}
              onChange={(event) => {
                const next = Number(event.target.value);
                if (!Number.isFinite(next)) return;
                onChange(axis, next);
              }}
              className="w-full min-w-0 bg-transparent text-[9px] tabular-nums text-[var(--lab-text)] focus:outline-none"
            />
          </label>
        );
      })}
    </div>
  );
}

export { Button };
