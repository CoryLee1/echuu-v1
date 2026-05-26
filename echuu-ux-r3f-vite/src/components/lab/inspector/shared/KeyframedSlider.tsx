import { useEffect, useRef } from 'react';
import { Label } from '../../ui/label';
import { Slider } from '../../ui/slider';
import { KeyframeButton } from './KeyframeButton';
import { useKeyframeStore } from '../../store/useKeyframeStore';
import { useTimelineStore } from '../../store/useTimelineStore';

type Props = {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
};

export function KeyframedSlider({ id, label, value, min, max, step = 0.01, onChange }: Props) {
  const setterRef = useRef(onChange);
  setterRef.current = onChange;

  useEffect(() => {
    const register = useKeyframeStore.getState().registerBinding;
    const unregister = useKeyframeStore.getState().unregisterBinding;
    register(id, (next) => setterRef.current(next));
    return () => unregister(id);
  }, [id]);

  const handleChange = (next: number) => {
    onChange(next);
    const { autoKeyframe, setKey, tracks } = useKeyframeStore.getState();
    const hasTrack = (tracks[id]?.length ?? 0) > 0;
    if (autoKeyframe || hasTrack) {
      const frame = useTimelineStore.getState().currentFrame;
      setKey(id, frame, next);
    }
  };

  return (
    <div className="flex items-center gap-2 py-1">
      <KeyframeButton id={id} value={value} />
      <Label className="w-20 text-xs text-[var(--lab-text-mute)]">{label}</Label>
      <Slider
        className="flex-1"
        min={min}
        max={max}
        step={step}
        value={[value]}
        onValueChange={([next]) => handleChange(next ?? value)}
      />
      <span className="w-12 text-right text-xs tabular-nums">{value.toFixed(step >= 1 ? 0 : 2)}</span>
    </div>
  );
}
