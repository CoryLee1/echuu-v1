import { useEffect, useRef } from 'react';
import {
  generateLoadingLissajousPath,
  getHeroBrandLissajousShape,
} from '../lib/loading-lissajous';

type HeroBrandLissajousMarkProps = {
  className?: string;
};

/** 24×24 header mark — sketch.js STAGE_LOADING params (energy=0), same curve math as opening loader. */
export function HeroBrandLissajousMark({ className }: HeroBrandLissajousMarkProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const pathRef = useRef<SVGPathElement>(null);

  useEffect(() => {
    let frameId = 0;
    const startedAt = performance.now();

    const tick = (now: number) => {
      const shape = getHeroBrandLissajousShape(now - startedAt);

      if (pathRef.current) {
        pathRef.current.setAttribute('d', generateLoadingLissajousPath(shape));
      }
      if (svgRef.current) {
        svgRef.current.style.setProperty('--hero-brand-lissajous-glow', `${shape.glow}`);
      }

      frameId = window.requestAnimationFrame(tick);
    };

    frameId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frameId);
  }, []);

  return (
    <svg
      ref={svgRef}
      className={className}
      viewBox="0 0 100 100"
      width={24}
      height={24}
      role="img"
      aria-labelledby="hero-brand-lissajous-title"
    >
      <title id="hero-brand-lissajous-title">Echuu Lissajous mark</title>
      <path
        ref={pathRef}
        fill="none"
        stroke="rgba(246, 255, 252, 0.96)"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
