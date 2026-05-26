import { useTimelineStore } from '../../store/useTimelineStore';
import { useKeyframeStore } from '../../store/useKeyframeStore';
import { cn } from '../../ui/utils';
import { useI18n } from '../../../../hooks/use-i18n';

type Props = {
  id: string;
  value: number;
  className?: string;
  title?: string;
};

export function KeyframeButton({ id, value, className, title }: Props) {
  const { t } = useI18n();
  const currentFrame = useTimelineStore((state) => state.currentFrame);
  const trackLength = useKeyframeStore((state) => state.tracks[id]?.length ?? 0);
  const isOn = useKeyframeStore((state) =>
    state.tracks[id]?.some((key) => key.frame === currentFrame) ?? false,
  );

  const handleClick = () => {
    const store = useKeyframeStore.getState();
    if (isOn) store.removeKey(id, currentFrame);
    else store.setKey(id, currentFrame, value);
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      title={title ?? (isOn ? t('delete_keyframe') : t('add_keyframe_here'))}
      aria-pressed={isOn}
      className={cn(
        'group relative inline-flex h-5 w-5 shrink-0 items-center justify-center rounded',
        'text-[var(--lab-text-mute)] transition-colors hover:text-[var(--lab-cyan)]',
        isOn && 'text-[var(--lab-cyan)]',
        trackLength > 0 && !isOn && 'text-[var(--lab-cyan)]/60',
        className,
      )}
    >
      <span
        aria-hidden
        className={cn(
          'block h-2 w-2 rotate-45 border border-current transition-colors',
          isOn ? 'bg-current' : 'bg-transparent',
        )}
      />
    </button>
  );
}
