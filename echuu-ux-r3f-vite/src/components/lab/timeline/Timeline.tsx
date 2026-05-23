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
  ECHUU_ASSET_MIME,
  createTrackAndClipFromPayload,
  readAssetPayload,
  sniffTrackKind,
} from './dnd/payloadDrop';
import { getInsertMarkerOffsetTop, resolveTrackInsertIndex } from './trackReorder';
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

  const handleZoneDragOver: React.DragEventHandler<HTMLDivElement> = (event) => {
    if (!event.dataTransfer.types.includes(ECHUU_ASSET_MIME)) return;
    event.preventDefault();
    event.stopPropagation();
    event.dataTransfer.dropEffect = 'copy';
    const kind = sniffTrackKind(event.dataTransfer.types);
    if (kind && kind !== pendingKind) setPendingKind(kind);
  };

  const handleZoneDrop: React.DragEventHandler<HTMLDivElement> = (event) => {
    event.preventDefault();
    event.stopPropagation();
    setPendingKind(null);
    const payload = readAssetPayload(event.dataTransfer);
    if (!payload) return;
    const laneContent = lanesRef.current?.querySelector('[data-timeline-lane-content]') as HTMLElement | null;
    const rect = laneContent?.getBoundingClientRect();
    if (!rect) return;
    const frame = Math.max(1, dropEventToFrame(event.clientX, rect, totalFrames));
    createTrackAndClipFromPayload(payload, frame);
  };

  const refinePendingKind: React.DragEventHandler<HTMLDivElement> = (event) => {
    const kind = sniffTrackKind(event.dataTransfer.types);
    if (kind && kind !== pendingKind) setPendingKind(kind);
  };

  const handleTrackReorderDragOver = useCallback((event: React.DragEvent<HTMLDivElement>) => {
    if (!event.dataTransfer.types.includes(TRACK_REORDER_MIME)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    const scope = labelsContentRef.current ?? event.currentTarget;
    const index = resolveTrackInsertIndex(event.clientY, scope);
    if (index !== null) setReorderInsertIndex(index);
  }, []);

  const handleTrackReorderDrop = useCallback((event: React.DragEvent<HTMLDivElement>) => {
    if (!event.dataTransfer.types.includes(TRACK_REORDER_MIME)) return;
    const sourceId = event.dataTransfer.getData(TRACK_REORDER_MIME);
    event.preventDefault();
    event.stopPropagation();
    const scope = labelsContentRef.current ?? event.currentTarget;
    const index = resolveTrackInsertIndex(event.clientY, scope);
    setReorderInsertIndex(null);
    if (!sourceId || index === null) return;
    useTimelineStore.getState().reorderTrack(sourceId, index);
  }, []);

  const handleTrackReorderDragLeave = useCallback((event: React.DragEvent<HTMLDivElement>) => {
    const next = event.relatedTarget as Node | null;
    if (next && event.currentTarget.contains(next)) return;
    setReorderInsertIndex(null);
  }, []);

  const reorderMarkerTop =
    reorderInsertIndex !== null ? getInsertMarkerOffsetTop(reorderInsertIndex, labelsRef.current) : null;

  return (
    <div className="flex h-full min-h-0 flex-col bg-[var(--lab-panel-2)]">
      <div
        className="grid min-h-0 flex-1 overflow-hidden"
        style={{ gridTemplateColumns: `${TIMELINE_TRACK_LABEL_WIDTH}px minmax(0, 1fr)` }}
      >
        <div
          ref={labelsRef}
          onScroll={fromLabels}
          onDragOver={handleTrackReorderDragOver}
          onDragLeave={handleTrackReorderDragLeave}
          onDrop={handleTrackReorderDrop}
          className="relative overflow-y-auto overflow-x-hidden border-r border-[var(--lab-border)] bg-[var(--lab-panel)]"
        >
          <div
            className="sticky top-0 z-[1] shrink-0 border-b border-[var(--lab-border)] bg-[var(--lab-panel)]"
            style={{ height: TIMELINE_RULER_HEIGHT_PX }}
            aria-hidden
          />
          <div ref={labelsContentRef} className="relative">
          {reorderMarkerTop !== null ? (
            <div
              className="pointer-events-none absolute left-0 right-0 z-20 h-0.5 bg-[var(--lab-cyan)] shadow-[0_0_6px_var(--lab-cyan)]"
              style={{ top: reorderMarkerTop }}
              aria-hidden
            />
          ) : null}
          <TrackInsertSlot insertIndex={0} part="label" />
          {tracks.map((track, index) => (
            <Fragment key={track.id}>
              <TimelineTrack track={track} part="header" trackIndex={index} />
              <TrackInsertSlot insertIndex={index + 1} part="label" />
            </Fragment>
          ))}
          <div className="h-10 shrink-0" aria-hidden />
          </div>
        </div>

        <div
          ref={lanesRef}
          data-timeline-lane-scroll
          data-playhead-scope
          onScroll={fromLanes}
          onWheel={handleZoomWheel}
          onDragOver={handleTrackReorderDragOver}
          onDragLeave={handleTrackReorderDragLeave}
          onDrop={handleTrackReorderDrop}
          className="relative min-h-0 overflow-auto"
          title="滚轮缩放时间线 · Shift+滚轮横向滚动 · 拖轨名上下调层级 · 拖片段上下换轨"
        >
          <div
            data-timeline-lane-content
            className="relative"
            style={{ width: contentWidthPx, minHeight: '100%' }}
          >
            <Playhead />
            <TimelineRuler />
            <div data-timeline-tracks-body="true">
              <TrackInsertSlot insertIndex={0} part="lane" />
              {tracks.map((track, index) => (
                <Fragment key={track.id}>
                  <TimelineTrack track={track} part="body" trackIndex={index} />
                  <TrackInsertSlot insertIndex={index + 1} part="lane" />
                </Fragment>
              ))}
            </div>
            <div
              data-timeline-empty-drop="true"
              onDragOver={handleZoneDragOver}
              onDragEnter={refinePendingKind}
              onDragLeave={() => setPendingKind(null)}
              onDrop={handleZoneDrop}
              className={`mx-2 mt-1.5 mb-2 flex h-9 items-center rounded-md border border-dashed px-2 transition-colors ${
                pendingKind
                  ? 'border-[var(--lab-cyan)] bg-[rgba(56,189,248,0.08)] text-[var(--lab-cyan)]'
                  : 'border-[var(--lab-border)] text-[var(--lab-text-mute)]'
              }`}
            >
              <span className="text-[10px]">
                {pendingKind ? DROP_ZONE_LABELS[pendingKind] : '拖入新建轨道'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
