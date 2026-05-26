import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { useOverlayStore } from '../store/useOverlayStore';
import { useSelectionStore } from '../store/useSelectionStore';
import { useTimelineStore } from '../store/useTimelineStore';
import { OverlayLayer } from './OverlayLayer';

describe('OverlayLayer', () => {
  beforeEach(() => {
    useOverlayStore.getState().reset();
    useSelectionStore.getState().clear();
    useTimelineStore.getState().reset();
    useTimelineStore.getState().setCurrentFrame(10);
  });

  it('moves an overlay by dragging it in the viewport', () => {
    const id = useOverlayStore.getState().addOverlay({
      kind: 'text',
      trackId: 'overlay',
      startFrame: 1,
      durationFrames: 60,
      text: {
        content: 'Drag me',
        fontFamily: 'Inter',
        fontWeight: 600,
        fontSize: 48,
        color: '#fff',
        align: 'center',
      },
    });

    render(<OverlayLayer />);
    const overlay = screen.getByRole('button', { name: 'Drag me', hidden: true });
    const layer = overlay.parentElement as HTMLElement;
    layer.getBoundingClientRect = () => ({
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      right: 1000,
      bottom: 500,
      width: 1000,
      height: 500,
      toJSON: () => ({}),
    });

    fireEvent.pointerDown(overlay, { pointerId: 1, clientX: 500, clientY: 250 });
    fireEvent.pointerMove(overlay, { pointerId: 1, clientX: 750, clientY: 125 });

    const moved = useOverlayStore.getState().overlays.find((entry) => entry.id === id);
    expect(moved?.x).toBeCloseTo(0.75);
    expect(moved?.y).toBeCloseTo(0.25);
    expect(useSelectionStore.getState().selection).toEqual({ kind: 'overlay', overlayId: id });
  });

  it('deletes the selected overlay and linked timeline clip', () => {
    const id = useOverlayStore.getState().addOverlay({
      kind: 'text',
      trackId: 'overlay',
      startFrame: 1,
      durationFrames: 60,
      text: {
        content: 'Delete me',
        fontFamily: 'Inter',
        fontWeight: 600,
        fontSize: 48,
        color: '#fff',
        align: 'center',
      },
    });
    const clipId = useTimelineStore.getState().addClip({
      trackKind: 'overlay',
      trackId: 'overlay',
      label: 'Delete me',
      sourceOverlayId: id,
      startFrame: 1,
      durationFrames: 60,
      enabled: true,
    });
    useSelectionStore.getState().selectOverlay(id);

    render(<OverlayLayer />);
    fireEvent.click(screen.getByLabelText('Delete overlay', { selector: 'button' }));

    expect(useOverlayStore.getState().overlays.find((entry) => entry.id === id)).toBeUndefined();
    expect(useTimelineStore.getState().clips.find((entry) => entry.id === clipId)).toBeUndefined();
  });
});
