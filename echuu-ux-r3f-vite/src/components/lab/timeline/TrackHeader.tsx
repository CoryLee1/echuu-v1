import { useState } from 'react';
import { Camera, Eye, EyeOff, Lock, MoreHorizontal, Music, Unlock, UserRound, Volume2, VolumeX } from 'lucide-react';
import type { TimelineTrack as TimelineTrackType, TimelineTrackKind } from '../domain/types';
import { useSelectionStore } from '../store/useSelectionStore';
import { useTimelineStore } from '../store/useTimelineStore';

export const TRACK_REORDER_MIME = 'application/x-echuu-track-reorder';

const KIND_ICON: Record<TimelineTrackKind, typeof UserRound> = {
  avatar: UserRound,
  camera: Camera,
  audio: Music,
};

export function TrackHeader({ track }: { track: TimelineTrackType }) {
  const [dragging, setDragging] = useState(false);
  const KindIcon = KIND_ICON[track.kind];
  const locked = !!track.locked;
  const muted = !!track.muted;
  const enabled = !locked && !muted;

  const stopMouse = (event: React.MouseEvent) => event.stopPropagation();

  return (
    <div
      role="button"
      tabIndex={0}
      draggable
      onDragStart={(event) => {
        event.dataTransfer.setData(TRACK_REORDER_MIME, track.id);
        event.dataTransfer.effectAllowed = 'move';
        setDragging(true);
      }}
      onDragEnd={() => setDragging(false)}
      onClick={() => useSelectionStore.getState().selectTrack(track.id)}
      title={`${track.kind} · ${track.label}`}
      aria-label={`${track.kind} · ${track.label}`}
      className={`group relative flex h-full w-[120px] cursor-grab items-center gap-1 border-r border-[var(--lab-border)] pl-2 pr-1 text-[11px] text-[var(--lab-text-mute)] transition-colors hover:bg-[var(--lab-panel)] active:cursor-grabbing ${
        dragging ? 'opacity-50' : ''
      }`}
    >
      <KindIcon size={12} className={enabled ? 'shrink-0 text-[var(--lab-text)]' : 'shrink-0 opacity-40'} aria-hidden />

      <button
        type="button"
        title={locked ? '解锁' : '锁定'}
        aria-pressed={locked}
        draggable={false}
        onMouseDown={stopMouse}
        onClick={(event) => {
          event.stopPropagation();
          useTimelineStore.getState().updateTrack(track.id, { locked: !locked });
        }}
        className="flex h-4 w-4 shrink-0 items-center justify-center rounded hover:text-[var(--lab-cyan)]"
      >
        {locked ? <Lock size={10} /> : <Unlock size={10} className="opacity-50" />}
      </button>

      <button
        type="button"
        title={muted ? (track.kind === 'audio' ? '取消静音' : '显示') : (track.kind === 'audio' ? '静音' : '隐藏')}
        aria-pressed={muted}
        draggable={false}
        onMouseDown={stopMouse}
        onClick={(event) => {
          event.stopPropagation();
          useTimelineStore.getState().updateTrack(track.id, { muted: !muted });
        }}
        className="flex h-4 w-4 shrink-0 items-center justify-center rounded hover:text-[var(--lab-cyan)]"
      >
        {track.kind === 'audio'
          ? (muted ? <VolumeX size={10} /> : <Volume2 size={10} className="opacity-50" />)
          : (muted ? <EyeOff size={10} /> : <Eye size={10} className="opacity-50" />)}
      </button>

      <span className="ml-1 min-w-0 flex-1 truncate text-left text-[10px] text-[var(--lab-text)]">
        {track.label}
      </span>

      <button
        type="button"
        title="更多"
        draggable={false}
        onMouseDown={stopMouse}
        onClick={(event) => event.stopPropagation()}
        className="flex h-4 w-4 shrink-0 items-center justify-center rounded opacity-0 hover:text-[var(--lab-cyan)] group-hover:opacity-60"
      >
        <MoreHorizontal size={10} />
      </button>
    </div>
  );
}
