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

/** Thin SVG path for center orbital ring (Figma 1146:251 / ellipse-center-a). */
export const LANDING_ORBITAL_RING_PATH =
  'M456.235 2C581.992 2.00003 695.747 26.1478 777.986 65.1006C860.379 104.126 910.471 157.646 910.471 216.096C910.47 274.546 860.378 328.065 777.986 367.09C695.747 406.043 581.992 430.19 456.235 430.19C330.478 430.19 216.724 406.043 134.484 367.09C52.0922 328.065 2.00025 274.546 2 216.096C2 157.646 52.092 104.126 134.484 65.1006C216.724 26.1478 330.478 2 456.235 2Z';

export const LANDING_ORBITAL_RING_VIEWBOX = '0 0 912.47 432.191';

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

/** Shared orbital ring stroke in viewBox units (912.47 × 432.191). */
export const LANDING_ORBITAL_RING_STROKE = 6;
/** Peak zoom scale while the Lissajous still lives in the small loading window. */
export const LANDING_ORBITAL_ZOOM_PEAK_SCALE = 1.65;
/**
 * Final parametric Lissajous scale before it switches to the real orbital path.
 * The math curve has radius 32 in a 100x100 viewBox, so 50 / 32 fills the box.
 */
export const LANDING_ORBITAL_HANDOFF_SCALE = 50 / 32;

/** Screen-pixel stroke for Lissajous at handoff; matches the shared ring visual weight. */
export const LISSAJOUS_HANDOFF_STROKE_PX = 6;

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
