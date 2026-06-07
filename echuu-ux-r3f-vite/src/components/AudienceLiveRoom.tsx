import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type ComponentRef,
  type FormEvent,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
} from 'react';
import { Pause } from 'lucide-react';
import ReactPlayer from 'react-player';
import { PlaygroundSky } from './PlaygroundSky';
import { PLAYGROUND_PLAY_ICON, type PlaygroundStreamCard } from '../data/playgroundStreams';
import { AUDIENCE_SOCIAL_ITEMS, AUDIENCE_VIEW_FIGMA_1147 } from '../data/audienceViewAssets';
import { LANDING_HERO_FIGMA_1146 } from '../data/landingHeroAssets';
type PlayerHandle = ComponentRef<typeof ReactPlayer>;

const DEMO_STREAM_URL =
  'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4';

function formatClock(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

type AudienceLiveRoomProps = {
  stream: PlaygroundStreamCard | null;
  catalog: PlaygroundStreamCard[];
  onBack: () => void;
  onEnd: () => void;
  onSwitchStream: (card: PlaygroundStreamCard) => void;
  /** true：HDR 由 App 根部 LoadingSky 提供，避免重复挂载 R3F Environment */
  useRootHdrBackdrop?: boolean;
};

export function AudienceLiveRoom({
  stream,
  catalog,
  onBack,
  onEnd,
  onSwitchStream,
  useRootHdrBackdrop = false,
}: AudienceLiveRoomProps) {
  const assets = AUDIENCE_VIEW_FIGMA_1147;
  const active = useMemo(() => stream ?? catalog[0] ?? null, [catalog, stream]);
  const recommendations = useMemo(() => {
    if (!active) return catalog.slice(0, 6);
    return catalog.filter((c) => c.id !== active.id).slice(0, 6);
  }, [active, catalog]);

  const playerWrapRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<PlayerHandle>(null);
  const [playing, setPlaying] = useState(true);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(0.85);
  const [duration, setDuration] = useState(0);
  const [playedSeconds, setPlayedSeconds] = useState(0);
  const [chatOpen, setChatOpen] = useState(true);
  const [message, setMessage] = useState('');
  const [followed, setFollowed] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setFollowed(false);
  }, [active?.id]);

  const skip = useCallback(
    (delta: number) => {
      const p = playerRef.current;
      if (!p) return;
      const next = Math.min(Math.max(0, playedSeconds + delta), duration || playedSeconds + delta);
      p.seekTo(next, 'seconds');
      setPlayedSeconds(next);
    },
    [duration, playedSeconds],
  );

  const seekFromBar = useCallback(
    (fraction: number) => {
      const p = playerRef.current;
      if (!p || !duration) return;
      const t = Math.min(Math.max(0, fraction * duration), duration);
      p.seekTo(t, 'seconds');
      setPlayedSeconds(t);
    },
    [duration],
  );

  const toggleFullscreen = useCallback(() => {
    const el = playerWrapRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen();
      return;
    }
    void el.requestFullscreen();
  }, []);

  const onProgressBarPointer = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      const bar = event.currentTarget;
      const rect = bar.getBoundingClientRect();
      const x = Math.min(Math.max(0, event.clientX - rect.left), rect.width);
      seekFromBar(x / rect.width);
    },
    [seekFromBar],
  );

  const onProgressKey = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      if (event.key === 'ArrowLeft') {
        skip(-5);
        event.preventDefault();
      } else if (event.key === 'ArrowRight') {
        skip(5);
        event.preventDefault();
      } else if (event.key === 'Home') {
        seekFromBar(0);
        event.preventDefault();
      } else if (event.key === 'End') {
        seekFromBar(1);
        event.preventDefault();
      }
    },
    [seekFromBar, skip],
  );

  const onVolumeChange = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    const next = Number(event.target.value);
    setVolume(next);
    setMuted(next === 0);
  }, []);

  const sendChat = useCallback(
    (event: FormEvent) => {
      event.preventDefault();
      if (!message.trim()) return;
      setMessage('');
    },
    [message],
  );

  const onSharePage = useCallback((event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    const url = window.location.href;
    if (navigator.share) {
      void navigator
        .share({ title: 'ECHUU', text: 'AI Vtuber Live Streaming', url })
        .catch(() => {});
      return;
    }
    void navigator.clipboard?.writeText?.(url);
  }, []);

  if (!active) {
    return (
      <section className="audience-live" aria-label="Audience live room">
        <div className="playground-sky-r3f-wrap audience-live__sky" aria-hidden="true">
          {useRootHdrBackdrop ? null : <PlaygroundSky />}
          <div className="playground-sky-r3f-bloom" />
          <div className="playground-sky-r3f-mist" />
        </div>
        <p className="audience-live__empty">No stream catalog</p>
        <button type="button" className="audience-live__back-fab" onClick={onBack}>
          ← Playground
        </button>
      </section>
    );
  }

  const progress = duration > 0 ? playedSeconds / duration : 0;

  return (
    <section className="audience-live" aria-label="Audience live room">
      <div className="playground-sky-r3f-wrap audience-live__sky" aria-hidden="true">
        {useRootHdrBackdrop ? null : <PlaygroundSky />}
        <div className="playground-sky-r3f-bloom" />
        <div className="playground-sky-r3f-mist" />
      </div>

      <button type="button" className="audience-live__back-fab" onClick={onBack}>
        ← Playground
      </button>

      <div className="audience-live__layout">
        <aside className="audience-live__rec-col">
          <h2 className="audience-live__section-title">其他直播推荐</h2>
          <ul className="audience-live__rec-list">
            {recommendations.map((card, idx) => {
              const ellipseRow = idx === 4;
              const lastRow = idx === 5;
              const mediaUrl = idx < 4 ? assets.recArt[idx] : card.portraitSrc;
              return (
                <li key={card.id}>
                  <button
                    type="button"
                    className={`audience-live__rec-row${ellipseRow ? ' audience-live__rec-row--ellipse' : ''}${lastRow ? ' audience-live__rec-row--last' : ''}`}
                    onClick={() => onSwitchStream(card)}
                  >
                    <div className="audience-live__rec-row-visual">
                      <span className="audience-live__rec-row-grey" aria-hidden="true" />
                      {lastRow ? <img className="audience-live__rec-row-lastbg" src={assets.recLastBg} alt="" /> : null}
                      <span className="audience-live__rec-portrait" style={{ backgroundImage: `url(${mediaUrl})` }} />
                      {ellipseRow ? (
                        <span className="audience-live__rec-ellipse-wrap">
                          <img className="audience-live__rec-ellipse" src={assets.recEllipse} alt="" />
                        </span>
                      ) : null}
                    </div>
                    <div className="audience-live__rec-row-text">
                      <strong>{card.title}</strong>
                      <small>{card.author}</small>
                      <span className="audience-live__rec-play-wrap">
                        <img className="audience-live__rec-play" src={PLAYGROUND_PLAY_ICON} alt="" width={18} height={18} />
                      </span>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>

        <div className="audience-live__center-sheet">
          <main className="audience-live__center">
            <div className="audience-live__player-shell" ref={playerWrapRef}>
              <div className="audience-live__player-caption-bar">
                <span className="audience-live__preview-label">直播预览</span>
              </div>
              <div className="audience-live__player-stage">
                <img className="audience-live__hero-vrm" src={LANDING_HERO_FIGMA_1146.vrm} alt="" />
                <div className="audience-live__live-badge-floating" aria-hidden="true">
                  <img className="audience-live__live-dot-img" src={assets.liveDot} alt="" width={24} height={24} />
                  <span className="audience-live__live-badge-text">Live</span>
                </div>
                <div className="audience-live__player-inner">
                  <ReactPlayer
                    ref={playerRef}
                    className="audience-live__react-player"
                    url={DEMO_STREAM_URL}
                    width="100%"
                    height="100%"
                    playing={playing}
                    muted={muted}
                    volume={volume}
                    controls={false}
                    progressInterval={500}
                    onReady={() => setReady(true)}
                    onDuration={setDuration}
                    onProgress={({ playedSeconds: ps }) => setPlayedSeconds(ps)}
                    playsinline
                  />
                  {!ready ? (
                    <div className="audience-live__player-loading" aria-live="polite">
                      Loading…
                    </div>
                  ) : null}
                </div>
              </div>

              <div className="audience-live__player-controls">
                <div className="audience-live__ctrl-info">
                  <div>
                    <p className="audience-live__ctrl-name">Echuu</p>
                    <p className="audience-live__ctrl-sub">Streaming</p>
                  </div>
                  <p className="audience-live__ctrl-time">
                    {formatClock(playedSeconds)} / {formatClock(duration)}
                  </p>
                </div>
                <div
                  className="audience-live__ctrl-progress"
                  role="slider"
                  tabIndex={0}
                  aria-label="Seek"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(progress * 100)}
                  onKeyDown={onProgressKey}
                  onPointerDown={onProgressBarPointer}
                  onPointerMove={(e) => ((e.buttons & 1) === 1 ? onProgressBarPointer(e) : null)}
                >
                  <div className="audience-live__progress-track" />
                  <div className="audience-live__progress-fill-bar" style={{ width: `${progress * 100}%` }} />
                </div>
                <div className="audience-live__ctrl-toolbar">
                  <div className="audience-live__ctrl-left">
                    <button
                      type="button"
                      className="audience-live__wb"
                      onClick={() => setPlaying((v) => !v)}
                      aria-label={playing ? 'Pause' : 'Play'}
                    >
                      {playing ? (
                        <Pause size={22} color="#292929" />
                      ) : (
                        <img src={assets.webBtn.play} alt="" width={24} height={24} />
                      )}
                    </button>
                    <button type="button" className="audience-live__wb" onClick={() => skip(-15)} aria-label="Back 15 seconds">
                      <img src={assets.webBtn.back15} alt="" width={24} height={24} />
                    </button>
                    <button type="button" className="audience-live__wb" onClick={() => skip(15)} aria-label="Forward 15 seconds">
                      <img src={assets.webBtn.fwd15} alt="" width={24} height={24} />
                    </button>
                  </div>
                  <div className="audience-live__ctrl-right">
                    <button
                      type="button"
                      className="audience-live__wb"
                      onClick={() => (muted ? setMuted(false) : setMuted(true))}
                      aria-label={muted ? 'Unmute' : 'Mute'}
                    >
                      <img src={assets.webBtn.volume} alt="" width={24} height={24} />
                    </button>
                    <input
                      type="range"
                      className="audience-live__volume"
                      min={0}
                      max={1}
                      step={0.05}
                      value={muted ? 0 : volume}
                      onChange={onVolumeChange}
                      aria-label="Volume"
                    />
                    <button type="button" className="audience-live__wb" aria-label="Subtitles">
                      <img src={assets.webBtn.cc} alt="" width={24} height={24} />
                    </button>
                    <button type="button" className="audience-live__wb" onClick={toggleFullscreen} aria-label="Fullscreen">
                      <img src={assets.webBtn.fullscreen} alt="" width={24} height={24} />
                    </button>
                    <button type="button" className="audience-live__wb" aria-label="More" aria-haspopup="true">
                      <img src={assets.webBtn.more} alt="" width={20} height={20} />
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="audience-live__below">
              <div className="audience-live__channel-strip">
                <div className="audience-live__channel-left">
                  <span className="audience-live__channel-avatar-ring">
                    <img className="audience-live__channel-avatar-img" src={assets.profile} alt="" width={64} height={64} />
                  </span>
                  <div className="audience-live__channel-id">
                    <strong>{active.author}</strong>
                    <button
                      type="button"
                      className={`audience-live__follow${followed ? ' is-followed' : ''}`}
                      onClick={() => setFollowed((v) => !v)}
                    >
                      {followed ? '已关注' : '关注'}
                    </button>
                  </div>
                </div>
                <div className="audience-live__social">
                  {AUDIENCE_SOCIAL_ITEMS.map((item) => (
                    <a
                      key={item.icon}
                      className="audience-live__social-btn"
                      href={item.href}
                      aria-label={item.label}
                      {...(item.href === '#share'
                        ? { onClick: onSharePage }
                        : { target: '_blank', rel: 'noopener noreferrer' })}
                    >
                      <img src={item.icon} alt="" width={22} height={22} />
                    </a>
                  ))}
                </div>
              </div>

              <section className="audience-live__about">
                <h3>About This Channel</h3>
                <p>
                  Demo playback uses a public sample stream. Room meta comes from Playground: <em>{active.watched}</em>.
                </p>
                <button type="button" className="audience-live__end-link" onClick={onEnd}>
                  结束直播（演示）
                </button>
              </section>
            </div>
          </main>

          <aside className={`audience-live__chat-col ${chatOpen ? '' : 'is-collapsed'}`}>
            <div className="audience-live__chat-head">
              <button
                type="button"
                className="audience-live__chat-collapse"
                onClick={() => setChatOpen((v) => !v)}
                aria-expanded={chatOpen}
                aria-label={chatOpen ? 'Collapse chat' : 'Expand chat'}
              >
                <img
                  className={chatOpen ? 'audience-live__chat-collapse-img' : 'audience-live__chat-collapse-img is-collapsed'}
                  src={assets.chatCollapse}
                  alt=""
                  width={28}
                  height={28}
                />
              </button>
              <h2 className="audience-live__chat-title">直播聊天</h2>
            </div>
            {chatOpen ? (
              <>
                <div className="audience-live__pinned">置顶信息</div>
                <div className="audience-live__chat-body" role="log" aria-label="Chat messages">
                  <p className="audience-live__chat-empty">还没有消息，来抢个沙发吧～</p>
                </div>
                <form className="audience-live__chat-form" onSubmit={sendChat}>
                  <span className="audience-live__chat-input-shell">
                    <input
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Send a Message"
                      aria-label="Send a message to chat"
                    />
                  </span>
                  <button type="submit" className="audience-live__chat-send">
                    Send
                  </button>
                </form>
              </>
            ) : null}
          </aside>
        </div>
      </div>

    </section>
  );
}
