import { cn } from './utils';

export function LoadingSkeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-md bg-[var(--lab-panel-2)]', className)} />;
}
