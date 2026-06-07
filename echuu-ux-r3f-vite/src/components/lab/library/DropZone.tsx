import { useRef, useState, type ReactNode } from 'react';
import { cn } from '../ui/utils';

type DropZoneProps = {
  accept: string;
  onFiles: (files: File[]) => void;
  children?: ReactNode;
};

export function DropZone({ accept, onFiles, children }: DropZoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);

  return (
    <label
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          inputRef.current?.click();
        }
      }}
      onDragOver={(event) => {
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => {
        event.preventDefault();
        setOver(false);
        const files = Array.from(event.dataTransfer.files);
        if (files.length) onFiles(files);
      }}
      className={cn(
        'cursor-pointer rounded-md border border-dashed border-[var(--lab-border-strong)] p-3 text-center text-xs text-[var(--lab-text-mute)]',
        'transition-colors hover:border-[var(--lab-cyan)] hover:text-[var(--lab-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lab-cyan)]',
        over && 'border-[var(--lab-cyan)] bg-[rgba(139,255,234,0.08)] text-[var(--lab-text)]',
      )}
    >
      <input
        ref={inputRef}
        className="sr-only"
        type="file"
        accept={accept}
        multiple
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          if (files.length) onFiles(files);
          event.target.value = '';
        }}
      />
      {children}
    </label>
  );
}
