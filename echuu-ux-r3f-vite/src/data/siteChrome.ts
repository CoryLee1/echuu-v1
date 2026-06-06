import { publicUrl } from '../lib/publicUrl';

/** Playground / 观众间顶栏星标（UX 稿 audience-view） */
export const SITE_CHROME_STAR_LOGO_SRC = publicUrl('figma/audience-view/star-E logo (1).png');

/** 全站顶栏小字（playground-top-chrome 与 landing thin-header 共用文案） */
export const SITE_CHROME_HEADER = {
  leftTagline: 'Turn Your Original Character into AI Vtuber',
  brandName: 'ECHUU',
  brandSubtitle: 'AI Vtuber Live Streaming Platform',
  /** Landing hero 顶栏单行品牌标题（上方 Lissajous 图标为品牌 mark） */
  landingBrandTitle: 'Echuu AI Vtuber Live Streaming',
  rightTagline: 'To Recreate Life out of Live',
  contactEmail: 'cory@anngel.live',
} as const;

/** 底栏 copy：各页面仅样式 class 不同 */
export const SITE_CHROME_FOOTER = {
  default: {
    beforeStrong: 'Welcome to Join our',
    discordLabel: 'Discord Channel',
    mid: 'and',
    weixinLabel: 'Weixin group',
    after: 'to meet more friends and asking for help',
  },
  auth: {
    beforeStrong: 'Welcome to join our',
    discordLabel: 'Discord Channel',
    mid: 'and',
    weixinLabel: 'Weixin group',
    after: 'to meet more vtuber friends',
  },
} as const;
