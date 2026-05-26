import { useState } from 'react';
import { Camera, Eye, EyeOff, Lock, Music, Smile, Trash2, Type, Unlock, UserRound, Volume2, VolumeX } from 'lucide-react';
import type { TimelineTrack as TimelineTrackType, TimelineTrackKind } from '../domain/types';
import { useOverlayStore } from '../store/useOverlayStore';
import { useSelectionStore } from '../store/useSelectionStore';
import { useTimelineStore } from '../store/useTimelineStore';
import { useI18n } from '../../../hooks/use-i18n';

export const TRACK_REORDER_MIME = 'application/x-echuu-track-reorder';

const KIND_ICON: Record<TimelineTrackKind, typeof UserRound> = {
  avatar: UserRound,
  camera: Camera,
  audio: Music,
  blendshape: Smile,
  overlay: Type,
};

export function TrackHeader({ track }: { track: TimelineTrackType }) {
  const { t } = useI18n();
  const [dragging, setDragging] = useState(false);
  const KindIcon = KIND_ICON[track.kind];
  const locked = !!track.locked;
  const muted = !!track.muted;
  const enabled = !locked && !muted;

  const stopMouse = (event: React.MouseEvent) => event.stopPropagation();

  const removeTrack = (event: React.MouseEvent) => {
    event.stopPropagation();
    const store = useTimelineStore.getState();
    const removedClips = store.clips.filter((clip) => clip.trackId === track.id);
    store.removeTrack(track.id);
    for (const clip of removedClips) {
      if (clip.sourceOverlayId) {
        useOverlayStore.getState().removeOverlay(clip.sourceOverlayId);
      }
    }
    const selection = useSelectionStore.getState().selection;
    if (
      selection.kind === 'track' && selection.trackId === track.id
      || selection.kind === 'clip' && removedClips.some((clip) => clip.id === selection.clipId)
      || selection.kind === 'overlay' && removedClips.some((clip) => clip.sourceOverlayId === selection.overlayId)
    ) {
      useSelectionStore.getState().clear();
    }
  };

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
      className={`group relative flex h-full w-full cursor-grab items-center gap-1 border-r border-[var(--lab-border)] px-2 text-[11px] text-[var(--lab-text-mute)] transition-colors hover:bg-[var(--lab-panel)] active:cursor-grabbing ${
        dragging ? 'opacity-50' : ''
      }`}
    >
      <KindIcon size={12} className={enabled ? 'shrink-0 text-[var(--lab-text)]' : 'shrink-0 opacity-40'} aria-hidden />

      <span className="ml-1 min-w-0 flex-1 truncate text-left text-[10px] text-[var(--lab-text)]">
        {track.label}
      </span>

      <button
        type="button"
        title={locked ? t('unlock') : t('lock')}
        aria-label={`${locked ? t('unlock') : t('lock')} ${track.label} track`}
        aria-pressed={locked}
        draggable={false}
        onMouseDown={stopMouse}
        onClick={(event) => {
          event.stopPropagation();
          useTimelineStore.getState().updateTrack(track.id, { locked: !locked });
        }}
        className="lab-timeline-icon-button flex h-5 w-5 shrink-0 items-center justify-center rounded text-[var(--lab-text-mute)] hover:text-[var(--lab-cyan)]"
      >
        {locked ? <Lock size={13} className="text-[var(--lab-cyan)]" /> : <Unlock size={13} />}
      </button>

      <button
        type="button"
        title={muted ? (track.kind === 'audio' ? t('unmute') : t('show')) : (track.kind === 'audio' ? t('mute') : t('hide'))}
        aria-label={`${muted ? (track.kind === 'audio' ? t('unmute') : t('show')) : (track.kind === 'audio' ? t('mute') : t('hide'))} ${track.label} track`}
        aria-pressed={muted}
        draggable={false}
        onMouseDown={stopMouse}
        onClick={(event) => {
          event.stopPropagation();
          useTimelineStore.getState().updateTrack(track.id, { muted: !muted });
        }}
        className="lab-timeline-icon-button flex h-5 w-5 shrink-0 items-center justify-center rounded text-[var(--lab-text-mute)] hover:text-[var(--lab-cyan)]"
      >
        {track.kind === 'audio'
          ? (muted ? <VolumeX size={13} className="text-[var(--lab-cyan)]" /> : <Volume2 size={13} />)
          : (muted ? <EyeOff size={13} className="text-[var(--lab-cyan)]" /> : <Eye size={13} />)}
      </button>

      <button
        type="button"
        title={t('delete')}
        aria-label={`Delete ${track.label} track`}
        draggable={false}
        onMouseDown={stopMouse}
        onClick={removeTrack}
        className="lab-timeline-icon-button flex h-5 w-5 shrink-0 items-center justify-center rounded text-[var(--lab-text-mute)] opacity-0 hover:text-[var(--lab-red)] group-hover:opacity-100"
      >
        <Trash2 size={13} />
      </button>
    </div>
  );
}
