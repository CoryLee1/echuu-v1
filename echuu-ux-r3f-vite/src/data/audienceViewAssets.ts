import { publicUrl } from '../lib/publicUrl';

/** Figma ECHUU-V1-UX node 1147:2700 — Streaming-room-audience-view（MCP 导出，本地镜像） */
const A = (file: string) => publicUrl(`figma/audience-view/${file}`);

export const AUDIENCE_VIEW_FIGMA_1147 = {
  bgBlur: A('audience-bg-blur.png'),
  profile: A('audience-profile.png'),
  recArt: [A('audience-rec-0.png'), A('audience-rec-1.png'), A('audience-rec-2.png'), A('audience-rec-3.png')] as const,
  recEllipse: A('audience-rec-ellipse.svg'),
  recLastBg: A('audience-rec-5-bg.png'),
  streamPoster: A('audience-stream-poster.png'),
  liveDot: A('audience-live-dot.png'),
  starLogo: A('audience-star-logo.png'),
  chatCollapse: A('audience-chat-collapse.png'),
  social: [
    A('audience-social-0.png'),
    A('audience-social-1.png'),
    A('audience-social-2.png'),
    A('audience-social-3.png'),
    A('audience-social-4.png'),
    A('audience-social-5.png'),
  ] as const,
  webBtn: {
    fullscreen: A('audience-web-btn-fullscreen.png'),
    cc: A('audience-web-btn-subtitles.png'),
    more: A('audience-web-btn-more.png'),
    play: A('audience-web-btn-play.png'),
    volume: A('audience-web-btn-volume.png'),
    fwd15: A('audience-web-btn-fwd15.png'),
    back15: A('audience-web-btn-back15.png'),
  },
  headerEmail: 'cory@anngel.live',
} as const;
