import { useEffect, useRef } from 'react';

const SITE_CHROME_DESIGN_WIDTH = 1348;

/** scale() rejects vw inside calc — publish a unitless scale on the layer root. */
export function useSiteChromeScale<T extends HTMLElement>() {
  const ref = useRef<T>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;

    const update = () => {
      const scale = Math.min(1, window.innerWidth / SITE_CHROME_DESIGN_WIDTH);
      node.style.setProperty('--site-chrome-scale', String(scale));
      const app = node.closest<HTMLElement>('.app');
      app?.style.setProperty('--site-chrome-scale', String(scale));
    };

    update();
    window.addEventListener('resize', update, { passive: true });
    return () => window.removeEventListener('resize', update);
  }, []);

  return ref;
}
