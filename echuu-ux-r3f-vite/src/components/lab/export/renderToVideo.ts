import { useExportStore, type ExportOptions } from '../store/useExportStore';
import { useTimelineStore } from '../store/useTimelineStore';
import type { ExportPreset } from './exportPresets';

type RenderOptions = {
  preset: ExportPreset;
  options: ExportOptions;
  canvas: HTMLCanvasElement;
  totalFrames: number;
  fps: number;
  onProgress?: (ratio: number, frame: number) => void;
  finalizeStore?: boolean;
};

const MIME_FOR_CODEC: Record<string, string> = {
  h264: 'video/mp4;codecs=avc1',
  vp9: 'video/webm;codecs=vp9',
  av1: 'video/webm;codecs=av01',
};

function chooseMime(options: ExportOptions): string {
  const candidates: string[] = [];
  if (options.codec === 'h264') {
    candidates.push('video/mp4;codecs=avc1', 'video/webm;codecs=h264');
  } else if (options.codec === 'vp9') {
    candidates.push('video/webm;codecs=vp9', 'video/webm');
  } else if (options.codec === 'av1') {
    candidates.push('video/webm;codecs=av01', 'video/webm');
  }
  for (const mime of candidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(mime)) return mime;
  }
  return MIME_FOR_CODEC[options.codec] ?? 'video/webm';
}

export async function renderToVideo({
  preset,
  options,
  canvas,
  totalFrames,
  fps,
  onProgress,
  finalizeStore = true,
}: RenderOptions): Promise<Blob | null> {
  const store = useExportStore.getState();
  if (typeof MediaRecorder === 'undefined') {
    store.setError('MediaRecorder API not available in this environment.');
    return null;
  }
  if (!canvas.captureStream) {
    store.setError('canvas.captureStream() not supported.');
    return null;
  }

  const stream = canvas.captureStream(fps);
  const mime = chooseMime(options);
  const recorder = new MediaRecorder(stream, {
    mimeType: mime,
    videoBitsPerSecond: preset.maxBitrate,
  });

  const chunks: Blob[] = [];
  recorder.ondataavailable = (event) => {
    if (event.data && event.data.size > 0) chunks.push(event.data);
  };

  const stopped = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => {
      if (chunks.length === 0) reject(new Error('No data captured'));
      else resolve(new Blob(chunks, { type: mime }));
    };
    recorder.onerror = (event) => reject(event);
  });

  store.setStatus('rendering');
  recorder.start(100);

  const timeline = useTimelineStore.getState();
  const originalFrame = timeline.currentFrame;
  const originalPlaying = timeline.playing;
  timeline.setPlaying(false);

  const frameMs = 1000 / fps;
  try {
    for (let frame = 1; frame <= totalFrames; frame += 1) {
      if (useExportStore.getState().cancelRequested) {
        recorder.stop();
        store.acknowledgeCancel();
        return null;
      }
      timeline.setCurrentFrame(frame);
      await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
      if (onProgress) onProgress(frame / totalFrames, frame);
      else store.setProgress(frame / totalFrames, frame);
      await new Promise((resolve) => setTimeout(resolve, frameMs));
    }
  } finally {
    timeline.setCurrentFrame(originalFrame);
    timeline.setPlaying(originalPlaying);
  }

  if (finalizeStore) store.setStatus('encoding');
  recorder.stop();
  try {
    const blob = await stopped;
    if (finalizeStore) {
      store.setOutput(URL.createObjectURL(blob));
      store.finishExport();
    }
    return blob;
  } catch (err) {
    store.setError(err instanceof Error ? err.message : 'Encoding failed');
    return null;
  }
}
