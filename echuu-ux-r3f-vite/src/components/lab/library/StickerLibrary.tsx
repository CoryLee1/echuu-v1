import { useEffect } from 'react';
import { Trash2, Upload } from 'lucide-react';
import { useStickerStore, type StickerAsset } from '../store/useStickerStore';
import { useTimelineStore } from '../store/useTimelineStore';
import { addClipForPayload, writeAssetPayload } from '../timeline/dnd/payloadDrop';
import { DropZone } from './DropZone';
import { EmptyState } from '../ui/empty-state';
import { cn } from '../ui/utils';
import { useI18n } from '../../../hooks/use-i18n';

function ensureOverlayTrack(): string {
  const tracks = useTimelineStore.getState().tracks;
  const existing = tracks.find((track) => track.kind === 'overlay');
  if (existing) return existing.id;
  return useTimelineStore.getState().addOverlayTrack({ label: 'overlay' });
}

function placeStickerInScene(sticker: StickerAsset) {
  const trackId = ensureOverlayTrack();
  const startFrame = Math.max(1, Math.round(useTimelineStore.getState().currentFrame));
  addClipForPayload({ kind: 'sticker', id: sticker.id }, trackId, 'overlay', startFrame);
}

export function StickerLibrary() {
  const { t } = useI18n();
  const stickers = useStickerStore((state) => state.stickers);
  const loaded = useStickerStore((state) => state.loaded);

  useEffect(() => {
    if (!loaded) void useStickerStore.getState().loadAll();
  }, [loaded]);

  const handleFiles = (files: File[]) => {
    files.forEach((file) => {
      void useStickerStore.getState().upload(file);
    });
  };

  return (
    <div className="flex h-full min-h-0 flex-col gap-2">
      <DropZone accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml" onFiles={handleFiles}>
        <span className="flex items-center justify-center gap-2 text-xs">
          <Upload size={14} />
          拖入 PNG / JPG / WebP / GIF / SVG 上传贴纸
        </span>
      </DropZone>

      {stickers.length === 0 ? (
        <EmptyState title="还没有贴纸" hint="上传 PNG / GIF 后可拖到画面" />
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(104px,1fr))] gap-3">
          {stickers.map((sticker) => (
            <div
              key={sticker.id}
              draggable
              onDragStart={(event) => {
                writeAssetPayload(event.dataTransfer, { kind: 'sticker', id: sticker.id });
              }}
              onClick={() => placeStickerInScene(sticker)}
              className={cn(
                'group relative flex cursor-grab flex-col items-center justify-center overflow-hidden rounded-md border border-[var(--lab-border)] bg-[var(--lab-panel-2)] p-2 transition-colors',
                'hover:border-[var(--lab-cyan)]',
              )}
              title={sticker.name}
            >
              {sticker.blobUrl ? (
                <img
                  src={sticker.blobUrl}
                  alt={sticker.name}
                  width={120}
                  height={120}
                  draggable={false}
                  className="aspect-square h-auto w-full object-contain"
                />
              ) : (
                <span className="aspect-square w-full" />
              )}
              <span className="mt-1 line-clamp-1 w-full text-center text-[10px] text-[var(--lab-text-mute)]">
                {sticker.name}
              </span>
              <button
                type="button"
                aria-label={t('remove_asset')}
                onClick={(event) => {
                  event.stopPropagation();
                  void useStickerStore.getState().remove(sticker.id);
                }}
                className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded bg-[var(--lab-bg)] text-[var(--lab-text-mute)] opacity-0 transition hover:text-[var(--lab-red)] group-hover:opacity-100"
              >
                <Trash2 size={11} />
              </button>
              {sticker.isAnimated ? (
                <span className="absolute left-1 top-1 rounded bg-[var(--lab-cyan)] px-1 text-[10px] font-bold text-white">
                  GIF
                </span>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
