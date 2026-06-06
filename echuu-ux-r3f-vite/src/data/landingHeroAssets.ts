import { publicUrl } from '../lib/publicUrl';

/** Figma ECHUU-V1-UX node 1146:251 — 05-HeroLandingPage（MCP 导出） */
const L = (file: string) => publicUrl(`figma/landing/${file}`);

/** Figma 1328:314 header + 1323:306 footer — screen 混合装饰（用户导出 PNG） */
const chromeBlend = (file: string) => publicUrl(`assets/icon/pic/${file}`);
const chromeIcon = (file: string) => publicUrl(`assets/icon/${file}`);

export const LANDING_HERO_FIGMA_1146 = {
  sky: L('figma-1146-sky.png'),
  skyGlow: L('figma-1146-sky-glow.png'),
  /** 首页 1146:251 深色剪影（备用） */
  vrm: L('figma-1146-vrm.png'),
  /** Figma 1146:277 / 320 等：中央浅色人物剪影（与椭圆组合一致） */
  characterFigure: L('landing-vrm-model.png'),
  ellipseCenterA: L('figma-1146-ellipse-center-a.svg'),
  ellipseCenterB: L('figma-1146-ellipse-center-b.svg'),
  ellipseLeft: L('figma-1146-ellipse-left.svg'),
  ellipseRight: L('figma-1146-ellipse-right.svg'),
  play: L('figma-1146-play.svg'),
  wingMark: L('figma-1146-wing-mark.svg'),
  /** Figma 1328:314 header */
  headerEllipseWing: L('figma-1328-ellipse-wing.svg'),
  headerProfileStar: chromeIcon('Star 4.svg'),
  headerAngelDeco: chromeBlend('angel-deco.png'),
  footerWingDeco: chromeBlend('wing-deco.png'),
} as const;
