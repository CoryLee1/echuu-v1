import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useLibraryStore } from '../store/useLibraryStore';
import { CameraLibrary } from './CameraLibrary';

vi.mock('./AssetThumbnailService', () => ({
  requestCameraThumbnail: vi.fn(async () => 'blob:camera-preview'),
}));

describe('CameraLibrary', () => {
  beforeEach(() => {
    useLibraryStore.getState().reset();
  });

  it('renders built-in and saved user camera assets', () => {
    useLibraryStore.getState().addCameraAsset({
      id: 'camera-user-1',
      name: 'Concert push-in',
      origin: 'user',
      cameraMode: 'dollycurve',
      cameraPreset: 'dollycurve',
      durationFrames: 90,
      fps: 30,
      actionJson: { revision: 1 },
    });

    render(<CameraLibrary />);

    expect(screen.getByText('Front')).toBeInTheDocument();
    expect(screen.getByText('Concert push-in')).toBeInTheDocument();
  });

  it('shows a rendered VRM camera still and animates that view only while hovered', async () => {
    render(<CameraLibrary />);
    const tile = screen.getByRole('button', { name: /Front/ });
    const preview = tile.querySelector('[data-camera-preview]');

    await waitFor(() => expect(tile.querySelector('img')).toHaveAttribute('src', 'blob:camera-preview'));
    expect(preview).toHaveAttribute('data-playing', 'false');
    fireEvent.mouseEnter(tile);
    expect(preview).toHaveAttribute('data-playing', 'true');
    expect(tile.querySelector('img')).toHaveAttribute('src', 'blob:camera-preview');
    fireEvent.mouseLeave(tile);
    expect(preview).toHaveAttribute('data-playing', 'false');
    fireEvent.focus(tile);
    expect(preview).toHaveAttribute('data-playing', 'true');
    fireEvent.blur(tile);
    expect(preview).toHaveAttribute('data-playing', 'false');
  });

  it('writes camera-asset drag payloads for reusable clips', () => {
    render(<CameraLibrary />);
    const tile = screen.getByRole('button', { name: /Front/ });
    const stored = new Map<string, string>();
    fireEvent.dragStart(tile, {
      dataTransfer: {
        effectAllowed: '',
        setData: (type: string, data: string) => stored.set(type, data),
      },
    });

    expect(stored.get('application/x-echuu-asset')).toContain('"kind":"camera-asset"');
  });
});
