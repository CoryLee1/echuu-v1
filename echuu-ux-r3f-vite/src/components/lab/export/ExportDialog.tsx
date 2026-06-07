import { useEffect, useMemo, useState } from 'react';
import { Film, Loader2, Square, X } from 'lucide-react';
import { Button } from '../ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import { cn } from '../ui/utils';
import {
  EXPORT_PRESETS,
  formatAspectRatio,
  getPresetById,
  type ExportPreset,
} from './exportPresets';
import {
  useExportStore,
  type ExportCodec,
  type ExportFormat,
  type ExportOptions,
} from '../store/useExportStore';
import {
  captureCanvasThumbnail,
  captureCanvasThumbnailDataURL,
  findActiveR3FCanvas,
} from '../viewport/captureCanvasThumbnail';
import { useTimelineStore } from '../store/useTimelineStore';
import { getTimelineDuration } from '../domain/timelineUtils';
import { cancelExport, runExport } from './exportRunner';

const CODECS: { id: ExportCodec; label: string; format: ExportFormat }[] = [
  { id: 'h264', label: 'H.264 (mp4)', format: 'mp4' },
  { id: 'vp9', label: 'VP9 (webm)', format: 'webm' },
  { id: 'av1', label: 'AV1 (webm)', format: 'webm' },
];

const FORMAT_OPTIONS: ExportFormat[] = ['mp4', 'webm', 'mov'];

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialPresetId?: string;
  defaultTitle?: string;
};

function statusLabel(status: ReturnType<typeof useExportStore.getState>['status']): string {
  switch (status) {
    case 'preparing':
      return 'Preparing…';
    case 'rendering':
      return 'Rendering frames';
    case 'encoding':
      return 'Encoding video';
    case 'done':
      return 'Done';
    case 'error':
      return 'Error';
    case 'cancelled':
      return 'Cancelled';
    default:
      return 'Idle';
  }
}

export function ExportDialog({
  open,
  onOpenChange,
  initialPresetId,
  defaultTitle = 'oshi-stage-export',
}: Props) {
  const status = useExportStore((state) => state.status);
  const progress = useExportStore((state) => state.progress);
  const currentFrame = useExportStore((state) => state.currentFrame);
  const totalFrames = useExportStore((state) => state.totalFrames);
  const errorMessage = useExportStore((state) => state.errorMessage);

  const timelineClips = useTimelineStore((state) => state.clips);
  const timelineFps = useTimelineStore((state) => state.fps);
  const computedTotal = useMemo(
    () => Math.max(1, getTimelineDuration(timelineClips, 120)),
    [timelineClips],
  );

  const [presetId, setPresetId] = useState<string>(
    initialPresetId ?? EXPORT_PRESETS.find((p) => p.category === 'streaming')?.id ?? EXPORT_PRESETS[0].id,
  );
  const preset = getPresetById(presetId) ?? EXPORT_PRESETS[0];
  const [title, setTitle] = useState(defaultTitle);
  const [codec, setCodec] = useState<ExportCodec>('h264');
  const [format, setFormat] = useState<ExportFormat>('mp4');
  const [transparent, setTransparent] = useState(false);
  const [includeAudio, setIncludeAudio] = useState(true);
  const [thumb, setThumb] = useState<string | null>(null);

  const running = status === 'preparing' || status === 'rendering' || status === 'encoding';

  useEffect(() => {
    if (!open) return;
    const canvas = findActiveR3FCanvas();
    if (!canvas) {
      setThumb(null);
      return;
    }
    void captureCanvasThumbnailDataURL(canvas, { width: 320, height: 180, format: 'webp', quality: 0.8 }).then(
      (url) => setThumb(url),
    );
  }, [open]);

  useEffect(() => {
    const codecEntry = CODECS.find((entry) => entry.id === codec);
    if (codecEntry && codecEntry.format !== format && (format === 'mp4' || format === 'webm')) {
      // codec/format mismatch may yield poor results — auto align on first toggle
      // but only when user changed codec, not format. To keep behavior predictable:
      // leave alone.
    }
  }, [codec, format]);

  const handleExport = async () => {
    const options: ExportOptions = {
      title,
      codec,
      format,
      transparent,
      includeAudio,
      audioCodec: includeAudio ? 'aac' : undefined,
    };
    await runExport({ preset, options, totalFrames: computedTotal });
  };

  const handleClose = (next: boolean) => {
    if (running && !next) return;
    onOpenChange(next);
    if (!next && status === 'done') {
      useExportStore.getState().reset();
    }
  };

  const durationSeconds = computedTotal / (preset.fps || timelineFps || 30);
  const presetsByCategory = useMemo(() => {
    const groups: Record<string, ExportPreset[]> = {};
    for (const entry of EXPORT_PRESETS) {
      (groups[entry.category] ??= []).push(entry);
    }
    return groups;
  }, []);

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-3xl bg-[var(--lab-panel)] text-[var(--lab-text)]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <Film size={16} className="text-[var(--lab-cyan)]" />
            导出视频
          </DialogTitle>
          <DialogDescription className="text-xs text-[var(--lab-text-mute)]">
            选择平台预设 → 自动转码 MP4 / WebM / MOV，含音频混合。
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-[260px_1fr] gap-4">
          {/* Left: preview */}
          <div className="space-y-2">
            <div className="aspect-video w-full overflow-hidden rounded border border-[var(--lab-border)] bg-[var(--lab-bg)]">
              {thumb ? (
                <img src={thumb} alt="Preview" className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-[10px] text-[var(--lab-text-mute)]">
                  Preview unavailable
                </div>
              )}
            </div>
            <div className="space-y-1 rounded border border-[var(--lab-border)] bg-[var(--lab-bg)] p-2 text-[10px]">
              <div className="flex justify-between">
                <span className="text-[var(--lab-text-mute)]">Resolution</span>
                <span className="font-mono">{preset.width}×{preset.height}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--lab-text-mute)]">Ratio</span>
                <span className="font-mono">{formatAspectRatio(preset)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--lab-text-mute)]">FPS</span>
                <span className="font-mono">{preset.fps}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--lab-text-mute)]">Bitrate</span>
                <span className="font-mono">{(preset.maxBitrate / 1_000_000).toFixed(1)} Mbps</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--lab-text-mute)]">Duration</span>
                <span className="font-mono">{durationSeconds.toFixed(1)}s</span>
              </div>
              {preset.hint ? (
                <p className="mt-1 border-t border-[var(--lab-border)] pt-1 text-[var(--lab-text-mute)]">
                  ⚠ {preset.hint}
                </p>
              ) : null}
            </div>
          </div>

          {/* Right: form */}
          <div className="space-y-3 text-xs">
            <label className="flex flex-col gap-1">
              <span className="text-[10px] uppercase tracking-wide text-[var(--lab-text-mute)]">Title</span>
              <input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                className="h-8 rounded border border-[var(--lab-border)] bg-[var(--lab-bg)] px-2 text-xs text-[var(--lab-text)] focus:border-[var(--lab-cyan)] focus:outline-none"
                disabled={running}
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-[10px] uppercase tracking-wide text-[var(--lab-text-mute)]">Preset</span>
              <select
                value={presetId}
                onChange={(event) => setPresetId(event.target.value)}
                disabled={running}
                className="h-8 rounded border border-[var(--lab-border)] bg-[var(--lab-bg)] px-2 text-xs text-[var(--lab-text)] focus:border-[var(--lab-cyan)] focus:outline-none"
              >
                {Object.entries(presetsByCategory).map(([category, list]) => (
                  <optgroup key={category} label={category.toUpperCase()}>
                    {list.map((entry) => (
                      <option key={entry.id} value={entry.id}>
                        {entry.displayName}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </label>

            <div className="grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-1">
                <span className="text-[10px] uppercase tracking-wide text-[var(--lab-text-mute)]">Codec</span>
                <select
                  value={codec}
                  onChange={(event) => {
                    const next = event.target.value as ExportCodec;
                    setCodec(next);
                    const entry = CODECS.find((c) => c.id === next);
                    if (entry) setFormat(entry.format);
                  }}
                  disabled={running}
                  className="h-8 rounded border border-[var(--lab-border)] bg-[var(--lab-bg)] px-2 text-xs text-[var(--lab-text)] focus:border-[var(--lab-cyan)] focus:outline-none"
                >
                  {CODECS.map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {entry.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[10px] uppercase tracking-wide text-[var(--lab-text-mute)]">Format</span>
                <select
                  value={format}
                  onChange={(event) => setFormat(event.target.value as ExportFormat)}
                  disabled={running}
                  className="h-8 rounded border border-[var(--lab-border)] bg-[var(--lab-bg)] px-2 text-xs text-[var(--lab-text)] focus:border-[var(--lab-cyan)] focus:outline-none"
                >
                  {FORMAT_OPTIONS.map((entry) => (
                    <option key={entry} value={entry}>
                      .{entry}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="flex flex-col gap-2">
              <label className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={includeAudio}
                  onChange={(event) => setIncludeAudio(event.target.checked)}
                  disabled={running}
                />
                包含音频（AAC 混音）
              </label>
              {(codec === 'vp9' || codec === 'av1') && format === 'webm' ? (
                <label className="flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={transparent}
                    onChange={(event) => setTransparent(event.target.checked)}
                    disabled={running}
                  />
                  透明背景（仅 WebM）
                </label>
              ) : null}
            </div>

            {/* Progress / status */}
            <div className="space-y-1 rounded border border-[var(--lab-border)] bg-[var(--lab-bg)] p-2">
              <div className="flex items-center justify-between text-[10px]">
                <span className="text-[var(--lab-text-mute)]">{statusLabel(status)}</span>
                <span className="font-mono text-[var(--lab-text-mute)]">
                  {currentFrame}/{totalFrames} · {(progress * 100).toFixed(1)}%
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--lab-panel)]">
                <div
                  className={cn(
                    'h-full transition-[background-color,width] duration-150 ease-out',
                    status === 'error'
                      ? 'bg-[var(--lab-red)]'
                      : status === 'cancelled'
                      ? 'bg-amber-400'
                      : 'bg-[var(--lab-cyan)]',
                  )}
                  style={{ width: `${Math.min(100, Math.max(0, progress * 100))}%` }}
                />
              </div>
              {errorMessage ? (
                <p className="text-[10px] text-[var(--lab-red)]">{errorMessage}</p>
              ) : null}
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              {running ? (
                <Button variant="destructive" size="sm" onClick={cancelExport}>
                  <Square size={12} className="mr-1" />
                  取消
                </Button>
              ) : (
                <>
                  <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
                    <X size={12} className="mr-1" />
                    关闭
                  </Button>
                  <Button variant="default" size="sm" onClick={handleExport}>
                    {status === 'done' ? '再次导出' : '开始导出'}
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>

        {running ? (
          <div className="pointer-events-none absolute right-4 top-4 flex items-center gap-1 text-[10px] text-[var(--lab-text-mute)]">
            <Loader2 size={12} className="animate-spin" />
            {statusLabel(status)}
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

export { captureCanvasThumbnail };
