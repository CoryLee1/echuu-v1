import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronRight, Trash2, UserRound } from 'lucide-react';
import { Playhead } from './Playhead';
import { TimelineRuler } from './TimelineRuler';
import { TimelineTrack } from './TimelineTrack';
import { TrackInsertSlot } from './TrackInsertSlot';
import { TRACK_REORDER_MIME } from './TrackHeader';
import { useTimelineShortcuts } from './useTimelineShortcuts';
import { useKeyframePlayback } from './useKeyframePlayback';
import { useHistoryShortcuts } from '../store/useHistoryStore';
import { useTimelineScrollSync } from './useTimelineScrollSync';
import { useTimelineZoomWheel } from './useTimelineZoomWheel';
import { dropEventToFrame } from './dnd/frameMath';
import {
  addClipForPayload,
  createTrackAndClipFromPayload,
  isEchuuAssetDrag,
  readAssetPayload,
  sniffTrackKind,
  targetTrackKindFor,
} from './dnd/payloadDrop';
import {
  autoScrollTimelineOnDrag,
  getInsertMarkerOffsetTop,
  resolveNewTrackInsertIndex,
  resolveTrackInsertIndex,
} from './trackReorder';
import { getTimelineDuration } from '../domain/timelineUtils';
import { useTimelineStore } from '../store/useTimelineStore';
import { useSceneLayerStore } from '../store/useSceneLayerStore';
import { getTimelineContentWidthPx, TIMELINE_TRACK_LABEL_WIDTH } from './timelineLayout';
import { TIMELINE_RULER_HEIGHT_PX } from './rulerTicks';
import { useI18n } from '../../../hooks/use-i18n';

const DROP_ZONE_LABELS = {
  avatar: 'timeline_new_avatar_track',
  camera: 'timeline_new_camera_track',
  audio: 'timeline_new_audio_track',
  blendshape: 'timeline_new_blendshape_track',
  overlay: 'timeline_new_overlay_track',
} as const;

type TimelineProps = {
  splitToolActive?: boolean;
  onSplitApplied?: () => void;
};

export function Timeline({ splitToolActive = false, onSplitApplied }: TimelineProps = {}) {
  const { t } = useI18n();
  const actors = useTimelineStore((state) => state.actors);
  const tracks = useTimelineStore((state) => state.tracks);
  const clips = useTimelineStore((state) => state.clips);
  const zoom = useTimelineStore((state) => state.timelineZoom);
  const [pendingKind, setPendingKind] = useState<'avatar' | 'camera' | 'audio' | 'blendshape' | 'overlay' | null>(null);
  const [dropNotice, setDropNotice] = useState<string | null>(null);
  const [reorderInsertIndex, setReorderInsertIndex] = useState<number | null>(null);
  const [assetInsertIndex, setAssetInsertIndex] = useState<number | null>(null);
  const labelsRef = useRef<HTMLDivElement>(null);
  const labelsContentRef = useRef<HTMLDivElement>(null);
  const lanesRef = useRef<HTMLDivElement>(null);
  const { fromLabels, fromLanes } = useTimelineScrollSync(labelsRef, lanesRef);
  const handleZoomWheel = useTimelineZoomWheel(lanesRef);
  useTimelineShortcuts();
  useKeyframePlayback();
  useHistoryShortcuts();

  const showDropNotice = useCallback((message: string) => {
    setDropNotice(message);
  }, []);

  useEffect(() => {
    if (!dropNotice) return undefined;
    const timeout = window.setTimeout(() => setDropNotice(null), 1600);
    return () => window.clearTimeout(timeout);
  }, [dropNotice]);

  const totalFrames = getTimelineDuration(clips, 120);
  const contentWidthPx = useMemo(
    () => getTimelineContentWidthPx(totalFrames, zoom),
    [totalFrames, zoom],
  );

  const resolveTimelineScope = useCallback((event: React.DragEvent<HTMLDivElement>) => {
    if (event.currentTarget === lanesRef.current) {
      const body = lanesRef.current?.querySelector('[data-timeline-tracks-body="true"]') as HTMLElement | null;
      return body ?? labelsContentRef.current;
    }
    return labelsContentRef.current;
  }, []);

  const handleAssetDragOver = useCallback((event: React.DragEvent<HTMLDivElement>) => {
    if (!isEchuuAssetDrag(event.dataTransfer.types)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
    const scope = resolveTimelineScope(event);
    autoScrollTimelineOnDrag(event.clientY, labelsRef.current, lanesRef.current);
    const index = resolveNewTrackInsertIndex(event.clientY, scope);
    setAssetInsertIndex(index);
    const kind = sniffTrackKind(event.dataTransfer.types);
    if (kind && kind !== pendingKind) setPendingKind(kind);
  }, [pendingKind, resolveTimelineScope]);

  const handleAssetDrop = useCallback((event: React.DragEvent<HTMLDivElement>) => {
    if (!isEchuuAssetDrag(event.dataTransfer.types)) return;
    event.preventDefault();
    event.stopPropagation();
    const payload = readAssetPayload(event.dataTransfer);
    setPendingKind(null);
    setAssetInsertIndex(null);
    if (!payload) return;
    const laneContent = lanesRef.current?.querySelector('[data-timeline-lane-content]') as HTMLElement | null;
    const rect = laneContent?.getBoundingClientRect();
    if (!rect) return;
    const frame = Math.max(1, dropEventToFrame(event.clientX, rect, totalFrames));
    const scope = resolveTimelineScope(event);
    const insertIndex = resolveNewTrackInsertIndex(event.clientY, scope);
    const addToSameTrack = event.shiftKey;
    if (addToSameTrack) {
      const kind = targetTrackKindFor(payload);
      if (kind) {
        const tracks = useTimelineStore.getState().tracks;
        const target = tracks.find((track) => track.kind === kind);
        if (target) {
          if (kind === 'avatar' && payload.kind === 'character') {
            useTimelineStore.getState().updateTrack(target.id, { characterId: payload.id, label: payload.id });
            return;
          }
          const clipId = addClipForPayload(payload, target.id, kind, frame, target.characterId);
          if (clipId) showDropNotice(`Added to ${target.label}`);
          return;
        }
      }
    }
    const result = createTrackAndClipFromPayload(payload, frame, insertIndex);
    if (result?.clipId) showDropNotice('Created new track');
  }, [resolveTimelineScope, showDropNotice, totalFrames]);

  const handleZoneDragOver: React.DragEventHandler<HTMLDivElement> = (event) => {
    handleAssetDragOver(event);
  };

  const handleZoneDrop: React.DragEventHandler<HTMLDivElement> = (event) => {
    handleAssetDrop(event);
  };

  const refinePendingKind: React.DragEventHandler<HTMLDivElement> = (event) => {
    const kind = sniffTrackKind(event.dataTransfer.types);
    if (kind && kind !== pendingKind) setPendingKind(kind);
  };

  const handleTimelineDragOver = useCallback((event: React.DragEvent<HTMLDivElement>) => {
    if (event.dataTransfer.types.includes(TRACK_REORDER_MIME)) {
      event.preventDefault();
      event.stopPropagation();
      event.dataTransfer.dropEffect = 'move';
      const sourceId = event.dataTransfer.getData(TRACK_REORDER_MIME);
      const scope = resolveTimelineScope(event);
      autoScrollTimelineOnDrag(event.clientY, labelsRef.current, lanesRef.current);
      const index = resolveTrackInsertIndex(event.clientY, scope, sourceId || undefined);
      if (index !== null) setReorderInsertIndex(index);
      return;
    }
    handleAssetDragOver(event);
  }, [handleAssetDragOver, resolveTimelineScope]);

  const handleTimelineDrop = useCallback((event: React.DragEvent<HTMLDivElement>) => {
    if (
      event.currentTarget.hasAttribute('data-timeline-tracks-body') &&
      (event.target as HTMLElement | null)?.closest('[data-timeline-track-body="true"]')
    ) {
      return;
    }
    if (event.dataTransfer.types.includes(TRACK_REORDER_MIME)) {
      const sourceId = event.dataTransfer.getData(TRACK_REORDER_MIME);
      event.preventDefault();
      event.stopPropagation();
      const scope = resolveTimelineScope(event);
      const index = resolveTrackInsertIndex(event.clientY, scope, sourceId || undefined);
      setReorderInsertIndex(null);
      setAssetInsertIndex(null);
      if (!sourceId || index === null) return;
      useTimelineStore.getState().reorderTrack(sourceId, index);
      return;
    }
    handleAssetDrop(event);
  }, [handleAssetDrop, resolveTimelineScope]);

  const handleTimelineDragLeave = useCallback((event: React.DragEvent<HTMLDivElement>) => {
    const next = event.relatedTarget as Node | null;
    if (next && event.currentTarget.contains(next)) return;
    setReorderInsertIndex(null);
    setAssetInsertIndex(null);
    setPendingKind(null);
  }, []);

  const activeInsertIndex = reorderInsertIndex ?? assetInsertIndex;
  const insertMarkerTop =
    activeInsertIndex !== null
      ? getInsertMarkerOffsetTop(activeInsertIndex, labelsContentRef.current, labelsRef.current)
      : null;
  const highlightKind = reorderInsertIndex !== null ? 'reorder' as const : pendingKind;
  const actorsById = useMemo(() => new Map(actors.map((actor) => [actor.id, actor])), [actors]);

  const renderActorHeader = (actorId: string, part: 'label' | 'lane') => {
    const actor = actorsById.get(actorId);
    if (!actor) return null;
    if (part === 'lane') {
      return (
        <div
          key={`actor-lane-${actorId}`}
          className="h-7 shrink-0 border-b border-[var(--lab-border)] bg-[rgba(255,255,255,0.035)]"
          data-timeline-actor-lane="true"
          data-timeline-actor-id={actorId}
        />
      );
    }
    return (
      <div
        key={`actor-label-${actorId}`}
        className="group flex h-7 shrink-0 items-center gap-1 border-b border-[var(--lab-border)] bg-[rgba(255,255,255,0.06)] px-2 font-futura text-[10px] font-bold text-[var(--lab-text)]"
        data-timeline-actor-header="true"
        data-timeline-actor-id={actorId}
        title={`Actor · ${actor.name}`}
      >
        <button
          type="button"
          className="lab-timeline-icon-button flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[var(--lab-text-mute)] hover:text-[var(--lab-cyan)]"
          title={actor.collapsed ? 'Expand actor' : 'Collapse actor'}
          onClick={() => useTimelineStore.getState().toggleActorCollapsed(actorId)}
        >
          {actor.collapsed ? <ChevronRight size={13} /> : <ChevronDown size={13} />}
        </button>
        <UserRound size={12} className="shrink-0 text-[var(--lab-cyan)]" />
        <span className="min-w-0 flex-1 truncate">{actor.name}</span>
        <button
          type="button"
          className="lab-timeline-icon-button lab-timeline-icon-button--danger flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[var(--lab-text-mute)] hover:text-[var(--lab-red)]"
          title="Delete actor"
          aria-label={`Delete ${actor.name} actor`}
          onClick={() => {
            const trackIds = new Set(useTimelineStore.getState().tracks
              .filter((track) => track.actorId === actorId)
              .map((track) => track.id));
            for (const layer of useSceneLayerStore.getState().layers) {
              if (layer.trackId && trackIds.has(layer.trackId)) {
                useSceneLayerStore.getState().removeLayer(layer.id);
              }
            }
            useTimelineStore.getState().removeActor(actorId);
          }}
        >
          <Trash2 size={13} />
        </button>
      </div>
    );
  };

  const renderTrackRows = (part: 'label' | 'lane') => {
    const seenActors = new Set<string>();
    return tracks.flatMap((track, index) => {
      const actor = track.actorId ? actorsById.get(track.actorId) : null;
      const rows = [];
      if (track.actorId && actor && !seenActors.has(track.actorId)) {
        seenActors.add(track.actorId);
        rows.push(renderActorHeader(track.actorId, part));
      }
      if (actor?.collapsed) return rows;
      rows.push(
        <Fragment key={`${part}-track-${track.id}`}>
          <TimelineTrack
            track={track}
            part={part === 'label' ? 'header' : 'body'}
            trackIndex={index}
            splitToolActive={splitToolActive}
            onSplitApplied={onSplitApplied}
          />
          <TrackInsertSlot
            insertIndex={index + 1}
            part={part}
            highlighted={activeInsertIndex === index + 1}
            highlightKind={highlightKind}
          />
        </Fragment>,
      );
      return rows;
    });
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-[var(--lab-panel-2)]">
      <div
        className="grid min-h-0 flex-1 overflow-hidden"
        style={{ gridTemplateColumns: `${TIMELINE_TRACK_LABEL_WIDTH}px minmax(0, 1fr)` }}
      >
        <div
          ref={labelsRef}
          onScroll={fromLabels}
          onDragOver={handleTimelineDragOver}
          onDragLeave={handleTimelineDragLeave}
          onDrop={handleTimelineDrop}
          className="relative overflow-y-auto overflow-x-hidden border-r border-[var(--lab-border)] bg-[var(--lab-panel)]"
        >
          <div
            className="sticky top-0 z-[1] shrink-0 border-b border-[var(--lab-border)] bg-[var(--lab-panel)]"
            style={{ height: TIMELINE_RULER_HEIGHT_PX }}
            aria-hidden
          />
          <div ref={labelsContentRef} className="relative">
          {insertMarkerTop !== null ? (
            <div
              className="pointer-events-none absolute left-0 right-0 z-20 h-0.5 bg-[var(--lab-cyan)] shadow-[0_0_6px_var(--lab-cyan)]"
              style={{ top: insertMarkerTop }}
              aria-hidden
            />
          ) : null}
          <TrackInsertSlot
            insertIndex={0}
            part="label"
            highlighted={activeInsertIndex === 0}
            highlightKind={highlightKind}
          />
          {renderTrackRows('label')}
          <div className="h-2 shrink-0" aria-hidden />
          </div>
        </div>

        <div
          ref={lanesRef}
          data-timeline-lane-scroll
          data-playhead-scope
          onScroll={fromLanes}
          onWheel={handleZoomWheel}
          onDragOver={handleTimelineDragOver}
          onDragLeave={handleTimelineDragLeave}
          onDrop={handleTimelineDrop}
          className="relative min-h-0 overflow-auto"
          title={t('timeline_drag_title')}
        >
          <div
            data-timeline-lane-content
            className="relative"
            style={{ width: contentWidthPx, minWidth: '100%', minHeight: '100%' }}
          >
            <Playhead />
            <TimelineRuler />
            <div
              data-timeline-tracks-body="true"
              onDragOverCapture={handleTimelineDragOver}
              onDropCapture={handleTimelineDrop}
            >
              <TrackInsertSlot
                insertIndex={0}
                part="lane"
                highlighted={activeInsertIndex === 0}
                highlightKind={highlightKind}
              />
              {renderTrackRows('lane')}
            </div>
            <div
              data-timeline-empty-drop="true"
              onDragOver={handleTimelineDragOver}
              onDragEnter={refinePendingKind}
              onDragLeave={handleTimelineDragLeave}
              onDrop={handleTimelineDrop}
              className={`mx-2 mt-1.5 mb-2 flex h-12 items-center rounded-md border border-dashed px-3 transition-colors ${
                pendingKind
                  ? 'border-[var(--lab-cyan)] bg-[rgba(56,189,248,0.12)] text-[var(--lab-cyan)] shadow-[inset_0_0_0_1px_rgba(56,189,248,0.12)]'
                  : 'border-[var(--lab-border)] text-[var(--lab-text-mute)]'
              }`}
            >
              <span className="text-[10px]">
                {pendingKind ? t(DROP_ZONE_LABELS[pendingKind]) : t('timeline_drop_default')}
              </span>
            </div>
            {dropNotice ? (
              <div
                className="pointer-events-none sticky bottom-2 z-30 mx-auto w-fit rounded-md border border-[rgba(36,139,108,0.22)] bg-[rgba(245,250,249,0.88)] px-3 py-1.5 text-[10px] font-bold text-[var(--lab-cyan)] shadow-[0_12px_28px_rgba(18,36,33,0.12)] backdrop-blur"
                role="status"
                aria-live="polite"
              >
                {dropNotice}
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
