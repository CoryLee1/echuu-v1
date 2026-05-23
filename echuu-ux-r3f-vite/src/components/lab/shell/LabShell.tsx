import type { ReactNode } from 'react';
import { useCallback, useEffect, useState } from 'react';
import { LabGlass } from '../ui/LabGlass';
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
        '[grid-template-areas:"topbar_topbar_topbar_topbar_topbar""library_resize-left_viewport_resize-right_inspector""timeline-resize_timeline-resize_timeline-resize_timeline-resize_timeline-resize""timeline_timeline_timeline_timeline_timeline"]',
        className,
      )}
      style={{
        gridTemplateColumns: `${leftWidth}px 8px minmax(0, 1fr) 8px ${rightWidth}px`,
        gridTemplateRows: `44px minmax(0, 1fr) 8px ${timelineHeight}px`,
      }}
    >
      <header data-tour="topbar" className="[grid-area:topbar] overflow-hidden border-b border-[var(--lab-border)]">
        <LabGlass variant="panel" className="h-full w-full">{topbar}</LabGlass>
      </header>
      <aside data-tour="library" className="[grid-area:library] overflow-hidden border-r border-[var(--lab-border)]">
        <LabGlass variant="panel" className="h-full w-full">{library}</LabGlass>
      </aside>
      <section data-tour="viewport" className="relative min-h-0 overflow-hidden bg-transparent [grid-area:viewport]">{viewport}</section>
      <aside data-tour="inspector" className="[grid-area:inspector] overflow-hidden border-l border-[var(--lab-border)]">
        <LabGlass variant="panel" className="h-full w-full">{inspector}</LabGlass>
      </aside>
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize library panel"
        className="group [grid-area:resize-left] cursor-col-resize bg-transparent"
        onPointerDown={() => startResize('left')}
      >
        <div className="h-full w-full bg-[var(--lab-border)] opacity-45 transition group-hover:opacity-90" />
      </div>
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize inspector panel"
        className="group [grid-area:resize-right] cursor-col-resize bg-transparent"
        onPointerDown={() => startResize('right')}
      >
        <div className="h-full w-full bg-[var(--lab-border)] opacity-45 transition group-hover:opacity-90" />
      </div>
      <div
        role="separator"
        aria-orientation="horizontal"
        aria-label="Resize timeline panel"
        className="group [grid-area:timeline-resize] cursor-row-resize bg-transparent"
        onPointerDown={() => startResize('timeline')}
      >
        <div className="h-full w-full bg-[var(--lab-border)] opacity-45 transition group-hover:opacity-90" />
      </div>
      <section data-tour="timeline" className="min-h-0 overflow-hidden border-t border-[var(--lab-border)] [grid-area:timeline]">
        <LabGlass variant="panel" className="h-full w-full">{timeline}</LabGlass>
      </section>
    </main>
  );
}
