import { HexColorPicker, HexColorInput } from 'react-colorful';
import { Popover, PopoverContent, PopoverTrigger } from './popover';
import { cn } from './utils';

export type ColorChipProps = {
  color: string;
  onChange: (next: string) => void;
  className?: string;
  size?: number;
  title?: string;
  align?: 'start' | 'center' | 'end';
};

export function ColorChip({
  color,
  onChange,
  className,
  size = 16,
  title,
  align = 'end',
}: ColorChipProps) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          title={title ?? color}
          aria-label={title ?? `Color ${color}`}
          onClick={(event) => event.stopPropagation()}
          className={cn(
            'shrink-0 rounded border border-[var(--lab-border)] shadow-inner ring-0 transition hover:ring-1 hover:ring-[var(--lab-cyan)]',
            className,
          )}
          style={{ background: color, width: size, height: size }}
        />
      </PopoverTrigger>
      <PopoverContent
        align={align}
        className="w-56 p-3"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="space-y-3">
          <HexColorPicker color={color} onChange={onChange} style={{ width: '100%', height: 160 }} />
          <div className="flex items-center gap-2">
            <span className="text-[10px] uppercase tracking-wider text-[var(--lab-text-mute)]">HEX</span>
            <HexColorInput
              color={color}
              onChange={onChange}
              prefixed
              className="h-7 flex-1 rounded border border-[var(--lab-border)] bg-[var(--lab-bg)] px-2 text-xs font-mono text-[var(--lab-text)] focus:border-[var(--lab-cyan)] focus:outline-none"
            />
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
