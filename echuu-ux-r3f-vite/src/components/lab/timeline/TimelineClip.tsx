import { useRef, type PointerEvent as ReactPointerEvent } from 'react';
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from '../ui/context-menu';
import { frameToX, xToFrame } from '../domain/frame';
import { getClipEdgeAnchors, snapFrame } from '../domain/snap';
import { getTimelineDuration } from '../domain/timelineUtils';
import type { TimelineClip as TimelineClipType } from '../domain/types';
import { useOverlayStore } from '../store/useOverlayStore';
import { useSelectionStore } from '../store/useSelectionStore';
import { useTimelineStore } from '../store/useTimelineStore';
import { moveClipToNewTrackAtIndex } from './dnd/payloadDrop';
import { resolveNewTrackInsertIndex } from './trackReorder';
import { cn } from '../ui/utils';
import { useI18n } from '../../../hooks/use-i18n';

const CLIP_TRACK_CHANGE_THRESHOLD_PX = 18;

type TimelineClipProps = {
  clip: TimelineClipType;
  splitToolActive?: boolean;
  onSplitApplied?: () => void;
};

export function TimelineClip({ clip, splitToolActive = false, onSplitApplied }: TimelineClipProps) {
  const { t } = useI18n();
  const clips = useTimelineStore((state) => state.clips);
  const selection = useSelectionStore((state) => state.selection);
  const totalFrames = getTimelineDuration(clips, 120);
  const selected = selection.kind === 'clip' && selection.clipId === clip.id
    || selection.kind === 'overlay' && selection.overlayId === clip.sourceOverlayId;
  const left = `${(clip.startFrame / totalFrames) * 100}%`;
  const width = `${(clip.durationFrames / totalFrames) * 100}%`;
  const dragRef = useRef<{
    mode: 'move' | 'trim-start' | 'trim-end';
    pointerX: number;
    pointerY: number;
    startFrame: number;
    durationFrames: number;
    trackWidth: number;
    trackId: string;
    liftedTrackId: string | null;
    lastHoverInsertIndex: number | null;
  } | null>(null);

  const tryMoveClipToNewTrack = (event: ReactPointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.mode !== 'move') return;
    if (Math.abs(event.clientY - drag.pointerY) < CLIP_TRACK_CHANGE_THRESHOLD_PX) return;

    const laneScroll = event.currentTarget.closest('[data-timeline-lane-scroll]') as HTMLElement | null;
    const scope = laneScroll?.querySelector('[data-timeline-tracks-body="true"]') as HTMLElement | null;
    const insertIndex = resolveNewTrackInsertIndex(event.clientY, scope);
    if (insertIndex === drag.lastHoverInsertIndex) return;

    drag.lastHoverInsertIndex = insertIndex;
    if (drag.liftedTrackId) {
      useTimelineStore.getState().reorderTrack(drag.liftedTrackId, insertIndex);
      return;
    }

    const trackId = moveClipToNewTrackAtIndex(clip.id, insertIndex);
    if (trackId) drag.liftedTrackId = trackId;
  };

  const selectClipOrOverlay = (target: TimelineClipType) => {
    if (target.trackKind === 'overlay' && target.sourceOverlayId) {
      useSelectionStore.getState().selectOverlay(target.sourceOverlayId);
      return;
    }
    useSelectionStore.getState().selectClip(target.id);
  };

  const updateOverlayFromClipPatch = (target: TimelineClipType, patch: Partial<TimelineClipType>) => {
    if (!target.sourceOverlayId) return;
    const overlayPatch = {
      ...(patch.trackId ? { trackId: patch.trackId } : {}),
      ...(patch.startFrame !== undefined ? { startFrame: patch.startFrame } : {}),
      ...(patch.durationFrames !== undefined ? { durationFrames: patch.durationFrames } : {}),
      ...(patch.enabled !== undefined ? { enabled: patch.enabled } : {}),
    };
    if (Object.keys(overlayPatch).length > 0) {
      useOverlayStore.getState().updateOverlay(target.sourceOverlayId, overlayPatch);
    }
  };

  const updateClipWithOverlay = (id: string, patch: Partial<TimelineClipType>) => {
    useTimelineStore.getState().updateClip(id, patch);
    if (clip.trackKind === 'overlay') updateOverlayFromClipPatch(clip, patch);
  };

  const updateFromPointer = (event: ReactPointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    if (!drag) return;

    tryMoveClipToNewTrack(event);

    const deltaFrame = xToFrame(event.clientX - drag.pointerX, drag.trackWidth, totalFrames);
    const anchors = getClipEdgeAnchors(useTimelineStore.getState().clips, clip.id);
    const disableSnap = event.metaKey || event.ctrlKey;

    if (drag.mode === 'move') {
      const rawStart = Math.max(1, drag.startFrame + deltaFrame);
      const snapped = disableSnap ? rawStart : snapFrame(rawStart, anchors, 3).frame;
      updateClipWithOverlay(clip.id, { startFrame: snapped });
      return;
    }

    if (drag.mode === 'trim-start') {
      const maxStart = drag.startFrame + drag.durationFrames - 1;
      const rawStart = Math.max(1, Math.min(maxStart, drag.startFrame + deltaFrame));
      const snapped = disableSnap ? rawStart : Math.min(maxStart, snapFrame(rawStart, anchors, 3).frame);
      const endFrame = drag.startFrame + drag.durationFrames;
      updateClipWithOverlay(clip.id, {
        startFrame: snapped,
        durationFrames: Math.max(1, endFrame - snapped),
        offsetFrame: (clip.offsetFrame ?? 0) + Math.max(0, snapped - drag.startFrame),
      });
      return;
    }

    const minEnd = drag.startFrame + 1;
    const rawEnd = Math.max(minEnd, drag.startFrame + drag.durationFrames + deltaFrame);
    const snapped = disableSnap ? rawEnd : Math.max(minEnd, snapFrame(rawEnd, anchors, 3).frame);
    updateClipWithOverlay(clip.id, { durationFrames: Math.max(1, snapped - drag.startFrame) });
  };

  const startDrag = (event: ReactPointerEvent<HTMLElement>, mode: 'move' | 'trim-start' | 'trim-end') => {
    const track = event.currentTarget.closest('[data-timeline-track-body="true"]') as HTMLElement | null;
    if (!track) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      mode,
      pointerX: event.clientX,
      pointerY: event.clientY,
      startFrame: clip.startFrame,
      durationFrames: clip.durationFrames,
      trackWidth: track.clientWidth || frameToX(totalFrames, 1000, totalFrames),
      trackId: clip.trackId,
      liftedTrackId: null,
      lastHoverInsertIndex: null,
    };
    selectClipOrOverlay(clip);
  };

  const duplicateClip = () => {
    const nextId = useTimelineStore.getState().duplicateClip(clip.id);
    if (!nextId) return;
    if (clip.trackKind === 'overlay' && clip.sourceOverlayId) {
      const nextOverlayId = useOverlayStore.getState().duplicateOverlay(clip.sourceOverlayId);
      if (nextOverlayId) {
        const nextClip = useTimelineStore.getState().clips.find((entry) => entry.id === nextId);
        useTimelineStore.getState().updateClip(nextId, { sourceOverlayId: nextOverlayId });
        useOverlayStore.getState().updateOverlay(nextOverlayId, {
          trackId: nextClip?.trackId ?? clip.trackId,
          startFrame: nextClip?.startFrame ?? clip.startFrame + clip.durationFrames,
          durationFrames: nextClip?.durationFrames ?? clip.durationFrames,
        });
        useSelectionStore.getState().selectOverlay(nextOverlayId);
        return;
      }
    }
    useSelectionStore.getState().selectClip(nextId);
  };

  const splitClip = () => {
    const frame = useTimelineStore.getState().currentFrame;
    const nextId = useTimelineStore.getState().splitClip(clip.id, frame);
    if (nextId) useSelectionStore.getState().selectClip(nextId);
  };

  const splitClipAtPointer = (event: React.MouseEvent<HTMLElement>) => {
    const track = event.currentTarget.closest('[data-timeline-track-body="true"]') as HTMLElement | null;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    const frame = Math.max(1, xToFrame(event.clientX - rect.left, rect.width, totalFrames));
    const nextId = useTimelineStore.getState().splitClip(clip.id, frame);
    if (!nextId) return;
    useSelectionStore.getState().selectClip(nextId);
    onSplitApplied?.();
  };

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>
        <button
          type="button"
          aria-label={`${clip.trackKind} clip ${clip.label}, frames ${clip.startFrame} to ${clip.startFrame + clip.durationFrames}`}
          className={cn(
            'absolute top-1 h-8 min-w-8 cursor-grab overflow-hidden rounded-clip border px-2 text-left text-xs font-medium shadow-sm',
            clip.trackKind === 'camera'
              ? 'border-[rgba(180,142,173,0.55)] bg-[rgba(180,142,173,0.28)] text-[var(--lab-text)]'
              : clip.trackKind === 'audio'
                ? 'border-[rgba(246,193,119,0.55)] bg-[rgba(246,193,119,0.22)] text-[var(--lab-text)]'
                : clip.trackKind === 'blendshape'
                  ? 'border-[rgba(255,180,210,0.55)] bg-[rgba(255,180,210,0.22)] text-[var(--lab-text)]'
                  : clip.trackKind === 'overlay'
                    ? 'border-[rgba(255,255,255,0.45)] bg-[rgba(255,255,255,0.18)] text-[var(--lab-text)]'
                    : 'border-[rgba(139,255,234,0.55)] bg-[rgba(139,255,234,0.18)] text-[var(--lab-text)]',
            !clip.enabled && 'opacity-45',
            selected && 'ring-2 ring-[var(--lab-cyan)]',
            splitToolActive && 'cursor-crosshair',
          )}
          style={{ left, width }}
          onClick={(event) => {
            if (splitToolActive) {
              splitClipAtPointer(event);
              return;
            }
            selectClipOrOverlay(clip);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') selectClipOrOverlay(clip);
          }}
          onPointerDown={(event) => {
            if (splitToolActive) {
              selectClipOrOverlay(clip);
              return;
            }
            startDrag(event, 'move');
          }}
          onPointerMove={updateFromPointer}
          onPointerUp={(event) => {
            dragRef.current = null;
            if (event.currentTarget.hasPointerCapture(event.pointerId)) {
              event.currentTarget.releasePointerCapture(event.pointerId);
            }
          }}
          title={`${clip.label} (${clip.startFrame}-${clip.startFrame + clip.durationFrames}) · ${t('drag_clip_to_new_track')}`}
        >
          <span
            className="absolute bottom-0 left-0 top-0 w-2 cursor-ew-resize bg-white/10"
            onPointerDown={(event) => {
              event.stopPropagation();
              startDrag(event, 'trim-start');
            }}
          />
          <span className="block truncate">{clip.label}</span>
          <span className="block truncate text-[10px] text-[var(--lab-text-mute)]">
            F{clip.startFrame} - F{clip.startFrame + clip.durationFrames}
          </span>
          <span
            className="absolute bottom-0 right-0 top-0 w-2 cursor-ew-resize bg-white/10"
            onPointerDown={(event) => {
              event.stopPropagation();
              startDrag(event, 'trim-end');
            }}
          />
        </button>
      </ContextMenuTrigger>
      <ContextMenuContent>
        <ContextMenuItem onClick={duplicateClip}>{t('duplicate')}</ContextMenuItem>
        <ContextMenuItem onClick={splitClip}>{t('scissor_tool')}</ContextMenuItem>
        <ContextMenuItem onClick={() => updateClipWithOverlay(clip.id, { enabled: !clip.enabled })}>
          {clip.enabled ? t('mute') : t('unmute')}
        </ContextMenuItem>
        <ContextMenuSeparator />
        <ContextMenuItem
          onClick={() => {
            useTimelineStore.getState().removeClip(clip.id);
            if (clip.trackKind === 'overlay' && clip.sourceOverlayId) {
              useOverlayStore.getState().removeOverlay(clip.sourceOverlayId);
            }
            useSelectionStore.getState().clear();
          }}
        >
          {t('delete')}
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
}
