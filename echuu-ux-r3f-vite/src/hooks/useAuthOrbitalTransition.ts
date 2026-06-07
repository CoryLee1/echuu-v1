import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AUTH_ORBITAL_PHASE_DURATIONS,
  getNextAuthOrbitalPhase,
  type AuthOrbitalPhase,
} from '../lib/auth-orbital-config';

export type AuthTarget = 'login' | 'signup';

export function useAuthOrbitalTransition(
  reducedMotion: boolean,
  onReachReady: (target: AuthTarget) => void,
) {
  const [phase, setPhase] = useState<AuthOrbitalPhase>('idle');
  const [target, setTarget] = useState<AuthTarget | null>(null);
  const onReachReadyRef = useRef(onReachReady);
  onReachReadyRef.current = onReachReady;

  const start = useCallback(
    (nextTarget: AuthTarget) => {
      setTarget(nextTarget);
      if (reducedMotion) {
        setPhase('ready');
        onReachReadyRef.current(nextTarget);
        return;
      }
      setPhase('collapse');
    },
    [reducedMotion],
  );

  const reset = useCallback(() => {
    setPhase('idle');
    setTarget(null);
  }, []);

  const skipToReady = useCallback((nextTarget: AuthTarget) => {
    setTarget(nextTarget);
    setPhase('ready');
  }, []);

  useEffect(() => {
    if (phase === 'idle' || phase === 'ready') return undefined;

    const duration = AUTH_ORBITAL_PHASE_DURATIONS[phase];
    const timerId = window.setTimeout(() => {
      const next = getNextAuthOrbitalPhase(phase);
      setPhase(next);
      if (next === 'ready' && target) {
        onReachReadyRef.current(target);
      }
    }, duration);

    return () => window.clearTimeout(timerId);
  }, [phase, target]);

  const isTransitioning = phase !== 'idle' && phase !== 'ready';

  return {
    phase,
    target,
    start,
    reset,
    skipToReady,
    isTransitioning,
  };
}
