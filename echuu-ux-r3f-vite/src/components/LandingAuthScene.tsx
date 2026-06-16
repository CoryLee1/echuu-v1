import { LockKeyhole, Mail } from 'lucide-react';
import { memo, useRef, type FormEvent } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { LANDING_HERO_FIGMA_1146 } from '../data/landingHeroAssets';
import type { AuthOrbitalPhase } from '../lib/auth-orbital-config';
import { LandingHeroVrm } from './LandingHeroVrm';
import { OrbitalDrawRing } from './OrbitalDrawRing';

gsap.registerPlugin(useGSAP);

export type LandingAuthMode = 'login' | 'signup';

type LandingAuthSceneProps = {
  mode: LandingAuthMode;
  phase: AuthOrbitalPhase;
  instant?: boolean;
  email: string;
  password: string;
  onEmailChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
  onAuthSubmit: () => void;
  onSwitchMode: (mode: LandingAuthMode) => void;
  onSideLinkClick: () => void;
};

export const LandingAuthScene = memo(function LandingAuthScene({
  mode,
  phase,
  instant = false,
  email,
  password,
  onEmailChange,
  onPasswordChange,
  onAuthSubmit,
  onSwitchMode,
  onSideLinkClick,
}: LandingAuthSceneProps) {
  const sceneRef = useRef<HTMLDivElement>(null);
  const title =
    mode === 'signup' ? 'Create Your Own Account' : 'Login your Own Account';
  const arcPathId = `authArcPath-${mode}`;
  const showDecor =
    instant ||
    phase === 'flatten' ||
    phase === 'dragRing' ||
    phase === 'content' ||
    phase === 'ready';
  const showContent = instant || phase === 'content' || phase === 'ready';
  const decorPhase = instant ? 'ready' : phase;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    onAuthSubmit();
  };

  useGSAP(
    () => {
      if (!showContent) return;
      const q = gsap.utils.selector(sceneRef);
      const direction = mode === 'signup' ? 1 : -1;
      const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
      tl.fromTo(
        q('.landing-auth-card, .landing-auth-arc-title'),
        { autoAlpha: 0.72, x: 18 * direction, y: 8, filter: 'blur(3px)' },
        { autoAlpha: 1, x: 0, y: 0, filter: 'blur(0px)', duration: instant ? 0 : 0.52, stagger: 0.04, clearProps: 'transform,filter,opacity,visibility' },
      ).fromTo(
        q('.landing-auth-hero-decor__tilt, .landing-auth-hero-decor__character'),
        {
          rotate: direction > 0 ? 1.8 : -1.8,
          scale: 0.992,
          transformOrigin: '50% 50%',
        },
        {
          rotate: 0,
          scale: 1,
          duration: instant ? 0 : 0.7,
          clearProps: 'transform',
        },
        '<',
      );

      return () => tl.kill();
    },
    { scope: sceneRef, dependencies: [mode, showContent, instant] },
  );

  if (!showDecor && !showContent) return null;

  return (
    <div ref={sceneRef} className={`landing-auth-scene landing-auth-scene--${mode}`}>
      {showDecor ? (
        <div
          className={`landing-auth-hero-decor landing-auth-hero-decor--phase-${decorPhase}${instant ? ' landing-auth-hero-decor--instant' : ''}`}
          aria-hidden
        >
          <div className="landing-auth-hero-decor__middle">
            <div className="landing-auth-hero-decor__tilt">
              <img
                className="landing-auth-hero-decor__fill"
                src={LANDING_HERO_FIGMA_1146.ellipseCenterB}
                alt=""
              />
              <OrbitalDrawRing
                className="landing-auth-hero-decor__ring-svg landing-orbital-static-ring landing-orbital-static-ring--center"
                gradientId="landing-auth-main-ring-gradient"
              />
            </div>
          </div>
          <div className="landing-auth-hero-decor__lower-ring-wrap">
            <OrbitalDrawRing
              className="landing-auth-hero-decor__lower-ring-svg landing-orbital-static-ring"
              gradientId="landing-auth-lower-ring-gradient"
              drawOn
            />
          </div>
          <LandingHeroVrm className="landing-auth-hero-decor__character landing-auth-hero-decor__vrm" variant="auth" tone="light" />
        </div>
      ) : null}

      {showContent ? (
        <>
          <button
            type="button"
            className="landing-auth-side-link landing-auth-ui-reveal"
            onClick={onSideLinkClick}
          >
            {mode === 'signup' ? 'Sign UP' : 'Log in'}
          </button>
          <button
            type="button"
            className="landing-auth-side-play landing-auth-ui-reveal"
            onClick={onAuthSubmit}
            aria-label={mode === 'signup' ? 'Sign up' : 'Log in'}
          >
            <img src={LANDING_HERO_FIGMA_1146.play} alt="" />
          </button>
          <div className="landing-auth-arc-title landing-auth-ui-reveal" aria-hidden="true">
            <svg viewBox="0 0 912.47 432.191" xmlns="http://www.w3.org/2000/svg" className="landing-auth-arc-svg">
              <defs>
                <path id={arcPathId} d="M 184 350 C 318 424 594 424 728 350" fill="none" />
              </defs>
              <text dy="-4">
                <textPath href={`#${arcPathId}`} startOffset="50%" textAnchor="middle">
                  {title}
                </textPath>
              </text>
            </svg>
          </div>
          <h1 className="sr-only" id="landing-auth-heading">
            {title}
          </h1>
          <div className="landing-auth-stage landing-auth-ui-reveal">
            <form
              className="landing-auth-card"
              aria-labelledby="landing-auth-heading"
              onSubmit={handleSubmit}
            >
              <div className="landing-auth-fields">
                <label className="landing-auth-label landing-auth-label--email">
                  <span className="landing-auth-label__text">
                    <Mail className="landing-auth-label__icon" size={14} strokeWidth={1.75} aria-hidden />
                    Email :
                  </span>
                  <input
                    type="email"
                    name="email"
                    autoComplete="email"
                    value={email}
                    onChange={(event) => onEmailChange(event.target.value)}
                  />
                </label>
                <label className="landing-auth-label landing-auth-label--password">
                  <span className="landing-auth-label__text">
                    <LockKeyhole className="landing-auth-label__icon" size={14} strokeWidth={1.75} aria-hidden />
                    Password :
                  </span>
                  <input
                    type="password"
                    name="password"
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(event) => onPasswordChange(event.target.value)}
                  />
                </label>
                <button type="submit" className="landing-auth-submit">
                  {mode === 'signup' ? 'Sign UP' : 'Log in'}
                </button>
              </div>
              <button type="button" className="landing-auth-google" onClick={onAuthSubmit}>
                <span className="landing-auth-google__mark">G</span>
                <span className="landing-auth-google__label">Continue with google</span>
              </button>
              <p className="landing-auth-switch">
                Already have account? Click{' '}
                <button
                  type="button"
                  onClick={() => onSwitchMode(mode === 'signup' ? 'login' : 'signup')}
                >
                  Here
                </button>
                {mode === 'signup' ? ' to Log in' : ' to Sign UP'}
              </p>
            </form>
          </div>
        </>
      ) : null}
    </div>
  );
});
