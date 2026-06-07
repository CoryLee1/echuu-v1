/** Shared geometry for loading handoff + landing orbital SDF field (Figma 1146:251). */

export const LANDING_ORBITAL_TILT_DEG = -47;
export const LANDING_ORBITAL_TILT_RAD = (LANDING_ORBITAL_TILT_DEG * Math.PI) / 180;

/** Intro duration: center hold, then side ellipses slide in (ms). */
export const LANDING_ORBITAL_INTRO_MS = 900;
export const LANDING_ORBITAL_CENTER_HOLD_MS = 180;

/** Normalized screen-space ellipse (center xy, radii rx/ry, 0–1 coords). */
export type OrbitalEllipseDef = {
  id: 'left' | 'center' | 'right';
  center: readonly [number, number];
  radii: readonly [number, number];
  /** Slide-in start (intro progress 0). */
  enterFrom: readonly [number, number];
};

export const LANDING_ORBITAL_ELLIPSES: readonly OrbitalEllipseDef[] = [
  {
    id: 'left',
    center: [0.26, 0.5],
    radii: [0.22, 0.105],
    enterFrom: [0.08, -0.22],
  },
  {
    id: 'center',
    center: [0.5, 0.5],
    radii: [0.24, 0.112],
    enterFrom: [0.5, 0.5],
  },
  {
    id: 'right',
    center: [0.74, 0.5],
    radii: [0.23, 0.108],
    enterFrom: [0.92, 1.22],
  },
] as const;

export const LANDING_ORBITAL_HANDOFF_SCALE = 1.65;

/** Ease-out cubic for intro progress. */
export function easeOrbitalIntro(t: number): number {
  const x = Math.min(Math.max(t, 0), 1);
  return 1 - Math.pow(1 - x, 3);
}

/** Side ellipses start moving after center hold. */
export function getOrbitalIntroProgress(elapsedMs: number, reducedMotion: boolean): number {
  if (reducedMotion) return 1;
  if (elapsedMs <= LANDING_ORBITAL_CENTER_HOLD_MS) return 0;
  const slideMs = LANDING_ORBITAL_INTRO_MS - LANDING_ORBITAL_CENTER_HOLD_MS;
  return easeOrbitalIntro((elapsedMs - LANDING_ORBITAL_CENTER_HOLD_MS) / slideMs);
}
