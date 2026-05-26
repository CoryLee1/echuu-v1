import { useEffect } from 'react';
import { Move3d, Rotate3d, Scale3d, X } from 'lucide-react';
import { cn } from '../ui/utils';
import { useI18n } from '../../../hooks/use-i18n';

type Mode = 'translate' | 'rotate' | 'scale' | null;

type Props = {
  mode: Mode;
  onChange: (next: Mode) => void;
};

export function GizmoToolbar({ mode, onChange }: Props) {
  const { t } = useI18n();

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const key = event.key.toLowerCase();
      if (key === 'w') onChange('translate');
      else if (key === 'e') onChange('rotate');
      else if (key === 'r') onChange('scale');
      else if (key === 'q' || key === 'escape') onChange(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onChange]);

  const button = (next: Exclude<Mode, null>, icon: React.ReactNode, label: string, hotkey: string) => (
    <button
      type="button"
      onClick={() => onChange(mode === next ? null : next)}
      className={cn(
        'flex h-7 w-7 items-center justify-center rounded-md text-[var(--lab-text-mute)] transition',
        mode === next
          ? 'bg-[var(--lab-cyan)] text-[var(--lab-bg)]'
          : 'hover:bg-[var(--lab-panel-2)] hover:text-[var(--lab-text)]',
      )}
      title={`${label} (${hotkey})`}
      aria-label={label}
      aria-pressed={mode === next}
    >
      {icon}
    </button>
  );

  return (
    <div className="pointer-events-auto absolute right-3 top-3 z-10 flex items-center gap-1 rounded-md border border-[var(--lab-border)] bg-[rgba(255,255,255,0.55)] p-1 backdrop-blur-md shadow-sm">
      {button('translate', <Move3d size={14} />, t('gizmo_move'), 'W')}
      {button('rotate', <Rotate3d size={14} />, t('gizmo_rotate'), 'E')}
      {button('scale', <Scale3d size={14} />, t('gizmo_scale'), 'R')}
      {mode ? (
        <>
          <span className="mx-0.5 h-4 w-px bg-[var(--lab-border)]" aria-hidden />
          <button
            type="button"
            onClick={() => onChange(null)}
            className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--lab-text-mute)] transition hover:bg-[var(--lab-panel-2)] hover:text-[var(--lab-red)]"
            title={t('gizmo_exit')}
            aria-label="Close gizmo"
          >
            <X size={14} />
          </button>
        </>
      ) : null}
    </div>
  );
}
