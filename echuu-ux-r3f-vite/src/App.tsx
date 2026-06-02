import { Suspense, type ChangeEvent, type CSSProperties, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Camera, Mic2, Play, RotateCcw, SendHorizontal, Wifi } from 'lucide-react';
import LoadingWorld, { LoadingSky } from './components/LoadingWorld';
import { OnboardingStage } from './components/onboarding/OnboardingStage';
import { StreamMonitor } from './components/streamroom/StreamMonitor';
import { PlaygroundSky } from './components/PlaygroundSky';
import { MockAvatar } from './components/MockAvatar';
import { ReferenceStrip } from './components/ReferenceStrip';
import { StageChrome } from './components/StageChrome';
import { AudienceLiveRoom } from './components/AudienceLiveRoom';
import { PlaygroundTopChrome } from './components/PlaygroundTopChrome';
import { SiteFooterNote } from './components/SiteFooterNote';
import { CreatorDashboard, type DashboardView } from './components/CreatorDashboard';
import {
  type PlaygroundStreamCard,
  playgroundStreamCatalog,
  PLAYGROUND_CARD_BOUNDS,
  PLAYGROUND_PLAY_ICON,
  PLAYGROUND_WORLD,
} from './data/playgroundStreams';
import { LANDING_HERO_FIGMA_1146 } from './data/landingHeroAssets';
import { stageOrder, stages, type StageId } from './data/uxFlow';
import { SITE_CHROME_HEADER } from './data/siteChrome';
import { publicUrl } from './lib/publicUrl';

const voices = ['Cory soft JP', 'Angel bright EN', 'Night radio ZH'];
const streamRoomAsset = (file: string) => publicUrl(`figma/stream-room/${file}`);
const OPENING_LOADING_DURATION_MS = 30000;
const OPENING_LOADING_PROGRESS_END = 0.86;
const OPENING_LISSAJOUS_INTRO_MS = 1500;
const DEFAULT_LOADING_COLOR = {
  brightness: 1,
  contrast: 1.06,
  saturation: 1.12,
  hue: 0,
};
const streamerTools = [
  { id: 'character', label: 'Character Setting', icon: streamRoomAsset('tool-character.png') },
  { id: 'live', label: 'Live Setting', icon: streamRoomAsset('tool-tv.png') },
  { id: 'sound', label: 'Sound Setting', icon: streamRoomAsset('tool-headphones.png') },
  { id: 'scene', label: 'Scene', icon: streamRoomAsset('tool-scene.png') },
  { id: 'calendar', label: 'Calendar Memory', icon: streamRoomAsset('tool-calendar.png') },
  { id: 'webcam', label: 'Webcam Mocap', icon: streamRoomAsset('tool-webcam.png') },
] as const;

const streamerChatLines = [
  '彼岸の木：（桌子hp-1）',
  '永远的时光：再见',
  '彼岸の木：你试试跳起来呢',
  '彼岸の木：嗨着玩',
  '猫尾巴：有点破了',
  '寻找失踪已久的 JIU：嘿嘿',
  '彼岸の木：“嘿嘿”',
  '彼岸の木：他可以斜着',
  '一只白色狮子：突然发现自己是 bt',
  '猫尾巴：梅开二度',
  '一只白色狮子：当洛恩宇正腔圆的骂人时有种兴奋的感觉',
  '上善若水的袋鼠星官：去玩最 BT 的版本',
  '上善若水的袋鼠星官：经典玩的时候写着，玩完了觉得好玩',
  '主播：洛恩 Ron: I wanna avoid being trolled',
  '猫尾巴：avoid being trolled',
  '那我再跳会儿舞吧：就喜欢看紫莹玩 🐱',
  '流星雨·余生：嘿嘿耳朵',
];

type CreatorStreamPreset = {
  model: string;
  persona: string;
  topic: string;
};

function clampIndex(index: number) {
  if (index < 0) return stages.length - 1;
  if (index >= stages.length) return 0;
  return index;
}

function usePreviewHotkeys(setStageId: (id: StageId) => void, next: () => void, prev: () => void, reset: () => void, toggleRefs: () => void) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA') return;
      if (event.key >= '1' && event.key <= '6') setStageId(stageOrder[Number(event.key) - 1]);
      if (event.key === 'ArrowRight' || event.key === ' ') next();
      if (event.key === 'ArrowLeft') prev();
      if (event.key.toLowerCase() === 'r') reset();
      if (event.key.toLowerCase() === 'f') toggleRefs();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [next, prev, reset, setStageId, toggleRefs]);
}

function LoadingStage({ onComplete }: { onComplete: () => void }) {
  const [colorPanelOpen, setColorPanelOpen] = useState(false);
  const [color, setColor] = useState(DEFAULT_LOADING_COLOR);

  useEffect(() => {
    const timer = window.setTimeout(onComplete, OPENING_LOADING_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [onComplete]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA') return;
      if (event.key.toLowerCase() === 'c') {
        event.preventDefault();
        setColorPanelOpen((current) => !current);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <section className="screen loading-screen">
      <div
        className="loading-design-frame"
        style={{
          '--loading-brightness': color.brightness,
          '--loading-contrast': color.contrast,
          '--loading-saturation': color.saturation,
          '--loading-hue': `${color.hue}deg`,
        } as CSSProperties}
      >
        <div className="loading-scene-layer" aria-hidden="true">
          <Suspense fallback={<div className="loading-sky-fallback" />}>
            <LoadingSky />
          </Suspense>
        </div>
        <div className="loading-sky-soften" />
        <div className="loading-vrm-reflection" />
        <div className="loading-reveal-mask" aria-hidden="true">
          <span className="loading-mask-panel loading-mask-top" />
          <span className="loading-mask-panel loading-mask-bottom" />
          <span className="loading-mask-panel loading-mask-left" />
          <span className="loading-mask-panel loading-mask-right" />
        </div>
        <LoadingLissajousCurve />
        <div className="loading-year">2025-2026</div>
        <div className="loading-progress">
          <span />
        </div>
        <LoadingWorld />
        <div className="loading-narration">「……聞こえる？今、あなたを見つけた。」</div>
        {colorPanelOpen ? (
          <LoadingColorTuner
            value={color}
            onChange={setColor}
            onReset={() => setColor(DEFAULT_LOADING_COLOR)}
            onClose={() => setColorPanelOpen(false)}
          />
        ) : (
          <button type="button" className="loading-color-shortcut" onClick={() => setColorPanelOpen(true)} title="Open color tuner (C)">
            Color C
          </button>
        )}
      </div>
      <button className="primary floating-next" onClick={onComplete}>
        Skip opening <ArrowRight size={16} />
      </button>
    </section>
  );
}

function LoadingColorTuner({
  value,
  onChange,
  onReset,
  onClose,
}: {
  value: typeof DEFAULT_LOADING_COLOR;
  onChange: (next: typeof DEFAULT_LOADING_COLOR) => void;
  onReset: () => void;
  onClose: () => void;
}) {
  const update = (key: keyof typeof DEFAULT_LOADING_COLOR, next: number) => {
    onChange({ ...value, [key]: next });
  };

  return (
    <aside className="loading-color-tuner" aria-label="Loading color tuner">
      <div className="loading-color-tuner__head">
        <div>
          <b>Loading Color</b>
          <span>Press C</span>
        </div>
        <button type="button" onClick={onClose} aria-label="Close loading color tuner">×</button>
      </div>
      <LoadingColorSlider label="Brightness" value={value.brightness} min={0.65} max={1.35} step={0.01} onChange={(next) => update('brightness', next)} />
      <LoadingColorSlider label="Contrast" value={value.contrast} min={0.75} max={1.45} step={0.01} onChange={(next) => update('contrast', next)} />
      <LoadingColorSlider label="Saturation" value={value.saturation} min={0.6} max={1.65} step={0.01} onChange={(next) => update('saturation', next)} />
      <LoadingColorSlider label="Hue" value={value.hue} min={-40} max={40} step={1} suffix="deg" onChange={(next) => update('hue', next)} />
      <button type="button" className="loading-color-tuner__reset" onClick={onReset}>Reset</button>
    </aside>
  );
}

function LoadingColorSlider({
  label,
  value,
  min,
  max,
  step,
  suffix = '',
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  suffix?: string;
  onChange: (next: number) => void;
}) {
  return (
    <label className="loading-color-slider">
      <span>
        {label}
        <b>{value.toFixed(step >= 1 ? 0 : 2)}{suffix}</b>
      </span>
      <input
        type="range"
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  );
}

function LoadingLissajousCurve() {
  const svgRef = useRef<SVGSVGElement>(null);
  const pathRef = useRef<SVGPathElement>(null);

  useEffect(() => {
    let frameId = 0;
    const startedAt = performance.now();

    const tick = (now: number) => {
      const elapsed = (now - startedAt) % OPENING_LOADING_DURATION_MS;
      const progress = elapsed / OPENING_LOADING_DURATION_MS;
      const shape = getLoadingLissajousShape(progress, elapsed);

      if (pathRef.current) {
        pathRef.current.setAttribute('d', generateLoadingLissajousPath(shape));
        pathRef.current.style.strokeWidth = `${shape.strokeWidth}`;
        pathRef.current.style.opacity = `${shape.opacity}`;
      }
      if (svgRef.current) {
        svgRef.current.style.setProperty('--loading-lissajous-scale', `${shape.scale}`);
        svgRef.current.style.setProperty('--loading-lissajous-opacity', `${shape.opacity}`);
        svgRef.current.style.setProperty('--loading-lissajous-glow', `${shape.glow}`);
      }

      frameId = window.requestAnimationFrame(tick);
    };

    frameId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frameId);
  }, []);

  return (
    <svg
      ref={svgRef}
      className="loading-lissajous-curve"
      viewBox="0 0 100 100"
      role="img"
      aria-labelledby="loading-lissajous-title loading-lissajous-desc"
      preserveAspectRatio="none"
    >
      <title id="loading-lissajous-title">Opening loading Lissajous curve</title>
      <desc id="loading-lissajous-desc">A staged glowing curve that draws, breathes, bursts, settles, and opens the loading scene.</desc>
      <path ref={pathRef} />
    </svg>
  );
}

function getLoadingLissajousShape(progress: number, elapsedMs: number) {
  const loadingProgress = Math.min(progress / OPENING_LOADING_PROGRESS_END, 1);
  const introProgress = Math.min(elapsedMs / OPENING_LISSAJOUS_INTRO_MS, 1);
  const burstProgress = Math.max((progress - OPENING_LOADING_PROGRESS_END) / (1 - OPENING_LOADING_PROGRESS_END), 0);
  const overlap = 0.15;
  const ratios = [
    { a: 1, b: 1 },
    { a: 1, b: 2 },
    { a: 1, b: 3 },
  ];
  let freqX = 1;
  let freqY = 1;
  let phase = 0;
  let drawLimit = Math.PI * 2 + overlap;
  let scale = 1;
  let opacity = 0.98;
  let glow = 30;
  let strokeWidth = 3.8;

  if (introProgress < 1) {
    const t = easeOutCubic(introProgress);
    drawLimit = (Math.PI * 2 + overlap) * t;
    opacity = 0.75 + t * 0.2;
    glow = 30;
  } else if (loadingProgress < 1) {
    drawLimit = Math.PI * 2 + overlap;
    freqX = 1;
    freqY = 1;
    phase = elapsedMs * 0.0015;
    glow = 30;
  } else {
    if (burstProgress < 0.55) {
      const currentFrame = burstProgress / 0.55 * 750;
      const segmentLength = 325;
      const lineIndex = Math.min(2, Math.floor(currentFrame / segmentLength));
      const remainder = Math.min(currentFrame % segmentLength, lineIndex >= 2 ? 299 : segmentLength);
      if (remainder < 300) {
        const localProgress = remainder / 299;
        freqX = ratios[lineIndex].a;
        freqY = ratios[lineIndex].b;
        phase = lerp(0, Math.PI, localProgress);
      } else {
        const transProgress = easeInOutCubic((remainder - 300) / 25);
        const nextLineIndex = Math.min(lineIndex + 1, 2);
        freqX = lerp(ratios[lineIndex].a, ratios[nextLineIndex].a, transProgress);
        freqY = lerp(ratios[lineIndex].b, ratios[nextLineIndex].b, transProgress);
        phase = lerp(Math.PI, 0, transProgress);
      }
      glow = lerp(30, 45, (remainder % segmentLength) / segmentLength);
    } else if (burstProgress < 0.78) {
      const settleProgress = easeInOutCubic((burstProgress - 0.55) / 0.23);
      freqX = 1;
      freqY = lerp(3, 1, settleProgress);
      phase = lerp(Math.PI, Math.PI / 2, settleProgress);
      glow = lerp(45, 55, settleProgress);
    } else {
      const zoomProgress = (burstProgress - 0.78) / 0.22;
      freqX = 1;
      freqY = 1;
      phase = Math.PI / 2;
      if (zoomProgress < 0.2) {
        const antProgress = easeInOutCubic(zoomProgress / 0.2);
        scale = lerp(1, 0.83, antProgress);
        glow = lerp(55, 75, antProgress);
      } else {
        const blowProgress = easeOutQuint((zoomProgress - 0.2) / 0.8);
        scale = lerp(0.83, 2.9, blowProgress);
        glow = lerp(75, 0, blowProgress);
        opacity = lerp(0.98, 0, blowProgress);
      }
    }
  }

  return { freqX, freqY, phase, drawLimit, scale, opacity, glow, strokeWidth };
}

function generateLoadingLissajousPath({
  freqX,
  freqY,
  phase,
  drawLimit,
}: {
  freqX: number;
  freqY: number;
  phase: number;
  drawLimit: number;
}) {
  const samples = 260;
  let path = '';
  for (let i = 0; i <= samples; i += 1) {
    const t = (i / samples) * Math.max(drawLimit, 0.001);
    const x = Math.sin(freqX * t + Math.PI / 2 + phase) * 32 + 50;
    const y = Math.sin(freqY * t) * 42 + 50;
    path += i === 0 ? `M ${x.toFixed(3)} ${y.toFixed(3)}` : ` L ${x.toFixed(3)} ${y.toFixed(3)}`;
  }
  return path;
}

function lerp(from: number, to: number, progress: number) {
  return from + (to - from) * progress;
}

function easeOutCubic(value: number) {
  return 1 - Math.pow(1 - Math.min(Math.max(value, 0), 1), 3);
}

function easeInOutCubic(value: number) {
  const t = Math.min(Math.max(value, 0), 1);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function easeOutQuint(value: number) {
  return 1 - Math.pow(1 - Math.min(Math.max(value, 0), 1), 5);
}

function LandingStage({
  onCreate,
  onPlayground,
  onAuthSubmit,
  initialAuth = 'home',
  onLandingShot,
}: {
  onCreate: () => void;
  onPlayground: () => void;
  onAuthSubmit: () => void;
  initialAuth?: 'home' | 'login' | 'signup';
  onLandingShot?: (shotIndex: number) => void;
}) {
  const [mode, setMode] = useState<'home' | 'login' | 'signup' | 'about'>(() =>
    initialAuth === 'login' || initialAuth === 'signup' ? initialAuth : 'home',
  );
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');

  useEffect(() => {
    if (initialAuth === 'login' || initialAuth === 'signup') {
      setMode(initialAuth);
    }
  }, [initialAuth]);

  const goLogin = () => {
    setMode('login');
    onLandingShot?.(2);
  };
  const goSignup = () => {
    setMode('signup');
    onLandingShot?.(1);
  };
  const goHome = () => {
    setMode('home');
    onLandingShot?.(0);
  };

  const isAuth = mode === 'login' || mode === 'signup';

  return (
    <section className={`screen hero-screen mode-${mode}`}>
      {isAuth ? (
        <>
          <div className="hero-sky-soften landing-auth-atmosphere-soften" aria-hidden />
          <div className="landing-auth-hero-decor" aria-hidden>
            <div className="landing-auth-hero-decor__middle">
              <div className="landing-auth-hero-decor__tilt">
                <img className="landing-auth-hero-decor__fill" src={LANDING_HERO_FIGMA_1146.ellipseCenterB} alt="" />
                <img className="landing-auth-hero-decor__ring" src={LANDING_HERO_FIGMA_1146.ellipseCenterA} alt="" />
              </div>
            </div>
            <img className="landing-auth-hero-decor__character" src={LANDING_HERO_FIGMA_1146.characterFigure} alt="" />
          </div>
          <header className="thin-header landing-auth-thin-header">
            <span className="hero-tagline-left">{SITE_CHROME_HEADER.leftTagline}</span>
            <div className="hero-brand">
              <img className="hero-brand__wing" src={LANDING_HERO_FIGMA_1146.wingMark} alt="" width={24} height={24} />
              <span className="hero-brand__title">{SITE_CHROME_HEADER.brandName} {SITE_CHROME_HEADER.brandSubtitle}</span>
            </div>
            <span className="hero-tagline-right">{SITE_CHROME_HEADER.rightTagline}</span>
            <span className="hero-email">{SITE_CHROME_HEADER.contactEmail}</span>
          </header>
          <button type="button" className="landing-auth-side-link" onClick={mode === 'signup' ? goSignup : goLogin}>
            {mode === 'signup' ? 'Sign UP' : 'Log in'}
          </button>
          <button type="button" className="landing-auth-side-play" onClick={onAuthSubmit} aria-label={mode === 'signup' ? 'Sign up' : 'Log in'}>
            <img src={LANDING_HERO_FIGMA_1146.play} alt="" />
          </button>
          <div className="landing-auth-arc-title" aria-hidden="true">
            <svg viewBox="0 0 600 200" xmlns="http://www.w3.org/2000/svg" className="landing-auth-arc-svg">
              <defs>
                <path id="authArcPath" d="M 60,40 Q 300,160 540,40" fill="none" />
              </defs>
              <text>
                <textPath href="#authArcPath" startOffset="50%" textAnchor="middle">
                  {mode === 'signup' ? 'Create Your Own Account' : 'Login your Own Account'}
                </textPath>
              </text>
            </svg>
          </div>
          <h1 className="sr-only" id="landing-auth-heading">
            {mode === 'signup' ? 'Create Your Own Account' : 'Login your Own Account'}
          </h1>
          <div className="landing-auth-stage">
            <div className="landing-auth-card" role="form" aria-labelledby="landing-auth-heading">
              <div className="landing-auth-fields">
                <label className="landing-auth-label landing-auth-label--email">
                  <span>Email :</span>
                  <input
                    type="email"
                    name="email"
                    autoComplete="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                  />
                </label>
                <label className="landing-auth-label landing-auth-label--password">
                  <span>Password :</span>
                  <input
                    type="password"
                    name="password"
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                    value={code}
                    onChange={(event) => setCode(event.target.value)}
                  />
                </label>
                <button type="button" className="landing-auth-submit" onClick={onAuthSubmit}>
                  {mode === 'signup' ? 'Sign UP' : 'Log in'}
                </button>
              </div>
              <button type="button" className="landing-auth-google" onClick={onAuthSubmit}>
                <span className="landing-auth-google__mark">G</span>
                Continue with google
              </button>
              <p className="landing-auth-switch">
                {mode === 'signup' ? 'Already have account? Click ' : 'Already have account? Click '}
                <button type="button" onClick={() => (mode === 'signup' ? goLogin() : goSignup())}>
                  Here
                </button>
                {mode === 'signup' ? ' to Log in' : ' to Sign UP'}
              </p>
            </div>
          </div>
          <SiteFooterNote variant="auth" className="landing-auth-footer-note" />
        </>
      ) : (
        <>
          <div className="hero-sky-soften" aria-hidden />
          <div className="hero-orbit hero-orbit-left" aria-hidden>
            <div className="hero-orbit__tilt hero-orbit__tilt--left">
              <img className="hero-orbit__ring" src={LANDING_HERO_FIGMA_1146.ellipseLeft} alt="" />
            </div>
          </div>
          <div className="hero-orbit hero-orbit-right" aria-hidden>
            <div className="hero-orbit__tilt hero-orbit__tilt--right">
              <img className="hero-orbit__ring" src={LANDING_HERO_FIGMA_1146.ellipseRight} alt="" />
            </div>
          </div>
          {/* 人物与播放键与椭圆同 -47° 容器对齐；hover 整体略放大并加强渐变 */}
          <div className="hero-middle-oval-stack">
            <div className="hero-middle-oval-stack__tilt">
              <img className="hero-middle-oval-stack__fill" src={LANDING_HERO_FIGMA_1146.ellipseCenterB} alt="" aria-hidden />
              <img
                className="hero-vrm-silhouette"
                src={LANDING_HERO_FIGMA_1146.characterFigure}
                alt=""
                aria-hidden
              />
              <img className="hero-middle-oval-stack__ring" src={LANDING_HERO_FIGMA_1146.ellipseCenterA} alt="" aria-hidden />
              <button type="button" className="hero-play" onClick={goLogin} aria-label="Create Streamer">
                <img src={LANDING_HERO_FIGMA_1146.play} alt="" />
              </button>
            </div>
          </div>
          <header className="thin-header">
            <span className="hero-tagline-left">{SITE_CHROME_HEADER.leftTagline}</span>
            <div className="hero-brand">
              <img className="hero-brand__wing" src={LANDING_HERO_FIGMA_1146.wingMark} alt="" width={24} height={24} />
              <span className="hero-brand__title">{SITE_CHROME_HEADER.brandName} {SITE_CHROME_HEADER.brandSubtitle}</span>
            </div>
            <span className="hero-tagline-right">{SITE_CHROME_HEADER.rightTagline}</span>
            <span className="hero-email">{SITE_CHROME_HEADER.contactEmail}</span>
          </header>
          <div className="orb-nav">
            <button type="button" className="hero-nav-button hero-about-button" onClick={() => setMode('about')}>
              About
            </button>
            <button type="button" className="hero-nav-button hero-create-button" onClick={goLogin}>
              Create Streamer
            </button>
            <button type="button" className="hero-nav-button hero-playground-button" onClick={onPlayground}>
              Playground
            </button>
            <button type="button" className="hero-nav-button hero-brandbook-button" onClick={() => window.open('#brandbook', '_blank')}>
              Brandbook
            </button>
          </div>
          {mode === 'about' ? (
            <div className="landing-copy">
              <h2>What is Echuu?</h2>
              <p>A one-take AI VTuber studio for original characters, live scenes, persona memory, and audience interaction.</p>
            </div>
          ) : null}
          <SiteFooterNote variant="default" className="footer-note" />
        </>
      )}
    </section>
  );
}

function PlaygroundStage({
  isAuthenticated,
  onEnterLive,
  onStartCreatorLive,
  onRequireLogin,
  onSignUp,
  onSignOut,
  useRootHdrBackdrop = false,
}: {
  isAuthenticated: boolean;
  onEnterLive: (card: PlaygroundStreamCard) => void;
  onStartCreatorLive: (preset: CreatorStreamPreset) => void;
  onRequireLogin: () => void;
  onSignUp: () => void;
  onSignOut: () => void;
  /** true：由 App 根部 LoadingSky 提供 HDR，此处不再挂载第二块 Canvas */
  useRootHdrBackdrop?: boolean;
}) {
  const [view, setView] = useState({ x: -760, y: -360, scale: 0.72 });
  const [drag, setDrag] = useState<{ px: number; py: number; x: number; y: number } | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [dashboardView, setDashboardView] = useState<DashboardView | null>(null);
  const [streamModalOpen, setStreamModalOpen] = useState(false);
  const [win, setWin] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 720,
  }));
  const [quickStream, setQuickStream] = useState({
    model: 'Cory default VRM',
    persona: '温柔、好奇，会主动回应观众的记忆修复型主播',
    topic: 'Late night memory repair',
  });
  const viewportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onResize = () => setWin({ w: window.innerWidth, h: window.innerHeight });
    onResize();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const visibleCards = useMemo(() => {
    const { w: bw, h: bh } = PLAYGROUND_CARD_BOUNDS;
    const width = win.w / view.scale;
    const height = win.h / view.scale;
    const minX = -view.x / view.scale - bw;
    const minY = -view.y / view.scale - bh;
    const maxX = minX + width + bw * 2;
    const maxY = minY + height + bh * 2;
    return playgroundStreamCatalog
      .filter((card) => card.x + bw > minX && card.x < maxX && card.y + bh > minY && card.y < maxY)
      .sort((a, b) => a.id.localeCompare(b.id, 'en'));
  }, [view, win]);
  const enterChannel = (card: PlaygroundStreamCard) => {
    if (!isAuthenticated) {
      onRequireLogin();
      return;
    }
    onEnterLive(card);
  };
  const openDashboard = (viewId: DashboardView) => {
    setDashboardView(viewId);
    setProfileOpen(false);
  };
  const handleProfileMenu = (viewId: DashboardView) => (isAuthenticated ? openDashboard(viewId) : onRequireLogin());
  const openStreamModal = () => {
    if (!isAuthenticated) {
      onRequireLogin();
      return;
    }
    setProfileOpen(false);
    setDashboardView(null);
    setStreamModalOpen(true);
  };
  const updateQuickStream = (field: keyof typeof quickStream) => (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setQuickStream((value) => ({ ...value, [field]: event.target.value }));
  };

  return (
    <section
      className="screen infinite-playground"
      ref={viewportRef}
      onPointerDown={(event) => setDrag({ px: event.clientX, py: event.clientY, x: view.x, y: view.y })}
      onPointerMove={(event) => {
        if (!drag) return;
        setView((value) => ({ ...value, x: drag.x + event.clientX - drag.px, y: drag.y + event.clientY - drag.py }));
      }}
      onPointerUp={() => setDrag(null)}
      onPointerLeave={() => setDrag(null)}
      onWheel={(event) => {
        const nextScale = Math.min(1.2, Math.max(0.45, view.scale - event.deltaY * 0.0007));
        setView((value) => ({ ...value, scale: nextScale }));
      }}
    >
      <div className="playground-sky-r3f-wrap" aria-hidden="true">
        {useRootHdrBackdrop ? null : <PlaygroundSky />}
        <div className="playground-sky-r3f-bloom" />
        <div className="playground-sky-r3f-mist" />
      </div>
      <PlaygroundTopChrome />
      <div className="profile-menu-root" onPointerDown={(event) => event.stopPropagation()}>
        <button className="profile-avatar-button" onClick={() => setProfileOpen((value) => !value)} aria-label="Open profile menu">
          <span className="profile-avatar-art" />
        </button>
        {profileOpen ? (
          <div className="profile-dropdown">
            {isAuthenticated ? (
              <>
                <button onClick={() => openDashboard('profile')}>PROFILE</button>
                <button onClick={() => openDashboard('channel')}>CHANNEL</button>
                <button onClick={() => openDashboard('character')}>CHARACTER</button>
                <button onClick={() => openDashboard('history')}>HISTORY</button>
                <button onClick={() => { setProfileOpen(false); window.open('#brandbook', '_blank'); }}>BRANDBOOK</button>
                <button
                  onClick={() => {
                    onSignOut();
                    setProfileOpen(false);
                  }}
                >
                  SIGN OUT
                </button>
              </>
            ) : (
              <>
                <button onClick={onSignUp}>SIGN UP</button>
                <button onClick={onRequireLogin}>LOG IN</button>
                <button onClick={() => { setProfileOpen(false); window.open('#brandbook', '_blank'); }}>BRANDBOOK</button>
              </>
            )}
          </div>
        ) : null}
      </div>
      <div
        className="canvas-world"
        style={{
          width: PLAYGROUND_WORLD.width,
          height: PLAYGROUND_WORLD.height,
          transform: `translate3d(${view.x}px, ${view.y}px, 0) scale(${view.scale})`,
        }}
      >
        {visibleCards.map((card, visibleIndex) => (
          <button
            type="button"
            className="playground-stream-oval"
            key={card.id}
            aria-label={`${card.title}, Created by ${card.author}`}
            onClick={(event) => {
              event.stopPropagation();
              enterChannel(card);
            }}
            style={{
              left: card.x,
              top: card.y,
              ['--grow-stagger' as string]: String(visibleIndex % 48),
            }}
          >
            <span className="playground-stream-oval__rotor">
              <span className="playground-stream-oval__ellipse" aria-hidden>
                <img className="playground-stream-oval__portrait" src={card.portraitSrc} alt="" loading="lazy" decoding="async" />
                <img className="playground-stream-oval__frame" src={card.frameSrc} alt="" loading="lazy" decoding="async" />
              </span>
            </span>
            <span className="playground-stream-oval__caption">
              <span className="playground-stream-oval__play">
                <img src={PLAYGROUND_PLAY_ICON} width={31} height={35} alt="" decoding="async" />
              </span>
              <span className="playground-stream-oval__meta">
                <strong>{card.title}</strong>
                <span className="playground-stream-oval__author">Created by {card.author}</span>
                <span className="playground-stream-oval__watched">{card.watched}</span>
              </span>
            </span>
          </button>
        ))}
      </div>
      <div className="playground-figma-dock" onPointerDown={(event) => event.stopPropagation()}>
        <img className="playground-figma-dock__pan" src={publicUrl('figma/playground-ux/pan.svg')} alt="" aria-hidden />
        <button type="button" className="playground-figma-dock__pill playground-figma-dock__pill--left" onClick={() => openDashboard('help')} aria-label="About">
          <img src={publicUrl('figma/playground-ux/about-btn.svg')} alt="" width={91} height={83} decoding="async" />
        </button>
        <button type="button" className="playground-figma-dock__start" onClick={openStreamModal} aria-label="开始直播">
          <img src={publicUrl('figma/playground-ux/start-stream-btn.svg')} alt="" width={168} height={142} decoding="async" />
        </button>
        <button type="button" className="playground-figma-dock__pill playground-figma-dock__pill--right" onClick={() => openDashboard('help')} aria-label="Contact">
          <img src={publicUrl('figma/playground-ux/contact-btn.svg')} alt="" width={91} height={83} decoding="async" />
        </button>
      </div>
      <p className="playground-dock-caption">
        <span className="playground-dock-caption__live">Start Live</span>
        <span className="playground-dock-caption__sub">
          Welcome to join our <em>Discord channel</em> and <strong>WeChat group</strong> to meet more creators and friends!
        </span>
      </p>
      <div className="canvas-hint">
        Drag to pan · wheel to zoom · visible {visibleCards.length} / {playgroundStreamCatalog.length} rooms (virtual)
      </div>
      {dashboardView ? (
        <CreatorDashboard activeView={dashboardView} onChange={handleProfileMenu} onClose={() => setDashboardView(null)} />
      ) : null}
      {streamModalOpen ? (
        <section
          className="quick-stream-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-stream-title"
          onPointerDown={(event) => {
            if (event.target === event.currentTarget) setStreamModalOpen(false);
          }}
        >
          <div className="quick-stream-modal-anchor" onPointerDown={(event) => event.stopPropagation()}>
            <div className="quick-stream-modal-glow">
              <div className="quick-stream-card">
                <button type="button" className="quick-stream-close" onClick={() => setStreamModalOpen(false)} aria-label="关闭">
                  ×
                </button>
                <h2 id="create-stream-title">创建直播</h2>
                <div className="quick-stream-fields">
                  <label>
                    <span>设定模型</span>
                    <select value={quickStream.model} onChange={updateQuickStream('model')}>
                      <option>Cory default VRM</option>
                      <option>Angel sample VRM</option>
                      <option>Upload new model</option>
                    </select>
                  </label>
                  <label>
                    <span>设定人设</span>
                    <textarea value={quickStream.persona} onChange={updateQuickStream('persona')} rows={3} />
                  </label>
                  <label>
                    <span>设定直播主题</span>
                    <input maxLength={20} value={quickStream.topic} onChange={updateQuickStream('topic')} />
                  </label>
                </div>
                <button
                  type="button"
                  className="quick-stream-confirm"
                  onClick={() => {
                    setStreamModalOpen(false);
                    onStartCreatorLive({
                      model: quickStream.model,
                      persona: quickStream.persona,
                      topic: quickStream.topic,
                    });
                  }}
                >
                  确认
                </button>
              </div>
            </div>
          </div>
        </section>
      ) : null}
    </section>
  );
}

function LiveStage({ onEnd, preset }: { onEnd: () => void; preset: CreatorStreamPreset | null }) {
  const [monitor, setMonitor] = useState<string | null>(null);
  const [webcam, setWebcam] = useState(false);
  const [topic, setTopic] = useState(() => preset?.topic ?? 'virtual cat-parenting');
  const [message, setMessage] = useState('');
  const [started, setStarted] = useState(false);

  useEffect(() => {
    if (preset?.topic) setTopic(preset.topic);
  }, [preset]);

  const handleTool = (id: string) => {
    if (id === 'webcam') {
      setWebcam((value) => !value);
      return;
    }
    setMonitor((value) => (value === id ? null : id));
  };

  return (
    <section className={`screen live-screen ${monitor ? 'has-monitor' : ''} ${webcam ? 'webcam-on' : ''}`}>
      <div className="live-atmosphere" aria-hidden="true" />
      <aside className="live-tools" aria-label="Streamer tools">
        {streamerTools.map((item) => (
          <button
            className={monitor === item.id || (item.id === 'webcam' && webcam) ? 'active' : ''}
            key={item.id}
            onClick={() => handleTool(item.id)}
            type="button"
          >
            {item.id === 'character' ? <Wifi className="live-tool-wifi" size={26} /> : null}
            <img src={item.icon} alt="" />
            <span>{item.label}</span>
          </button>
        ))}
      </aside>
      {monitor ? <StreamMonitor tool={monitor} onClose={() => setMonitor(null)} /> : null}
      <main className="live-stage">
        <div className="stream-preview-frame">
          <div className="stream-preview-hud">
            <span>9 : 16</span>
            <span className={started ? 'on' : ''}><i /> On Air</span>
            <button type="button" aria-label="Screenshot"><Camera size={21} /><small>Screenshot</small></button>
          </div>
          <img className="stream-avatar-art" src={streamRoomAsset('streamer-3d.png')} alt="" />
          <span className="stream-avatar-halo" aria-hidden="true" />
          <img className="stream-wing stream-wing-left" src={streamRoomAsset('wing-deco.png')} alt="" aria-hidden="true" />
          <img className="stream-wing stream-wing-right" src={streamRoomAsset('wing-deco.png')} alt="" aria-hidden="true" />
          {webcam ? <span className="stream-webcam-badge">● Webcam Mocap</span> : null}
        </div>
        <div className="stream-topic-control">
          <button type="button" onClick={() => setStarted((value) => !value)} aria-label={started ? 'Pause stream' : 'Start stream'}>
            <Play size={18} fill="currentColor" />
          </button>
          <input
            aria-label="Stream topic"
            value={topic}
            maxLength={20}
            onChange={(event) => setTopic(event.target.value)}
          />
        </div>
      </main>
      <aside className="stream-chat-panel" aria-label="Live chat panel">
        <div className="chat-title-art" aria-hidden="true">
          <span className="chat-title-wing">✦</span>
          <strong>CHAT</strong>
          <b>PANEL</b>
          <span className="chat-title-halo" />
        </div>
        <div className="chat-topic">
          <span>Streaming Topic :</span>
          <strong>{topic}</strong>
        </div>
        <div className="chat-transcript">
          {streamerChatLines.map((line) => <p key={line}>{line}</p>)}
        </div>
        <div className="chat-gifts" aria-label="Gift shortcuts">
          {['gift-letter.png', 'gift-rice.png', 'gift-croissant.png', 'gift-bun.png'].map((item) => (
            <button key={item} type="button"><img src={streamRoomAsset(item)} alt="" /></button>
          ))}
        </div>
        <form
          className="stream-chat-input"
          onSubmit={(event) => {
            event.preventDefault();
            if (message.trim()) setMessage('');
          }}
        >
          <input
            aria-label="Chat with your streamer"
            placeholder="Chat with your streamer..."
            value={message}
            onChange={(event) => setMessage(event.target.value)}
          />
          <button type="submit" aria-label="Send chat message"><SendHorizontal size={22} /></button>
          <Mic2 size={22} aria-hidden="true" />
        </form>
        <div className="stream-tool-state" aria-live="polite">
          <strong>Live Room</strong>
          <span>{preset?.persona ?? 'AI script and live controls are ready for the streamer.'}</span>
        </div>
      </aside>
      <div className="live-top-controls">
        <button className="live-toggle" type="button" aria-pressed={started} onClick={() => setStarted((value) => !value)}>
          <span />
        </button>
        <img src={streamRoomAsset('profile-avatar.png')} alt="Cory profile" />
      </div>
      <button className="live-end-button" type="button" onClick={onEnd}>End Stream</button>
    </section>
  );
}

function EndingStage({ onResume, onLeave }: { onResume: () => void; onLeave: () => void }) {
  // 真实实现 Figma 1147:2485（StreamRoom-StreamEnd-MVP）：天空/角色为图层，
  // 标题/数据/链接均为真实 DOM 文本与按钮，不再用整张 PNG 垫底。
  return (
    <section className="screen ending-screen" aria-label="Stream ended summary">
      <div className="ending-sky" aria-hidden />
      <div className="ending-haze" aria-hidden />
      <img className="ending-avatar" src={streamRoomAsset('streamer-3d.png')} alt="" aria-hidden />

      <div className="ending-card">
        <span className="ending-blob ending-blob--a" aria-hidden />
        <span className="ending-blob ending-blob--b" aria-hidden />
        <img className="ending-deco ending-deco--wings" src={publicUrl('figma/ending/ending-halo.png')} alt="" aria-hidden />
        <img className="ending-deco ending-deco--sparkle" src={publicUrl('figma/ending/ending-sparkle.png')} alt="" aria-hidden />

        <div className="ending-headline">
          <h1 className="ending-title">
            That <span className="ending-title__hit">Hiiiiit</span>!
          </h1>
          <p className="ending-subtitle">virtual cat-parenting</p>
          <p className="ending-time">23:14&nbsp;–&nbsp;23:47</p>
        </div>

        <dl className="ending-stats">
          <div><dt>You stayed</dt><span aria-hidden>·</span><dd>23 min</dd></div>
          <div><dt>Interactions</dt><span aria-hidden>·</span><dd>4</dd></div>
        </dl>
      </div>

      <nav className="ending-actions" aria-label="Stream end actions">
        <button type="button" className="ending-link" onClick={onResume}>[ Resume later ]</button>
        <button type="button" className="ending-link" onClick={onLeave}>[ Leave ]</button>
      </nav>
    </section>
  );
}

function FigmaDrivenStage({
  stageId,
  shotSrc,
  shotLabel,
  onCreate,
  onPlayground,
  onEnterLive,
  onNextShot,
  onPrevShot,
  onEnd,
  onAuthSubmit,
}: {
  stageId: StageId;
  shotSrc: string;
  shotLabel: string;
  onCreate: () => void;
  onPlayground: () => void;
  onEnterLive: () => void;
  onNextShot: () => void;
  onPrevShot: () => void;
  onEnd: () => void;
  onAuthSubmit: () => void;
}) {
  const [authForm, setAuthForm] = useState({ email: 'cory@anngel.live', code: '111111' });
  const [persona, setPersona] = useState('温柔、好奇，会主动回应观众的记忆修复型主播。');
  const [topic, setTopic] = useState('Late night memory');
  const [voice, setVoice] = useState(voices[0]);

  return (
    <section className={`screen figma-stage figma-stage-${stageId}`}>
      <img className="figma-main" key={shotSrc} src={shotSrc} alt={shotLabel} />
      <div className="figma-vignette" />
      {stageId === 'landing' ? (
        <>
          <button className="hotspot about" onClick={onPrevShot} aria-label="About" />
          <button className="hotspot create" onClick={onCreate} aria-label="Create streamer" />
          <button className="hotspot playground" onClick={onPlayground} aria-label="Playground" />
          <button className="hotspot auth-submit" onClick={onAuthSubmit} aria-label="Submit auth" />
          <button className="hotspot auth-toggle" onClick={onNextShot} aria-label="Switch login signup" />
          {shotLabel !== 'Home' ? (
            <div className="auth-live-form">
              <input
                aria-label="Email"
                placeholder="Email"
                value={authForm.email}
                onChange={(event) => setAuthForm((value) => ({ ...value, email: event.target.value }))}
              />
              <input
                aria-label="Verification code"
                placeholder="Verification code"
                value={authForm.code}
                onChange={(event) => setAuthForm((value) => ({ ...value, code: event.target.value }))}
              />
              <button onClick={onAuthSubmit}>{shotLabel === 'Sign up' ? 'Sign Up' : 'Log In'}</button>
              <button className="google-auth" onClick={onAuthSubmit}>Google</button>
              <button className="auth-mode-link" onClick={onNextShot}>
                {shotLabel === 'Sign up' ? 'Already have account? Log in' : 'Need an account? Sign up'}
              </button>
            </div>
          ) : null}
        </>
      ) : null}
      {stageId === 'playground' ? (
        <>
          <button className="hotspot channel-main" onClick={onEnterLive} aria-label="Enter channel" />
          <button className="hotspot create-live" onClick={onCreate} aria-label="Create live" />
        </>
      ) : null}
      {stageId === 'onboarding' ? (
        <>
          <div className="onboarding-progress">
            {['Model', 'Persona', 'Topic'].map((step) => (
              <span className={shotLabel === step || (shotLabel === 'Character' && step === 'Model') ? 'active' : ''} key={step}>{step}</span>
            ))}
          </div>
          {shotLabel === 'Persona' ? (
            <div className="persona-live-form">
              <label>
                人格设定
                <textarea value={persona} onChange={(event) => setPersona(event.target.value)} />
              </label>
              <button>AI continue</button>
              <button>Template</button>
            </div>
          ) : null}
          {shotLabel === 'Topic' ? (
            <div className="topic-live-form">
              <label>
                直播主题
                <input maxLength={20} value={topic} onChange={(event) => setTopic(event.target.value)} />
              </label>
              <label>
                声音
                <select value={voice} onChange={(event) => setVoice(event.target.value)}>
                  {voices.map((item) => <option key={item}>{item}</option>)}
                </select>
              </label>
              <button className="topic-send-button" onClick={onEnterLive} aria-label="Send topic and enter live">
                Send
              </button>
            </div>
          ) : null}
          {shotLabel === 'Topic' ? <button className="hotspot topic-send-hotspot" onClick={onEnterLive} aria-label="Send topic and enter live" /> : null}
          <button className="hotspot carousel-left" onClick={onPrevShot} aria-label="Previous onboarding frame" />
          <button className="hotspot carousel-right" onClick={onNextShot} aria-label="Next onboarding frame" />
          <button className="hotspot onboarding-next" onClick={shotLabel === 'Topic' ? onEnterLive : onNextShot} aria-label="Next onboarding step" />
        </>
      ) : null}
      {stageId === 'live' ? (
        <>
          <button className="hotspot live-monitor-one" onClick={onPrevShot} aria-label="Previous monitor" />
          <button className="hotspot live-monitor-two" onClick={onNextShot} aria-label="Next monitor" />
          <button className="hotspot live-end" onClick={onEnd} aria-label="End live" />
        </>
      ) : null}
    </section>
  );
}

function App() {
  const [stageId, setStageId] = useState<StageId>('loading');
  const [referenceVisible, setReferenceVisible] = useState(false);
  const [shotIndex, setShotIndex] = useState(0);
  const [isAuthenticated, setIsAuthenticated] = useState(() => localStorage.getItem('echuu-preview-auth') === 'true');
  const [audienceStream, setAudienceStream] = useState<PlaygroundStreamCard | null>(null);
  const [creatorLivePreset, setCreatorLivePreset] = useState<CreatorStreamPreset | null>(null);
  const stageIndex = stages.findIndex((stage) => stage.id === stageId);
  const stage = stages[stageIndex] ?? stages[0];

  useEffect(() => {
    if (shotIndex >= stage.shots.length) setShotIndex(0);
  }, [shotIndex, stage.shots.length]);

  const goToIndex = useCallback((index: number) => {
    setStageId(stages[clampIndex(index)].id);
    setShotIndex(0);
  }, []);
  const next = useCallback(() => goToIndex(stageIndex + 1), [goToIndex, stageIndex]);
  const prev = useCallback(() => goToIndex(stageIndex - 1), [goToIndex, stageIndex]);
  const reset = useCallback(() => goToIndex(0), [goToIndex]);
  const goLogin = useCallback(() => {
    setStageId('landing');
    setShotIndex(2);
  }, []);
  const goSignUp = useCallback(() => {
    setStageId('landing');
    setShotIndex(1);
  }, []);
  const completeAuth = useCallback(() => {
    localStorage.setItem('echuu-preview-auth', 'true');
    setIsAuthenticated(true);
    goToIndex(3);
  }, [goToIndex]);
  const signOut = useCallback(() => {
    localStorage.removeItem('echuu-preview-auth');
    setIsAuthenticated(false);
  }, []);
  const requestCreate = useCallback(() => {
    if (isAuthenticated) {
      goToIndex(3);
      return;
    }
    goLogin();
  }, [goLogin, goToIndex, isAuthenticated]);
  const enterAudienceView = useCallback((card?: PlaygroundStreamCard | null) => {
    setAudienceStream(card ?? null);
    setStageId('live');
    setShotIndex(0);
  }, []);
  const enterStreamerRoom = useCallback(() => {
    setCreatorLivePreset(null);
    setStageId('live');
    setShotIndex(1);
  }, []);
  const startCreatorLiveFromPlayground = useCallback((form: CreatorStreamPreset) => {
    setCreatorLivePreset(form);
    setStageId('live');
    setShotIndex(1);
  }, []);
  const requestChannel = useCallback(() => {
    if (isAuthenticated) {
      enterAudienceView();
      return;
    }
    goLogin();
  }, [enterAudienceView, goLogin, isAuthenticated]);

  usePreviewHotkeys(setStageId, next, prev, reset, () => setReferenceVisible((value) => !value));

  const currentShot = useMemo(() => stage.shots[shotIndex], [shotIndex, stage.shots]);
  const nextShot = useCallback(() => {
    if (stage.shots.length === 0) return;
    setShotIndex((value) => (value + 1) % stage.shots.length);
  }, [stage.shots.length]);
  const prevShot = useCallback(() => {
    if (stage.shots.length === 0) return;
    setShotIndex((value) => (value - 1 + stage.shots.length) % stage.shots.length);
  }, [stage.shots.length]);
  const isFigmaDriven = Boolean(
    currentShot && stageId !== 'loading' && stageId !== 'landing' && stageId !== 'ending' && stageId !== 'playground' && stageId !== 'live' && stageId !== 'onboarding',
  );
  const isAudienceLiveView = stageId === 'live' && shotIndex === 0;
  const [globalUserOpen, setGlobalUserOpen] = useState(false);
  const showPreviewChrome = stageId !== 'loading' && stageId !== 'landing' && stageId !== 'onboarding';
  /** 同一 R3F HDR（LoadingSky）从 App 启动即常驻，后续页面只切换调色 class，不卸载 Canvas。 */
  const usesSharedSky = true;
  const sharedSkyVariant =
    stageId === 'playground'
      ? 'playground'
      : stageId === 'live'
        ? 'live'
        : stageId === 'loading'
          ? 'loading'
          : 'landing';
  const isLandingView = stageId === 'landing';
  const hasVisibleStage =
    stageId === 'loading' ||
    (isFigmaDriven && Boolean(currentShot)) ||
    (!isFigmaDriven && stageId === 'landing') ||
    (!isFigmaDriven && stageId === 'playground') ||
    (!isFigmaDriven && stageId === 'onboarding') ||
    (!isFigmaDriven && stageId === 'live') ||
    stageId === 'ending';

  return (
    <div
      className={`app ${usesSharedSky ? 'has-shared-sky' : ''} ${isLandingView ? 'is-landing' : ''} ${isFigmaDriven ? 'is-figma-driven' : ''} ${stageId === 'playground' ? 'is-playground' : ''} ${stageId === 'live' && shotIndex === 0 ? 'is-audience-live' : ''} ${stageId === 'live' && shotIndex !== 0 ? 'is-streamer-live' : ''}`}
    >
      <div className={`shared-sky-backdrop shared-sky-backdrop--${sharedSkyVariant}`} aria-hidden="true">
        <LoadingSky />
      </div>
      {showPreviewChrome && stageId !== 'playground' ? (
        <div className="global-user-menu">
          <button className="profile-avatar-button" onClick={() => setGlobalUserOpen((value) => !value)} aria-label="Open user menu">
            <span className="profile-avatar-art" />
          </button>
          {globalUserOpen ? (
            <div className="profile-dropdown">
              {isAuthenticated ? (
                <>
                  <button onClick={() => { setGlobalUserOpen(false); goToIndex(2); }}>PROFILE</button>
                  <button onClick={() => { setGlobalUserOpen(false); goToIndex(2); }}>CHANNEL</button>
                  <button onClick={() => { setGlobalUserOpen(false); goToIndex(2); }}>CHARACTER</button>
                  <button onClick={() => { setGlobalUserOpen(false); goToIndex(2); }}>HISTORY</button>
                  <button onClick={() => { setGlobalUserOpen(false); window.open('#brandbook', '_blank'); }}>BRANDBOOK</button>
                  <button onClick={() => { setGlobalUserOpen(false); signOut(); }}>SIGN OUT</button>
                </>
              ) : (
                <>
                  <button onClick={() => { setGlobalUserOpen(false); goSignUp(); }}>SIGN UP</button>
                  <button onClick={() => { setGlobalUserOpen(false); goLogin(); }}>LOG IN</button>
                  <button onClick={() => { setGlobalUserOpen(false); window.open('#brandbook', '_blank'); }}>BRANDBOOK</button>
                </>
              )}
            </div>
          ) : null}
        </div>
      ) : null}
      {showPreviewChrome && !isAudienceLiveView ? (
        <StageChrome stage={stage} stageIndex={stageIndex} total={stages.length} onPrev={prev} onNext={next} />
      ) : null}
      {showPreviewChrome && !isAudienceLiveView ? (
        <nav className="module-dock">
          {stages.map((item, index) => (
            <button className={item.id === stageId ? 'active' : ''} key={item.id} onClick={() => goToIndex(index)}>
              {index + 1}
            </button>
          ))}
        </nav>
      ) : null}
      <div className="viewport-shell">
        <div className="screen-stack" key={stageId}>
          {stageId === 'loading' ? <LoadingStage onComplete={() => goToIndex(1)} /> : null}
          {isFigmaDriven && currentShot ? (
            <FigmaDrivenStage
              stageId={stageId}
              shotSrc={currentShot.src}
              shotLabel={currentShot.label}
              onCreate={requestCreate}
              onPlayground={() => goToIndex(2)}
              onEnterLive={currentShot.label === 'Topic' ? enterStreamerRoom : requestChannel}
              onNextShot={nextShot}
              onPrevShot={prevShot}
              onEnd={() => goToIndex(5)}
              onAuthSubmit={completeAuth}
            />
          ) : null}
          {!isFigmaDriven && stageId === 'landing' ? (
            <LandingStage
              initialAuth={shotIndex === 1 ? 'signup' : shotIndex === 2 ? 'login' : 'home'}
              onLandingShot={setShotIndex}
              onCreate={requestCreate}
              onAuthSubmit={completeAuth}
              onPlayground={() => goToIndex(2)}
            />
          ) : null}
          {!isFigmaDriven && stageId === 'playground' ? (
            <PlaygroundStage
              useRootHdrBackdrop={usesSharedSky}
              isAuthenticated={isAuthenticated}
              onEnterLive={enterAudienceView}
              onStartCreatorLive={startCreatorLiveFromPlayground}
              onRequireLogin={goLogin}
              onSignUp={goSignUp}
              onSignOut={signOut}
            />
          ) : null}
          {!isFigmaDriven && stageId === 'onboarding' ? <OnboardingStage onDone={enterStreamerRoom} /> : null}
          {!isFigmaDriven && stageId === 'live' && shotIndex === 0 ? (
            <AudienceLiveRoom
              useRootHdrBackdrop={usesSharedSky}
              stream={audienceStream}
              catalog={playgroundStreamCatalog}
              onBack={() => {
                setAudienceStream(null);
                goToIndex(2);
              }}
              onEnd={() => goToIndex(5)}
              onSwitchStream={setAudienceStream}
            />
          ) : null}
          {!isFigmaDriven && stageId === 'live' && shotIndex !== 0 ? <LiveStage onEnd={() => goToIndex(5)} preset={creatorLivePreset} /> : null}
          {stageId === 'ending' ? <EndingStage onResume={() => goToIndex(4)} onLeave={() => goToIndex(1)} /> : null}
          {!hasVisibleStage ? (
            <section className="screen stage-fallback-screen">
              <div className="stage-fallback-card">
                <p>Stage render fallback activated.</p>
                <p>Current stage: {String(stageId)}</p>
                <button type="button" onClick={() => goToIndex(1)}>Back to Landing</button>
              </div>
            </section>
          ) : null}
        </div>
        {currentShot && !isFigmaDriven && !isAudienceLiveView && !isLandingView && stageId !== 'onboarding' ? (
          <div className={`reference-ghost ${referenceVisible ? 'visible' : ''}`}>
            <img src={currentShot.src} alt={`${stage.title} reference`} />
          </div>
        ) : null}
      </div>
      {showPreviewChrome && !isAudienceLiveView ? (
        <ReferenceStrip shots={stage.shots} activeIndex={shotIndex} onSelect={setShotIndex} visible={referenceVisible} />
      ) : null}
      {showPreviewChrome && !isAudienceLiveView ? (
        <div className="shortcut-help">
          <span>1-6 jump</span>
          <span>Space / Arrow next</span>
          <span>F toggle Figma</span>
          <span>R reset</span>
        </div>
      ) : null}
    </div>
  );
}

export default App;
