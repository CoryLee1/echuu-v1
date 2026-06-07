import { memo, type CSSProperties } from 'react';
import {
  LANDING_ORBITAL_RING_PATH,
  LANDING_ORBITAL_RING_STROKE,
  LANDING_ORBITAL_RING_VIEWBOX,
} from '../lib/landing-orbital-config';

type OrbitalDrawRingProps = {
  className?: string;
  style?: CSSProperties;
  /** Unique gradient id when multiple rings share the DOM (avoids url(#…) collisions). */
  gradientId?: string;
  /** When true, path stays hidden until draw animation runs (stroke-only handoff ring). */
  drawOn?: boolean;
};

export const OrbitalDrawRing = memo(function OrbitalDrawRing({
  className = '',
  style,
  gradientId = 'landing-orbital-draw-gradient',
  drawOn = false,
}: OrbitalDrawRingProps) {
  const drawClass = drawOn ? ' landing-orbital-draw-ring--draw-on' : '';
  return (
    <svg
      className={`landing-orbital-draw-ring${drawClass}${className ? ` ${className}` : ''}`}
      viewBox={LANDING_ORBITAL_RING_VIEWBOX}
      preserveAspectRatio="none"
      aria-hidden="true"
      style={style}
    >
      <defs>
        <linearGradient
          id={gradientId}
          x1="504.393"
          y1="426.711"
          x2="241.935"
          y2="232.851"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="white" />
          <stop offset="0.533654" stopColor="#A1FFB4" />
          <stop offset="1" stopColor="#8BFFEA" />
        </linearGradient>
      </defs>
      <path
        d={LANDING_ORBITAL_RING_PATH}
        pathLength={1}
        stroke={`url(#${gradientId})`}
        strokeWidth={LANDING_ORBITAL_RING_STROKE}
      />
    </svg>
  );
});
