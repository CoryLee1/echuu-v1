import { publicUrl } from '../lib/publicUrl';

/** Figma ECHUU-V1-UX node 1146:251 — 05-HeroLandingPage（MCP 导出） */
const L = (file: string) => publicUrl(`figma/landing/${file}`);

export const LANDING_HERO_FIGMA_1146 = {
  sky: L('figma-1146-sky.png'),
  skyGlow: L('figma-1146-sky-glow.png'),
  vrm: L('figma-1146-vrm.png'),
  ellipseCenterA: L('figma-1146-ellipse-center-a.svg'),
  ellipseCenterB: L('figma-1146-ellipse-center-b.svg'),
  ellipseLeft: L('figma-1146-ellipse-left.svg'),
  ellipseRight: L('figma-1146-ellipse-right.svg'),
  play: L('figma-1146-play.svg'),
  wingMark: L('figma-1146-wing-mark.svg'),
} as const;
