import { Label } from '../../ui/label';
import { Slider } from '../../ui/slider';

type ControlSliderProps = {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
};

export function ControlSlider({ label, value, min, max, step = 0.01, onChange }: ControlSliderProps) {
  return (
    <div className="flex items-center gap-2 py-1">
      <Label className="w-20 text-xs text-[var(--lab-text-mute)]">{label}</Label>
      <Slider
        className="flex-1"
        min={min}
        max={max}
        step={step}
        value={[value]}
        onValueChange={([next]) => onChange(next ?? value)}
      />
      <span className="w-12 text-right text-xs tabular-nums">{value.toFixed(step >= 1 ? 0 : 2)}</span>
    </div>
  );
}
