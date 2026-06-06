import { useEffect, useState } from 'react';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';
import { useSiteChromeScale } from '../hooks/useSiteChromeScale';
import { getSiteChromeActions } from '../lib/siteChromeActions';
import { LandingFooter } from './LandingFooter';
import { LandingHeader } from './LandingHeader';

type SiteChromeLayerProps = {
  footerVariant?: 'default' | 'auth';
  onPlayground: () => void;
  onProfileFallback: () => void;
};

/** Loading 之后全站常驻顶栏 + 底栏（与 shared-sky 同级） */
export function SiteChromeLayer({ footerVariant = 'default', onPlayground, onProfileFallback }: SiteChromeLayerProps) {
  const reduceMotion = usePrefersReducedMotion();
  const layerRef = useSiteChromeScale<HTMLDivElement>();
  const [entered, setEntered] = useState(reduceMotion);

  useEffect(() => {
    if (reduceMotion) {
      setEntered(true);
      return;
    }
    const timer = window.setTimeout(() => setEntered(true), 520);
    return () => window.clearTimeout(timer);
  }, [reduceMotion]);

  const handleAbout = () => {
    getSiteChromeActions().onAbout?.();
  };

  const handleProfile = () => {
    const registered = getSiteChromeActions().onProfile;
    if (registered) {
      registered();
      return;
    }
    onProfileFallback();
  };

  const layerClassName = [
    'site-chrome-layer',
    entered ? 'is-entered' : '',
    reduceMotion ? 'is-reduced-motion' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div ref={layerRef} className={layerClassName} aria-hidden={false}>
      <LandingHeader onAbout={handleAbout} onPlayground={onPlayground} onProfile={handleProfile} />
      <LandingFooter variant={footerVariant} />
    </div>
  );
}
