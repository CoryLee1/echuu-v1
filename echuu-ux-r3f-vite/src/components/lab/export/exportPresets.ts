export type ExportPlatform =
  | 'douyin'
  | 'xiaohongshu'
  | 'bilibili'
  | 'twitter'
  | 'youtube'
  | 'wechat'
  | 'instagram'
  | 'tiktok'
  | 'kuaishou';

export type ExportCategory = 'social' | 'streaming' | 'custom';

export type ExportPreset = {
  id: string;
  category: ExportCategory;
  platform?: ExportPlatform;
  displayName: string;
  width: number;
  height: number;
  fps: 30 | 60;
  maxBitrate: number;
  maxDurationSeconds?: number;
  hint?: string;
};

export const EXPORT_PRESETS: ExportPreset[] = [
  // === Social — vertical 9:16 ===
  {
    id: 'douyin-vertical-1080',
    category: 'social',
    platform: 'douyin',
    displayName: 'Douyin 9:16 · 1080p',
    width: 1080,
    height: 1920,
    fps: 30,
    maxBitrate: 6_000_000,
    maxDurationSeconds: 60,
  },
  {
    id: 'douyin-vertical-4k',
    category: 'social',
    platform: 'douyin',
    displayName: 'Douyin 9:16 · 4K',
    width: 2160,
    height: 3840,
    fps: 30,
    maxBitrate: 20_000_000,
    maxDurationSeconds: 60,
    hint: '4K rendering takes longer and may drop frames on lower-end devices',
  },
  {
    id: 'tiktok-vertical-1080',
    category: 'social',
    platform: 'tiktok',
    displayName: 'TikTok 9:16 · 1080p',
    width: 1080,
    height: 1920,
    fps: 30,
    maxBitrate: 6_000_000,
    maxDurationSeconds: 60,
  },
  {
    id: 'reels-vertical-1080',
    category: 'social',
    platform: 'instagram',
    displayName: 'Instagram Reels 9:16 · 1080p',
    width: 1080,
    height: 1920,
    fps: 30,
    maxBitrate: 8_000_000,
    maxDurationSeconds: 90,
  },
  {
    id: 'wechat-channels-1080',
    category: 'social',
    platform: 'wechat',
    displayName: 'WeChat Channels 9:16 · 1080p',
    width: 1080,
    height: 1920,
    fps: 30,
    maxBitrate: 4_000_000,
    maxDurationSeconds: 60,
  },
  {
    id: 'youtube-shorts-1080',
    category: 'social',
    platform: 'youtube',
    displayName: 'YouTube Shorts 9:16 · 1080p',
    width: 1080,
    height: 1920,
    fps: 30,
    maxBitrate: 8_000_000,
    maxDurationSeconds: 60,
  },
  {
    id: 'kuaishou-vertical-1080',
    category: 'social',
    platform: 'kuaishou',
    displayName: 'Kuaishou 9:16 · 1080p',
    width: 1080,
    height: 1920,
    fps: 30,
    maxBitrate: 5_000_000,
    maxDurationSeconds: 60,
  },

  // === Social — small platform / portrait 3:4 ===
  {
    id: 'xhs-portrait-1080',
    category: 'social',
    platform: 'xiaohongshu',
    displayName: 'Xiaohongshu 3:4 · 1080p',
    width: 1080,
    height: 1440,
    fps: 30,
    maxBitrate: 5_000_000,
    hint: 'Recommended Xiaohongshu portrait size for filling the first screen',
  },
  {
    id: 'xhs-square-1080',
    category: 'social',
    platform: 'xiaohongshu',
    displayName: 'Xiaohongshu 1:1 · 1080p',
    width: 1080,
    height: 1080,
    fps: 30,
    maxBitrate: 5_000_000,
  },
  {
    id: 'instagram-square-1080',
    category: 'social',
    platform: 'instagram',
    displayName: 'Instagram Feed 1:1 · 1080p',
    width: 1080,
    height: 1080,
    fps: 30,
    maxBitrate: 5_000_000,
  },
  {
    id: 'instagram-portrait-1080',
    category: 'social',
    platform: 'instagram',
    displayName: 'Instagram Feed 4:5 · 1080p',
    width: 1080,
    height: 1350,
    fps: 30,
    maxBitrate: 5_000_000,
  },

  // === Social — landscape ===
  {
    id: 'twitter-landscape-720',
    category: 'social',
    platform: 'twitter',
    displayName: 'X (Twitter) 16:9 · 720p',
    width: 1280,
    height: 720,
    fps: 30,
    maxBitrate: 5_000_000,
    maxDurationSeconds: 140,
  },
  {
    id: 'twitter-square-720',
    category: 'social',
    platform: 'twitter',
    displayName: 'X (Twitter) 1:1 · 720p',
    width: 720,
    height: 720,
    fps: 30,
    maxBitrate: 5_000_000,
    maxDurationSeconds: 140,
  },

  // === Streaming — horizontal 16:9 ===
  {
    id: 'youtube-1080p',
    category: 'streaming',
    platform: 'youtube',
    displayName: 'YouTube 16:9 · 1080p',
    width: 1920,
    height: 1080,
    fps: 30,
    maxBitrate: 12_000_000,
  },
  {
    id: 'youtube-1080p60',
    category: 'streaming',
    platform: 'youtube',
    displayName: 'YouTube 16:9 · 1080p @ 60',
    width: 1920,
    height: 1080,
    fps: 60,
    maxBitrate: 18_000_000,
  },
  {
    id: 'youtube-4k60',
    category: 'streaming',
    platform: 'youtube',
    displayName: 'YouTube 16:9 · 4K @ 60',
    width: 3840,
    height: 2160,
    fps: 60,
    maxBitrate: 45_000_000,
    hint: '4K 60fps rendering can take tens of minutes; a high-end device is recommended',
  },
  {
    id: 'bilibili-1080p',
    category: 'streaming',
    platform: 'bilibili',
    displayName: 'Bilibili 16:9 · 1080p',
    width: 1920,
    height: 1080,
    fps: 30,
    maxBitrate: 12_000_000,
  },
  {
    id: 'bilibili-1080p60',
    category: 'streaming',
    platform: 'bilibili',
    displayName: 'Bilibili 16:9 · 1080p @ 60',
    width: 1920,
    height: 1080,
    fps: 60,
    maxBitrate: 20_000_000,
  },
  {
    id: 'bilibili-4k',
    category: 'streaming',
    platform: 'bilibili',
    displayName: 'Bilibili 16:9 · 4K',
    width: 3840,
    height: 2160,
    fps: 30,
    maxBitrate: 30_000_000,
  },

  // === Custom ===
  {
    id: 'custom',
    category: 'custom',
    displayName: 'Custom',
    width: 1920,
    height: 1080,
    fps: 30,
    maxBitrate: 10_000_000,
  },
];

export function getPresetById(id: string): ExportPreset | undefined {
  return EXPORT_PRESETS.find((preset) => preset.id === id);
}

export function getPresetsByCategory(category: ExportCategory): ExportPreset[] {
  return EXPORT_PRESETS.filter((preset) => preset.category === category);
}

export function getPresetsByPlatform(platform: ExportPlatform): ExportPreset[] {
  return EXPORT_PRESETS.filter((preset) => preset.platform === platform);
}

export function formatAspectRatio(preset: ExportPreset): string {
  const { width, height } = preset;
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  const divisor = gcd(width, height);
  return `${width / divisor}:${height / divisor}`;
}

export function exceedsDurationLimit(preset: ExportPreset, durationSeconds: number): boolean {
  return preset.maxDurationSeconds !== undefined && durationSeconds > preset.maxDurationSeconds;
}
