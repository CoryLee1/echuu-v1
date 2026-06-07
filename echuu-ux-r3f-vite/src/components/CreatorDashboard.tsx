import { type ChangeEvent, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  CircleHelp,
  Flag,
  History,
  Monitor,
  Pencil,
  Play,
  Scissors,
  UserRound,
  UserRoundPlus,
} from 'lucide-react';
import { DASHBOARD_ASSETS } from '../data/dashboardAssets';

const voices = ['Cory soft JP', 'Angel bright EN', 'Night radio ZH'];

export type DashboardView = 'profile' | 'channel' | 'character' | 'history' | 'help';

const dashboardTabs: Array<{ id: DashboardView; label: string }> = [
  { id: 'profile', label: 'Profile' },
  { id: 'channel', label: 'Channel' },
  { id: 'character', label: 'Character Setting' },
  { id: 'history', label: 'Streaming History' },
  { id: 'help', label: 'Help' },
];

function TabIcon({ id }: { id: DashboardView }) {
  const common = { size: 26, strokeWidth: 2.2 };
  switch (id) {
    case 'profile':
      return <UserRound {...common} />;
    case 'channel':
      return <Monitor {...common} />;
    case 'character':
      return <UserRoundPlus {...common} />;
    case 'history':
      return <History {...common} />;
    default:
      return <CircleHelp {...common} />;
  }
}

type Props = {
  activeView: DashboardView;
  onChange: (viewId: DashboardView) => void;
  onClose: () => void;
};

export function CreatorDashboard({ activeView, onChange, onClose }: Props) {
  const rootRef = useRef<HTMLElement>(null);

  // 全屏后台作为对话框：Esc 关闭 + 打开时把焦点移入面板
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    rootRef.current?.focus();
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const [profile, setProfile] = useState({
    bio: 'AI VTuber creator. I stream quiet memory repair sessions and soft late-night stories.',
    username: 'cory_anngel',
    displayName: 'Cory',
    email: 'cory@anngel.live',
    phone: '+1 555 0108',
  });
  const [channelTool, setChannelTool] = useState<'info' | 'clip' | 'goals'>('info');
  const [isPreviewPlaying, setIsPreviewPlaying] = useState(false);
  const [streamInfo, setStreamInfo] = useState({
    cover: 'Memory repair room',
    description: 'A soft late-night stream where Cory repairs forgotten memories with chat.',
    goal: 'Reach 500 watched minutes and collect 12 useful memory notes.',
    script:
      'AI Script Draft\n1. Welcome back. I found a window from yesterday.\n2. Chat, should we open the blue folder first?\n3. If the room answers, we follow the sound.',
  });
  const updateStreamInfo = (field: keyof typeof streamInfo) => (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setStreamInfo((value) => ({ ...value, [field]: event.target.value }));
  };
  const [selectedCharacter, setSelectedCharacter] = useState(0);
  const [channelMode, setChannelMode] = useState<'live' | 'replay'>('live');
  const [historySlide, setHistorySlide] = useState(0);
  const [selectedReplay, setSelectedReplay] = useState({
    title: 'Memory repair room',
    date: 'May 16, 2026',
    duration: '1:28:34',
    views: '1,240',
  });
  const replayItems = [
    { title: 'Memory repair room', date: 'May 16, 2026', duration: '1:28:34', views: '1,240' },
    { title: 'Sky lobby Q&A', date: 'May 12, 2026', duration: '58:10', views: '880' },
    { title: 'Angel lab opening', date: 'May 08, 2026', duration: '2:04:22', views: '2,310' },
  ];
  const [characters, setCharacters] = useState([
    {
      name: 'Mira Cat',
      persona: '猫耳少女，亲近观众，擅长陪伴型聊天。',
      background: '来自云端档案室，正在学习人类直播文化。',
      voice: 'Cory soft JP',
      color: '#ffdce9',
    },
    {
      name: 'Noah',
      persona: '冷静的夜间主持，逻辑强，会引导观众做选择。',
      background: '城市夜巡 AI，记录观众的梦境碎片。',
      voice: 'Night radio ZH',
      color: '#dce8ff',
    },
  ]);
  const updateCharacter = (field: 'persona' | 'background' | 'voice') => (event: ChangeEvent<HTMLTextAreaElement | HTMLSelectElement>) => {
    setCharacters((value) => value.map((item, index) => (index === selectedCharacter ? { ...item, [field]: event.target.value } : item)));
  };
  const addCharacter = () => {
    if (characters.length >= 3) return;
    setCharacters((value) => [
      ...value,
      {
        name: `Character ${value.length + 1}`,
        persona: '新的角色人设，可以在这里编辑。',
        background: '上传模型后补充角色世界观。',
        voice: voices[value.length % voices.length],
        color: '#dfffee',
      },
    ]);
    setSelectedCharacter(characters.length);
  };

  const updateProfile = (field: keyof typeof profile) => (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setProfile((value) => ({ ...value, [field]: event.target.value }));
  };

  const hi = historySlide % replayItems.length;
  const featuredReplay = replayItems[hi];
  const historyOthers = replayItems.filter((_, index) => index !== hi).slice(0, 2);
  const scriptChunks = streamInfo.script.split('\n').filter(Boolean).slice(0, 7);

  const navButtonClass = (id: DashboardView) => {
    const active = activeView === id;
    if (!active) return 'cd-nav__btn';
    return 'cd-nav__btn cd-nav__btn--active';
  };

  const characterThumb = (index: number) => {
    if (index === 0) return DASHBOARD_ASSETS.charThumb1;
    if (index === 1) return DASHBOARD_ASSETS.charThumb2;
    return null;
  };

  return (
    <section
      className="creator-dashboard"
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-label="Creator Dashboard"
      tabIndex={-1}
      onPointerDown={(event) => event.stopPropagation()}
    >
      <div className="cd-bg" aria-hidden="true">
        <img src={DASHBOARD_ASSETS.bgBlur} alt="" />
      </div>

      <header className="cd-top">
        <span className="cd-top__left">Turn Your Original Character into AI Vtuber</span>
        <div className="cd-top__brand">
          <img className="cd-top__star" src={DASHBOARD_ASSETS.starLogo} alt="" />
          <div className="cd-top__titles">
            <span className="cd-top__echuu">ECHUU</span>
            <span className="cd-top__platform">AI Vtuber Live Streaming Platform</span>
          </div>
        </div>
        <div className="cd-top__right">
          <span>To Recreate Life out of Live</span>
          <span className="cd-top__email">cory@anngel.live</span>
          <div className="cd-top__avatar-ring">
            <img src={DASHBOARD_ASSETS.headerAvatar} alt="" />
          </div>
        </div>
      </header>

      {activeView === 'help' ? (
        <div className="cd-help cd-help--solo">
          <aside className="cd-sidebar">
            <h2 className="cd-sidebar__title">Creator Dashboard</h2>
            <nav className="cd-nav">
              {dashboardTabs.map((tab) => (
                <button type="button" className={navButtonClass(tab.id)} key={tab.id} onClick={() => onChange(tab.id)}>
                  <TabIcon id={tab.id} />
                  {tab.label}
                </button>
              ))}
            </nav>
          </aside>
          <main className="cd-help-main">
            <div>
              <CircleHelp size={42} />
              <h2>Help / 后台功能说明</h2>
              <p>Creator Dashboard 用来管理账号、频道、角色设定和直播记录。界面已按 Figma「ECHUU V1 UX」还原，可直接对照设计稿验收。</p>
            </div>
            <div className="cd-help-grid">
              <article>
                <strong>Profile</strong>
                <span>修改头像、简介、用户名、展示名、邮箱和手机号。</span>
              </article>
              <article>
                <strong>Channel</strong>
                <span>管理直播预览、社媒链接、直播脚本、历史回放和聊天测试。</span>
              </article>
              <article>
                <strong>Character</strong>
                <span>调整人格设定、背景、声音预览，并检查角色模型效果。</span>
              </article>
              <article>
                <strong>History</strong>
                <span>查看最近直播回放、历史回放、数据总结和后续复盘入口。</span>
              </article>
            </div>
            <div className="cd-feedback">
              <strong>Feedback / 问题反馈</strong>
              <span>使用中遇到问题，或需要后台功能补充，请邮件联系 cory@anngel.live。</span>
            </div>
          </main>
        </div>
      ) : (
        <div className="cd-shell">
          <aside className="cd-sidebar">
            <h2 className="cd-sidebar__title">Creator Dashboard</h2>
            <nav className="cd-nav">
              {dashboardTabs
                .filter((t) => t.id !== 'help')
                .map((tab) => (
                  <button type="button" className={navButtonClass(tab.id)} key={tab.id} onClick={() => onChange(tab.id)}>
                    <TabIcon id={tab.id} />
                    {tab.label}
                  </button>
                ))}
              <button type="button" className={navButtonClass('help')} onClick={() => onChange('help')}>
                <TabIcon id="help" />
                Help
              </button>
            </nav>
          </aside>

          <div className="cd-mainscroll">
            <motion.div
              className="cd-main-inner"
              key={activeView}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
            >
              {activeView === 'profile' ? (
                <>
                  <header className="cd-pagehead">
                    <h1>用户设定 Profile Settings</h1>
                    <p>Change identifying details for your account</p>
                  </header>
                  <div className="cd-profile-grid">
                    <div className="cd-profile-avatar-block">
                      <div className="cd-crop-frame" aria-hidden="true" />
                      <div className="cd-avatar-large">
                        <img src={DASHBOARD_ASSETS.headerAvatar} alt="" />
                      </div>
                      <button type="button" className="cd-avatar-cam" aria-label="Upload avatar">
                        <img src={DASHBOARD_ASSETS.camera} alt="" />
                      </button>
                    </div>
                    <label className="cd-bio">
                      <span className="cd-bio__cap">简介</span>
                      <textarea value={profile.bio} onChange={updateProfile('bio')} />
                    </label>
                    <div className="cd-profile-fields">
                      <label className="cd-inline-field">
                        <span>用户姓名</span>
                        <input name="username" autoComplete="username" value={profile.username} onChange={updateProfile('username')} />
                      </label>
                      <label className="cd-inline-field">
                        <span>展示姓名</span>
                        <input name="name" autoComplete="nickname" value={profile.displayName} onChange={updateProfile('displayName')} />
                      </label>
                      <label className="cd-inline-field">
                        <span>邮箱</span>
                        <input type="email" name="email" autoComplete="email" value={profile.email} onChange={updateProfile('email')} />
                      </label>
                      <label className="cd-inline-field">
                        <span>手机</span>
                        <input type="tel" name="tel" autoComplete="tel" value={profile.phone} onChange={updateProfile('phone')} />
                      </label>
                    </div>
                  </div>
                </>
              ) : null}

              {activeView === 'character' ? (
                <>
                  <header className="cd-pagehead">
                    <h1>角色设定 Character Settings</h1>
                    <p>Change identifying details for your account</p>
                  </header>
                  <div className="cd-character-layout">
                    <div className="cd-character-form">
                      <label className="cd-stacked-field">
                        <span>人格设定</span>
                        <textarea value={characters[selectedCharacter].persona} onChange={updateCharacter('persona')} rows={3} />
                      </label>
                      <label className="cd-stacked-field">
                        <span>背景</span>
                        <textarea value={characters[selectedCharacter].background} onChange={updateCharacter('background')} rows={3} />
                      </label>
                      <div className="cd-voice-row">
                        <span className="cd-voice-label">
                          声音
                          <img src={DASHBOARD_ASSETS.voiceChevron} alt="" />
                        </span>
                        <select value={characters[selectedCharacter].voice} onChange={updateCharacter('voice')}>
                          {voices.map((item) => (
                            <option key={item}>{item}</option>
                          ))}
                        </select>
                        <button type="button" className="cd-voice-test" aria-label="Preview voice">
                          <img src={DASHBOARD_ASSETS.speaker} alt="" />
                        </button>
                      </div>
                    </div>
                    <div className="cd-character-slots">
                      {characters.map((character, index) => {
                        const thumb = characterThumb(index);
                        return (
                          <button
                            type="button"
                            className={selectedCharacter === index ? 'is-active' : ''}
                            key={character.name}
                            onClick={() => setSelectedCharacter(index)}
                          >
                            {thumb ? (
                              <img src={thumb} alt="" />
                            ) : (
                              <span className="cd-slot-placeholder" style={{ background: character.color }} />
                            )}
                          </button>
                        );
                      })}
                      <button type="button" className="cd-slot-add" disabled={characters.length >= 3} onClick={addCharacter}>
                        <img src={DASHBOARD_ASSETS.addCharacter} alt="" />
                      </button>
                    </div>
                    <div className="cd-character-preview">
                      <div className="cd-character-preview__cap">角色预览</div>
                      <div className="cd-character-preview__img">
                        <img src={DASHBOARD_ASSETS.charPreview} alt="" />
                      </div>
                    </div>
                  </div>
                </>
              ) : null}

              {activeView === 'history' ? (
                <>
                  <header className="cd-pagehead">
                    <h1>直播历史 Streaming History</h1>
                    <p>Change identifying details for your account</p>
                  </header>
                  <div className="cd-history">
                    <div className="cd-history-carousel">
                      <img className="cd-history-carousel__arrows" src={DASHBOARD_ASSETS.historyArrows} alt="" aria-hidden="true" />
                      <button
                        type="button"
                        className="cd-history-nav cd-history-nav--prev"
                        aria-label="Previous replay"
                        onClick={() => setHistorySlide((value) => (value + replayItems.length - 1) % replayItems.length)}
                      />
                      <button
                        type="button"
                        className="cd-history-nav cd-history-nav--next"
                        aria-label="Next replay"
                        onClick={() => setHistorySlide((value) => (value + 1) % replayItems.length)}
                      />
                      <button
                        type="button"
                        className="cd-history-feature"
                        onClick={() => {
                          setSelectedReplay(featuredReplay);
                          setChannelMode('replay');
                          onChange('channel');
                        }}
                      >
                        <span className="cd-chip cd-chip--dark">最近直播回放</span>
                        <div className="cd-history-feature__meta">
                          <strong>{featuredReplay.title}</strong>
                          <span>{featuredReplay.date}</span>
                          <small>
                            {featuredReplay.duration} · {featuredReplay.views} views
                          </small>
                        </div>
                        <Play size={48} fill="currentColor" />
                      </button>
                      <div className="cd-history-subgrid">
                        {historyOthers.map((item) => (
                          <button
                            type="button"
                            key={item.title}
                            className="cd-history-tile"
                            onClick={() => {
                              setSelectedReplay(item);
                              setChannelMode('replay');
                              onChange('channel');
                            }}
                          >
                            <span className="cd-chip cd-chip--dark">历史回放</span>
                            <strong>{item.title}</strong>
                            <span>{item.date}</span>
                            <Play size={28} fill="currentColor" />
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </>
              ) : null}

              {activeView === 'channel' ? (
                <>
                  <header className="cd-pagehead cd-pagehead--channel">
                    <h1>频道 Channel</h1>
                    <p>Manage preview, chat replay, and live script</p>
                  </header>
                  <div className="cd-channel">
                    <div className="cd-channel-left">
                      <div className="cd-preview-head">直播预览</div>
                      <div className="cd-preview-body">
                        <div className="cd-preview-badge">{channelMode === 'replay' ? 'REPLAY' : 'LIVE'}</div>
                        <div className="cd-preview-vis" />
                        <button type="button" className="cd-preview-play" onClick={() => setIsPreviewPlaying((value) => !value)}>
                          <Play size={40} fill="currentColor" />
                        </button>
                        <div className="cd-preview-cap">
                          <strong>Cory</strong>
                          <span>
                            {channelMode === 'replay' ? `${selectedReplay.title} · ${selectedReplay.duration}` : streamInfo.cover}
                          </span>
                        </div>
                      </div>
                      <div className="cd-channel-toolbar">
                        <div className="cd-social-head">
                          <span>社媒链接</span>
                          <div className="cd-social-inputs">
                            <input placeholder="Discord / Twitter …" readOnly />
                          </div>
                        </div>
                        <div className="cd-tool-grid">
                          <button type="button" className={channelTool === 'info' ? 'is-on' : ''} onClick={() => setChannelTool('info')}>
                            <Pencil size={36} />
                            <span>Edit Stream Info</span>
                          </button>
                          <button type="button" className={channelTool === 'clip' ? 'is-on' : ''} onClick={() => setChannelTool('clip')}>
                            <Scissors size={36} />
                            <span>Clip That</span>
                          </button>
                          <button type="button" className={channelTool === 'goals' ? 'is-on' : ''} onClick={() => setChannelTool('goals')}>
                            <Flag size={36} />
                            <span>Manage Goals</span>
                          </button>
                        </div>
                        <div className="cd-tool-panel">
                          {channelTool === 'info' ? (
                            <>
                              <label>
                                直播封面
                                <input value={streamInfo.cover} onChange={updateStreamInfo('cover')} />
                              </label>
                              <label>
                                直播简介
                                <textarea value={streamInfo.description} onChange={updateStreamInfo('description')} rows={3} />
                              </label>
                            </>
                          ) : null}
                          {channelTool === 'clip' ? (
                            <>
                              <strong>Clip That</strong>
                              <span>当前时间点 00:18:42，点击后生成 30s 直播切片。</span>
                              <button type="button">Generate Clip</button>
                            </>
                          ) : null}
                          {channelTool === 'goals' ? (
                            <>
                              <label>
                                直播目标
                                <textarea value={streamInfo.goal} onChange={updateStreamInfo('goal')} rows={3} />
                              </label>
                              <div className="cd-goal-meter">
                                <i style={{ width: '62%' }} />
                              </div>
                              <small>Progress 62%</small>
                            </>
                          ) : null}
                        </div>
                      </div>
                    </div>

                    <div className="cd-channel-chat">
                      <div className="cd-chat-head">历史回放</div>
                      <div className="cd-chat-body">
                        {['coryfan: 这里的蓝色窗户好漂亮', 'mika: 记忆碎片出现了', 'aoi: 下一句让 AI 继续写', `system: ${channelMode === 'replay' ? 'replay synced' : '34 messages'}`].map(
                          (message) => (
                            <span key={message}>{message}</span>
                          ),
                        )}
                      </div>
                      <div className="cd-chat-send">
                        <input placeholder="Send a Message" aria-label="Send a message to chat" />
                        <button type="button">Send</button>
                      </div>
                    </div>

                    <div className="cd-channel-script">
                      <div className="cd-script-head">直播剧本</div>
                      <div className="cd-script-body">
                        <div className="cd-script-cards">
                          {scriptChunks.map((line) => (
                            <div key={line} className="cd-script-card">
                              {line}
                            </div>
                          ))}
                        </div>
                        <textarea className="cd-script-editor" value={streamInfo.script} onChange={updateStreamInfo('script')} />
                        <button type="button" className="cd-script-ai">
                          AI Generate Next Lines
                        </button>
                      </div>
                    </div>
                  </div>
                </>
              ) : null}
            </motion.div>
          </div>
        </div>
      )}

      <p className="cd-footnote">
        Welcome to Join our <em className="cd-footnote__discord">Discord Channel</em> and <strong className="cd-footnote__wx">Weixin group</strong> to
        meet more friends and asking for help
      </p>

      <button type="button" className="dashboard-logo-home" onClick={onClose} aria-label="Back to Echuu playground" />
      <button type="button" className="dashboard-close" onClick={onClose}>
        Back to Playground
      </button>
    </section>
  );
}
