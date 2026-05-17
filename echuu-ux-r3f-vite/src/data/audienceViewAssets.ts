import { publicUrl } from '../lib/publicUrl';

/** Figma ECHUU-V1-UX node 1147:2700 — Streaming-room-audience-view（MCP 导出，本地镜像） */
const A = (file: string) => publicUrl(`figma/audience-view/${file}`);

/**
 * 频道条社媒（顺序与 UX 稿一致）。`#share` 在 UI 层触发 Web Share / 复制链接。
 */
export const AUDIENCE_SOCIAL_ITEMS = [
  { href: 'https://www.threads.net', label: 'Threads', icon: A('social/threads.svg') },
  { href: 'https://www.tiktok.com', label: 'TikTok', icon: A('social/tiktok.svg') },
  { href: 'https://www.twitch.tv', label: 'Twitch', icon: A('social/twitch.svg') },
  { href: 'https://twitter.com', label: 'X (Twitter)', icon: A('social/twitter.svg') },
  { href: 'https://www.instagram.com', label: 'Instagram', icon: A('social/Instagram.svg') },
  { href: '#share', label: 'Share', icon: A('social/share-link.svg') },
] as const;

export const AUDIENCE_VIEW_FIGMA_1147 = {
  bgBlur: A('audience-bg-blur.png'),
  profile: A('audience-profile.png'),
  recArt: [A('audience-rec-0.png'), A('audience-rec-1.png'), A('audience-rec-2.png'), A('audience-rec-3.png')] as const,
  recEllipse: A('audience-rec-ellipse.svg'),
  recLastBg: A('audience-rec-5-bg.png'),
  streamPoster: A('audience-stream-poster.png'),
  liveDot: A('audience-live-dot.png'),
  starLogo: A('audience-star-logo.png'),
  chatCollapse: A('audience-chat-fold.svg'),
  webBtn: {
    fullscreen: A('audience-web-btn-fullscreen.png'),
    cc: A('audience-web-btn-subtitles.png'),
    more: A('audience-web-btn-more.png'),
    play: A('audience-web-btn-play.png'),
    volume: A('audience-web-btn-volume.png'),
    fwd15: A('audience-web-btn-fwd15.png'),
    back15: A('audience-web-btn-back15.png'),
  },
} as const;
