/** Auth orbital transition timing — landing three-ellipse collapse → login/signup layout. */

export type AuthOrbitalPhase = 'idle' | 'collapse' | 'flatten' | 'dragRing' | 'content' | 'ready';

export const AUTH_ORBITAL_COLLAPSE_MS = 720;
export const AUTH_ORBITAL_FLATTEN_MS = 680;
export const AUTH_ORBITAL_DRAG_RING_MS = 720;
export const AUTH_ORBITAL_CONTENT_MS = 480;

/** Final auth center ellipse tilt (Figma LogIn / SignUp). */
export const AUTH_ORBITAL_TILT_DEG = -6;

/** Landing tilt for transition start — must match LANDING_ORBITAL_TILT_DEG. */
export const AUTH_ORBITAL_LANDING_TILT_DEG = -47;

export const AUTH_ORBITAL_PHASE_DURATIONS: Record<
  Exclude<AuthOrbitalPhase, 'idle' | 'ready'>,
  number
> = {
  collapse: AUTH_ORBITAL_COLLAPSE_MS,
  flatten: AUTH_ORBITAL_FLATTEN_MS,
  dragRing: AUTH_ORBITAL_DRAG_RING_MS,
  content: AUTH_ORBITAL_CONTENT_MS,
};

export function getNextAuthOrbitalPhase(phase: AuthOrbitalPhase): AuthOrbitalPhase {
  switch (phase) {
    case 'collapse':
      return 'flatten';
    case 'flatten':
      return 'dragRing';
    case 'dragRing':
      return 'content';
    case 'content':
      return 'ready';
    default:
      return phase;
  }
}

export function getTotalAuthTransitionMs(): number {
  return (
    AUTH_ORBITAL_COLLAPSE_MS +
    AUTH_ORBITAL_FLATTEN_MS +
    AUTH_ORBITAL_DRAG_RING_MS +
    AUTH_ORBITAL_CONTENT_MS
  );
}
