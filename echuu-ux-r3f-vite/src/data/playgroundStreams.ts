import { publicUrl } from '../lib/publicUrl';

/** Exported Figma MCP (1147:386) assets — local mirror under public */
const PG = publicUrl('figma/playground-ux');

/** Unique VTuber portraits from Figma frame exports */
export const PLAYGROUND_PORTRAITS = [
  `${PG}/pg-char-1.png`,
  `${PG}/pg-char-2.png`,
  `${PG}/pg-char-3.png`,
  `${PG}/pg-char-4.png`,
  `${PG}/pg-char-5.png`,
] as const;

/** 直播间标题旁播放标（Figma Start.svg；与 PG 同源，避免相对路径 404） */
export const PLAYGROUND_PLAY_ICON = `${PG}/Start.svg` as const;

/** Colored glass oval overlays (varied tints per card) */
export const PLAYGROUND_FRAMES = [
  `${PG}/pg-ellipse-a.png`,
  `${PG}/pg-ellipse-b.png`,
  `${PG}/pg-ellipse-c.png`,
  `${PG}/pg-ellipse-d.png`,
  `${PG}/pg-ellipse-e.png`,
  `${PG}/pg-ellipse-f.png`,
  `${PG}/pg-ellipse-g.png`,
  `${PG}/pg-ellipse-h.png`,
  `${PG}/pg-ellipse-glass.png`,
] as const;

/** Infinite canvas size for pan / zoom playground (must cover staggered diagonal grid). */
export const PLAYGROUND_WORLD = {
  width: 9600,
  height: 7200,
} as const;

/**
 * Loose AABB for frustum culling — 含 330×192 椭圆 @−22°（右翘）的视觉外包 + 右侧文案列。
 */
export const PLAYGROUND_CARD_BOUNDS = { w: 600, h: 320 } as const;

/**
 * X / diamond lattice: odd rows shift by `staggerX` (half cell). Spacing satisfies
 * cellW >= staggerX + cardReachX + 2*jitter so diagonal neighbors never overlap.
 */
const PLAYGROUND_GRID = {
  cols: 9,
  cellW: 920,
  cellH: 340,
  /** half of cellW — places ovals on alternating “intersections” like Figma */
  staggerX: 460,
  originX: 200,
  originY: 160,
  jitterMax: 6,
} as const;

export type PlaygroundStreamCard = {
  id: string;
  title: string;
  author: string;
  watched: string;
  portraitSrc: string;
  frameSrc: string;
  x: number;
  y: number;
};

const ROOM_TITLES = [
  'Memory FM',
  'Dream Repair',
  'Sky Lobby',
  'Angel Lab',
  'Late Night Patch',
  'Mint Horizon',
  'Cloud Stage',
  'Echo Chamber',
  'Starline Radio',
  'Velvet Circuit',
  'Honey Signal',
  'Glass Garden',
];

const ROOM_AUTHORS = ['Cory', 'Aoi', 'Mika', 'Nana', 'Luna', 'Ren', 'Yuki', 'Hana', 'Kira', 'Mio', 'Sora', 'Eli'];

export function buildPlaygroundStreamCards(count: number): PlaygroundStreamCard[] {
  const { cols, cellW, cellH, staggerX, originX, originY, jitterMax } = PLAYGROUND_GRID;
  const portraitN = PLAYGROUND_PORTRAITS.length;
  const frameN = PLAYGROUND_FRAMES.length;
  return Array.from({ length: count }, (_, index) => {
    const col = index % cols;
    const row = Math.floor(index / cols);
    const rowShift = row % 2 === 1 ? staggerX : 0;
    const jx = ((index * 47) % (jitterMax * 2 + 1)) - jitterMax;
    const jy = ((index * 83) % (jitterMax * 2 + 1)) - jitterMax;
    const watchedN = (index * 173) % 9900 + 320;
    const pi = (index * 11 + col * 7 + row * 3) % portraitN;
    const fi = (index * 5 + row * 4 + col * 2) % frameN;
    return {
      id: `stream-${index}`,
      title: ROOM_TITLES[index % ROOM_TITLES.length],
      author: ROOM_AUTHORS[index % ROOM_AUTHORS.length],
      watched: `${watchedN.toLocaleString()} watched`,
      portraitSrc: PLAYGROUND_PORTRAITS[pi],
      frameSrc: PLAYGROUND_FRAMES[fi],
      x: originX + col * cellW + rowShift + jx,
      y: originY + row * cellH + jy,
    };
  });
}

/** Shared catalog for Playground + Audience room recommendations */
export const playgroundStreamCatalog = buildPlaygroundStreamCards(180);
