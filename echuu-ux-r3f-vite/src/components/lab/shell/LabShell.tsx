import type { ReactNode } from 'react';
import { useCallback, useEffect, useState } from 'react';
import { cn } from '../ui/utils';

type LabShellProps = {
  topbar: ReactNode;
  library: ReactNode;
  viewport: ReactNode;
  inspector: ReactNode;
  timeline: ReactNode;
  className?: string;
};

const STORAGE_KEY = 'echuu-lab-shell-sizes';

function loadSizes() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { left?: number; right?: number; timeline?: number };
    return parsed;
  } catch {
    return null;
  }
}

export function LabShell({ topbar, library, viewport, inspector, timeline, className }: LabShellProps) {
  const saved = typeof window !== 'undefined' ? loadSizes() : null;
  const [leftWidth, setLeftWidth] = useState(saved?.left ?? 280);
  const [rightWidth, setRightWidth] = useState(saved?.right ?? 360);
  const [timelineHeight, setTimelineHeight] = useState(saved?.timeline ?? 320);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ left: leftWidth, right: rightWidth, timeline: timelineHeight }),
      );
    } catch {
      // localStorage unavailable
    }
  }, [leftWidth, rightWidth, timelineHeight]);

  const startResize = useCallback((axis: 'left' | 'right' | 'timeline') => {
    const onPointerMove = (event: PointerEvent) => {
      if (axis === 'left') {
        setLeftWidth(Math.min(420, Math.max(220, event.clientX)));
        return;
      }
      if (axis === 'right') {
        setRightWidth(Math.min(520, Math.max(300, window.innerWidth - event.clientX)));
        return;
      }
      setTimelineHeight(Math.min(window.innerHeight * 0.58, Math.max(220, window.innerHeight - event.clientY)));
    };
    const onPointerUp = () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
    document.body.style.cursor = axis === 'timeline' ? 'row-resize' : 'col-resize';
    document.body.style.userSelect = 'none';
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
  }, []);

  return (
    <main
      className={cn(
        'relative grid h-screen w-screen overflow-hidden bg-[var(--lab-bg)] text-[var(--lab-text)]',
        '[grid-template-areas:"topbar_topbar_topbar""library_viewport_inspector""timeline_timeline_timeline"]',
        className,
      )}
      style={{
        gridTemplateColumns: `${leftWidth}px minmax(0, 1fr) ${rightWidth}px`,
        gridTemplateRows: `44px minmax(0, 1fr) ${timelineHeight}px`,
      }}
    >
      <header className="[grid-area:topbar] border-b border-[var(--lab-border)] bg-[var(--lab-panel)]">
        {topbar}
      </header>
      <aside className="[grid-area:library] overflow-hidden border-r border-[var(--lab-border)] bg-[var(--lab-panel)]">
        {library}
      </aside>
      <section className="relative min-h-0 overflow-hidden bg-[var(--lab-bg)] [grid-area:viewport]">{viewport}</section>
      <aside className="[grid-area:inspector] overflow-hidden border-l border-[var(--lab-border)] bg-[var(--lab-panel)]">
        {inspector}
      </aside>
      <section className="min-h-0 overflow-hidden border-t border-[var(--lab-border)] bg-[var(--lab-panel-2)] [grid-area:timeline]">
        {timeline}
      </section>
      <button
        type="button"
        className="group absolute bottom-0 top-11 z-20 w-1.5 -translate-x-1/2 cursor-col-resize bg-transparent transition-colors hover:bg-[var(--lab-cyan)]/30 active:bg-[var(--lab-cyan)]/60"
        style={{ left: leftWidth }}
        aria-label="Resize library panel"
        onPointerDown={() => startResize('left')}
      >
        <span className="pointer-events-none absolute left-1/2 top-1/2 h-8 w-px -translate-x-1/2 -translate-y-1/2 rounded bg-[var(--lab-border-strong)] opacity-0 group-hover:opacity-100" aria-hidden />
      </button>
      <button
        type="button"
        className="group absolute bottom-0 top-11 z-20 w-1.5 translate-x-1/2 cursor-col-resize bg-transparent transition-colors hover:bg-[var(--lab-cyan)]/30 active:bg-[var(--lab-cyan)]/60"
        style={{ right: rightWidth }}
        aria-label="Resize inspector panel"
        onPointerDown={() => startResize('right')}
      >
        <span className="pointer-events-none absolute left-1/2 top-1/2 h-8 w-px -translate-x-1/2 -translate-y-1/2 rounded bg-[var(--lab-border-strong)] opacity-0 group-hover:opacity-100" aria-hidden />
      </button>
      <button
        type="button"
        className="group absolute left-0 right-0 z-20 h-1.5 translate-y-1/2 cursor-row-resize bg-transparent transition-colors hover:bg-[var(--lab-cyan)]/30 active:bg-[var(--lab-cyan)]/60"
        style={{ bottom: timelineHeight }}
        aria-label="Resize timeline panel"
        onPointerDown={() => startResize('timeline')}
      >
        <span className="pointer-events-none absolute left-1/2 top-1/2 h-px w-12 -translate-x-1/2 -translate-y-1/2 rounded bg-[var(--lab-border-strong)] opacity-0 group-hover:opacity-100" aria-hidden />
      </button>
    </main>
  );
}
