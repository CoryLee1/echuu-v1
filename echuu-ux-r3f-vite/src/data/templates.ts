import type { TemplateMeta } from '../components/lab/domain/template';

export const BUILT_IN_TEMPLATES: TemplateMeta[] = [
  {
    id: 'scene-idol-arena',
    category: 'scene',
    name: '演唱会舞台',
    description: '霓虹灯下的偶像舞台 · 高对比环境光 · 4 颗追光镜头预设',
    tags: ['舞台', '霓虹', '偶像', '高对比'],
    source: 'builtin',
    file: '/templates/scene-idol-arena.echuu',
    thumbnail: '/templates/thumbnails/scene-idol-arena.svg',
  },
  {
    id: 'scene-asmr-room',
    category: 'scene',
    name: 'ASMR 卧室',
    description: '夜色 + 暖光 + 桌面麦克风 · 适合静态长镜头',
    tags: ['ASMR', '深夜', '暖光', '静态'],
    source: 'builtin',
    file: '/templates/scene-asmr-room.echuu',
    thumbnail: '/templates/thumbnails/scene-asmr-room.svg',
  },
  {
    id: 'scene-classroom',
    category: 'scene',
    name: '学生教室',
    description: '黑板 + 课桌 + 阳光斜照 · 学习/恋爱番风格',
    tags: ['校园', '阳光', '日常'],
    source: 'builtin',
    file: '/templates/scene-classroom.echuu',
    thumbnail: '/templates/thumbnails/scene-classroom.svg',
  },
  {
    id: 'scene-cyber-cafe',
    category: 'scene',
    name: '像素咖啡馆',
    description: '8-bit 网格背景 + 霓虹标牌 · 复古 cyberpunk',
    tags: ['像素', '复古', 'cyberpunk'],
    source: 'builtin',
    file: '/templates/scene-cyber-cafe.echuu',
    thumbnail: '/templates/thumbnails/scene-cyber-cafe.svg',
  },
  {
    id: 'rhythm-opening-30s',
    category: 'rhythm',
    name: '开播 30 秒',
    description: '镜头从远到近 + Logo 弹出 + 角色亮相 · 直播开场',
    tags: ['开场', '30s', '直播'],
    source: 'builtin',
    file: '/templates/rhythm-opening-30s.echuu',
    thumbnail: '/templates/thumbnails/rhythm-opening-30s.svg',
  },
  {
    id: 'rhythm-gift-burst',
    category: 'rhythm',
    name: '礼物高潮 5 秒',
    description: '镜头摇晃 + 闪光 + 表情爆发 · 礼物雨刷屏专用',
    tags: ['礼物', '5s', '高潮'],
    source: 'builtin',
    file: '/templates/rhythm-gift-burst.echuu',
    thumbnail: '/templates/thumbnails/rhythm-gift-burst.svg',
  },
  {
    id: 'rhythm-good-night',
    category: 'rhythm',
    name: '晚安结尾',
    description: '镜头拉远 + 角色挥手 + 渐黑 · 直播结束模板',
    tags: ['晚安', '结尾'],
    source: 'builtin',
    file: '/templates/rhythm-good-night.echuu',
    thumbnail: '/templates/thumbnails/rhythm-good-night.svg',
  },
  {
    id: 'expr-shocked-trio',
    category: 'expression',
    name: '震惊三连',
    description: '惊讶 → 张嘴 → 瞪眼 · 0.6 秒短表情序列',
    tags: ['震惊', '表情包'],
    source: 'builtin',
    file: '/templates/expr-shocked-trio.echuu',
    thumbnail: '/templates/thumbnails/expr-shocked-trio.svg',
  },
  {
    id: 'expr-crying-package',
    category: 'expression',
    name: '哭哭包',
    description: '湿眼 + 颤抖嘴 + 红脸 · 卖萌哭表情',
    tags: ['哭', '卖萌', '表情包'],
    source: 'builtin',
    file: '/templates/expr-crying-package.echuu',
    thumbnail: '/templates/thumbnails/expr-crying-package.svg',
  },
  {
    id: 'grade-late-night-blue',
    category: 'grade',
    name: '深夜蓝调',
    description: '低对比 + 冷色偏移 + 高光蓝 · ASMR / 夜聊场景',
    tags: ['调色', '深夜', '冷色'],
    source: 'builtin',
    file: '/templates/grade-late-night-blue.echuu',
    thumbnail: '/templates/thumbnails/grade-late-night-blue.svg',
  },
];

export function getBuiltInTemplate(id: string): TemplateMeta | undefined {
  return BUILT_IN_TEMPLATES.find((template) => template.id === id);
}

export function listBuiltInTemplatesByCategory(): Record<string, TemplateMeta[]> {
  const map: Record<string, TemplateMeta[]> = {};
  for (const template of BUILT_IN_TEMPLATES) {
    (map[template.category] ??= []).push(template);
  }
  return map;
}
