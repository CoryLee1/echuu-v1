import { type ChangeEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Mic2,
  Play,
  RotateCcw,
} from 'lucide-react';
import LoadingWorld, { LoadingSky } from './components/LoadingWorld';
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
import { SITE_CHROME_HEADER, SITE_CHROME_STAR_LOGO_SRC } from './data/siteChrome';
import { publicUrl } from './lib/publicUrl';

const voices = ['Cory soft JP', 'Angel bright EN', 'Night radio ZH'];
const tools = ['Persona', 'Live', 'Sound', 'Scene', 'Memory'];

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
  useEffect(() => {
    const timer = window.setTimeout(onComplete, 9200);
    return () => window.clearTimeout(timer);
  }, [onComplete]);

  return (
    <section className="screen loading-screen">
      <div className="loading-design-frame">
        <div className="loading-sky-soften" />
        <LoadingWorld />
        <div className="loading-vrm-reflection" />
        <div className="loading-halo-ring" />
        <div className="loading-reveal-mask" aria-hidden="true">
          <span className="loading-mask-panel loading-mask-top" />
          <span className="loading-mask-panel loading-mask-bottom" />
          <span className="loading-mask-panel loading-mask-left" />
          <span className="loading-mask-panel loading-mask-right" />
        </div>
        <div className="loading-year">2025-2026</div>
        <div className="loading-progress">
          <span />
        </div>
        <div className="loading-narration">「……聞こえる？今、あなたを見つけた。」</div>
      </div>
      <button className="primary floating-next" onClick={onComplete}>
        Skip opening <ArrowRight size={16} />
      </button>
    </section>
  );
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

/** 角色假数据（后续替换为 S3 真实缩略图与 VRM） */
const ONBOARDING_CHARACTERS = [
  { id: 0, name: 'Cathy', thumb: publicUrl('figma/dashboard-ux/char-thumb-1.png') },
  { id: 1, name: 'Kira', thumb: publicUrl('figma/dashboard-ux/char-thumb-2.png') },
  { id: 2, name: 'Hana', thumb: publicUrl('figma/dashboard-ux/char-thumb-1.png') },
  { id: 3, name: 'Miku', thumb: publicUrl('figma/dashboard-ux/char-thumb-2.png') },
  { id: 4, name: 'Sora', thumb: publicUrl('figma/dashboard-ux/char-thumb-1.png') },
  { id: 5, name: 'Yuki', thumb: publicUrl('figma/dashboard-ux/char-thumb-2.png') },
];

function OnboardingStage({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState(0);
  const [character, setCharacter] = useState(2);
  const [charName, setCharName] = useState('Cathy');
  const [voiceId, setVoiceId] = useState('Cute Girl Voice');
  const [persona, setPersona] = useState('A gentle yet alert catgirl observer, playful on the surface, quietly perceptive of human emotions.');
  const [background, setBackground] = useState('Born at the edge of data and dreams, she learned language through silent companionship and chose to stay in the stream.');
  const [topic, setTopic] = useState('virtual cat-parenting');
  const next = () => (step < 2 ? setStep(step + 1) : onDone());
  const prev = () => (step > 0 ? setStep(step - 1) : undefined);

  return (
    <section className="screen onboarding-screen">
      {/* Step 1: Character Selection */}
      {step === 0 ? (
        <div className="ob-step ob-step-character">
          <header className="ob-header">
            <div>
              <h2 className="ob-title">Choose <em>your character</em> or upload your own avatar</h2>
              <p className="ob-subtitle">How to get your VRM Model? Click here!</p>
            </div>
          </header>
          <div className="ob-name-field">
            <span className="ob-name-label">Name</span>
            <span className="ob-name-count">{charName.length}/20</span>
          </div>
          <div className="ob-carousel-area">
            <button className="ob-carousel-arrow ob-carousel-arrow--left" onClick={() => setCharacter((character - 1 + ONBOARDING_CHARACTERS.length) % ONBOARDING_CHARACTERS.length)}>
              <ChevronLeft size={28} />
            </button>
            {/* 中央选中角色 + 两侧灰色剪影 */}
            <div className="ob-carousel-stage">
              {[-2, -1, 0, 1, 2].map((offset) => {
                const idx = (character + offset + ONBOARDING_CHARACTERS.length) % ONBOARDING_CHARACTERS.length;
                const isCenter = offset === 0;
                return (
                  <div key={idx} className={`ob-carousel-item ${isCenter ? 'ob-carousel-item--active' : 'ob-carousel-item--muted'}`} onClick={() => setCharacter(idx)}>
                    <MockAvatar size="lg" muted={!isCenter} />
                  </div>
                );
              })}
              {/* 底部椭圆 ring */}
              <div className="ob-carousel-ring" aria-hidden />
            </div>
            <button className="ob-carousel-arrow ob-carousel-arrow--right" onClick={() => setCharacter((character + 1) % ONBOARDING_CHARACTERS.length)}>
              <ChevronRight size={28} />
            </button>
          </div>
          {/* 右侧缩略图列表 */}
          <aside className="ob-thumb-grid">
            {ONBOARDING_CHARACTERS.map((ch) => (
              <button key={ch.id} className={`ob-thumb-item ${ch.id === character ? 'ob-thumb-item--active' : ''}`} onClick={() => setCharacter(ch.id)}>
                <img src={ch.thumb} alt={ch.name} />
              </button>
            ))}
          </aside>
          <div className="ob-actions">
            <button className="ob-btn ob-btn--upload" onClick={() => {}}>Upload</button>
            <button className="ob-btn ob-btn--next" onClick={next}>Next</button>
          </div>
        </div>
      ) : null}

      {/* Step 2: Persona Setting */}
      {step === 1 ? (
        <div className="ob-step ob-step-persona">
          <header className="ob-header">
            <p className="ob-step-hint">Set your streamer's <em>voice and character setting</em></p>
          </header>
          {/* 左侧：角色大图（后续换 R3F） */}
          <div className="ob-persona-avatar">
            <MockAvatar size="lg" />
          </div>
          {/* 右侧：设定面板 */}
          <div className="ob-persona-panel">
            <h2 className="ob-persona-name">{charName} <Edit3 size={16} /></h2>
            <div className="ob-persona-field">
              <h4>Voice</h4>
              <div className="ob-voice-preview">
                <span className="ob-voice-wave">{'|'.repeat(20)}</span>
                <span className="ob-voice-label">{voiceId}</span>
              </div>
            </div>
            <div className="ob-persona-field">
              <h4>PERSONA <Edit3 size={14} /></h4>
              <textarea value={persona} onChange={(e) => setPersona(e.target.value)} rows={3} />
            </div>
            <div className="ob-persona-field">
              <h4>Background <Edit3 size={14} /></h4>
              <textarea value={background} onChange={(e) => setBackground(e.target.value)} rows={3} />
            </div>
          </div>
          {/* 底部：聊天预览 + Next */}
          <div className="ob-persona-bottom">
            <div className="ob-chat-preview">
              <input type="text" placeholder="Chat with your streamer..." readOnly />
              <button><Mic2 size={16} /></button>
            </div>
            <button className="ob-btn ob-btn--next" onClick={next}>Next</button>
          </div>
        </div>
      ) : null}

      {/* Step 3: Stream Topic */}
      {step === 2 ? (
        <div className="ob-step ob-step-topic">
          {/* 前景白色剪影 + 背景近景角色 */}
          <div className="ob-topic-scene">
            <div className="ob-topic-bg-char">
              <MockAvatar size="lg" />
            </div>
            <div className="ob-topic-fg-silhouette">
              <MockAvatar size="lg" muted />
            </div>
          </div>
          {/* 中间 topic 输入 */}
          <div className="ob-topic-bar">
            <span className="ob-topic-label">GO Live ! Your <em>Streaming Topic</em> is</span>
            <div className="ob-topic-input-wrap">
              <input
                type="text"
                maxLength={20}
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="ob-topic-input"
              />
              <button className="ob-topic-send" onClick={onDone}><ArrowRight size={18} /></button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}

function LiveStage({ onEnd, preset }: { onEnd: () => void; preset: CreatorStreamPreset | null }) {
  const [tool, setTool] = useState('Persona');
  const [topic, setTopic] = useState(() => preset?.topic ?? 'Late night memory repair');
  const [started, setStarted] = useState(false);

  useEffect(() => {
    if (preset?.topic) setTopic(preset.topic);
  }, [preset]);

  return (
    <section className="screen live-screen">
      <aside className="live-tools">
        {tools.map((item) => <button className={tool === item ? 'active' : ''} key={item} onClick={() => setTool(item)}>{item}</button>)}
      </aside>
      <main className="live-stage">
        <div className="stream-canvas">
          <MockAvatar size="lg" label={started ? 'Live' : 'Preview'} />
          <div className="script-card">
            <strong>Next 2 lines</strong>
            <p>1. I remember the color of the window.</p>
            <p>2. Chat, should we open the old room?</p>
          </div>
        </div>
        <div className="player-bar">
          <button onClick={() => setStarted(!started)}>{started ? 'Pause' : 'Start Live'}</button>
          <input value={topic} maxLength={20} onChange={(e) => setTopic(e.target.value)} />
          <button onClick={onEnd}>End</button>
        </div>
      </main>
      <aside className="monitor">
        <h3>{tool}</h3>
        <p>
          {tool === 'Persona'
            ? preset?.persona ?? 'Persona and Background support AI continuation and template selection.'
            : 'Panel is viewable before live starts; fake data keeps flow complete.'}
        </p>
        <button>AI continue</button>
        <button>Template</button>
      </aside>
    </section>
  );
}

function EndingStage({ onResume, onLeave }: { onResume: () => void; onLeave: () => void }) {
  return (
    <section className="screen ending-screen">
      <img className="ending-bg" src={publicUrl('figma/ending/stream-end-mvp.png')} alt="Stream end MVP" />
      <div className="ending-result-card" aria-hidden="true">
        <span>That Hiiiiit!</span>
        <strong>virtual cat-parenting</strong>
        <small>23:14 - 23:47</small>
        <p>You stayed · 28 min<br />Interactions · 4</p>
      </div>
      <div className="ending-actions">
        <button onClick={onResume}><RotateCcw size={16} /> Resume later</button>
        <button onClick={onLeave}>Leave</button>
      </div>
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
    currentShot && stageId !== 'loading' && stageId !== 'landing' && stageId !== 'ending' && stageId !== 'playground' && stageId !== 'live',
  );
  const isAudienceLiveView = stageId === 'live' && shotIndex === 0;
  const [globalUserOpen, setGlobalUserOpen] = useState(false);
  const showPreviewChrome = stageId !== 'loading' && stageId !== 'landing';
  /** 同一 R3F HDR（LoadingSky）从 App 启动即常驻，后续页面只切换调色 class，不卸载 Canvas。 */
  const usesSharedSky = true;
  const sharedSkyVariant =
    stageId === 'playground'
      ? 'playground'
      : stageId === 'live' && shotIndex === 0
        ? 'live'
        : stageId === 'loading'
          ? 'loading'
          : 'landing';
  const isLandingView = stageId === 'landing';

  return (
    <div
      className={`app ${usesSharedSky ? 'has-shared-sky' : ''} ${isLandingView ? 'is-landing' : ''} ${isFigmaDriven ? 'is-figma-driven' : ''} ${stageId === 'playground' ? 'is-playground' : ''} ${stageId === 'live' && shotIndex === 0 ? 'is-audience-live' : ''}`}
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
                  <button onClick={() => { setGlobalUserOpen(false); signOut(); }}>SIGN OUT</button>
                </>
              ) : (
                <>
                  <button onClick={() => { setGlobalUserOpen(false); goSignUp(); }}>SIGN UP</button>
                  <button onClick={() => { setGlobalUserOpen(false); goLogin(); }}>LOG IN</button>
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
        </div>
        {currentShot && !isFigmaDriven && !isAudienceLiveView && !isLandingView ? (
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
