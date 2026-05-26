import { Diamond } from 'lucide-react';
import { Button } from '../ui/button';
import { useKeyframeStore } from '../store/useKeyframeStore';
import { useI18n } from '../../../hooks/use-i18n';

export function AutoKeyframeToggle() {
  const autoKeyframe = useKeyframeStore((state) => state.autoKeyframe);
  const toggle = useKeyframeStore((state) => state.toggleAutoKeyframe);
  const { t } = useI18n();

  return (
    <Button
      variant={autoKeyframe ? 'default' : 'secondary'}
      size="sm"
      className="h-7 whitespace-nowrap"
      onClick={toggle}
      title={autoKeyframe ? t('auto_key_on') : t('auto_key_off')}
      aria-pressed={autoKeyframe}
    >
      <Diamond size={12} className={autoKeyframe ? 'fill-current' : ''} />
      <span className="ml-1">{t('auto_key_short')}</span>
    </Button>
  );
}
