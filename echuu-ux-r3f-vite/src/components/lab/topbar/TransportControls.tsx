import { Pause, Play, Repeat, RotateCcw } from 'lucide-react';
import { Button } from '../ui/button';
import { Slider } from '../ui/slider';

export function TransportControls({
  playing,
  loop,
  timeScale,
  onPlayToggle,
  onRestart,
  onLoopToggle,
  onTimeScaleChange,
}: {
  playing: boolean;
  loop: boolean;
  timeScale: number;
  onPlayToggle: () => void;
  onRestart: () => void;
  onLoopToggle: () => void;
  onTimeScaleChange: (value: number) => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <Button variant="ghost" size="icon" onClick={onPlayToggle} aria-label={playing ? 'Pause' : 'Play'}>
        {playing ? <Pause size={16} /> : <Play size={16} />}
      </Button>
      <Button variant="ghost" size="icon" onClick={onRestart} aria-label="Restart">
        <RotateCcw size={16} />
      </Button>
      <Button variant={loop ? 'default' : 'ghost'} size="icon" onClick={onLoopToggle} aria-label="Loop">
        <Repeat size={16} />
      </Button>
      <label className="flex w-40 items-center gap-2 text-xs text-[var(--lab-text-mute)]">
        <span>Speed</span>
        <Slider
          min={0.05}
          max={2.5}
          step={0.05}
          value={[timeScale]}
          onValueChange={([value]) => onTimeScaleChange(value ?? 1)}
        />
        <b className="w-9 text-right text-[var(--lab-text)]">{timeScale.toFixed(2)}</b>
      </label>
    </div>
  );
}
