import { useState } from 'react';
import { dropEventToFrame } from './dnd/frameMath';
import {
  addClipForPayload,
  createTrackAndClipFromPayload,
  isEchuuAssetDrag,
  readAssetPayload,
  targetTrackKindFor,
} from './dnd/payloadDrop';
import { TRACK_REORDER_MIME, TrackHeader } from './TrackHeader';
import { TimelineClip } from './TimelineClip';
import { resolveInsertIndexFromTrackRow } from './trackReorder';
import type { TimelineTrack as TimelineTrackType } from '../domain/types';
import { getTimelineDuration } from '../domain/timelineUtils';
import { useTimelineStore } from '../store/useTimelineStore';

const trackHeights: Record<TimelineTrackType['kind'], string> = {
  avatar: 'h-11',
  camera: 'h-9',
  audio: 'h-9',
  blendshape: 'h-8',
  overlay: 'h-9',
};

type TimelineTrackProps = {
  track: TimelineTrackType;
  part?: 'row' | 'header' | 'body';
  trackIndex?: number;
  splitToolActive?: boolean;
  onSplitApplied?: () => void;
};

export function TimelineTrack({
  track,
  part = 'row',
  trackIndex = 0,
  splitToolActive = false,
  onSplitApplied,
}: TimelineTrackProps) {
  const tracks = useTimelineStore((state) => state.tracks);
  const clips = useTimelineStore((state) => state.clips);
  const [isDragHover, setIsDragHover] = useState(false);
  const [reorderEdge, setReorderEdge] = useState<'top' | 'bottom' | null>(null);
  const [newTrackEdge, setNewTrackEdge] = useState<'top' | 'bottom' | null>(null);
  const totalFrames = getTimelineDuration(clips, 120);
  const trackClips = clips.filter((clip) => clip.trackId === track.id);
  const heightClass = trackHeights[track.kind] ?? 'h-11';
  const resolvedIndex = trackIndex >= 0 ? trackIndex : tracks.findIndex((entry) => entry.id === track.id);

  const handleDrop: React.DragEventHandler<HTMLDivElement> = (event) => {
    if (!isEchuuAssetDrag(event.dataTransfer.types)) {
      return;
    }
    setIsDragHover(false);
    setNewTrackEdge(null);
    const payload = readAssetPayload(event.dataTransfer);
    if (!payload) return;
    event.preventDefault();
    event.stopPropagation();

    const rect = event.currentTarget.getBoundingClientRect();
    const frame = Math.max(1, dropEventToFrame(event.clientX, rect, totalFrames));

    if (track.kind === 'avatar' && payload.kind === 'character') {
      useTimelineStore.getState().updateTrack(track.id, {
        characterId: payload.id,
        label: payload.id,
      });
      return;
    }

    if (targetTrackKindFor(payload) === track.kind) {
      addClipForPayload(payload, track.id, track.kind, frame, track.characterId);
      return;
    }

    createTrackAndClipFromPayload(payload, frame, resolvedIndex + 1);
  };

  const handleDragOver: React.DragEventHandler<HTMLDivElement> = (event) => {
    if (!isEchuuAssetDrag(event.dataTransfer.types)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
    const rect = event.currentTarget.getBoundingClientRect();
    const relative = (event.clientY - rect.top) / Math.max(rect.height, 1);
    const edge = relative < 0.5 ? 'top' : 'bottom';
    if (newTrackEdge !== edge) setNewTrackEdge(edge);
    const mergeHover = event.shiftKey && relative > 0.2 && relative < 0.8;
    if (isDragHover !== mergeHover) setIsDragHover(mergeHover);
  };

  const resolveSourceTrackIndex = (sourceId: string) => {
    const index = tracks.findIndex((entry) => entry.id === sourceId);
    return index >= 0 ? index : undefined;
  };

  const handleRowDragOver: React.DragEventHandler<HTMLDivElement> = (event) => {
    if (!event.dataTransfer.types.includes(TRACK_REORDER_MIME)) return;
    event.preventDefault();
    event.stopPropagation();
    event.dataTransfer.dropEffect = 'move';
    const sourceId = event.dataTransfer.getData(TRACK_REORDER_MIME);
    const rect = event.currentTarget.getBoundingClientRect();
    const insertIndex = resolveInsertIndexFromTrackRow(
      event.clientY,
      resolvedIndex,
      rect,
      sourceId ? resolveSourceTrackIndex(sourceId) : undefined,
    );
    const edge = insertIndex <= resolvedIndex ? 'top' : 'bottom';
    if (edge !== reorderEdge) setReorderEdge(edge);
  };

  const handleRowDrop: React.DragEventHandler<HTMLDivElement> = (event) => {
    const sourceId = event.dataTransfer.getData(TRACK_REORDER_MIME);
    if (!sourceId) {
      setReorderEdge(null);
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    const rect = event.currentTarget.getBoundingClientRect();
    const insertIndex = resolveInsertIndexFromTrackRow(
      event.clientY,
      resolvedIndex,
      rect,
      resolveSourceTrackIndex(sourceId),
    );
    setReorderEdge(null);
    if (sourceId === track.id) return;
    useTimelineStore.getState().reorderTrack(sourceId, insertIndex);
  };

  if (part === 'header') {
    return (
      <div
        data-timeline-track-header="true"
        data-timeline-track-id={track.id}
        data-timeline-track-index={resolvedIndex}
        className={`relative ${heightClass} shrink-0 border-b border-[var(--lab-border)]`}
        onDragOver={handleRowDragOver}
        onDragLeave={() => setReorderEdge(null)}
        onDrop={handleRowDrop}
      >
        {reorderEdge ? (
          <div
            className={`pointer-events-none absolute inset-x-0 z-10 h-0.5 bg-[var(--lab-cyan)] ${
              reorderEdge === 'top' ? 'top-0' : 'bottom-0'
            }`}
          />
        ) : null}
        <TrackHeader track={track} />
      </div>
    );
  }

  if (part === 'body') {
    return (
      <div
        data-timeline-track-body="true"
        data-timeline-track-id={track.id}
        data-timeline-track-index={resolvedIndex}
        className={`relative ${heightClass} shrink-0 border-b border-[var(--lab-border)] transition-colors ${
          isDragHover
            ? 'bg-[rgba(56,189,248,0.10)] outline outline-1 outline-[var(--lab-cyan)]'
            : 'bg-[rgba(255,255,255,0.015)]'
        }`}
        onDragOver={(event) => {
          if (event.dataTransfer.types.includes(TRACK_REORDER_MIME)) {
            handleRowDragOver(event);
            return;
          }
          handleDragOver(event);
        }}
        onDragLeave={() => {
          setIsDragHover(false);
          setReorderEdge(null);
          setNewTrackEdge(null);
        }}
        onDrop={(event) => {
          if (event.dataTransfer.types.includes(TRACK_REORDER_MIME)) {
            handleRowDrop(event);
            return;
          }
          handleDrop(event);
        }}
      >
        {reorderEdge || newTrackEdge ? (
          <div
            className={`pointer-events-none absolute inset-x-0 z-10 h-0.5 bg-[var(--lab-cyan)] ${
              reorderEdge === 'top' || newTrackEdge === 'top' ? 'top-0' : 'bottom-0'
            }`}
          />
        ) : null}
        {newTrackEdge ? (
          <div
            className={`pointer-events-none absolute inset-x-1 z-[9] rounded border border-dashed border-[var(--lab-cyan)] bg-[rgba(56,189,248,0.08)] ${
              newTrackEdge === 'top' ? 'top-0 h-[32%]' : 'bottom-0 h-[32%]'
            }`}
          />
        ) : null}
        {trackClips.map((clip) => (
          <TimelineClip
            key={clip.id}
            clip={clip}
            splitToolActive={splitToolActive}
            onSplitApplied={onSplitApplied}
          />
        ))}
      </div>
    );
  }

  return (
    <div
      className={`relative grid ${heightClass} grid-cols-[160px_minmax(0,1fr)] border-b border-[var(--lab-border)]`}
      onDragOver={handleRowDragOver}
      onDragLeave={() => setReorderEdge(null)}
      onDrop={handleRowDrop}
    >
      {reorderEdge ? (
        <div
          className={`pointer-events-none absolute inset-x-0 z-10 h-0.5 bg-[var(--lab-cyan)] ${
            reorderEdge === 'top' ? 'top-0' : 'bottom-0'
          }`}
        />
      ) : null}
      <TrackHeader track={track} />
      <div
        data-timeline-track-body="true"
        data-timeline-track-id={track.id}
        data-timeline-track-index={resolvedIndex}
        className={`relative min-w-0 transition-colors ${
          isDragHover
            ? 'bg-[rgba(56,189,248,0.10)] outline outline-1 outline-[var(--lab-cyan)]'
            : 'bg-[rgba(255,255,255,0.015)]'
        }`}
        onDragOver={handleDragOver}
        onDragLeave={() => setIsDragHover(false)}
        onDrop={handleDrop}
      >
        {trackClips.map((clip) => (
          <TimelineClip
            key={clip.id}
            clip={clip}
            splitToolActive={splitToolActive}
            onSplitApplied={onSplitApplied}
          />
        ))}
      </div>
    </div>
  );
}
