import type { ReactNode } from 'react';
import { cn } from './utils';

export function EmptyState({
  icon,
  title,
  hint,
  className,
}: {
  icon?: ReactNode;
  title: string;
  hint?: string;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-col items-center justify-center gap-2 rounded-md border border-dashed border-[var(--lab-border)] p-6 text-center text-xs text-[var(--lab-text-mute)]', className)}>
      {icon ? <div className="text-2xl opacity-70">{icon}</div> : null}
      <strong className="text-sm text-[var(--lab-text)]">{title}</strong>
      {hint ? <span>{hint}</span> : null}
    </div>
  );
}
