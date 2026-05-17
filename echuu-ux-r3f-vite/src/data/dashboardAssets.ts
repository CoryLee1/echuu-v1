import { publicUrl } from '../lib/publicUrl';

/** Figma MCP export — copied under `public/figma/dashboard-ux/` for stable URLs. */
export const DASHBOARD_ASSETS = {
  bgBlur: publicUrl('figma/dashboard-ux/bg-blur.jpg'),
  headerAvatar: publicUrl('figma/dashboard-ux/avatar.png'),
  starLogo: publicUrl('figma/dashboard-ux/star-e-logo.png'),
  charPreview: publicUrl('figma/dashboard-ux/char-preview.png'),
  charThumb1: publicUrl('figma/dashboard-ux/char-thumb-1.png'),
  charThumb2: publicUrl('figma/dashboard-ux/char-thumb-2.png'),
  addCharacter: publicUrl('figma/dashboard-ux/icon-add-character.png'),
  historyArrows: publicUrl('figma/dashboard-ux/history-arrows.png'),
  camera: publicUrl('figma/dashboard-ux/icon-camera.png'),
  voiceChevron: publicUrl('figma/dashboard-ux/icon-chevron-voice.png'),
  speaker: publicUrl('figma/dashboard-ux/icon-speaker.png'),
} as const;
