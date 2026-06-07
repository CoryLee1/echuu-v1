import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PlayerFrame } from './PlayerFrame';
import { getSocialCapturePresetById, SOCIAL_CAPTURE_PRESETS } from './socialCapturePresets';

describe('PlayerFrame social capture controls', () => {
  it('renders the selected social ratio and screenshot button', () => {
    const onCaptureScreenshot = vi.fn();
    render(
      <PlayerFrame
        currentFrame={1}
        totalFrames={120}
        fps={30}
        socialPreset={getSocialCapturePresetById('xhs-portrait-1080')}
        socialPresets={SOCIAL_CAPTURE_PRESETS}
        onSocialPresetChange={vi.fn()}
        onCaptureScreenshot={onCaptureScreenshot}
      >
        <div>stage</div>
      </PlayerFrame>,
    );

    expect(screen.getByText('3:4')).toBeInTheDocument();
    expect(document.querySelector('[data-social-capture-frame="true"]')).toBeTruthy();

    fireEvent.click(screen.getByTitle('Capture PNG'));
    expect(onCaptureScreenshot).toHaveBeenCalledTimes(1);
  });

  it('marks the social frame as transparent when enabled', () => {
    render(
      <PlayerFrame
        currentFrame={1}
        totalFrames={120}
        fps={30}
        socialPreset={getSocialCapturePresetById('xhs-square-1080')}
        socialPresets={SOCIAL_CAPTURE_PRESETS}
        onSocialPresetChange={vi.fn()}
        transparentBackground
      >
        <div>stage</div>
      </PlayerFrame>,
    );

    expect(document.querySelector('[data-social-capture-frame="true"]')).toHaveAttribute(
      'data-transparent-background',
      'true',
    );
  });

  it('switches social presets from the ratio menu', () => {
    const onSocialPresetChange = vi.fn();
    render(
      <PlayerFrame
        currentFrame={1}
        totalFrames={120}
        fps={30}
        socialPreset={getSocialCapturePresetById('xhs-portrait-1080')}
        socialPresets={SOCIAL_CAPTURE_PRESETS}
        onSocialPresetChange={onSocialPresetChange}
      >
        <div>stage</div>
      </PlayerFrame>,
    );

    fireEvent.pointerDown(screen.getByTitle('Aspect ratio'));
    fireEvent.click(screen.getByText('Instagram Feed 4:5 · 1080p'));
    expect(onSocialPresetChange).toHaveBeenCalledWith('instagram-portrait-1080');
  });

  it('switches between free camera editing and track preview without replacing render preview mode', () => {
    const onCameraControlModeChange = vi.fn();
    const onAddCameraKey = vi.fn();
    render(
      <PlayerFrame
        currentFrame={1}
        totalFrames={120}
        fps={30}
        previewMode="realtime"
        onPreviewModeChange={vi.fn()}
        cameraControlMode="track"
        onCameraControlModeChange={onCameraControlModeChange}
        onAddCameraKey={onAddCameraKey}
      >
        <div>stage</div>
      </PlayerFrame>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Manual Camera' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add Camera Key' }));

    expect(onCameraControlModeChange).toHaveBeenCalledWith('free');
    expect(onAddCameraKey).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Realtime' })).toBeInTheDocument();
  });

  it('accepts Echuu asset drops on the 3D frame', () => {
    const onViewportAssetDrop = vi.fn();
    render(
      <PlayerFrame
        currentFrame={1}
        totalFrames={120}
        fps={30}
        onViewportAssetDrop={onViewportAssetDrop}
      >
        <div>stage</div>
      </PlayerFrame>,
    );

    const frame = document.querySelector('[data-social-capture-frame="true"]') as HTMLElement;
    const dataTransfer = {
      types: ['application/x-echuu-asset', 'application/x-echuu-asset-kind+character'],
      effectAllowed: 'copy',
      dropEffect: 'move',
      getData: (type: string) => (
        type === 'application/x-echuu-asset'
          ? JSON.stringify({ kind: 'character', id: 'sample.vrm' })
          : ''
      ),
    };

    fireEvent.dragOver(frame, { dataTransfer });
    expect(screen.getByText('Drop to place in 3D scene')).toBeInTheDocument();

    fireEvent.drop(frame, { dataTransfer });
    expect(onViewportAssetDrop).toHaveBeenCalledWith(
      { kind: 'character', id: 'sample.vrm' },
      expect.anything(),
    );
  });
});
