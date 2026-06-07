import { useMemo, useState } from 'react';
import { AlignCenter, AlignLeft, AlignRight, Trash2 } from 'lucide-react';
import { Slider } from '../ui/slider';
import { Button } from '../ui/button';
import { ColorChip } from '../ui/color-chip';
import { useOverlayStore } from '../store/useOverlayStore';
import { useSelectionStore } from '../store/useSelectionStore';
import { useStickerStore } from '../store/useStickerStore';
import { useTimelineStore } from '../store/useTimelineStore';
import { FontPicker } from '../library/FontPicker';
import type { OverlayClip, OverlayTextStyle } from '../domain/overlay';
import type { FontEntry } from '../store/useFontStore';
import { cn } from '../ui/utils';

const SECTION_TITLE = 'mb-2 text-[10px] font-semibold uppercase tracking-wider text-[var(--lab-text-mute)]';
const ROW = 'flex items-center gap-2';

function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

function withText(clip: OverlayClip, patch: Partial<OverlayTextStyle>) {
  const next: OverlayTextStyle = { ...(clip.text as OverlayTextStyle), ...patch };
  useOverlayStore.getState().updateOverlay(clip.id, { text: next });
}

function NumberRow({
  label,
  value,
  step,
  min,
  max,
  onChange,
  format,
}: {
  label: string;
  value: number;
  step: number;
  min: number;
  max: number;
  onChange: (next: number) => void;
  format?: (value: number) => string;
}) {
  return (
    <div className={ROW}>
      <span className="w-16 text-[10px] text-[var(--lab-text-mute)]">{label}</span>
      <Slider
        min={min}
        max={max}
        step={step}
        value={[value]}
        onValueChange={([next]) => onChange(next ?? value)}
        className="flex-1"
      />
      <span className="w-12 text-right text-[10px] tabular-nums text-[var(--lab-text-mute)]">
        {format ? format(value) : value.toFixed(2)}
      </span>
    </div>
  );
}

export function OverlayPanel() {
  const selection = useSelectionStore((state) => state.selection);
  const overlays = useOverlayStore((state) => state.overlays);
  const stickers = useStickerStore((state) => state.stickers);
  const [showFontPicker, setShowFontPicker] = useState(false);

  const overlayId = selection.kind === 'overlay' ? selection.overlayId : null;
  const clip = useMemo(
    () => (overlayId ? overlays.find((entry) => entry.id === overlayId) : null),
    [overlays, overlayId],
  );

  if (!clip) return null;

  const update = (patch: Partial<OverlayClip>) => {
    useOverlayStore.getState().updateOverlay(clip.id, patch);
    const timelinePatch = {
      ...(patch.trackId ? { trackId: patch.trackId } : {}),
      ...(patch.startFrame !== undefined ? { startFrame: patch.startFrame } : {}),
      ...(patch.durationFrames !== undefined ? { durationFrames: patch.durationFrames } : {}),
      ...(patch.enabled !== undefined ? { enabled: patch.enabled } : {}),
    };
    if (Object.keys(timelinePatch).length > 0) {
      const timeline = useTimelineStore.getState();
      const timelineClip = timeline.clips.find((entry) => entry.sourceOverlayId === clip.id);
      if (timelineClip) timeline.updateClip(timelineClip.id, timelinePatch);
    }
  };

  return (
    <div className="space-y-4 text-xs">
      <header className="flex items-center justify-between border-b border-[var(--lab-border)] pb-2">
        <div className="flex items-center gap-2">
          <span className="rounded bg-[var(--lab-panel-2)] px-2 py-0.5 text-[10px] uppercase text-[var(--lab-cyan)]">
            {clip.kind}
          </span>
          <span className="text-[10px] text-[var(--lab-text-mute)]">{clip.id.slice(-6)}</span>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="h-6 w-6 text-[var(--lab-red)]"
          onClick={() => {
            useOverlayStore.getState().removeOverlay(clip.id);
            const timeline = useTimelineStore.getState();
            const timelineClip = timeline.clips.find((entry) => entry.sourceOverlayId === clip.id);
            if (timelineClip) timeline.removeClip(timelineClip.id);
            useSelectionStore.getState().clear();
          }}
          title="Remove overlay"
          aria-label="Remove overlay"
        >
          <Trash2 size={12} />
        </Button>
      </header>

      {clip.kind === 'text' && clip.text ? (
        <section className="space-y-2">
          <h3 className={SECTION_TITLE}>文字内容</h3>
          <textarea
            value={clip.text.content}
            onChange={(event) => withText(clip, { content: event.target.value })}
            rows={3}
            className="w-full rounded border border-[var(--lab-border)] bg-[var(--lab-bg)] p-2 text-xs text-[var(--lab-text)] focus:border-[var(--lab-cyan)] focus:outline-none"
          />
          <div className="space-y-2">
            <div className={ROW}>
              <span className="w-16 text-[10px] text-[var(--lab-text-mute)]">Family</span>
              <button
                type="button"
                onClick={() => setShowFontPicker((value) => !value)}
                className="flex-1 truncate rounded border border-[var(--lab-border)] bg-[var(--lab-bg)] px-2 py-1 text-left text-[11px] text-[var(--lab-text)] hover:border-[var(--lab-cyan)]"
                style={{ fontFamily: clip.text.fontFamily }}
              >
                {clip.text.fontFamily}
              </button>
            </div>
            {showFontPicker ? (
              <div className="h-64 rounded border border-[var(--lab-border)] bg-[var(--lab-bg)] p-2">
                <FontPicker
                  selectedFamily={clip.text.fontFamily}
                  onSelect={(font: FontEntry) => {
                    withText(clip, { fontFamily: font.family });
                    setShowFontPicker(false);
                  }}
                />
              </div>
            ) : null}
            <NumberRow
              label="字号"
              value={clip.text.fontSize}
              min={8}
              max={240}
              step={1}
              onChange={(next) => withText(clip, { fontSize: Math.round(next) })}
              format={(value) => `${Math.round(value)}px`}
            />
            <NumberRow
              label="字重"
              value={clip.text.fontWeight}
              min={100}
              max={900}
              step={100}
              onChange={(next) => withText(clip, { fontWeight: Math.round(next / 100) * 100 })}
              format={(value) => `${Math.round(value / 100) * 100}`}
            />
            <NumberRow
              label="字间距"
              value={clip.text.letterSpacing ?? 0}
              min={-5}
              max={20}
              step={0.5}
              onChange={(next) => withText(clip, { letterSpacing: next })}
            />
            <NumberRow
              label="行高"
              value={clip.text.lineHeight ?? 1.2}
              min={0.8}
              max={3}
              step={0.05}
              onChange={(next) => withText(clip, { lineHeight: next })}
            />
            <div className={ROW}>
              <span className="w-16 text-[10px] text-[var(--lab-text-mute)]">颜色</span>
              <ColorChip
                color={clip.text.color}
                size={20}
                onChange={(next) => withText(clip, { color: next })}
              />
              <span className="text-[10px] font-mono text-[var(--lab-text-mute)]">{clip.text.color}</span>
            </div>
            <div className={ROW}>
              <span className="w-16 text-[10px] text-[var(--lab-text-mute)]">描边</span>
              <ColorChip
                color={clip.text.strokeColor ?? '#000000'}
                size={16}
                onChange={(next) => withText(clip, { strokeColor: next })}
              />
              <input
                type="number"
                min={0}
                max={20}
                step={0.5}
                value={clip.text.strokeWidth ?? 0}
                onChange={(event) =>
                  withText(clip, { strokeWidth: clampNumber(Number(event.target.value), 0, 20) })
                }
                className="h-6 w-14 rounded border border-[var(--lab-border)] bg-[var(--lab-bg)] px-1 text-[10px] text-[var(--lab-text)] focus:border-[var(--lab-cyan)] focus:outline-none"
              />
              <span className="text-[10px] text-[var(--lab-text-mute)]">px</span>
            </div>
            <div className={ROW}>
              <span className="w-16 text-[10px] text-[var(--lab-text-mute)]">对齐</span>
              <div className="flex gap-1 rounded border border-[var(--lab-border)] bg-[var(--lab-bg)] p-0.5">
                {(['left', 'center', 'right'] as const).map((align) => {
                  const Icon = align === 'left' ? AlignLeft : align === 'right' ? AlignRight : AlignCenter;
                  return (
                    <button
                      key={align}
                      type="button"
                      onClick={() => withText(clip, { align })}
                      className={cn(
                        'flex h-5 w-7 items-center justify-center rounded transition',
                        clip.text!.align === align
                          ? 'bg-[var(--lab-cyan)] text-[#06121e]'
                          : 'text-[var(--lab-text-mute)] hover:text-[var(--lab-text)]',
                      )}
                    >
                      <Icon size={11} />
                    </button>
                  );
                })}
              </div>
            </div>
            {clip.text.shadow ? (
              <div className="space-y-1 rounded border border-[var(--lab-border)] bg-[var(--lab-bg)] p-2">
                <span className="text-[10px] uppercase tracking-wide text-[var(--lab-text-mute)]">阴影</span>
                <div className="grid grid-cols-3 gap-1">
                  {(['x', 'y', 'blur'] as const).map((field) => (
                    <label key={field} className="flex items-center gap-1 text-[10px]">
                      <span className="w-3 text-[var(--lab-text-mute)]">{field.toUpperCase()[0]}</span>
                      <input
                        type="number"
                        value={clip.text!.shadow![field]}
                        onChange={(event) =>
                          withText(clip, {
                            shadow: { ...(clip.text!.shadow!), [field]: Number(event.target.value) || 0 },
                          })
                        }
                        className="h-6 min-w-0 flex-1 rounded border border-[var(--lab-border)] bg-[var(--lab-panel)] px-1 text-[10px] text-[var(--lab-text)] focus:border-[var(--lab-cyan)] focus:outline-none"
                      />
                    </label>
                  ))}
                </div>
                <div className={ROW}>
                  <span className="w-12 text-[10px] text-[var(--lab-text-mute)]">color</span>
                  <ColorChip
                    color={clip.text.shadow.color}
                    size={14}
                    onChange={(next) =>
                      withText(clip, { shadow: { ...(clip.text!.shadow!), color: next } })
                    }
                  />
                </div>
              </div>
            ) : (
              <Button
                variant="ghost"
                size="sm"
                className="h-6 px-2 text-[10px]"
                onClick={() =>
                  withText(clip, { shadow: { x: 0, y: 2, blur: 8, color: 'rgba(0,0,0,0.45)' } })
                }
              >
                + 添加阴影
              </Button>
            )}
          </div>
        </section>
      ) : null}

      {clip.kind === 'sticker' || clip.kind === 'image' ? (
        <section className="space-y-2">
          <h3 className={SECTION_TITLE}>贴纸</h3>
          {clip.sticker?.src || clip.image?.src ? (
            <img
              src={clip.sticker?.src ?? clip.image?.src}
              alt=""
              width={128}
              height={128}
              className="max-h-32 w-auto rounded border border-[var(--lab-border)] bg-[var(--lab-bg)] p-2"
            />
          ) : null}
          <div className={ROW}>
            <span className="w-16 text-[10px] text-[var(--lab-text-mute)]">Source</span>
            <select
              value={clip.sticker?.presetId ?? ''}
              onChange={(event) => {
                const stickerId = event.target.value;
                const asset = stickers.find((entry) => entry.id === stickerId);
                update({ sticker: { presetId: stickerId, src: asset?.blobUrl } });
              }}
              className="h-6 flex-1 rounded border border-[var(--lab-border)] bg-[var(--lab-bg)] px-1 text-[10px] text-[var(--lab-text)] focus:border-[var(--lab-cyan)] focus:outline-none"
            >
              <option value="">(none)</option>
              {stickers.map((asset) => (
                <option key={asset.id} value={asset.id}>
                  {asset.name}
                </option>
              ))}
            </select>
          </div>
        </section>
      ) : null}

      <section className="space-y-2">
        <h3 className={SECTION_TITLE}>变换</h3>
        <NumberRow
          label="X"
          value={clip.x}
          min={0}
          max={1}
          step={0.005}
          onChange={(next) => update({ x: clampNumber(next, 0, 1) })}
        />
        <NumberRow
          label="Y"
          value={clip.y}
          min={0}
          max={1}
          step={0.005}
          onChange={(next) => update({ y: clampNumber(next, 0, 1) })}
        />
        <NumberRow
          label="旋转"
          value={clip.rotation}
          min={-180}
          max={180}
          step={1}
          onChange={(next) => update({ rotation: next })}
          format={(value) => `${Math.round(value)}°`}
        />
        <NumberRow
          label="缩放"
          value={clip.scale}
          min={0.1}
          max={5}
          step={0.05}
          onChange={(next) => update({ scale: next })}
          format={(value) => `${value.toFixed(2)}×`}
        />
        <NumberRow
          label="不透明"
          value={clip.opacity}
          min={0}
          max={1}
          step={0.01}
          onChange={(next) => update({ opacity: clampNumber(next, 0, 1) })}
          format={(value) => `${Math.round(value * 100)}%`}
        />
      </section>

      <section className="space-y-2">
        <h3 className={SECTION_TITLE}>时长</h3>
        <div className="grid grid-cols-2 gap-2">
          <label className="flex flex-col gap-1 text-[10px] text-[var(--lab-text-mute)]">
            起始帧
            <input
              type="number"
              min={1}
              value={clip.startFrame}
              onChange={(event) => update({ startFrame: Math.max(1, Math.round(Number(event.target.value) || 1)) })}
              className="h-7 rounded border border-[var(--lab-border)] bg-[var(--lab-bg)] px-2 text-[11px] text-[var(--lab-text)] focus:border-[var(--lab-cyan)] focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-1 text-[10px] text-[var(--lab-text-mute)]">
            持续帧数
            <input
              type="number"
              min={1}
              value={clip.durationFrames}
              onChange={(event) => update({ durationFrames: Math.max(1, Math.round(Number(event.target.value) || 1)) })}
              className="h-7 rounded border border-[var(--lab-border)] bg-[var(--lab-bg)] px-2 text-[11px] text-[var(--lab-text)] focus:border-[var(--lab-cyan)] focus:outline-none"
            />
          </label>
        </div>
      </section>
    </div>
  );
}
