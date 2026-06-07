import { useMemo, useState } from 'react';
import { type FontEntry } from '../store/useFontStore';
import { useTimelineStore } from '../store/useTimelineStore';
import type { OverlayTextStyle } from '../domain/overlay';
import { addClipForPayload, writeAssetPayload } from '../timeline/dnd/payloadDrop';
import { FontPicker } from './FontPicker';
import { cn } from '../ui/utils';

type TextPreset = {
  id: string;
  label: string;
  preview: string;
  style: Partial<OverlayTextStyle>;
};

const TEXT_PRESETS: TextPreset[] = [
  {
    id: 'hot-search',
    label: '热搜爆款体',
    preview: 'HOT',
    style: { fontSize: 88, fontWeight: 900, color: '#ffd60a', strokeColor: '#000000', strokeWidth: 4, align: 'center' },
  },
  {
    id: 'danmaku-bold',
    label: '弹幕粗体',
    preview: '弹幕',
    style: { fontSize: 56, fontWeight: 800, color: '#ffffff', strokeColor: '#000000', strokeWidth: 3, align: 'center' },
  },
  {
    id: 'logo',
    label: 'Logo 体',
    preview: 'LOGO',
    style: { fontSize: 96, fontWeight: 700, color: '#ffffff', letterSpacing: 6, align: 'center' },
  },
  {
    id: 'caption',
    label: '字幕条',
    preview: '字幕',
    style: { fontSize: 36, fontWeight: 500, color: '#ffffff', strokeColor: 'rgba(0,0,0,0.6)', strokeWidth: 2, align: 'center', lineHeight: 1.3 },
  },
  {
    id: 'neon',
    label: '霓虹标牌',
    preview: 'NEON',
    style: { fontSize: 72, fontWeight: 700, color: '#f72585', strokeColor: '#ffffff', strokeWidth: 1, align: 'center', shadow: { x: 0, y: 0, blur: 16, color: '#f72585' } },
  },
  {
    id: 'minimal',
    label: '极简标题',
    preview: 'TITLE',
    style: { fontSize: 56, fontWeight: 300, color: '#ffffff', letterSpacing: 8, align: 'left' },
  },
  {
    id: 'sticker-cute',
    label: '萌系贴纸',
    preview: '萌',
    style: { fontSize: 72, fontWeight: 700, color: '#fbcfe8', strokeColor: '#e879a7', strokeWidth: 3, align: 'center' },
  },
  {
    id: 'console',
    label: '控制台',
    preview: 'SYS',
    style: { fontSize: 32, fontWeight: 500, color: '#00f5d4', align: 'left', letterSpacing: 2, fontFamily: 'JetBrains Mono, monospace' },
  },
];

function ensureOverlayTrack(): string {
  const tracks = useTimelineStore.getState().tracks;
  const existing = tracks.find((track) => track.kind === 'overlay');
  if (existing) return existing.id;
  return useTimelineStore.getState().addOverlayTrack({ label: 'overlay' });
}

function applyTextPreset(preset: TextPreset, font: FontEntry | null) {
  const trackId = ensureOverlayTrack();
  const startFrame = Math.max(1, Math.round(useTimelineStore.getState().currentFrame));
  const base = {
    content: 'Double click to edit',
    fontFamily: font?.family ?? 'Inter, sans-serif',
    fontWeight: 600,
    fontSize: 48,
    color: '#ffffff',
    align: 'center' as const,
    lineHeight: 1.2,
    letterSpacing: 0,
  };
  addClipForPayload(
    {
      kind: 'text-preset',
      id: preset.id,
      label: preset.label,
      text: { ...base, ...preset.style, fontFamily: font?.family ?? preset.style.fontFamily ?? base.fontFamily },
    },
    trackId,
    'overlay',
    startFrame,
  );
}

export function TextLibrary() {
  const [activeFont, setActiveFont] = useState<FontEntry | null>(null);

  const presets = useMemo(() => TEXT_PRESETS, []);

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <section className="shrink-0">
        <h3 className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-[var(--lab-text-mute)]">
          文字预设
        </h3>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(132px,1fr))] gap-3">
          {presets.map((preset) => (
            <button
              key={preset.id}
              type="button"
              draggable
              onDragStart={(event) => {
                const fontFamily = activeFont?.family ?? preset.style.fontFamily;
                writeAssetPayload(event.dataTransfer, {
                  kind: 'text-preset',
                  id: preset.id,
                  label: preset.label,
                  text: {
                    content: 'Double click to edit',
                    ...preset.style,
                    ...(fontFamily ? { fontFamily } : {}),
                  },
                });
              }}
              onClick={() => applyTextPreset(preset, activeFont)}
              className={cn(
                'group flex min-h-[120px] flex-col items-center justify-center gap-2 rounded-md border border-[var(--lab-border)] bg-[var(--lab-panel-2)] p-3 transition-colors',
                'hover:border-[var(--lab-cyan)]',
              )}
            >
              <span
                className="line-clamp-1 text-[24px] font-bold text-[var(--lab-text)]"
                style={{
                  color: typeof preset.style.color === 'string' ? preset.style.color : undefined,
                  WebkitTextStroke:
                    preset.style.strokeColor && preset.style.strokeWidth
                      ? `${Math.min(2, preset.style.strokeWidth)}px ${preset.style.strokeColor}`
                      : undefined,
                  fontFamily: activeFont?.family ?? preset.style.fontFamily ?? undefined,
                  letterSpacing: preset.style.letterSpacing,
                }}
              >
                {preset.preview}
              </span>
              <span className="text-[10px] text-[var(--lab-text-mute)] group-hover:text-[var(--lab-text)]">
                {preset.label}
              </span>
            </button>
          ))}
        </div>
      </section>

      <section className="flex min-h-0 flex-1 flex-col">
        <h3 className="mb-2 shrink-0 text-[10px] font-semibold uppercase tracking-wider text-[var(--lab-text-mute)]">
          字体 · 点击应用到下一条文字
        </h3>
        <div className="min-h-0 flex-1">
          <FontPicker selectedFamily={activeFont?.family} onSelect={setActiveFont} />
        </div>
      </section>
    </div>
  );
}
