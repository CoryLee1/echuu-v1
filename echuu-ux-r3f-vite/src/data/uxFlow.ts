import { publicUrl } from '../lib/publicUrl';

export type StageId = 'loading' | 'landing' | 'playground' | 'onboarding' | 'live' | 'ending';

export type RefShot = {
  label: string;
  src: string;
};

export type Stage = {
  id: StageId;
  feature: string;
  title: string;
  intent: string;
  shots: RefShot[];
};

const figma = (path: string) => encodeURI(publicUrl(`figma/${path}`));

export const stages: Stage[] = [
  {
    id: 'loading',
    feature: 'Feature 01',
    title: '加载中',
    intent: '加载 Three.js、3D 资源和较重 bundle。黑色窗口遮罩先横向拉开，再上下展开，念白后进入主页。',
    shots: [
      { label: 'Start', src: figma('ECHUU-V1-UX--11-/State/01_Loading_Start.png') },
      { label: 'Open', src: figma('ECHUU-V1-UX--11-/02-Opening-loading-over.png') },
      { label: 'Finish', src: figma('ECHUU-V1-UX--11-/04-Opening-loading-transition-finish.png') },
    ],
  },
  {
    id: 'landing',
    feature: 'Feature 02',
    title: '登录 / 创造',
    intent: 'About、Create Streamer、Playground 三入口；Create 进入登录，Playground 可免登录浏览。',
    shots: [
      { label: 'Home', src: figma('ECHUU-V1-UX--12-/05-HeroLandingPage.png') },
      { label: 'Sign up', src: figma('ECHUU-V1-UX--12-/05-HeroLandingPage-SignUp.png') },
      { label: 'Login', src: figma('ECHUU-V1-UX--12-/05-HeroLandingPage-LogIn.png') },
    ],
  },
  {
    id: 'playground',
    feature: 'Feature 03',
    title: '广场 / Channel',
    intent: '观众可浏览主播频道；进入直播内容需要登录。主播进入自己的频道后可操作现场工具。',
    shots: [{ label: 'Infinite canvas', src: figma('playground-infinite-canvas.png') }],
  },
  {
    id: 'onboarding',
    feature: 'Feature 04',
    title: 'Onboarding 引导',
    intent: '三步：角色选择与上传、角色设定、直播主题与声音预览。角色卡横滑和右侧缩略图联动。',
    shots: [
      { label: 'Character', src: figma('ECHUU-V1-UX--14-/06-Character-Selection-Page.png') },
      { label: 'Persona', src: figma('ECHUU-V1-UX--14-/07-Character-PersonaSetting-Page.png') },
      { label: 'Topic', src: figma('ECHUU-V1-UX--14-/08-StreamTopic-Setting-Page.png') },
    ],
  },
  {
    id: 'live',
    feature: 'Feature 05',
    title: '直播界面',
    intent: '开播前工具可查看，下方直播条可修改主题，剧情与接下来两句台词提前展示。',
    shots: [
      { label: 'Audience', src: figma('Streaming-room-audience-view.png') },
      { label: 'Room', src: figma('ECHUU-V1-UX--15-/09 - StreamRoom-主播view.png') },
      { label: 'Character', src: figma('ECHUU-V1-UX--15-/09-StreamRoom-monitor-charactersetting.png') },
      { label: 'Live', src: figma('ECHUU-V1-UX--15-/09-StreamRoom-monitor-livesetting.png') },
      { label: 'Sound', src: figma('ECHUU-V1-UX--15-/09-StreamRoom-monitor-soundsetting.png') },
      { label: 'Scene', src: figma('ECHUU-V1-UX--15-/09-StreamRoom-monitor-scenesetting.png') },
      { label: 'Memory', src: figma('ECHUU-V1-UX--15-/09-StreamRoom-monitor-calendarmemory.png') },
    ],
  },
  {
    id: 'ending',
    feature: 'Feature 06',
    title: '直播结束',
    intent: '直播数据总结结算；提供 Resume Later 和 Leave 两个回流入口。',
    shots: [],
  },
];

export const stageOrder = stages.map((stage) => stage.id);
