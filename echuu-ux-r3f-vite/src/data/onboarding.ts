import { DEFAULT_CHARACTER_MODELS } from './characterModels';
import { CHARACTER_ANIMATION_ASSET_DIR, DEFAULT_CHARACTER_ANIMATIONS } from './characterAnimations';
import { publicUrl } from '../lib/publicUrl';
import {
  ONBOARDING_STEP2_GUIDANCE_MIRRORED,
  ONBOARDING_STEP2_GUIDANCE_MOTION,
  ONBOARDING_STEP3_TOPIC_MOTION,
} from './streamMotion';

/** `public/figma/onboarding/` 下载自 Figma 的 UI 素材。 */
export const ob = (file: string) => publicUrl(`figma/onboarding/${file}`);

/** 单个 VRM 与 HDR 复用 loading 场景已有的资源。 */
export const ONBOARDING_VRM_URL = publicUrl('assets/loading/corynorootbone.vrm');

export const ONBOARDING_IDLE_ANIMATION_URL = publicUrl(`${CHARACTER_ANIMATION_ASSET_DIR}/Idle.fbx`);

/** Step1 → Step2 引导过渡：VRoid VRMA 直绑；右侧是设定面板，所以水平镜像。 */
export const ONBOARDING_STEP2_GUIDANCE_URL = ONBOARDING_STEP2_GUIDANCE_MOTION.url;
export const ONBOARDING_STEP2_GUIDANCE_MIRROR_X = ONBOARDING_STEP2_GUIDANCE_MIRRORED;

/** Step2 → Step3 直播主题过渡：VRoid VRMA 直绑。 */
export const ONBOARDING_STEP3_TOPIC_URL = ONBOARDING_STEP3_TOPIC_MOTION.url;

const DISPLAY_NAMES: Record<string, string> = {
  'avatar-sample-b': 'Cathy',
  'avatar-sample-c': 'Kira',
  'avatar-sample-x': 'Hana',
  cory: 'Miku',
  sample: 'Sora',
  cat: 'Mimi',
  fox: 'Ren',
  girl1: 'Yui',
  mermaid: 'Marina',
};

/** 轮播预览：每个角色绑一条不同全身/站立向动画。 */
const PREVIEW_ANIMATION_FILE_NAMES = [
  'Idle.fbx',
  'Standing Greeting (1).fbx',
  'Joyful Jump.fbx',
  'Female Dynamic Pose.fbx',
  'Thankful.fbx',
  'Surprised.fbx',
  'Thinking.fbx',
  'Arm Stretching.fbx',
  'Running.fbx',
] as const;

const animationByFileName = new Map(DEFAULT_CHARACTER_ANIMATIONS.map((item) => [item.name, item]));

export type OnboardingCharacter = {
  id: string;
  name: string;
  vrmUrl: string;
  animationUrl: string;
  /** 侧翼静止时采样动画进度（0–1），pose 类动画取中间帧。 */
  previewTime: number;
  portrait: string;
};

const portraitFallback = ob('s2-character.png');

/** Step 1 角色列表 — 与 `public/assets/charactermodel/` 默认 VRM 一一对应。 */
export const onboardingCharacters: OnboardingCharacter[] = DEFAULT_CHARACTER_MODELS.map(
  (model, index) => {
    const fileName = PREVIEW_ANIMATION_FILE_NAMES[index];
    const animation =
      animationByFileName.get(fileName) ??
      DEFAULT_CHARACTER_ANIMATIONS[index % DEFAULT_CHARACTER_ANIMATIONS.length];
    const isPoseClip = /pose|greeting|thankful|aiming/i.test(fileName);
    return {
      id: model.id,
      name: DISPLAY_NAMES[model.id] ?? model.name.replace(/\.vrm$/i, ''),
      vrmUrl: model.url,
      animationUrl: animation.url,
      previewTime: isPoseClip ? 0.42 : 0,
      portrait: portraitFallback,
    };
  },
);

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
