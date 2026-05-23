import { useCallback, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { cn } from '../ui/utils';

type Props = {
  currentFrame: number;
  totalFrames: number;
  buffered?: { startFrame: number; endFrame: number }[];
  markers?: { frame: number; color?: string }[];
  className?: string;
  onChange: (frame: number) => void;
};

export function VideoScrubber({ currentFrame, totalFrames, buffered = [], markers = [], className, onChange }: Props) {
  const railRef = useRef<HTMLDivElement | null>(null);

  const handleSeek = useCallback(
    (clientX: number) => {
      const rail = railRef.current;
      if (!rail) return;
      const rect = rail.getBoundingClientRect();
      const pct = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      const frame = Math.max(1, Math.round(pct * Math.max(1, totalFrames)));
      onChange(frame);
    },
    [onChange, totalFrames],
  );

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    handleSeek(event.clientX);
  };
  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    handleSeek(event.clientX);
  };
  const onPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const progress = totalFrames > 0 ? (currentFrame / totalFrames) * 100 : 0;

  return (
    <div
      ref={railRef}
      role="slider"
      tabIndex={0}
      aria-label="Timeline scrubber"
      aria-valuemin={1}
      aria-valuemax={Math.max(1, totalFrames)}
      aria-valuenow={currentFrame}
      className={cn(
        'group relative h-5 w-full cursor-pointer select-none',
        'flex items-center',
        className,
      )}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onKeyDown={(event) => {
        if (event.key === 'ArrowLeft') {
          event.preventDefault();
          onChange(Math.max(1, currentFrame - (event.shiftKey ? 10 : 1)));
        }
        if (event.key === 'ArrowRight') {
          event.preventDefault();
          onChange(Math.min(totalFrames, currentFrame + (event.shiftKey ? 10 : 1)));
        }
      }}
    >
      {/* rail */}
      <div className="relative h-1 w-full rounded-full bg-[var(--lab-border)] transition-[height] duration-150 group-hover:h-1.5">
        {/* buffered ranges */}
        {buffered.map((range, idx) => {
          const left = (range.startFrame / Math.max(1, totalFrames)) * 100;
          const width = ((range.endFrame - range.startFrame) / Math.max(1, totalFrames)) * 100;
          return (
            <div
              key={idx}
              className="absolute top-0 h-full rounded-full bg-[var(--lab-border-strong)]"
              style={{ left: `${left}%`, width: `${width}%` }}
              aria-hidden
            />
          );
        })}
        {/* progress fill */}
        <div
          className="absolute top-0 h-full rounded-full bg-[var(--lab-cyan)]"
          style={{ width: `${progress}%` }}
          aria-hidden
        />
        {/* markers */}
        {markers.map((marker, idx) => {
          const left = (marker.frame / Math.max(1, totalFrames)) * 100;
          return (
            <div
              key={idx}
              className="absolute top-1/2 h-2 w-0.5 -translate-y-1/2 rounded-sm"
              style={{ left: `${left}%`, background: marker.color ?? 'var(--lab-amber)' }}
              aria-hidden
            />
          );
        })}
      </div>
      {/* thumb */}
      <div
        className={cn(
          'absolute top-1/2 -translate-x-1/2 -translate-y-1/2',
          'h-3 w-3 rounded-full bg-[var(--lab-cyan)] shadow-md',
          'opacity-0 transition-opacity duration-150 group-hover:opacity-100',
        )}
        style={{ left: `${progress}%` }}
        aria-hidden
      />
    </div>
  );
}
