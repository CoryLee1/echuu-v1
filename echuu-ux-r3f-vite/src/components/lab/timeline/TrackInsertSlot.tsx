import { useState } from 'react';
import {
  createTrackAndClipFromPayload,
  isEchuuAssetDrag,
  readAssetPayload,
  sniffTrackKind,
  type DropTrackKind,
} from './dnd/payloadDrop';
import { TRACK_REORDER_MIME } from './TrackHeader';
import { dropEventToFrame } from './dnd/frameMath';
import { getTimelineDuration } from '../domain/timelineUtils';
import { useTimelineStore } from '../store/useTimelineStore';
import { useI18n } from '../../../hooks/use-i18n';

type Props = {
  insertIndex: number;
  part?: 'row' | 'label' | 'lane';
  highlighted?: boolean;
  highlightKind?: DropTrackKind | 'reorder' | null;
};

const LABELS: Record<DropTrackKind, string> = {
  avatar: 'timeline_insert_avatar_track',
  camera: 'timeline_insert_camera_track',
  audio: 'timeline_insert_audio_track',
  blendshape: 'timeline_insert_blendshape_track',
  overlay: 'timeline_insert_overlay_track',
};

type ActiveMode = { kind: DropTrackKind } | { kind: 'reorder' } | null;

export function TrackInsertSlot({
  insertIndex,
  part = 'row',
  highlighted = false,
  highlightKind = null,
}: Props) {
  const [active, setActive] = useState<ActiveMode>(null);
  const { t } = useI18n();
  const clips = useTimelineStore((state) => state.clips);
  const totalFrames = getTimelineDuration(clips, 120);

  const resolveLaneRect = (event: React.DragEvent<HTMLElement>) => {
    const laneContent = (event.currentTarget.closest('[data-timeline-lane-scroll]') as HTMLElement | null)
      ?.querySelector('[data-timeline-lane-content]') as HTMLElement | null;
    return laneContent?.getBoundingClientRect() ?? event.currentTarget.getBoundingClientRect();
  };

  const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    const types = event.dataTransfer.types;
    if (types.includes(TRACK_REORDER_MIME)) {
      event.preventDefault();
      event.stopPropagation();
      event.dataTransfer.dropEffect = 'move';
      if (active?.kind !== 'reorder') setActive({ kind: 'reorder' });
      return;
    }
    if (isEchuuAssetDrag(types)) {
      event.preventDefault();
      event.stopPropagation();
      event.dataTransfer.dropEffect = 'copy';
      const kind = sniffTrackKind(types);
      if (kind && active?.kind !== kind) setActive({ kind });
    }
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    const types = event.dataTransfer.types;
    if (types.includes(TRACK_REORDER_MIME)) {
      const sourceId = event.dataTransfer.getData(TRACK_REORDER_MIME);
      setActive(null);
      if (!sourceId) return;
      event.preventDefault();
      event.stopPropagation();
      useTimelineStore.getState().reorderTrack(sourceId, insertIndex);
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    setActive(null);
    const payload = readAssetPayload(event.dataTransfer);
    if (!payload) return;
    const frame = Math.max(1, dropEventToFrame(event.clientX, resolveLaneRect(event), totalFrames));
    createTrackAndClipFromPayload(payload, frame, insertIndex);
  };

  const showBand = highlighted || active !== null;
  const mode = highlighted && highlightKind ? highlightKind : active?.kind ?? null;
  const label =
    mode === 'reorder'
      ? t('timeline_move_here')
      : mode === 'avatar' || mode === 'camera' || mode === 'audio' || mode === 'blendshape' || mode === 'overlay'
        ? t(LABELS[mode])
        : '';

  const bandClass = showBand
    ? 'min-h-[28px] h-7 bg-[var(--lab-cyan)]/30 ring-1 ring-inset ring-[var(--lab-cyan)]'
    : 'min-h-[20px] h-5 hover:bg-[var(--lab-cyan)]/10';

  if (part === 'label') {
    return (
      <div
        data-track-insert-index={insertIndex}
        onDragOver={handleDragOver}
        onDragLeave={() => setActive(null)}
        onDrop={handleDrop}
        className={`shrink-0 transition-[background-color,box-shadow,min-height,height,opacity] duration-150 ease-out ${bandClass}`}
        title={t('timeline_insert_track_title')}
        aria-hidden={!showBand}
      />
    );
  }

  if (part === 'lane') {
    return (
      <div
        data-track-insert-index={insertIndex}
        onDragOver={handleDragOver}
        onDragLeave={() => setActive(null)}
        onDrop={handleDrop}
        className={`relative shrink-0 transition-[background-color,box-shadow,min-height,height,opacity] duration-150 ease-out ${bandClass}`}
        title={t('timeline_insert_track_title')}
      >
        {showBand && label ? (
          <div className="px-2 text-[10px] font-medium leading-7 text-white">{label}</div>
        ) : (
          <div className="pointer-events-none absolute inset-x-2 top-1/2 h-px -translate-y-1/2 bg-[var(--lab-border)]/50" aria-hidden />
        )}
      </div>
    );
  }

  return (
    <div
      data-track-insert-index={insertIndex}
      onDragOver={handleDragOver}
      onDragLeave={() => setActive(null)}
      onDrop={handleDrop}
      className={`relative mx-2 my-0.5 transition-[background-color,box-shadow,min-height,height,opacity] duration-150 ease-out ${
        showBand
          ? 'grid h-7 min-h-[28px] grid-cols-[160px_minmax(0,1fr)] items-center rounded-md bg-[var(--lab-cyan)]/30 ring-1 ring-[var(--lab-cyan)]'
          : 'min-h-[20px] h-5'
      }`}
    >
      {showBand && label ? (
        <>
          <div className="pl-2 text-[10px] font-semibold uppercase tracking-wider text-white" aria-hidden>
            ↓
          </div>
          <div className="px-2 text-[10px] font-medium text-white">{label}</div>
        </>
      ) : null}
      <div
        className={`pointer-events-none absolute left-0 right-0 top-1/2 h-px -translate-y-1/2 ${
          showBand ? 'opacity-0' : 'bg-[var(--lab-border)]/30'
        }`}
        aria-hidden
      />
    </div>
  );
}
