import { EXPORT_PRESETS, formatAspectRatio } from '../export/exportPresets';

export type SocialCapturePreset = {
  id: string;
  label: string;
  platform: string;
  width: number;
  height: number;
  ratioLabel: string;
};

const SCREENSHOT_PRESET_IDS = [
  'xhs-portrait-1080',
  'xhs-square-1080',
  'instagram-portrait-1080',
  'instagram-square-1080',
  'reels-vertical-1080',
  'tiktok-vertical-1080',
  'youtube-shorts-1080',
  'douyin-vertical-1080',
  'wechat-channels-1080',
  'youtube-1080p',
  'bilibili-1080p',
  'twitter-landscape-720',
] as const;

const PLATFORM_LABELS: Record<string, string> = {
  bilibili: 'Bilibili',
  douyin: 'Douyin',
  instagram: 'Instagram',
  tiktok: 'TikTok',
  twitter: 'X',
  wechat: 'WeChat',
  xiaohongshu: 'Xiaohongshu',
  youtube: 'YouTube',
};

export const SOCIAL_CAPTURE_PRESETS: SocialCapturePreset[] = SCREENSHOT_PRESET_IDS.map((id) => {
  const preset = EXPORT_PRESETS.find((entry) => entry.id === id);
  if (!preset) {
    throw new Error(`Missing social capture preset: ${id}`);
  }

  return {
    id: preset.id,
    label: preset.displayName.replace(/\s*@\s*60$/, ''),
    platform: preset.platform ? PLATFORM_LABELS[preset.platform] ?? preset.platform : 'Custom',
    width: preset.width,
    height: preset.height,
    ratioLabel: formatAspectRatio(preset),
  };
});

export const DEFAULT_SOCIAL_CAPTURE_PRESET_ID = 'xhs-portrait-1080';

export function getSocialCapturePresetById(id: string): SocialCapturePreset {
  return SOCIAL_CAPTURE_PRESETS.find((preset) => preset.id === id) ?? SOCIAL_CAPTURE_PRESETS[0];
}
