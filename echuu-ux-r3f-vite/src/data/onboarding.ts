import { publicUrl } from '../lib/publicUrl';

/** `public/figma/onboarding/` 下载自 Figma 的 UI 素材。 */
export const ob = (file: string) => publicUrl(`figma/onboarding/${file}`);

/** 单个 VRM 与 HDR 复用 loading 场景已有的资源。 */
export const ONBOARDING_VRM_URL = publicUrl('assets/loading/corynorootbone.vrm');

export type OnboardingCharacter = {
  id: string;
  name: string;
  /** Step 1 轮播用整身静态图（占位，后续替换为化妆间自动拍摄）。 */
  portrait: string;
  /** Step 1 右侧缩略图栏（正面大头照，灰底）。 */
  thumb: string;
};

const portraitPool = [ob('s2-character.png'), ob('s3-char-blur.png')];
const thumbPool = [
  publicUrl('figma/dashboard-ux/char-thumb-1.png'),
  publicUrl('figma/dashboard-ux/char-thumb-2.png'),
];

/** Step 1 角色假数据；轮播与缩略图为静态占位。 */
export const onboardingCharacters: OnboardingCharacter[] = [
  'Cathy',
  'Kira',
  'Hana',
  'Miku',
  'Sora',
  'Yuki',
].map((name, index) => ({
  id: name.toLowerCase(),
  name,
  portrait: portraitPool[index % portraitPool.length],
  thumb: thumbPool[index % thumbPool.length],
}));

/** Step 2 声音预览列表（mock，无真实音频）。 */
export type VoiceOption = { id: string; label: string; accent: string };

export const onboardingVoices: VoiceOption[] = [
  { id: 'cute-girl', label: 'Cute Girl Voice', accent: 'JP · soft' },
  { id: 'soft-whisper', label: 'Soft Whisper', accent: 'JP · airy' },
  { id: 'bright-idol', label: 'Bright Idol', accent: 'EN · upbeat' },
  { id: 'night-radio', label: 'Night Radio', accent: 'ZH · mellow' },
  { id: 'crystal', label: 'Crystal Soprano', accent: 'EN · clear' },
  { id: 'mellow-boy', label: 'Mellow Boy', accent: 'JP · calm' },
];

/** Persona / Background 模版文案，降低用户输入成本。 */
export const personaTemplates: string[] = [
  'A gentle yet alert catgirl observer, playful on the surface, quietly perceptive of human emotions.',
  'An energetic idol-in-training who turns every chat into a tiny celebration and never runs out of compliments.',
  'A calm night-shift companion who speaks slowly, listens closely, and remembers what you told her last time.',
  'A mischievous trickster spirit who teases the chat but always softens right before anyone feels left out.',
];

export const backgroundTemplates: string[] = [
  'Born at the edge of data and dreams, she learned language through silent companionship and chose to stay in the stream.',
  'Once a forgotten save file, she rebuilt herself from the messages viewers left behind, one kind word at a time.',
  'She drifted in from a shuttered virtual cafe, carrying its warm lamplight and the habit of asking how your day went.',
];

/** AI 续写：mock，追加在现有文本后面的一段补全。 */
export const personaContinuations: string[] = [
  ' She tends to trail off mid-sentence when something delights her, then circles back with a quiet apology.',
  ' When the chat goes quiet she hums an old tune until someone says hello again.',
];

export const backgroundContinuations: string[] = [
  ' These days she keeps a small jar of viewer memories and opens it whenever the stream feels still.',
  ' She still flinches at sudden silence, a habit from the long offline years nobody talks about.',
];
