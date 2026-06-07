import { memo, type CSSProperties } from 'react';
import {
  LANDING_ORBITAL_RING_PATH,
  LANDING_ORBITAL_RING_STROKE,
  LANDING_ORBITAL_RING_VIEWBOX,
} from '../lib/landing-orbital-config';

type OrbitalDrawRingProps = {
  className?: string;
  style?: CSSProperties;
};

export const OrbitalDrawRing = memo(function OrbitalDrawRing({
  className = '',
  style,
}: OrbitalDrawRingProps) {
  return (
    <svg
      className={`landing-orbital-draw-ring${className ? ` ${className}` : ''}`}
      viewBox={LANDING_ORBITAL_RING_VIEWBOX}
      preserveAspectRatio="none"
      aria-hidden="true"
      style={style}
    >
      <defs>
        <linearGradient
          id="landing-orbital-draw-gradient"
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
        stroke="url(#landing-orbital-draw-gradient)"
        strokeWidth={LANDING_ORBITAL_RING_STROKE}
      />
    </svg>
  );
});
