#!/usr/bin/env node
// Seed 10 built-in .echuu templates and SVG thumbnails into public/templates/.
// Run via `node scripts/seed-templates.mjs`. Safe to re-run; overwrites.

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { zipSync, strToU8 } from 'fflate';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'public', 'templates');
const THUMB_DIR = path.join(OUT_DIR, 'thumbnails');

const FORMAT_VERSION = 1;
const MAGIC = 'OSHI_STAGE';

const TEMPLATES = [
  {
    id: 'scene-idol-arena',
    category: 'scene',
    name: '演唱会舞台',
    description: '霓虹灯下的偶像舞台 · 高对比环境光 · 4 颗追光镜头预设',
    tags: ['舞台', '霓虹', '偶像'],
    palette: ['#16041a', '#ff2bd1', '#3a0ca3', '#f72585'],
    payload: () => ({
      scene: { layers: defaultLayers({ effect: 'outline', effectColor: '#ff2bd1' }) },
      render: {
        envIntensity: 1.4,
        key: 2.4,
        rim: 3.0,
        ambient: 0.4,
        exposure: 1.1,
        ppContrast: 0.35,
        ppSaturation: 0.25,
      },
    }),
  },
  {
    id: 'scene-asmr-room',
    category: 'scene',
    name: 'ASMR 卧室',
    description: '夜色 + 暖光 + 桌面麦克风 · 适合静态长镜头',
    tags: ['ASMR', '深夜', '暖光'],
    palette: ['#1a0d04', '#ffae6b', '#43230a', '#fff5d6'],
    payload: () => ({
      scene: { layers: defaultLayers() },
      render: {
        envIntensity: 0.6,
        key: 1.4,
        rim: 0.8,
        ambient: 0.8,
        exposure: 0.85,
        ppHue: 0.08,
        ppSaturation: -0.1,
        ppBrightness: -0.05,
      },
    }),
  },
  {
    id: 'scene-classroom',
    category: 'scene',
    name: '学生教室',
    description: '黑板 + 课桌 + 阳光斜照 · 学习/恋爱番风格',
    tags: ['校园', '阳光', '日常'],
    palette: ['#fff7e0', '#7fc1ff', '#e3a872', '#3a2a18'],
    payload: () => ({
      scene: { layers: defaultLayers() },
      render: {
        envIntensity: 1.1,
        key: 2.1,
        rim: 1.2,
        ambient: 0.9,
        exposure: 1.05,
        ppSaturation: 0.1,
        ppBrightness: 0.05,
      },
    }),
  },
  {
    id: 'scene-cyber-cafe',
    category: 'scene',
    name: '像素咖啡馆',
    description: '8-bit 网格背景 + 霓虹标牌 · 复古 cyberpunk',
    tags: ['像素', '复古', 'cyberpunk'],
    palette: ['#0a0628', '#00f5d4', '#f72585', '#3a0ca3'],
    payload: () => ({
      scene: { layers: defaultLayers({ effect: 'bitmap', effectColor: '#00f5d4' }) },
      render: {
        envIntensity: 0.9,
        key: 2.0,
        rim: 2.4,
        ambient: 0.3,
        exposure: 1.0,
        ppContrast: 0.4,
        ppSaturation: 0.45,
      },
    }),
  },
  {
    id: 'rhythm-opening-30s',
    category: 'rhythm',
    name: '开播 30 秒',
    description: '镜头从远到近 + Logo 弹出 + 角色亮相 · 直播开场',
    tags: ['开场', '30s', '直播'],
    palette: ['#06121e', '#ff7e51', '#ffc44e', '#fffaf2'],
    payload: () => ({
      timeline: {
        tracks: defaultTracks(),
        clips: [
          cameraClip(1, 240, 'back'),
          cameraClip(241, 360, 'left'),
          cameraClip(601, 300, 'front'),
        ],
        fps: 30,
      },
      overlays: [textOverlay('Welcome', 30, 240, 0.5, 0.3, 84)],
    }),
  },
  {
    id: 'rhythm-gift-burst',
    category: 'rhythm',
    name: '礼物高潮 5 秒',
    description: '镜头摇晃 + 闪光 + 表情爆发 · 礼物雨刷屏专用',
    tags: ['礼物', '5s', '高潮'],
    palette: ['#1a0033', '#ffd60a', '#f72585', '#ffffff'],
    payload: () => ({
      timeline: {
        tracks: defaultTracks(),
        clips: [cameraClip(1, 150, 'front')],
        fps: 30,
      },
      overlays: [
        textOverlay('GIFT!', 1, 60, 0.5, 0.4, 120, '#ffd60a'),
        textOverlay('🎁', 30, 90, 0.7, 0.6, 96),
      ],
    }),
  },
  {
    id: 'rhythm-good-night',
    category: 'rhythm',
    name: '晚安结尾',
    description: '镜头拉远 + 角色挥手 + 渐黑 · 直播结束模板',
    tags: ['晚安', '结尾'],
    palette: ['#06031a', '#9b8aff', '#3a2a78', '#fffae0'],
    payload: () => ({
      timeline: {
        tracks: defaultTracks(),
        clips: [cameraClip(1, 240, 'front'), cameraClip(241, 240, 'back')],
        fps: 30,
      },
      overlays: [textOverlay('晚安', 60, 360, 0.5, 0.5, 96, '#fffae0')],
      render: { exposure: 0.7, ppBrightness: -0.15 },
    }),
  },
  {
    id: 'expr-shocked-trio',
    category: 'expression',
    name: '震惊三连',
    description: '惊讶 → 张嘴 → 瞪眼 · 0.6 秒短表情序列',
    tags: ['震惊', '表情包'],
    palette: ['#101020', '#ffd13d', '#ff3d6f', '#ffffff'],
    payload: () => ({
      timeline: {
        tracks: defaultTracks(true),
        clips: [
          blendshapeClip(1, 6, 'surprised', 1.0),
          blendshapeClip(7, 6, 'aa', 1.0),
          blendshapeClip(13, 6, 'angry', 1.0),
        ],
        fps: 30,
      },
    }),
  },
  {
    id: 'expr-crying-package',
    category: 'expression',
    name: '哭哭包',
    description: '湿眼 + 颤抖嘴 + 红脸 · 卖萌哭表情',
    tags: ['哭', '卖萌', '表情包'],
    palette: ['#1a1030', '#fbcfe8', '#e879a7', '#fff5fa'],
    payload: () => ({
      timeline: {
        tracks: defaultTracks(true),
        clips: [
          blendshapeClip(1, 60, 'sad', 0.85),
          blendshapeClip(15, 60, 'blink', 1.0),
        ],
        fps: 30,
      },
    }),
  },
  {
    id: 'grade-late-night-blue',
    category: 'grade',
    name: '深夜蓝调',
    description: '低对比 + 冷色偏移 + 高光蓝 · ASMR / 夜聊场景',
    tags: ['调色', '深夜', '冷色'],
    palette: ['#020817', '#3b82f6', '#1e293b', '#94a3b8'],
    payload: () => ({
      render: {
        ppHue: -0.12,
        ppSaturation: -0.18,
        ppBrightness: -0.12,
        ppContrast: 0.15,
        exposure: 0.78,
        envIntensity: 0.5,
        rim: 1.6,
      },
    }),
  },
];

function defaultTracks(includeBlendshape = false) {
  const tracks = [
    { id: 'avatar-cory', kind: 'avatar', label: 'cory', characterId: 'cory' },
    { id: 'camera-main', kind: 'camera', label: 'camera' },
    { id: 'audio-main', kind: 'audio', label: 'audio' },
  ];
  if (includeBlendshape) {
    tracks.push({ id: 'blendshape-cory', kind: 'blendshape', label: 'blendshape', characterId: 'cory' });
  }
  return tracks;
}

function defaultLayers({ effect, effectColor } = {}) {
  return [
    {
      id: 'layer-avatar-cory',
      kind: 'avatar',
      name: 'cory',
      visible: true,
      locked: false,
      opacity: 1,
      blendMode: 'normal',
      trackId: 'avatar-cory',
      characterId: 'cory',
      ...(effect ? { effectMode: effect, effectColor: effectColor ?? '#ffffff' } : null),
    },
    {
      id: 'layer-camera-main',
      kind: 'camera',
      name: 'Camera',
      visible: true,
      locked: false,
      opacity: 1,
      blendMode: 'normal',
      trackId: 'camera-main',
    },
    { id: 'layer-hdr', kind: 'hdr', name: 'Environment', visible: true, locked: false, opacity: 1, blendMode: 'normal' },
  ];
}

function cameraClip(startFrame, durationFrames, preset) {
  return {
    id: `template-cam-${startFrame}`,
    trackKind: 'camera',
    trackId: 'camera-main',
    label: `Cam · ${preset}`,
    startFrame,
    durationFrames,
    enabled: true,
    cameraPreset: preset,
    cameraMode: 'preset',
  };
}

function blendshapeClip(startFrame, durationFrames, name, value) {
  return {
    id: `template-bs-${startFrame}`,
    trackKind: 'blendshape',
    trackId: 'blendshape-cory',
    label: name,
    startFrame,
    durationFrames,
    enabled: true,
    sourceBlendshape: name,
    blendValue: value,
  };
}

function textOverlay(content, startFrame, durationFrames, x, y, fontSize, color = '#ffffff') {
  return {
    id: `template-text-${startFrame}-${Math.random().toString(36).slice(2, 6)}`,
    kind: 'text',
    trackId: 'overlay-main',
    startFrame,
    durationFrames,
    enabled: true,
    x,
    y,
    scale: 1,
    rotation: 0,
    opacity: 1,
    text: {
      content,
      fontFamily: 'Inter, sans-serif',
      fontWeight: 800,
      fontSize,
      color,
      strokeColor: '#000000',
      strokeWidth: 3,
      align: 'center',
      shadow: { x: 0, y: 3, blur: 12, color: 'rgba(0,0,0,0.5)' },
      lineHeight: 1.1,
      letterSpacing: 0,
    },
  };
}

function makeMeta(template) {
  const now = Date.now();
  return {
    formatVersion: FORMAT_VERSION,
    magic: MAGIC,
    name: template.name,
    description: template.description,
    tags: template.tags,
    createdAt: now,
    updatedAt: now,
    template: {
      id: template.id,
      category: template.category,
      name: template.name,
      description: template.description,
      tags: template.tags,
      source: 'builtin',
    },
  };
}

function buildPayloadFiles(template) {
  const meta = makeMeta(template);
  const body = template.payload();
  const files = { 'meta.json': strToU8(JSON.stringify(meta, null, 2)) };
  if (body.timeline) files['timeline.json'] = strToU8(JSON.stringify(body.timeline, null, 2));
  if (body.scene) files['scene.json'] = strToU8(JSON.stringify(body.scene, null, 2));
  if (body.overlays) files['overlays.json'] = strToU8(JSON.stringify(body.overlays, null, 2));
  if (body.render) files['render.json'] = strToU8(JSON.stringify(body.render, null, 2));
  return files;
}

function buildSvgThumbnail({ palette, name, category }) {
  const [bg, accent, mid, text] = palette;
  const lines = name.split('').slice(0, 8).join(' ');
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180" width="320" height="180">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${bg}"/>
      <stop offset="55%" stop-color="${mid}"/>
      <stop offset="100%" stop-color="${accent}"/>
    </linearGradient>
    <radialGradient id="r" cx="0.75" cy="0.25" r="0.7">
      <stop offset="0%" stop-color="${accent}" stop-opacity="0.7"/>
      <stop offset="100%" stop-color="${accent}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="320" height="180" fill="url(#g)"/>
  <rect width="320" height="180" fill="url(#r)"/>
  <g fill="${text}" opacity="0.92" font-family="'Helvetica Neue', Arial, sans-serif">
    <text x="20" y="48" font-size="22" font-weight="700" letter-spacing="2">${escapeXml(name)}</text>
    <text x="20" y="74" font-size="11" opacity="0.7" letter-spacing="4">${category.toUpperCase()}</text>
    <text x="20" y="160" font-size="9" opacity="0.55" letter-spacing="3">${escapeXml(lines)}</text>
  </g>
  <line x1="20" y1="86" x2="160" y2="86" stroke="${text}" stroke-opacity="0.4" stroke-width="0.5"/>
</svg>`;
}

function escapeXml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

async function ensureDir(dir) {
  await fs.mkdir(dir, { recursive: true });
}

async function main() {
  await ensureDir(OUT_DIR);
  await ensureDir(THUMB_DIR);

  const summary = [];
  for (const template of TEMPLATES) {
    const files = buildPayloadFiles(template);
    const svg = buildSvgThumbnail(template);
    const svgBytes = strToU8(svg);
    files['preview.svg'] = svgBytes;
    const zipped = zipSync(files, { level: 6 });

    const echuuPath = path.join(OUT_DIR, `${template.id}.echuu`);
    const thumbPath = path.join(THUMB_DIR, `${template.id}.svg`);

    await fs.writeFile(echuuPath, zipped);
    await fs.writeFile(thumbPath, svg, 'utf8');
    summary.push({ id: template.id, bytes: zipped.length });
  }

  // eslint-disable-next-line no-console
  console.log('Seeded templates:');
  for (const entry of summary) {
    // eslint-disable-next-line no-console
    console.log(`  ${entry.id.padEnd(28)} ${entry.bytes} bytes`);
  }
}

main().catch((error) => {
  // eslint-disable-next-line no-console
  console.error('seed-templates failed:', error);
  process.exit(1);
});
