import { Input } from '../../ui/input';

type NumberFieldProps = {
  label: string;
  value: number;
  step?: number;
  onChange: (value: number) => void;
};

export function NumberField({ label, value, step = 0.01, onChange }: NumberFieldProps) {
  return (
    <label className="flex flex-col gap-1 text-xs">
      <span className="text-[var(--lab-text-mute)]">{label}</span>
      <Input
        type="number"
        step={step}
        value={Number(value.toFixed(3))}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  );
}
