import type { ReactNode } from 'react';
import { cn } from '../ui/utils';

type LabShellProps = {
  topbar: ReactNode;
  library: ReactNode;
  viewport: ReactNode;
  inspector: ReactNode;
  timeline: ReactNode;
  className?: string;
};

export function LabShell({ topbar, library, viewport, inspector, timeline, className }: LabShellProps) {
  return (
    <main
      className={cn(
        'grid h-screen w-screen bg-[var(--lab-bg)] text-[var(--lab-text)]',
        'grid-cols-[260px_minmax(0,1fr)_320px] grid-rows-[auto_minmax(0,1fr)_auto]',
        '[grid-template-areas:"topbar_topbar_topbar""library_viewport_inspector""timeline_timeline_timeline"]',
        className,
      )}
    >
      <header className="[grid-area:topbar] border-b border-[var(--lab-border)] bg-[var(--lab-panel)]">
        {topbar}
      </header>
      <aside className="[grid-area:library] overflow-hidden border-r border-[var(--lab-border)] bg-[var(--lab-panel)]">
        {library}
      </aside>
      <section className="relative bg-[var(--lab-bg)] [grid-area:viewport]">{viewport}</section>
      <aside className="[grid-area:inspector] overflow-hidden border-l border-[var(--lab-border)] bg-[var(--lab-panel)]">
        {inspector}
      </aside>
      <section className="min-h-[180px] max-h-[40vh] border-t border-[var(--lab-border)] bg-[var(--lab-panel-2)] [grid-area:timeline]">
        {timeline}
      </section>
    </main>
  );
}
