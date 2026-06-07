/** Shared geometry for loading handoff + landing orbital SDF field (Figma 1146:251). */

export const LANDING_ORBITAL_TILT_DEG = -47;
export const LANDING_ORBITAL_TILT_RAD = (LANDING_ORBITAL_TILT_DEG * Math.PI) / 180;

/** Center ellipse stroke draw-on duration (loading handoff + landing). */
export const LANDING_ORBITAL_DRAW_MS = 720;
/** Hold frozen Lissajous pose before the center stroke begins (ms). */
export const LANDING_ORBITAL_HANDOFF_HOLD_MS = 180;
/** Brief settle after landing mount before side ellipses slide in (ms). */
export const LANDING_POST_MOUNT_SETTLE_MS = 200;

/** Intro duration: center hold, then side ellipses slide in (ms). */
export const LANDING_ORBITAL_INTRO_MS = 900;
export const LANDING_ORBITAL_CENTER_HOLD_MS = 180;

/** SVG path for center orbital ring (Figma 1146:251). */
export const LANDING_ORBITAL_RING_PATH =
  'M451.773 10C572.14 10 681.601 32.9576 761.344 70.5146C840.305 107.704 893.547 161.056 893.547 223.355C893.547 285.655 840.305 339.007 761.344 376.196C681.601 413.753 572.14 436.711 451.773 436.711C331.407 436.711 221.945 413.753 142.202 376.196C63.2409 339.007 10 285.655 10 223.355C10 161.056 63.2409 107.704 142.202 70.5146C221.945 32.9575 331.407 10 451.773 10Z';

/** Side ellipse slide-in starts after landing mount settle + center hold. */
export const LANDING_ORBITAL_SIDE_INTRO_DELAY_MS =
  LANDING_POST_MOUNT_SETTLE_MS + LANDING_ORBITAL_CENTER_HOLD_MS;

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
    center: [0.235, 0.52],
    radii: [0.255, 0.12],
    enterFrom: [0.06, -0.28],
  },
  {
    id: 'center',
    center: [0.5, 0.54],
    radii: [0.268, 0.125],
    enterFrom: [0.5, 0.54],
  },
  {
    id: 'right',
    center: [0.765, 0.5],
    radii: [0.26, 0.12],
    enterFrom: [0.94, 1.28],
  },
] as const;

export const LANDING_ORBITAL_HANDOFF_SCALE = 1.65;

/** Ease-out cubic for intro progress. */
export function easeOrbitalIntro(t: number): number {
  const x = Math.min(Math.max(t, 0), 1);
  return 1 - Math.pow(1 - x, 3);
}

/** Side ellipses start moving after landing mount settle + center hold. */
export function getOrbitalIntroProgress(elapsedMs: number, reducedMotion: boolean): number {
  if (reducedMotion) return 1;
  if (elapsedMs <= LANDING_ORBITAL_SIDE_INTRO_DELAY_MS) return 0;
  const slideMs = LANDING_ORBITAL_INTRO_MS - LANDING_ORBITAL_CENTER_HOLD_MS;
  const slideElapsed = elapsedMs - LANDING_ORBITAL_SIDE_INTRO_DELAY_MS;
  return easeOrbitalIntro(slideElapsed / slideMs);
}
