import { Suspense, useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { ArrowRight, Camera, Mic2, Play, RotateCcw, SendHorizontal, SlidersHorizontal, Wifi } from 'lucide-react';
import { motion, MotionConfig, animate, useMotionValue, useReducedMotion, useTransform } from 'motion/react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { AppColorGradeProvider, AppColorGradeStack } from './components/AppColorGrade';
import LoadingWorld, { LoadingSky } from './components/LoadingWorld';
import { OrbitalDrawRing } from './components/OrbitalDrawRing';
import { OnboardingStage } from './components/onboarding/OnboardingStage';
import { StreamMonitor } from './components/streamroom/StreamMonitor';
import { StreamVrmAvatar, type StreamAvatarCameraRig } from './components/streamroom/StreamVrmAvatar';
import { PlaygroundSky } from './components/PlaygroundSky';
import { MockAvatar } from './components/MockAvatar';
import { ReferenceStrip } from './components/ReferenceStrip';
import { AudienceLiveRoom } from './components/AudienceLiveRoom';
import { SiteChromeLayer } from './components/SiteChromeLayer';
import { LandingOrbitalField } from './components/LandingOrbitalField';
import { LandingAuthScene } from './components/LandingAuthScene';
import { CreatorDashboard, type DashboardView } from './components/CreatorDashboard';
import {
  type PlaygroundStreamCard,
  playgroundStreamCatalog,
  PLAYGROUND_CARD_BOUNDS,
  PLAYGROUND_PLAY_ICON,
  PLAYGROUND_WORLD,
} from './data/playgroundStreams';
import { LANDING_HERO_FIGMA_1146 } from './data/landingHeroAssets';
import { DEFAULT_CHARACTER_MODELS } from './data/characterModels';
import {
  pickStreamGreeting,
  pickStreamIdle,
  resolveStreamMotionFromAgentEvent,
  STREAM_SUCCESS_MOTION,
  type EchuuAgentEventLike,
} from './data/streamMotion';
import { stageOrder, stages, type StageId } from './data/uxFlow';
import {
  generateLoadingLissajousPath,
  getLoadingLissajousHandoffFade,
  getLoadingLissajousShape,
  isLoadingOrbitalHandoffPath,
  OPENING_HANDOFF_DRAW_START_MS,
  OPENING_LOADING_DURATION_MS,
} from './lib/loading-lissajous';
import {
  LANDING_ORBITAL_DRAW_MS,
  LANDING_ORBITAL_RING_PATH,
  LANDING_ORBITAL_RING_VIEWBOX,
} from './lib/landing-orbital-config';
import { useLandingBackgroundMusic } from './hooks/useLandingBackgroundMusic';
import { LANDING_BGM_ENABLED } from './lib/landing-background-music';
import { useRegisterSiteChromeActions } from './hooks/useRegisterSiteChromeActions';
import { useAuthOrbitalTransition } from './hooks/useAuthOrbitalTransition';
import { usePrefersReducedMotion } from './hooks/usePrefersReducedMotion';
import type { AuthOrbitalPhase } from './lib/auth-orbital-config';
import { publicUrl } from './lib/publicUrl';

gsap.registerPlugin(useGSAP);

const voices = ['Cory soft JP', 'Angel bright EN', 'Night radio ZH'];

const DEFAULT_ENDING_AVATAR_RIG: StreamAvatarCameraRig = {
  cameraX: 0.03,
  cameraY: 1.13,
  cameraZ: 1.2,
  lookAtX: -0.12,
  lookAtY: 1.07,
  lookAtZ: -0.14,
  fov: 24,
  avatarX: 0.16,
  avatarY: 0.27,
  avatarZ: 0.38,
  avatarScale: 0.72,
  avatarRotationX: -3.9,
  avatarRotationY: -18.2,
  avatarRotationZ: 21.3,
  joy: 0.21,
  happy: 0.22,
  relaxed: 0.18,
  surprised: 0,
  blink: 0,
  blinkLeft: 0,
  blinkRight: 0,
  aa: 0.79,
  ih: 0,
  ee: 0,
  oh: 0,
  ou: 0,
  lookUp: 0,
  lookDown: 0,
  lookLeft: 0,
  lookRight: 1,
  leftEyeYaw: 5.2,
  leftEyePitch: -4.2,
  rightEyeYaw: 5.2,
  rightEyePitch: -4.1,
  lookAtCamera: 1,
};

const ENDING_AVATAR_RIG_CONTROLS: Array<{
  key: keyof StreamAvatarCameraRig;
  label: string;
  min: number;
  max: number;
  step: number;
  section: 'Camera' | 'Avatar' | 'BlendShape' | 'Eye Bones';
}> = [
  { key: 'cameraX', label: 'Camera X', min: -2.5, max: 2.5, step: 0.01, section: 'Camera' },
  { key: 'cameraY', label: 'Camera Y', min: 0.2, max: 3, step: 0.01, section: 'Camera' },
  { key: 'cameraZ', label: 'Camera Z', min: 1.2, max: 7, step: 0.01, section: 'Camera' },
  { key: 'lookAtX', label: 'Look X', min: -1.5, max: 1.5, step: 0.01, section: 'Camera' },
  { key: 'lookAtY', label: 'Look Y', min: 0, max: 2.6, step: 0.01, section: 'Camera' },
  { key: 'lookAtZ', label: 'Look Z', min: -1.5, max: 1.5, step: 0.01, section: 'Camera' },
  { key: 'fov', label: 'FOV', min: 12, max: 48, step: 0.1, section: 'Camera' },
  { key: 'avatarX', label: 'Avatar X', min: -1.5, max: 1.5, step: 0.01, section: 'Avatar' },
  { key: 'avatarY', label: 'Avatar Y', min: -1.5, max: 1.5, step: 0.01, section: 'Avatar' },
  { key: 'avatarZ', label: 'Avatar Z', min: -1.5, max: 1.5, step: 0.01, section: 'Avatar' },
  { key: 'avatarScale', label: 'Scale', min: 0.25, max: 1.5, step: 0.01, section: 'Avatar' },
  { key: 'avatarRotationX', label: 'Rotate X', min: -45, max: 45, step: 0.1, section: 'Avatar' },
  { key: 'avatarRotationY', label: 'Rotate Y', min: -90, max: 90, step: 0.1, section: 'Avatar' },
  { key: 'avatarRotationZ', label: 'Rotate Z', min: -45, max: 45, step: 0.1, section: 'Avatar' },
  { key: 'lookAtCamera', label: 'Eye Camera', min: 0, max: 1, step: 1, section: 'BlendShape' },
  { key: 'joy', label: 'Joy', min: 0, max: 1, step: 0.01, section: 'BlendShape' },
  { key: 'happy', label: 'Happy', min: 0, max: 1, step: 0.01, section: 'BlendShape' },
  { key: 'relaxed', label: 'Relaxed', min: 0, max: 1, step: 0.01, section: 'BlendShape' },
  { key: 'surprised', label: 'Surprised', min: 0, max: 1, step: 0.01, section: 'BlendShape' },
  { key: 'blink', label: 'Blink', min: 0, max: 1, step: 0.01, section: 'BlendShape' },
  { key: 'blinkLeft', label: 'Blink L', min: 0, max: 1, step: 0.01, section: 'BlendShape' },
  { key: 'blinkRight', label: 'Blink R', min: 0, max: 1, step: 0.01, section: 'BlendShape' },
  { key: 'aa', label: 'Mouth AA', min: 0, max: 1, step: 0.01, section: 'BlendShape' },
  { key: 'ih', label: 'Mouth IH', min: 0, max: 1, step: 0.01, section: 'BlendShape' },
  { key: 'ee', label: 'Mouth EE', min: 0, max: 1, step: 0.01, section: 'BlendShape' },
  { key: 'oh', label: 'Mouth OH', min: 0, max: 1, step: 0.01, section: 'BlendShape' },
  { key: 'ou', label: 'Mouth OU', min: 0, max: 1, step: 0.01, section: 'BlendShape' },
  { key: 'lookUp', label: 'Look Up', min: 0, max: 1, step: 0.01, section: 'BlendShape' },
  { key: 'lookDown', label: 'Look Down', min: 0, max: 1, step: 0.01, section: 'BlendShape' },
  { key: 'lookLeft', label: 'Look Left', min: 0, max: 1, step: 0.01, section: 'BlendShape' },
  { key: 'lookRight', label: 'Look Right', min: 0, max: 1, step: 0.01, section: 'BlendShape' },
  { key: 'leftEyeYaw', label: 'Left Eye Yaw', min: -35, max: 35, step: 0.1, section: 'Eye Bones' },
  { key: 'leftEyePitch', label: 'Left Eye Pitch', min: -25, max: 25, step: 0.1, section: 'Eye Bones' },
  { key: 'rightEyeYaw', label: 'Right Eye Yaw', min: -35, max: 35, step: 0.1, section: 'Eye Bones' },
  { key: 'rightEyePitch', label: 'Right Eye Pitch', min: -25, max: 25, step: 0.1, section: 'Eye Bones' },
];
const streamRoomAsset = (file: string) => publicUrl(`figma/stream-room/${file}`);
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
  name?: string;
  persona: string;
  topic: string;
};

function clampIndex(index: number) {
  if (index < 0) return stages.length - 1;
  if (index >= stages.length) return 0;
  return index;
}

function resolveCreatorModelUrl(model?: string | null) {
  const value = model?.trim();
  if (value && (/^(blob:|https?:|\/)/i.test(value) || /\.(vrm|glb|gltf)(\?|$)/i.test(value))) {
    return value;
  }

  const modelId =
    value === 'Cory default VRM'
      ? 'cory'
      : value === 'Angel sample VRM'
        ? 'girl1'
        : value;
  return (
    DEFAULT_CHARACTER_MODELS.find((item) => item.id === modelId || item.name === modelId)?.url ??
    DEFAULT_CHARACTER_MODELS.find((item) => item.id === 'girl1')?.url ??
    DEFAULT_CHARACTER_MODELS[0]?.url ??
    ''
  );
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
  const [runnerReady, setRunnerReady] = useState(false);
  const handleRunnerReady = useCallback(() => {
    setRunnerReady(true);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(onComplete, OPENING_LOADING_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [onComplete]);

  return (
    <section className="screen loading-screen">
      <div className={`loading-design-frame${runnerReady ? ' is-runner-ready' : ''}`}>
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
        <div
          className="loading-orbital-handoff-draw"
          style={{
            ['--opening-handoff-draw-delay' as string]: `${OPENING_HANDOFF_DRAW_START_MS}ms`,
            ['--opening-orbital-draw-duration' as string]: `${LANDING_ORBITAL_DRAW_MS}ms`,
          }}
        >
          <OrbitalDrawRing className="loading-orbital-handoff-draw__ring" />
        </div>
        <div className="loading-year">2025-2026</div>
        <div className="loading-progress">
          <span />
        </div>
        <LoadingWorld onRunnerReady={handleRunnerReady} />
        <div className="loading-narration">「……聞こえる？今、あなたを見つけた。」</div>
      </div>
      <button className="primary floating-next" onClick={onComplete}>
        Skip opening <ArrowRight size={16} />
      </button>
    </section>
  );
}

function LoadingLissajousCurve() {
  const svgRef = useRef<SVGSVGElement>(null);
  const pathRef = useRef<SVGPathElement>(null);
  const handoffPathRef = useRef(false);

  useEffect(() => {
    let frameId = 0;
    const startedAt = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startedAt;
      const shape = getLoadingLissajousShape(elapsed);
      const handoffFade = getLoadingLissajousHandoffFade(elapsed);
      const useOrbitalPath = isLoadingOrbitalHandoffPath(elapsed);

      if (svgRef.current && handoffPathRef.current !== useOrbitalPath) {
        handoffPathRef.current = useOrbitalPath;
        svgRef.current.setAttribute(
          'viewBox',
          useOrbitalPath ? LANDING_ORBITAL_RING_VIEWBOX : '0 0 100 100',
        );
        svgRef.current.classList.toggle('loading-lissajous-curve--orbital-handoff', useOrbitalPath);
      }

      if (pathRef.current) {
        pathRef.current.setAttribute(
          'd',
          useOrbitalPath ? LANDING_ORBITAL_RING_PATH : generateLoadingLissajousPath(shape),
        );
        pathRef.current.setAttribute(
          'stroke',
          useOrbitalPath ? 'url(#loading-lissajous-handoff-gradient)' : 'url(#loading-lissajous-gradient)',
        );
        pathRef.current.style.strokeWidth = `${shape.strokeWeight}`;
        pathRef.current.style.opacity = `${shape.opacity * handoffFade}`;
      }
      if (svgRef.current) {
        svgRef.current.style.setProperty(
          '--loading-lissajous-scale',
          useOrbitalPath ? '1' : `${shape.scale}`,
        );
        svgRef.current.style.setProperty(
          '--loading-lissajous-opacity',
          `${shape.opacity * handoffFade}`,
        );
        svgRef.current.style.setProperty(
          '--loading-lissajous-glow',
          useOrbitalPath
            ? '0'
            : `${shape.glow * (0.35 + 0.65 * handoffFade)}`,
        );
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
      <defs>
        <linearGradient id="loading-lissajous-gradient" x1="74%" y1="96%" x2="26%" y2="52%">
          <stop stopColor="#ffffff" />
          <stop offset="0.53" stopColor="#A1FFB4" />
          <stop offset="1" stopColor="#8BFFEA" />
        </linearGradient>
        <linearGradient
          id="loading-lissajous-handoff-gradient"
          gradientUnits="userSpaceOnUse"
          x1="504.393"
          y1="426.711"
          x2="241.935"
          y2="232.851"
        >
          <stop stopColor="white" />
          <stop offset="0.533654" stopColor="#A1FFB4" />
          <stop offset="1" stopColor="#8BFFEA" />
        </linearGradient>
      </defs>
      <path ref={pathRef} stroke="url(#loading-lissajous-gradient)" />
    </svg>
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
  const reducedMotion = usePrefersReducedMotion();
  const [mode, setMode] = useState<'home' | 'login' | 'signup' | 'about'>(() =>
    initialAuth === 'login' || initialAuth === 'signup' ? initialAuth : 'home',
  );
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [authInstant, setAuthInstant] = useState(
    () => initialAuth === 'login' || initialAuth === 'signup',
  );

  const handleAuthReady = useCallback((target: 'login' | 'signup') => {
    setMode(target);
  }, []);

  const { phase: authPhase, target: authTarget, start: startAuthTransition, skipToReady, isTransitioning, reset: resetAuthTransition } =
    useAuthOrbitalTransition(reducedMotion, handleAuthReady);

  useEffect(() => {
    if (initialAuth === 'login' || initialAuth === 'signup') {
      setMode(initialAuth);
      setAuthInstant(true);
      skipToReady(initialAuth);
    } else if (initialAuth === 'home') {
      setMode('home');
      setAuthInstant(false);
      resetAuthTransition();
    }
  }, [initialAuth, resetAuthTransition, skipToReady]);

  const beginAuth = useCallback(
    (target: 'login' | 'signup') => {
      onLandingShot?.(target === 'signup' ? 1 : 2);
      setAuthInstant(false);
      if (mode === 'home' && !isTransitioning && authPhase === 'idle') {
        startAuthTransition(target);
        return;
      }
      setMode(target);
      skipToReady(target);
    },
    [authPhase, isTransitioning, mode, onLandingShot, skipToReady, startAuthTransition],
  );

  const goLogin = useCallback(() => beginAuth('login'), [beginAuth]);
  const goSignup = useCallback(() => beginAuth('signup'), [beginAuth]);

  const switchAuthMode = useCallback(
    (target: 'login' | 'signup') => {
      onLandingShot?.(target === 'signup' ? 1 : 2);
      setMode(target);
      setAuthInstant(true);
      skipToReady(target);
    },
    [onLandingShot, skipToReady],
  );

  const isAuth = mode === 'login' || mode === 'signup';
  const authMode: 'login' | 'signup' =
    mode === 'signup' ? 'signup' : mode === 'login' ? 'login' : authTarget ?? 'login';
  const displayPhase: AuthOrbitalPhase = authInstant ? 'ready' : authPhase;
  const showOrbitals =
    (mode === 'home' || mode === 'about') &&
    (authPhase === 'idle' ||
      authPhase === 'collapse' ||
      authPhase === 'flatten' ||
      authPhase === 'dragRing');
  const showAuthScene =
    isAuth || authPhase === 'flatten' || authPhase === 'dragRing' || authPhase === 'content';

  useRegisterSiteChromeActions({
    onAbout: () => setMode('about'),
    onProfile: goLogin,
  });

  const sectionMode = isAuth || isTransitioning ? authMode : mode;

  return (
    <section
      className={`screen hero-screen mode-${sectionMode} auth-orbital-phase-${displayPhase}${authInstant ? ' auth-orbital-instant' : ''}`}
    >
      <div
        className={`hero-sky-soften${isAuth || isTransitioning ? ' landing-auth-atmosphere-soften' : ''}`}
        aria-hidden
      />

      {showOrbitals ? (
        <Suspense fallback={null}>
          <LandingOrbitalField
            onCenterAction={goLogin}
            onLeftAction={() => setMode('about')}
            onRightAction={onPlayground}
            characterSrc={LANDING_HERO_FIGMA_1146.characterFigure}
            playIconSrc={LANDING_HERO_FIGMA_1146.play}
            authTransitionPhase={authPhase}
          />
        </Suspense>
      ) : null}

      {showAuthScene ? (
        <LandingAuthScene
          mode={authMode}
          phase={displayPhase}
          instant={authInstant}
          email={email}
          password={code}
          onEmailChange={setEmail}
          onPasswordChange={setCode}
          onAuthSubmit={onAuthSubmit}
          onSwitchMode={switchAuthMode}
          onSideLinkClick={() => switchAuthMode(authMode === 'signup' ? 'login' : 'signup')}
        />
      ) : null}

      {mode === 'about' && authPhase === 'idle' ? (
        <div className="landing-copy">
          <h2>What is Echuu?</h2>
          <p>A one-take AI VTuber studio for original characters, live scenes, persona memory, and audience interaction.</p>
        </div>
      ) : null}
    </section>
  );
}

const PLAYGROUND_INITIAL_VIEW = { x: -760, y: -360, scale: 0.72 };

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
  const [view, setView] = useState(PLAYGROUND_INITIAL_VIEW);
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
  const profileRootRef = useRef<HTMLDivElement>(null);
  const streamModalRef = useRef<HTMLDivElement>(null);
  const streamOpenerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const onResize = () => setWin({ w: window.innerWidth, h: window.innerHeight });
    onResize();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Profile 下拉：Esc 关闭 + 点击菜单外部关闭
  useEffect(() => {
    if (!profileOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setProfileOpen(false);
    };
    const onPointer = (event: PointerEvent) => {
      if (!profileRootRef.current?.contains(event.target as Node)) setProfileOpen(false);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onPointer);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onPointer);
    };
  }, [profileOpen]);

  // 创建直播弹窗：Esc 关闭 + 焦点陷阱 + 关闭后归还焦点给触发按钮
  useEffect(() => {
    if (!streamModalOpen) return;
    const node = streamModalRef.current;
    const focusables = node
      ? Array.from(
          node.querySelectorAll<HTMLElement>(
            'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
          ),
        )
      : [];
    focusables[0]?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setStreamModalOpen(false);
        return;
      }
      if (event.key === 'Tab' && focusables.length > 0) {
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      streamOpenerRef.current?.focus();
    };
  }, [streamModalOpen]);

  const resetView = useCallback(() => setView(PLAYGROUND_INITIAL_VIEW), []);

  // 画布键盘操作：方向键平移、+/- 缩放、0 复位（仅当焦点在画布本身时生效）
  const onCanvasKeyDown = useCallback((event: ReactKeyboardEvent<HTMLElement>) => {
    if (event.target !== event.currentTarget) return;
    const PAN = 80;
    switch (event.key) {
      case 'ArrowLeft': setView((v) => ({ ...v, x: v.x + PAN })); break;
      case 'ArrowRight': setView((v) => ({ ...v, x: v.x - PAN })); break;
      case 'ArrowUp': setView((v) => ({ ...v, y: v.y + PAN })); break;
      case 'ArrowDown': setView((v) => ({ ...v, y: v.y - PAN })); break;
      case '+':
      case '=': setView((v) => ({ ...v, scale: Math.min(1.2, v.scale + 0.1) })); break;
      case '-':
      case '_': setView((v) => ({ ...v, scale: Math.max(0.45, v.scale - 0.1) })); break;
      case '0': setView(PLAYGROUND_INITIAL_VIEW); break;
      default: return;
    }
    event.preventDefault();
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

  useRegisterSiteChromeActions({
    onProfile: () => setProfileOpen((value) => !value),
  });

  return (
    <section
      className="screen infinite-playground"
      ref={viewportRef}
      tabIndex={0}
      role="application"
      aria-label="Stream rooms canvas — arrow keys to pan, plus and minus to zoom, 0 to reset"
      onKeyDown={onCanvasKeyDown}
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
      <div className="profile-menu-root" ref={profileRootRef} onPointerDown={(event) => event.stopPropagation()}>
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
        <button type="button" className="playground-figma-dock__start" ref={streamOpenerRef} onClick={openStreamModal} aria-label="开始直播">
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
        Drag to pan · wheel to zoom · arrows / +- / 0 keys · visible {visibleCards.length} / {playgroundStreamCatalog.length} rooms (virtual)
        <button type="button" className="canvas-reset-view" onClick={resetView}>
          <RotateCcw size={13} /> Reset view
        </button>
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
          <div className="quick-stream-modal-anchor" ref={streamModalRef} onPointerDown={(event) => event.stopPropagation()}>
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
                    <small className="quick-stream-count" aria-hidden="true">{quickStream.topic.length}/20</small>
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
  const liveStageRef = useRef<HTMLElement>(null);
  const reducedMotion = useReducedMotion();
  const [monitor, setMonitor] = useState<string | null>(null);
  const [webcam, setWebcam] = useState(false);
  const [topic, setTopic] = useState(() => preset?.topic ?? 'virtual cat-parenting');
  const [message, setMessage] = useState('');
  const [started, setStarted] = useState(() => Boolean(preset));
  const liveModelUrl = useMemo(() => resolveCreatorModelUrl(preset?.model), [preset?.model]);
  const [streamAnimation, setStreamAnimation] = useState(() => pickStreamIdle(0));
  const [streamAnimationLoop, setStreamAnimationLoop] = useState(true);
  const agentMotionOverrideRef = useRef(false);

  useEffect(() => {
    if (preset?.topic) setTopic(preset.topic);
    if (preset) setStarted(true);
  }, [preset]);

  useGSAP(
    () => {
      const q = gsap.utils.selector(liveStageRef);
      if (reducedMotion) {
        gsap.set(q('.live-tools, .live-stage, .stream-chat-panel, .live-top-controls, .live-end-button'), {
          autoAlpha: 1,
          clearProps: 'transform,filter',
        });
        return;
      }

      const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
      tl.fromTo(
        q('.live-atmosphere'),
        { autoAlpha: 0 },
        { autoAlpha: 1, duration: 0.7 },
      )
        .fromTo(
          q('.live-stage'),
          { autoAlpha: 0, y: 34, scale: 0.982, filter: 'blur(5px)' },
          { autoAlpha: 1, y: 0, scale: 1, filter: 'blur(0px)', duration: 0.82, clearProps: 'transform,filter,opacity,visibility' },
          '<0.06',
        )
        .fromTo(
          q('.live-tools button'),
          { autoAlpha: 0, x: -24, scale: 0.96 },
          { autoAlpha: 1, x: 0, scale: 1, duration: 0.58, stagger: 0.045, clearProps: 'transform,opacity,visibility' },
          '<0.18',
        )
        .fromTo(
          q('.stream-chat-panel'),
          { autoAlpha: 0, x: 30, scale: 0.986 },
          { autoAlpha: 1, x: 0, scale: 1, duration: 0.72, clearProps: 'transform,opacity,visibility' },
          '<0.12',
        )
        .fromTo(
          q('.live-top-controls, .live-end-button'),
          { autoAlpha: 0, y: -14 },
          { autoAlpha: 1, y: 0, duration: 0.48, stagger: 0.08, clearProps: 'transform,opacity,visibility' },
          '<0.18',
        );

      return () => tl.kill();
    },
    { scope: liveStageRef, dependencies: [reducedMotion] },
  );

  useGSAP(
    () => {
      const q = gsap.utils.selector(liveStageRef);
      if (reducedMotion) {
        gsap.set(q('.stream-avatar-vrm, .stream-avatar-halo, .stream-preview-hud .on'), {
          clearProps: 'transform,filter,opacity,visibility',
        });
        return;
      }

      const tl = gsap.timeline({ defaults: { ease: 'power2.out' } });
      tl.to(q('.stream-avatar-vrm'), {
        scale: started ? 1.018 : 0.992,
        y: started ? -10 : 0,
        duration: 0.68,
        clearProps: 'transform',
      })
        .fromTo(
          q('.stream-avatar-halo'),
          { autoAlpha: started ? 0.35 : 0.18, scale: started ? 0.88 : 0.96 },
          { autoAlpha: started ? 1 : 0.38, scale: started ? 1.04 : 0.96, duration: 0.62 },
          '<',
        );

      return () => tl.kill();
    },
    { scope: liveStageRef, dependencies: [started, reducedMotion] },
  );

  useEffect(() => {
    if (!started) {
      setStreamAnimation(pickStreamIdle(0));
      setStreamAnimationLoop(true);
      return;
    }
    if (agentMotionOverrideRef.current) {
      agentMotionOverrideRef.current = false;
      return;
    }
    setStreamAnimation(pickStreamGreeting(Date.now()));
    setStreamAnimationLoop(false);
  }, [started]);

  const applyAgentMotion = useCallback((payload: unknown) => {
    const candidate = payload as
      | (EchuuAgentEventLike & {
          gesture?: { clip?: string; loop?: boolean };
        })
      | null
      | undefined;
    const eventLike: EchuuAgentEventLike | null | undefined = candidate?.gesture?.clip
      ? {
          ...candidate,
          motion: {
            clip: candidate.gesture.clip,
            loop: candidate.gesture.loop,
          },
        }
      : candidate;
    const spec = resolveStreamMotionFromAgentEvent(eventLike);
    if (spec.state === 'success') {
      onEnd();
      return;
    }
    setStreamAnimation(spec.animation);
    setStreamAnimationLoop(spec.loop);
    if (spec.state !== 'idle' && !started) {
      agentMotionOverrideRef.current = true;
      setStarted(true);
    }
  }, [onEnd, started]);

  useEffect(() => {
    const onAgentMotion = (event: Event) => {
      applyAgentMotion((event as CustomEvent<unknown>).detail);
    };
    const onMessage = (event: MessageEvent) => {
      const data = event.data as { type?: string; payload?: unknown; event?: unknown } | null;
      if (data?.type === 'echuu-agent-motion') {
        applyAgentMotion(data.payload ?? data.event ?? data);
      }
    };
    window.addEventListener('echuu-agent-motion', onAgentMotion);
    window.addEventListener('message', onMessage);
    return () => {
      window.removeEventListener('echuu-agent-motion', onAgentMotion);
      window.removeEventListener('message', onMessage);
    };
  }, [applyAgentMotion]);

  const handleTool = (id: string) => {
    if (id === 'webcam') {
      setWebcam((value) => !value);
      return;
    }
    setMonitor((value) => (value === id ? null : id));
  };

  return (
    <section ref={liveStageRef} className={`screen live-screen ${monitor ? 'has-monitor' : ''} ${webcam ? 'webcam-on' : ''} ${started ? 'is-live' : ''}`}>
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
          {liveModelUrl ? (
            <StreamVrmAvatar
              className="stream-avatar-vrm"
              modelUrl={liveModelUrl}
              animation={streamAnimation}
              loop={streamAnimationLoop}
              playing
              variant="live"
              onAnimationComplete={() => {
                if (!started) return;
                setStreamAnimation(pickStreamIdle(0));
                setStreamAnimationLoop(true);
              }}
            />
          ) : null}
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
          <span className="stream-topic-count" aria-hidden="true">{topic.length}/20</span>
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
            placeholder="Chat with your streamer…"
            value={message}
            onChange={(event) => setMessage(event.target.value)}
          />
          <button type="submit" aria-label="Send chat message"><SendHorizontal size={22} /></button>
          <button type="button" className="stream-chat-mic" aria-label="Voice message"><Mic2 size={22} /></button>
        </form>
        <div className="stream-tool-state" aria-live="polite">
          <strong>Live Room</strong>
          <span>{preset?.persona ?? 'AI script and live controls are ready for the streamer.'}</span>
        </div>
      </aside>
      <div className="live-top-controls">
        <img src={streamRoomAsset('profile-avatar.png')} alt="Cory profile" />
      </div>
      <button className="live-end-button" type="button" onClick={onEnd}>End Stream</button>
    </section>
  );
}

const ENDING_EASE_OUT = [0.22, 1, 0.36, 1] as const;
const ENDING_EASE_BACK = [0.34, 1.56, 0.64, 1] as const;

/** 结算页数字滚动：rAF 由 Motion 的 animate 驱动；reduced-motion 直接落到终值。 */
function EndingCountUp({ to, duration, delay }: { to: number; duration: number; delay: number }) {
  const reduced = useReducedMotion();
  const value = useMotionValue(reduced ? to : 0);
  const rounded = useTransform(value, (latest) => Math.round(latest));
  useEffect(() => {
    if (reduced) {
      value.set(to);
      return;
    }
    const controls = animate(value, to, { duration, delay, ease: ENDING_EASE_OUT });
    return () => controls.stop();
  }, [value, to, duration, delay, reduced]);
  return <motion.span>{rounded}</motion.span>;
}

function EndingCameraPanel({
  rig,
  open,
  onToggle,
  onChange,
  onReset,
}: {
  rig: StreamAvatarCameraRig;
  open: boolean;
  onToggle: () => void;
  onChange: (key: keyof StreamAvatarCameraRig, value: number) => void;
  onReset: () => void;
}) {
  const formattedRig = useMemo(() => JSON.stringify(rig, null, 2), [rig]);

  return (
    <div className={`ending-camera-panel${open ? ' is-open' : ''}`}>
      <button
        type="button"
        className="ending-camera-panel__toggle"
        onClick={onToggle}
        aria-expanded={open}
        aria-label="Tune ending camera"
      >
        <SlidersHorizontal size={16} aria-hidden />
        <span>Rig</span>
      </button>

      {open ? (
        <div className="ending-camera-panel__body">
          <div className="ending-camera-panel__head">
            <div>
              <h2>Ending rig</h2>
              <p>调整镜头、位置和 BlendShape</p>
            </div>
            <button type="button" onClick={onReset}>Reset</button>
          </div>

          <div className="ending-camera-panel__grid">
            {ENDING_AVATAR_RIG_CONTROLS.map((control, index) => {
              const previous = ENDING_AVATAR_RIG_CONTROLS[index - 1];
              const showSection = !previous || previous.section !== control.section;

              return (
                <div key={control.key} className="ending-camera-panel__row">
                  {showSection ? <h3>{control.section}</h3> : null}
                  <label className="ending-camera-panel__control">
                    <span>
                      {control.label}
                      <b>{rig[control.key].toFixed(control.step < 0.1 ? 2 : 1)}</b>
                    </span>
                    <input
                      type="range"
                      min={control.min}
                      max={control.max}
                      step={control.step}
                      value={rig[control.key]}
                      onChange={(event) => onChange(control.key, Number(event.currentTarget.value))}
                    />
                  </label>
                </div>
              );
            })}
          </div>

          <pre className="ending-camera-panel__code">{formattedRig}</pre>
        </div>
      ) : null}
    </div>
  );
}

function EndingStage({
  onResume,
  onLeave,
  preset,
}: {
  onResume: () => void;
  onLeave: () => void;
  preset: CreatorStreamPreset | null;
}) {
  const liveModelUrl = useMemo(() => resolveCreatorModelUrl(preset?.model), [preset?.model]);
  const [cameraPanelOpen, setCameraPanelOpen] = useState(false);
  const [endingAvatarRig, setEndingAvatarRig] = useState<StreamAvatarCameraRig>(DEFAULT_ENDING_AVATAR_RIG);
  const updateEndingAvatarRig = useCallback((key: keyof StreamAvatarCameraRig, value: number) => {
    setEndingAvatarRig((current) => ({ ...current, [key]: value }));
  }, []);
  const resetEndingAvatarRig = useCallback(() => {
    setEndingAvatarRig(DEFAULT_ENDING_AVATAR_RIG);
  }, []);
  // 真实实现 Figma 1147:2485（StreamRoom-StreamEnd-MVP）：天空/角色为图层，
  // 标题/数据/链接均为真实 DOM 文本与按钮，不再用整张 PNG 垫底。
  // 入场分镜由 Motion 编排：天空淡入沉降 → 角色显影 → 贴纸卡气泡弹入 →
  // 标题字距收束 → 副标题/时长上浮 → 数据滚动 → 装饰弹入并持续漂浮 → 操作链接收尾。
  return (
    <section className="screen ending-screen" aria-label="Stream ended summary">
      <MotionConfig reducedMotion="user">
        <motion.div
          className="ending-sky"
          aria-hidden
          initial={{ opacity: 0, scale: 1.06 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 1, ease: ENDING_EASE_OUT }}
        />
        <motion.div
          className="ending-haze"
          aria-hidden
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1.1, delay: 0.12 }}
        />
        <motion.div
          className="ending-avatar"
          aria-label="Your AI streamer celebrating the stream result"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.9, delay: 0.18 }}
        >
          {liveModelUrl ? (
            <StreamVrmAvatar
              className="ending-avatar-vrm"
              modelUrl={liveModelUrl}
              animation={STREAM_SUCCESS_MOTION}
              loop={false}
              playing
              variant="ending"
              cameraRig={endingAvatarRig}
            />
          ) : null}
        </motion.div>

        <div className="ending-card">
          <motion.span
            className="ending-blob ending-blob--a"
            aria-hidden
            initial={{ opacity: 0, scale: 0.7, rotate: -1 }}
            animate={{ opacity: 1, scale: 1, rotate: -1 }}
            transition={{ duration: 0.62, delay: 0.42, ease: ENDING_EASE_BACK }}
          />
          <motion.span
            className="ending-blob ending-blob--b"
            aria-hidden
            initial={{ opacity: 0, scale: 0.7, rotate: -1 }}
            animate={{ opacity: 1, scale: 1, rotate: -1 }}
            transition={{ duration: 0.62, delay: 0.5, ease: ENDING_EASE_BACK }}
          />
          <motion.img
            className="ending-deco ending-deco--wings"
            src={publicUrl('figma/ending/ending-halo.png')}
            alt=""
            aria-hidden
            initial={{ opacity: 0, scale: 0.5, rotate: 8, y: 0 }}
            animate={{ opacity: 1, scale: 1, rotate: 8, y: [0, -6, 0] }}
            transition={{
              opacity: { duration: 0.56, delay: 1.0 },
              scale: { duration: 0.56, delay: 1.0, ease: ENDING_EASE_BACK },
              rotate: { duration: 0.56, delay: 1.0 },
              y: { duration: 5.5, delay: 1.7, repeat: Infinity, ease: 'easeInOut' },
            }}
          />
          <motion.img
            className="ending-deco ending-deco--sparkle"
            src={publicUrl('figma/ending/ending-sparkle.png')}
            alt=""
            aria-hidden
            initial={{ opacity: 0, scale: 1, rotate: -8, y: 6 }}
            animate={{ opacity: 0.95, rotate: 0, y: 0, scale: [1, 0.95, 1] }}
            transition={{
              opacity: { duration: 0.6, delay: 1.08 },
              rotate: { duration: 0.6, delay: 1.08, ease: ENDING_EASE_BACK },
              y: { duration: 0.6, delay: 1.08, ease: ENDING_EASE_BACK },
              scale: { duration: 4.5, delay: 1.6, repeat: Infinity, ease: 'easeInOut' },
            }}
          />

          <div className="ending-headline">
            <motion.h1
              className="ending-title"
              initial={{ opacity: 0, y: 18, letterSpacing: '0.08em' }}
              animate={{ opacity: 1, y: 0, letterSpacing: '-0.01em' }}
              transition={{ duration: 0.76, delay: 0.56, ease: ENDING_EASE_OUT }}
            >
              That <span className="ending-title__hit">Hiiiiit</span>!
            </motion.h1>
            <motion.p
              className="ending-subtitle"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.64, delay: 0.7, ease: ENDING_EASE_OUT }}
            >
              virtual cat-parenting
            </motion.p>
            <motion.p
              className="ending-time"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.64, delay: 0.78, ease: ENDING_EASE_OUT }}
            >
              23:14&nbsp;–&nbsp;23:47
            </motion.p>
          </div>

          <dl className="ending-stats">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.9, ease: ENDING_EASE_OUT }}
            >
              <dt>You stayed</dt>
              <span aria-hidden>·</span>
              <dd>
                <EndingCountUp to={23} duration={0.9} delay={0.9} /> min
              </dd>
            </motion.div>
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 1.0, ease: ENDING_EASE_OUT }}
            >
              <dt>Interactions</dt>
              <span aria-hidden>·</span>
              <dd>
                <EndingCountUp to={4} duration={0.7} delay={1.05} />
              </dd>
            </motion.div>
          </dl>
        </div>

        <motion.nav
          className="ending-actions"
          aria-label="Stream end actions"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.64, delay: 1.18, ease: ENDING_EASE_OUT }}
        >
          <button type="button" className="ending-link" onClick={onResume}>[ Resume later ]</button>
          <button type="button" className="ending-link" onClick={onLeave}>[ Leave ]</button>
        </motion.nav>
        <EndingCameraPanel
          rig={endingAvatarRig}
          open={cameraPanelOpen}
          onToggle={() => setCameraPanelOpen((value) => !value)}
          onChange={updateEndingAvatarRig}
          onReset={resetEndingAvatarRig}
        />
      </MotionConfig>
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
  const cinematicScopeRef = useRef<HTMLDivElement>(null);
  const screenStackRef = useRef<HTMLDivElement>(null);
  const cinematicVeilRef = useRef<HTMLDivElement>(null);
  const previousStageRef = useRef<StageId | null>(null);
  const previousShotRef = useRef(0);
  const cinematicTransitionSerialRef = useRef(0);
  const reducedCinematicMotion = usePrefersReducedMotion();
  const [stageId, setStageId] = useState<StageId>(() => {
    const hashStage = window.location.hash.replace('#', '') as StageId;
    return stageOrder.includes(hashStage) ? hashStage : 'loading';
  });
  const [referenceVisible, setReferenceVisible] = useState(false);
  const [shotIndex, setShotIndex] = useState(0);
  const [isAuthenticated, setIsAuthenticated] = useState(() => localStorage.getItem('echuu-preview-auth') === 'true');
  const [audienceStream, setAudienceStream] = useState<PlaygroundStreamCard | null>(null);
  const [creatorLivePreset, setCreatorLivePreset] = useState<CreatorStreamPreset | null>(null);
  const stageIndex = stages.findIndex((stage) => stage.id === stageId);
  const stage = stages[stageIndex] ?? stages[0];

  useLandingBackgroundMusic(LANDING_BGM_ENABLED && (stageId === 'loading' || stageId === 'landing'));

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
  const enterStreamerRoom = useCallback((preset?: CreatorStreamPreset) => {
    setCreatorLivePreset(preset ?? {
      model: 'girl1',
      persona: 'AI script and live controls are ready for the streamer.',
      topic: 'virtual cat-parenting',
    });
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
      : stageId === 'live' || stageId === 'ending'
        ? 'live'
        : stageId === 'loading'
          ? 'loading'
          : 'landing';
  const isLandingView = stageId === 'landing';
  const showSiteChrome = stageId !== 'loading' && stageId !== 'ending';
  const siteChromeFooterVariant = stageId === 'landing' && shotIndex >= 1 && shotIndex <= 2 ? 'auth' : 'default';
  const hasVisibleStage =
    stageId === 'loading' ||
    (isFigmaDriven && Boolean(currentShot)) ||
    (!isFigmaDriven && stageId === 'landing') ||
    (!isFigmaDriven && stageId === 'playground') ||
    (!isFigmaDriven && stageId === 'onboarding') ||
    (!isFigmaDriven && stageId === 'live') ||
    stageId === 'ending';

  useGSAP(
    () => {
      const stack = screenStackRef.current;
      const veil = cinematicVeilRef.current;
      if (!stack || !veil) return;

      const previousStage = previousStageRef.current;
      const previousShot = previousShotRef.current;
      previousStageRef.current = stageId;
      previousShotRef.current = shotIndex;

      if (previousStage == null) {
        gsap.set(stack, { autoAlpha: 1, clearProps: 'transform,filter' });
        gsap.set(veil, { autoAlpha: 0, scaleX: 0 });
        return;
      }

      const stageChanged = previousStage !== stageId;
      const shotChanged = previousShot !== shotIndex;
      if (!stageChanged && !shotChanged) return;

      gsap.killTweensOf([stack, veil]);

      if (reducedCinematicMotion) {
        gsap.set(stack, { autoAlpha: 1, clearProps: 'transform,filter,willChange' });
        gsap.set(veil, { autoAlpha: 0, scaleX: 0, clearProps: 'willChange' });
        return;
      }

      const previousIndex = stages.findIndex((item) => item.id === previousStage);
      const currentIndex = stages.findIndex((item) => item.id === stageId);
      const direction = currentIndex >= previousIndex ? 1 : -1;
      const veilAlpha = stageChanged ? 0.86 : 0.48;
      const travel = stageChanged ? 34 : 16;
      const blur = stageChanged ? 5 : 2;
      const transitionSerial = ++cinematicTransitionSerialRef.current;

      gsap.set(stack, {
        willChange: 'transform,filter,opacity',
        transformOrigin: '50% 52%',
      });
      gsap.set(veil, {
        willChange: 'transform,opacity',
        autoAlpha: 0,
        scaleX: 0,
        transformOrigin: direction >= 0 ? '0% 50%' : '100% 50%',
      });

      const clearCinematicProps = () => {
        gsap.set(stack, { clearProps: 'transform,filter,willChange' });
        gsap.set(veil, { autoAlpha: 0, scaleX: 0, clearProps: 'willChange' });
      };

      const tl = gsap.timeline({
        defaults: { ease: 'power3.out' },
        onComplete: clearCinematicProps,
        onInterrupt: clearCinematicProps,
      });

      tl.to(veil, { autoAlpha: veilAlpha, scaleX: 1, duration: stageChanged ? 0.34 : 0.22 })
        .fromTo(
          stack,
          {
            x: travel * direction,
            scale: stageChanged ? 1.018 : 1.006,
            filter: `blur(${blur}px) saturate(1.08)`,
            autoAlpha: 0.88,
          },
          {
            x: 0,
            scale: 1,
            filter: 'blur(0px) saturate(1)',
            autoAlpha: 1,
            duration: stageChanged ? 0.92 : 0.46,
          },
          stageChanged ? '-=0.08' : '-=0.06',
        )
        .to(
          veil,
          {
            autoAlpha: 0,
            scaleX: 0,
            transformOrigin: direction >= 0 ? '100% 50%' : '0% 50%',
            duration: stageChanged ? 0.58 : 0.3,
          },
          stageChanged ? '-=0.48' : '-=0.24',
        );

      window.setTimeout(() => {
        if (cinematicTransitionSerialRef.current === transitionSerial) {
          clearCinematicProps();
        }
      }, stageChanged ? 1850 : 850);
    },
    { scope: cinematicScopeRef, dependencies: [stageId, shotIndex, reducedCinematicMotion] },
  );

  return (
    <AppColorGradeProvider>
      <div
        ref={cinematicScopeRef}
        className={`app ${usesSharedSky ? 'has-shared-sky' : ''} ${showSiteChrome ? 'has-site-chrome' : ''} ${isLandingView ? 'is-landing' : ''} ${isFigmaDriven ? 'is-figma-driven' : ''} ${stageId === 'playground' ? 'is-playground' : ''} ${stageId === 'live' && shotIndex === 0 ? 'is-audience-live' : ''} ${stageId === 'live' && shotIndex !== 0 ? 'is-streamer-live' : ''}`}
      >
        <AppColorGradeStack>
          <div className={`shared-sky-backdrop shared-sky-backdrop--${sharedSkyVariant}`} aria-hidden="true">
            <LoadingSky />
          </div>
          <div ref={cinematicVeilRef} className="cinematic-stage-veil" aria-hidden="true" />
          <div className={`viewport-shell${stageId === 'ending' ? ' viewport-shell--full' : ''}`}>
            <div ref={screenStackRef} className="screen-stack" data-stage={stageId} data-shot={shotIndex}>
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
              {stageId === 'ending' ? <EndingStage onResume={() => goToIndex(4)} onLeave={() => goToIndex(1)} preset={creatorLivePreset} /> : null}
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
        </AppColorGradeStack>
        {showSiteChrome ? (
          <SiteChromeLayer
            footerVariant={siteChromeFooterVariant}
            onPlayground={() => goToIndex(2)}
            onProfileFallback={goLogin}
          />
        ) : null}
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
          <ReferenceStrip shots={stage.shots} activeIndex={shotIndex} onSelect={setShotIndex} visible={referenceVisible} />
        ) : null}
      </div>
    </AppColorGradeProvider>
  );
}

export default App;
