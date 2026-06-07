import { Camera, Film, Image, LoaderCircle, Music, UserRound, X } from 'lucide-react';
import type { DragEvent, FocusEventHandler, MouseEventHandler, ReactNode } from 'react';
import type { ThumbnailMetadata } from '../domain/types';
import { writeAssetPayload, type AssetPayload } from '../timeline/dnd/payloadDrop';
import { cn } from '../ui/utils';
import { useI18n } from '../../../hooks/use-i18n';

export type AssetTileKind = 'character' | 'motion' | 'camera-preset' | 'hdr' | 'audio';

export type AssetTileProps = {
  id: string;
  name: string;
  kind: AssetTileKind;
  thumbnail?: string;
  thumbnailStatus?: ThumbnailMetadata['status'];
  media?: ReactNode;
  badge?: string;
  selected?: boolean;
  draggable?: boolean;
  onSelect?: () => void;
  onRemove?: () => void;
  onDragStart?: (event: DragEvent<HTMLDivElement>) => void;
  onDragEnd?: (event: DragEvent<HTMLDivElement>) => void;
  onMouseEnter?: MouseEventHandler<HTMLDivElement>;
  onMouseLeave?: MouseEventHandler<HTMLDivElement>;
  onFocus?: FocusEventHandler<HTMLDivElement>;
  onBlur?: FocusEventHandler<HTMLDivElement>;
};

const iconMap = {
  character: UserRound,
  motion: Film,
  'camera-preset': Camera,
  hdr: Image,
  audio: Music,
};

export function AssetTile({
  id,
  name,
  kind,
  thumbnail,
  thumbnailStatus,
  media,
  badge,
  selected,
  draggable = true,
  onSelect,
  onRemove,
  onDragStart,
  onDragEnd,
  onMouseEnter,
  onMouseLeave,
  onFocus,
  onBlur,
}: AssetTileProps) {
  const Icon = iconMap[kind];
  const { t } = useI18n();

  return (
    <div
      data-asset-id={id}
      data-asset-kind={kind}
      draggable={draggable}
      onDragStart={(event) => {
        writeAssetPayload(event.dataTransfer, { kind, id } as AssetPayload);
        onDragStart?.(event);
      }}
      onDragEnd={onDragEnd}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      onFocus={onFocus}
      onBlur={onBlur}
      className={cn(
        'group relative flex cursor-grab flex-col gap-1 rounded-md border border-[var(--lab-border)] bg-[var(--lab-panel-2)] p-2',
        'transition-colors hover:border-[var(--lab-cyan)] focus-within:ring-2 focus-within:ring-[var(--lab-cyan)]',
        selected && 'border-[var(--lab-cyan)] ring-1 ring-[var(--lab-cyan)]',
      )}
    >
      <button
        type="button"
        className="min-w-0 rounded-sm text-left focus-visible:outline-none"
        onClick={onSelect}
        aria-label={`${kind} ${name}`}
      >
        <div className="relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-sm bg-[var(--lab-bg)] text-[var(--lab-text-mute)]">
          {media ?? (thumbnail ? (
            <img src={thumbnail} alt={`${name} preview`} width={160} height={160} className="h-full w-full object-cover" />
          ) : (
            <Icon aria-hidden size={28} className={thumbnailStatus === 'loading' ? 'opacity-20' : undefined} />
          ))}
          {!media && !thumbnail && thumbnailStatus === 'loading' ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-[10px] text-[var(--lab-text-mute)]">
              <LoaderCircle aria-hidden size={16} className="animate-spin text-[var(--lab-cyan)]" />
              <span>{t('thumbnail_generating')}</span>
            </div>
          ) : null}
          {!media && !thumbnail && thumbnailStatus === 'error' ? (
            <span className="absolute bottom-1 left-1 right-1 text-center text-[10px] text-[var(--lab-red)]">
              {t('thumbnail_failed')}
            </span>
          ) : null}
          {badge ? (
            <span
              className="absolute left-1 top-1 rounded bg-[var(--lab-cyan)] px-1 py-px font-mono text-[10px] font-bold tracking-wide text-white"
              aria-hidden
            >
              {badge}
            </span>
          ) : null}
        </div>
        <span className="mt-1 block truncate text-xs text-[var(--lab-text)]">{name}</span>
      </button>
      {onRemove ? (
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onRemove();
          }}
          className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded bg-[var(--lab-bg)] text-[var(--lab-text-mute)] opacity-0 transition hover:text-[var(--lab-red)] group-hover:opacity-100"
          aria-label={t('remove_asset')}
        >
          <X aria-hidden size={12} />
        </button>
      ) : null}
    </div>
  );
}
