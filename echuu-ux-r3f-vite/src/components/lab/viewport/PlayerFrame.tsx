import { type ReactNode } from 'react';
import { Expand, Maximize2, Ratio } from 'lucide-react';
import { Button } from '../ui/button';
import { VideoScrubber } from './VideoScrubber';

type Props = {
  children: ReactNode;
  currentFrame: number;
  totalFrames: number;
  fps: number;
  badgeTitle?: string;
  badgeSubtitle?: string;
  onFullscreen?: () => void;
  onSeek?: (frame: number) => void;
  overlays?: ReactNode;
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
  onSeek,
  overlays,
}: Props) {
  return (
    <div className="flex h-full min-h-0 w-full flex-col bg-[#04080c]">
      <header className="flex shrink-0 items-center justify-between border-b border-[var(--lab-border)] bg-[var(--lab-panel)]/60 px-3 py-1.5">
        <div className="flex items-center gap-2 text-[11px] text-[var(--lab-text-mute)]">
          <span className="font-medium text-[var(--lab-text)]">播放器</span>
        </div>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" className="h-7 w-7" title="Aspect ratio">
            <Ratio size={13} />
          </Button>
          <Button variant="ghost" size="icon" className="h-7 w-7" title="Fit to view">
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

      <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden p-3">
        <div className="relative h-full w-full overflow-hidden rounded-md border border-[var(--lab-border)] shadow-[inset_0_0_24px_rgba(0,0,0,0.45)]">
          {children}
          {overlays}
          {(badgeTitle || badgeSubtitle) ? (
            <div className="pointer-events-none absolute bottom-3 left-3 flex max-w-[60%] items-center gap-2 rounded-md border border-[var(--lab-border)] bg-[rgba(8,12,18,0.72)] px-2.5 py-1 backdrop-blur">
              <div className="flex min-w-0 flex-col">
                {badgeTitle ? (
                  <strong className="truncate text-[11px] font-medium text-[var(--lab-text)]">{badgeTitle}</strong>
                ) : null}
                {badgeSubtitle ? (
                  <span className="truncate text-[10px] text-[var(--lab-text-mute)]">{badgeSubtitle}</span>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>
      </div>

      <footer className="flex shrink-0 flex-col gap-1 border-t border-[var(--lab-border)] bg-[var(--lab-panel)]/60 px-3 py-1.5">
        {onSeek ? (
          <VideoScrubber currentFrame={currentFrame} totalFrames={totalFrames} onChange={onSeek} />
        ) : null}
        <div className="flex items-center justify-between">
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
