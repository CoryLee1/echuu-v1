import { beforeEach, describe, expect, it } from 'vitest';
import { useOverlayStore } from './useOverlayStore';
import { getActiveOverlays, isActiveOverlayAtFrame } from '../domain/overlay';

describe('useOverlayStore', () => {
  beforeEach(() => useOverlayStore.getState().reset());

  it('addOverlay creates a clip with kind-specific defaults', () => {
    const id = useOverlayStore.getState().addOverlay({ kind: 'text', trackId: 'overlay-1' });
    const overlay = useOverlayStore.getState().overlays.find((o) => o.id === id);
    expect(overlay?.kind).toBe('text');
    expect(overlay?.text?.content).toBe('Double click to edit');
    expect(overlay?.x).toBe(0.5);
    expect(overlay?.opacity).toBe(1);
  });

  it('updateOverlay patches fields', () => {
    const id = useOverlayStore.getState().addOverlay({ kind: 'text', trackId: 'overlay-1' });
    useOverlayStore.getState().updateOverlay(id, { x: 0.2, opacity: 0.5 });
    const next = useOverlayStore.getState().overlays.find((o) => o.id === id);
    expect(next?.x).toBe(0.2);
    expect(next?.opacity).toBe(0.5);
  });

  it('removeOverlay drops the entry', () => {
    const id = useOverlayStore.getState().addOverlay({ kind: 'sticker', trackId: 'overlay-1' });
    useOverlayStore.getState().removeOverlay(id);
    expect(useOverlayStore.getState().overlays.find((o) => o.id === id)).toBeUndefined();
  });

  it('duplicateOverlay creates a shifted copy', () => {
    const id = useOverlayStore.getState().addOverlay({
      kind: 'text',
      trackId: 'overlay-1',
      startFrame: 10,
      durationFrames: 30,
    });
    const copyId = useOverlayStore.getState().duplicateOverlay(id);
    expect(copyId).toBeTruthy();
    if (!copyId) return;
    const copy = useOverlayStore.getState().overlays.find((o) => o.id === copyId);
    expect(copy?.startFrame).toBe(40);
  });

  it('isActiveOverlayAtFrame respects window and enabled flag', () => {
    const clip = {
      id: 'a',
      kind: 'text' as const,
      trackId: 't',
      startFrame: 10,
      durationFrames: 20,
      enabled: true,
      x: 0.5,
      y: 0.5,
      scale: 1,
      rotation: 0,
      opacity: 1,
    };
    expect(isActiveOverlayAtFrame(clip, 9)).toBe(false);
    expect(isActiveOverlayAtFrame(clip, 10)).toBe(true);
    expect(isActiveOverlayAtFrame(clip, 29)).toBe(true);
    expect(isActiveOverlayAtFrame(clip, 30)).toBe(false);
    expect(isActiveOverlayAtFrame({ ...clip, enabled: false }, 15)).toBe(false);
  });

  it('getActiveOverlays filters by frame', () => {
    useOverlayStore.getState().addOverlay({ kind: 'text', trackId: 't', startFrame: 1, durationFrames: 30 });
    useOverlayStore.getState().addOverlay({ kind: 'text', trackId: 't', startFrame: 50, durationFrames: 30 });
    const at = getActiveOverlays(useOverlayStore.getState().overlays, 10);
    expect(at.length).toBe(1);
  });

  it('moveToFrame clamps to >=1', () => {
    const id = useOverlayStore.getState().addOverlay({ kind: 'text', trackId: 't' });
    useOverlayStore.getState().moveToFrame(id, -5);
    expect(useOverlayStore.getState().overlays.find((o) => o.id === id)?.startFrame).toBe(1);
  });
});
