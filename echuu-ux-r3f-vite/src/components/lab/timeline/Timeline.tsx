import { Fragment, useCallback, useMemo, useRef, useState } from 'react';
import { Playhead } from './Playhead';
import { TimelineRuler } from './TimelineRuler';
import { TimelineTrack } from './TimelineTrack';
import { TrackInsertSlot } from './TrackInsertSlot';
import { TRACK_REORDER_MIME } from './TrackHeader';
import { useTimelineShortcuts } from './useTimelineShortcuts';
import { useKeyframePlayback } from './useKeyframePlayback';
import { useTimelineScrollSync } from './useTimelineScrollSync';
import { useTimelineZoomWheel } from './useTimelineZoomWheel';
import { dropEventToFrame } from './dnd/frameMath';
import {
  addClipForPayload,
  createTrackAndClipFromPayload,
  isEchuuAssetDrag,
  readAssetPayload,
  sniffTrackKind,
} from './dnd/payloadDrop';
import {
  autoScrollTimelineOnDrag,
  getInsertMarkerOffsetTop,
  resolveNewTrackInsertIndex,
  resolveTrackInsertIndex,
} from './trackReorder';
import { getTimelineDuration } from '../domain/timelineUtils';
import { useTimelineStore } from '../store/useTimelineStore';
import { getTimelineContentWidthPx, TIMELINE_TRACK_LABEL_WIDTH } from './timelineLayout';
import { TIMELINE_RULER_HEIGHT_PX } from './rulerTicks';

const DROP_ZONE_LABELS = {
  avatar: '松开新建 Avatar 轨道',
  camera: '松开新建 Camera 轨道',
  audio: '松开新建 Audio 轨道',
} as const;

export function Timeline() {
  const tracks = useTimelineStore((state) => state.tracks);
  const clips = useTimelineStore((state) => state.clips);
  const zoom = useTimelineStore((state) => state.timelineZoom);
  const [pendingKind, setPendingKind] = useState<'avatar' | 'camera' | 'audio' | null>(null);
  const [reorderInsertIndex, setReorderInsertIndex] = useState<number | null>(null);
  const [assetInsertIndex, setAssetInsertIndex] = useState<number | null>(null);
  const labelsRef = useRef<HTMLDivElement>(null);
  const labelsContentRef = useRef<HTMLDivElement>(null);
  const lanesRef = useRef<HTMLDivElement>(null);
  const { fromLabels, fromLanes } = useTimelineScrollSync(labelsRef, lanesRef);
  const handleZoomWheel = useTimelineZoomWheel(lanesRef);
  useTimelineShortcuts();
  useKeyframePlayback();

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
      const tracks = useTimelineStore.getState().tracks;
      const kind = payload.kind === 'character' ? 'avatar' : payload.kind === 'camera-preset' ? 'camera' : payload.kind === 'audio' ? 'audio' : null;
      const target = kind ? tracks.find((track) => track.kind === kind) : undefined;
      if (target) {
        if (kind === 'avatar' && payload.kind === 'character') {
          useTimelineStore.getState().updateTrack(target.id, { characterId: payload.id, label: payload.id });
          return;
        }
        addClipForPayload(payload, target.id, kind, frame, target.characterId);
        return;
      }
    }
    createTrackAndClipFromPayload(payload, frame, insertIndex);
  }, [resolveTimelineScope, totalFrames]);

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
          {tracks.map((track, index) => (
            <Fragment key={track.id}>
              <TimelineTrack track={track} part="header" trackIndex={index} />
              <TrackInsertSlot
                insertIndex={index + 1}
                part="label"
                highlighted={activeInsertIndex === index + 1}
                highlightKind={highlightKind}
              />
            </Fragment>
          ))}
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
          title="拖素材默认插入新轨 · 按住 Shift 落到轨道中间可加到同轨 · 拖轨名调层级"
        >
          <div
            data-timeline-lane-content
            className="relative"
            style={{ width: contentWidthPx, minHeight: '100%' }}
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
              {tracks.map((track, index) => (
                <Fragment key={track.id}>
                  <TimelineTrack track={track} part="body" trackIndex={index} />
                  <TrackInsertSlot
                    insertIndex={index + 1}
                    part="lane"
                    highlighted={activeInsertIndex === index + 1}
                    highlightKind={highlightKind}
                  />
                </Fragment>
              ))}
            </div>
            <div
              data-timeline-empty-drop="true"
              onDragOver={handleTimelineDragOver}
              onDragEnter={refinePendingKind}
              onDragLeave={handleTimelineDragLeave}
              onDrop={handleTimelineDrop}
              className={`mx-2 mt-1.5 mb-2 flex h-9 items-center rounded-md border border-dashed px-2 transition-colors ${
                pendingKind
                  ? 'border-[var(--lab-cyan)] bg-[rgba(56,189,248,0.08)] text-[var(--lab-cyan)]'
                  : 'border-[var(--lab-border)] text-[var(--lab-text-mute)]'
              }`}
            >
              <span className="text-[10px]">
                {pendingKind ? DROP_ZONE_LABELS[pendingKind] : '拖入素材默认新建轨道 · Shift+拖入同轨'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
