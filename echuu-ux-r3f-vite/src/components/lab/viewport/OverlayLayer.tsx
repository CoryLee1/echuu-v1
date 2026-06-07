import { useEffect, useMemo, useRef, useState } from 'react';
import Moveable from 'react-moveable';
import { Trash2 } from 'lucide-react';
import { getActiveOverlays, type OverlayClip } from '../domain/overlay';
import { useOverlayStore } from '../store/useOverlayStore';
import { useTimelineStore } from '../store/useTimelineStore';
import { useStickerStore } from '../store/useStickerStore';
import { useFontStore } from '../store/useFontStore';
import { useSelectionStore } from '../store/useSelectionStore';

function buildTextStyle(clip: OverlayClip): React.CSSProperties {
  const t = clip.text;
  if (!t) return {};
  const shadow = t.shadow
    ? `${t.shadow.x}px ${t.shadow.y}px ${t.shadow.blur}px ${t.shadow.color}`
    : undefined;
  const strokeStyle = t.strokeColor && t.strokeWidth
    ? ({
        WebkitTextStroke: `${t.strokeWidth}px ${t.strokeColor}`,
        paintOrder: 'stroke fill',
      } as React.CSSProperties)
    : {};
  return {
    fontFamily: t.fontFamily,
    fontWeight: t.fontWeight,
    fontSize: t.fontSize,
    color: t.color,
    textAlign: t.align,
    letterSpacing: t.letterSpacing ?? 0,
    lineHeight: t.lineHeight ?? 1.2,
    textShadow: shadow,
    whiteSpace: 'pre-wrap',
    userSelect: 'none',
    ...strokeStyle,
  };
}

function resolveStickerSrc(clip: OverlayClip): string | undefined {
  if (clip.image?.src) return clip.image.src;
  if (clip.sticker?.src) return clip.sticker.src;
  if (clip.sticker?.presetId) {
    const url = useStickerStore.getState().getBlobUrl(clip.sticker.presetId);
    if (url) return url;
  }
  return undefined;
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function getTargetCenter(target: HTMLElement): { x: number; y: number } | null {
  const layer = target.parentElement;
  const rect = layer?.getBoundingClientRect();
  const targetRect = target.getBoundingClientRect();
  if (!rect || rect.width <= 0 || rect.height <= 0) return null;
  return {
    x: clamp01((targetRect.left + targetRect.width / 2 - rect.left) / rect.width),
    y: clamp01((targetRect.top + targetRect.height / 2 - rect.top) / rect.height),
  };
}

function removeOverlayAndTimelineClip(overlayId: string) {
  useOverlayStore.getState().removeOverlay(overlayId);
  const timeline = useTimelineStore.getState();
  const clip = timeline.clips.find((entry) => entry.sourceOverlayId === overlayId);
  if (clip) timeline.removeClip(clip.id);
  useSelectionStore.getState().clear();
}

function OverlayClipView({
  clip,
  selected,
  onSelectedTargetChange,
}: {
  clip: OverlayClip;
  selected: boolean;
  onSelectedTargetChange: (target: HTMLElement | null) => void;
}) {
  const dragRef = useRef<{
    pointerId: number;
    moved: boolean;
  } | null>(null);
  const targetRef = useRef<HTMLButtonElement | null>(null);
  const xPercent = clip.x * 100;
  const yPercent = clip.y * 100;
  const transform = `translate(-50%, -50%) rotate(${clip.rotation}deg) scale(${clip.scale})`;
  const baseStyle: React.CSSProperties = {
    left: `${xPercent}%`,
    top: `${yPercent}%`,
    transform,
    opacity: clip.opacity,
    outline: selected ? '1.5px dashed var(--lab-cyan, #00f5d4)' : 'none',
    outlineOffset: 4,
  };

  useEffect(() => {
    if (!selected) return;
    onSelectedTargetChange(targetRef.current);
    return () => onSelectedTargetChange(null);
  }, [onSelectedTargetChange, selected]);

  const handleSelect = (event: React.MouseEvent<HTMLElement>) => {
    if (dragRef.current?.moved) return;
    event.stopPropagation();
    useSelectionStore.getState().selectOverlay(clip.id);
  };

  const handleKeyboardSelect = (event: React.KeyboardEvent<HTMLElement>) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    event.stopPropagation();
    useSelectionStore.getState().selectOverlay(clip.id);
  };

  const updatePositionFromPointer = (event: React.PointerEvent<HTMLElement>) => {
    const layer = event.currentTarget.parentElement;
    const rect = layer?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return;
    const x = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height));
    useOverlayStore.getState().updateOverlay(clip.id, { x, y });
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLElement>) => {
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { pointerId: event.pointerId, moved: false };
    useSelectionStore.getState().selectOverlay(clip.id);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    event.preventDefault();
    drag.moved = true;
    updatePositionFromPointer(event);
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLElement>) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    queueMicrotask(() => {
      dragRef.current = null;
    });
  };

  if (clip.kind === 'text' && clip.text) {
    const fontEntry = useFontStore
      .getState()
      .entries.find((entry) => entry.family === clip.text?.fontFamily);
    if (fontEntry && !fontEntry.loaded) {
      void useFontStore.getState().loadFont(fontEntry.id);
    }
    return (
      <button
        type="button"
        ref={targetRef}
        data-overlay-id={clip.id}
        aria-label={clip.text.content}
        onClick={handleSelect}
        onDoubleClick={handleSelect}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onKeyDown={handleKeyboardSelect}
        className="pointer-events-auto absolute origin-center cursor-move border-0 bg-transparent p-0 text-inherit focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lab-cyan)]"
        style={baseStyle}
      >
        <div style={buildTextStyle(clip)}>{clip.text.content}</div>
      </button>
    );
  }
  if (clip.kind === 'sticker' || clip.kind === 'image') {
    const src = resolveStickerSrc(clip);
    if (!src) return null;
    return (
      <button
        type="button"
        ref={targetRef}
        data-overlay-id={clip.id}
        aria-label={clip.sticker?.presetId ?? clip.image?.src ?? 'sticker'}
        onClick={handleSelect}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onKeyDown={handleKeyboardSelect}
        className="pointer-events-auto absolute origin-center cursor-move border-0 bg-transparent p-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lab-cyan)]"
        style={baseStyle}
      >
        <img
          src={src}
          alt=""
          width={200}
          height={200}
          draggable={false}
          className="block max-w-none"
          style={{ width: '200px', height: 'auto' }}
        />
      </button>
    );
  }
  return null;
}

export function OverlayLayer() {
  const overlays = useOverlayStore((state) => state.overlays);
  const currentFrame = useTimelineStore((state) => state.currentFrame);
  const selection = useSelectionStore((state) => state.selection);
  const selectedId = selection.kind === 'overlay' ? selection.overlayId : null;
  const [moveableTarget, setMoveableTarget] = useState<HTMLElement | null>(null);

  const active = useMemo(() => getActiveOverlays(overlays, currentFrame), [overlays, currentFrame]);
  const selectedOverlay = selectedId ? overlays.find((clip) => clip.id === selectedId) ?? null : null;

  useEffect(() => {
    if (!selectedId) {
      setMoveableTarget(null);
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Delete' && event.key !== 'Backspace') return;
      const target = event.target as HTMLElement | null;
      const tagName = target?.tagName?.toLowerCase();
      if (tagName === 'input' || tagName === 'textarea' || target?.isContentEditable) return;
      event.preventDefault();
      removeOverlayAndTimelineClip(selectedId);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedId]);

  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-hidden"
      data-overlay-layer="true"
    >
      {active.map((clip) => (
        <OverlayClipView
          key={clip.id}
          clip={clip}
          selected={clip.id === selectedId}
          onSelectedTargetChange={setMoveableTarget}
        />
      ))}
      {selectedOverlay && moveableTarget ? (
        <>
          <Moveable
            target={moveableTarget}
            draggable
            scalable
            rotatable
            keepRatio
            origin={false}
            throttleDrag={0}
            throttleScale={0.01}
            throttleRotate={0}
            renderDirections={['nw', 'ne', 'sw', 'se']}
            edge={false}
            preventClickEventOnDrag
            onDrag={({ target, transform }) => {
              (target as HTMLElement).style.transform = transform;
            }}
            onDragEnd={({ target }) => {
              const center = target ? getTargetCenter(target as HTMLElement) : null;
              if (center) useOverlayStore.getState().updateOverlay(selectedOverlay.id, center);
            }}
            onScaleStart={({ set }) => {
              set([selectedOverlay.scale, selectedOverlay.scale]);
            }}
            onScale={({ target, scale, drag }) => {
              (target as HTMLElement).style.transform = drag.transform;
              useOverlayStore.getState().updateOverlay(selectedOverlay.id, {
                scale: Math.max(0.1, Math.min(5, scale[0] ?? selectedOverlay.scale)),
              });
            }}
            onScaleEnd={({ target }) => {
              const center = target ? getTargetCenter(target as HTMLElement) : null;
              if (center) useOverlayStore.getState().updateOverlay(selectedOverlay.id, center);
            }}
            onRotateStart={({ set }) => {
              set(selectedOverlay.rotation);
            }}
            onRotate={({ target, rotation, drag }) => {
              (target as HTMLElement).style.transform = drag.transform;
              useOverlayStore.getState().updateOverlay(selectedOverlay.id, { rotation });
            }}
            onRotateEnd={({ target }) => {
              const center = target ? getTargetCenter(target as HTMLElement) : null;
              if (center) useOverlayStore.getState().updateOverlay(selectedOverlay.id, center);
            }}
          />
          <button
            type="button"
            className="pointer-events-auto absolute right-3 top-3 z-20 flex h-8 w-8 items-center justify-center rounded border border-[var(--lab-border)] bg-[var(--lab-panel)] text-[var(--lab-red)] shadow hover:border-[var(--lab-red)]"
            title="Delete overlay"
            aria-label="Delete overlay"
            onClick={() => removeOverlayAndTimelineClip(selectedOverlay.id)}
          >
            <Trash2 size={14} />
          </button>
        </>
      ) : null}
    </div>
  );
}
