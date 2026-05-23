import { type ReactNode } from 'react';
import { Expand, Maximize2, Ratio } from 'lucide-react';
import { Button } from '../ui/button';
import { VideoScrubber } from './VideoScrubber';
import { useI18n } from '../../../hooks/use-i18n';
import { cn } from '../ui/utils';

type Props = {
  children: ReactNode;
  currentFrame: number;
  totalFrames: number;
  fps: number;
  badgeTitle?: string;
  badgeSubtitle?: string;
  onFullscreen?: () => void;
  onAspectToggle?: () => void;
  onFitToView?: () => void;
  onSeek?: (frame: number) => void;
  overlays?: ReactNode;
  previewMode?: 'realtime' | 'remotion';
  onPreviewModeChange?: (mode: 'realtime' | 'remotion') => void;
  previewCssFilter?: string;
};

function formatTime(frame: number, fps: number) {
  const totalSec = frame / fps;
  const mm = Math.floor(totalSec / 60).toString().padStart(2, '0');
  const ss = Math.floor(totalSec % 60).toString().padStart(2, '0');
  const ff = Math.floor(frame % fps).toString().padStart(2, '0');
  return `${mm}:${ss}:${ff}`;
}

export function PlayerFrame({
  children,
  currentFrame,
  totalFrames,
  fps,
  badgeTitle,
  badgeSubtitle,
  onFullscreen,
  onAspectToggle,
  onFitToView,
  onSeek,
  overlays,
  previewMode = 'realtime',
  onPreviewModeChange,
  previewCssFilter,
}: Props) {
  const { locale, t } = useI18n();

  const getPlayerTitle = () => {
    if (locale === 'en') return 'Player';
    if (locale === 'ja') return 'プレーヤー';
    if (locale === 'ko') return '플레이어';
    return '播放器';
  };

  return (
    <div className="flex h-full min-h-0 w-full flex-col lab-glass" data-tour="viewport">
      <header className="flex shrink-0 items-center justify-between border-b border-[var(--lab-border)] bg-transparent px-3 py-1.5 font-futura">
        <div className="flex items-center gap-2 text-[11px] text-[var(--lab-text-mute)]">
          <span className="font-bold text-[var(--lab-text)]">{getPlayerTitle()}</span>
          {onPreviewModeChange && (
            <div className="flex items-center gap-1 rounded-md bg-[rgba(18,36,33,0.05)] p-0.5 ml-3 border border-[var(--lab-border)]">
              <button
                type="button"
                className={cn(
                  "rounded-sm px-2.5 py-0.5 text-[9.5px] font-bold transition-all",
                  previewMode === 'realtime'
                    ? "bg-white text-[var(--lab-text)] shadow-sm"
                    : "text-[var(--lab-text-mute)] hover:text-[var(--lab-text)]"
                )}
                onClick={() => onPreviewModeChange('realtime')}
              >
                Realtime
              </button>
              <button
                type="button"
                className={cn(
                  "rounded-sm px-2.5 py-0.5 text-[9.5px] font-bold transition-all",
                  previewMode === 'remotion'
                    ? "bg-white text-[var(--lab-text)] shadow-sm"
                    : "text-[var(--lab-text-mute)] hover:text-[var(--lab-text)]"
                )}
                onClick={() => onPreviewModeChange('remotion')}
              >
                Remotion Player
              </button>
            </div>
          )}
        </div>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" className="h-7 w-7" title="Aspect ratio" onClick={onAspectToggle}>
            <Ratio size={13} />
          </Button>
          <Button variant="ghost" size="icon" className="h-7 w-7" title="Fit to view" onClick={onFitToView}>
            <Expand size={13} />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            title="Fullscreen"
            onClick={onFullscreen}
          >
            <Maximize2 size={13} />
          </Button>
        </div>
      </header>

      <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden">
        <div className="relative h-full w-full overflow-hidden shadow-[inset_0_0_24px_rgba(0,0,0,0.15)]">
          <div className="h-full w-full" style={{ filter: previewCssFilter ?? 'none' }}>
            {children}
          </div>
          {overlays}
          {(badgeTitle || badgeSubtitle) ? (
            <div className="pointer-events-none absolute bottom-3 left-3 flex max-w-[60%] items-center gap-2 rounded-md border border-[var(--lab-border)] bg-[rgba(255,255,255,0.72)] px-2.5 py-1 backdrop-blur">
              <div className="flex min-w-0 flex-col font-futura">
                {badgeTitle ? (
                  <strong className="truncate text-[11px] font-bold text-[var(--lab-text)]">{badgeTitle}</strong>
                ) : null}
                {badgeSubtitle ? (
                  <span className="truncate text-[9.5px] text-[var(--lab-text-mute)]">{badgeSubtitle}</span>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>
      </div>

      <footer className="flex shrink-0 flex-col gap-1 border-t border-[var(--lab-border)] bg-transparent px-3 py-1.5">
        {onSeek && previewMode === 'realtime' ? (
          <VideoScrubber currentFrame={currentFrame} totalFrames={totalFrames} onChange={onSeek} />
        ) : null}
        <div className="flex items-center justify-between font-futura">
          <div className="flex items-baseline gap-1 font-mono text-[11px] tabular-nums">
            <span className="text-[var(--lab-cyan)]">{formatTime(currentFrame, fps)}</span>
            <span className="text-[var(--lab-text-dim)]">/ {formatTime(totalFrames, fps)}</span>
          </div>
          <div className="text-[10px] text-[var(--lab-text-dim)]">FPS {fps}</div>
        </div>
      </footer>
    </div>
  );
}
