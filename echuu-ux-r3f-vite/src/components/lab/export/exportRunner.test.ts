import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useExportStore } from '../store/useExportStore';
import { useTimelineStore } from '../store/useTimelineStore';
import type { ExportPreset } from './exportPresets';

const canvas = {} as HTMLCanvasElement;
const renderToVideoMock = vi.fn();
const mixAudioMock = vi.fn();
const transcodeRecordingMock = vi.fn();

vi.mock('../viewport/captureCanvasThumbnail', () => ({
  findActiveR3FCanvas: () => canvas,
}));

vi.mock('./renderToVideo', () => ({
  renderToVideo: (...args: unknown[]) => renderToVideoMock(...args),
}));

vi.mock('./mixAudio', () => ({
  mixAudio: (...args: unknown[]) => mixAudioMock(...args),
}));

vi.mock('./transcode', () => ({
  transcodeRecording: (...args: unknown[]) => transcodeRecordingMock(...args),
}));

const preset: ExportPreset = {
  id: 'test-1080',
  category: 'custom',
  displayName: 'Test 1080p',
  width: 1920,
  height: 1080,
  fps: 30,
  maxBitrate: 8_000_000,
};

const options = {
  title: 'test export',
  codec: 'h264' as const,
  format: 'mp4' as const,
  transparent: false,
  includeAudio: true,
  audioCodec: 'aac' as const,
};

describe('runExport', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.stubGlobal('URL', Object.assign(URL, {
      createObjectURL: vi.fn(() => 'blob:export'),
      revokeObjectURL: vi.fn(),
    }));
    useExportStore.getState().reset();
    useTimelineStore.getState().reset();
    renderToVideoMock.mockReset();
    mixAudioMock.mockReset();
    transcodeRecordingMock.mockReset();
  });

  it('passes mixed audio into transcode and finishes with the final blob', async () => {
    const recorded = new Blob(['webm'], { type: 'video/webm' });
    const audio = new Blob(['wav'], { type: 'audio/wav' });
    const final = new Blob(['mp4'], { type: 'video/mp4' });
    renderToVideoMock.mockResolvedValue(recorded);
    mixAudioMock.mockResolvedValue({ wavBlob: audio, buffer: {} });
    transcodeRecordingMock.mockResolvedValue(final);

    const { runExport } = await import('./exportRunner');
    const result = await runExport({ preset, options, totalFrames: 90 });

    expect(result?.blob).toBe(final);
    expect(mixAudioMock).toHaveBeenCalledWith(expect.objectContaining({ totalFrames: 90, fps: 30 }));
    expect(transcodeRecordingMock).toHaveBeenCalledWith(
      recorded,
      expect.objectContaining({ audioBlob: audio, codec: 'h264', format: 'mp4' }),
    );
    expect(useExportStore.getState().status).toBe('done');
    expect(useExportStore.getState().progress).toBe(1);
  });

  it('aborts the encoding stage when cancellation is requested', async () => {
    const recorded = new Blob(['webm'], { type: 'video/webm' });
    renderToVideoMock.mockResolvedValue(recorded);
    mixAudioMock.mockResolvedValue(null);
    transcodeRecordingMock.mockImplementation(
      async (_blob: Blob, transcodeOptions: { signal?: AbortSignal }) =>
        new Promise<Blob>((_resolve, reject) => {
          transcodeOptions.signal?.addEventListener('abort', () => {
            reject(new DOMException('Export cancelled', 'AbortError'));
          });
        }),
    );

    const { cancelExport, runExport } = await import('./exportRunner');
    const pending = runExport({ preset, options: { ...options, includeAudio: false }, totalFrames: 90 });

    await vi.waitFor(() => {
      expect(useExportStore.getState().status).toBe('encoding');
    });
    cancelExport();

    await expect(pending).resolves.toBeNull();
    expect(useExportStore.getState().status).toBe('cancelled');
  });
});
