import { findActiveR3FCanvas } from '../viewport/captureCanvasThumbnail';
import { useExportStore, type ExportOptions } from '../store/useExportStore';
import { useTimelineStore } from '../store/useTimelineStore';
import { getTimelineDuration } from '../domain/timelineUtils';
import type { ExportPreset } from './exportPresets';
import { renderToVideo } from './renderToVideo';
import { mixAudio } from './mixAudio';
import { transcodeRecording } from './transcode';

export type ExportRunOptions = {
  preset: ExportPreset;
  options: ExportOptions;
  canvas?: HTMLCanvasElement | null;
  totalFrames?: number;
};

export type ExportRunResult = {
  blob: Blob;
  filename: string;
} | null;

let activeAbortController: AbortController | null = null;

function makeFilename(options: ExportOptions): string {
  const safeTitle = (options.title || 'oshi-stage-export').replace(/[\\/:*?"<>|]/g, '_');
  const stamp = new Date()
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\..+/, '')
    .replace('T', '_');
  return `${safeTitle}_${stamp}.${options.format}`;
}

function inferAudioMime(): string {
  return 'audio/wav';
}

function shouldTranscode(options: ExportOptions): boolean {
  if (options.format === 'mp4' || options.format === 'mov') return true;
  if (options.includeAudio) return true;
  return false;
}

async function downloadBlob(blob: Blob, filename: string, outputPath?: string): Promise<void> {
  if (outputPath && typeof window !== 'undefined' && (window as any).electronAPI?.writeFile) {
    try {
      const arrayBuffer = await blob.arrayBuffer();
      await (window as any).electronAPI.writeFile(outputPath, new Uint8Array(arrayBuffer));
      return;
    } catch {
      // fall through to browser download
    }
  }
  if (typeof document === 'undefined') return;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    a.remove();
    URL.revokeObjectURL(url);
  }, 250);
}

function setMergedProgress(stage: 'render' | 'encode', ratio: number, currentFrame: number, totalFrames: number) {
  const exportStore = useExportStore.getState();
  if (stage === 'render') {
    exportStore.setProgress(Math.min(0.6, ratio * 0.6), currentFrame);
  } else {
    exportStore.setProgress(Math.min(1, 0.6 + ratio * 0.4), totalFrames);
  }
}

function isAbortError(err: unknown): boolean {
  return err instanceof DOMException && err.name === 'AbortError';
}

export async function runExport({
  preset,
  options,
  canvas,
  totalFrames: providedTotal,
}: ExportRunOptions): Promise<ExportRunResult> {
  const exportStore = useExportStore.getState();
  const timeline = useTimelineStore.getState();
  const fps = preset.fps ?? timeline.fps ?? 30;

  const totalFrames = providedTotal ?? Math.max(1, getTimelineDuration(timeline.clips, 120));
  const targetCanvas = canvas ?? findActiveR3FCanvas();

  if (!targetCanvas) {
    exportStore.setError('No active canvas found for export.');
    return null;
  }

  exportStore.beginExport(preset, options, totalFrames);
  activeAbortController = new AbortController();
  const { signal } = activeAbortController;

  try {
    exportStore.setStatus('rendering');

    const recordedBlob = await renderToVideo({
      preset,
      options,
      canvas: targetCanvas,
      totalFrames,
      fps,
      finalizeStore: false,
      onProgress: (ratio, frame) => setMergedProgress('render', ratio, frame, totalFrames),
    });

    if (useExportStore.getState().cancelRequested) {
      exportStore.acknowledgeCancel();
      return null;
    }

    if (!recordedBlob) {
      const current = useExportStore.getState();
      if (current.status !== 'error' && current.status !== 'cancelled') {
        exportStore.setError('Recording failed (no data).');
      }
      return null;
    }

    let audioBlob: Blob | null = null;
    if (options.includeAudio) {
      try {
        const mixed = await mixAudio({
          totalFrames,
          fps,
          signal,
          onProgress: (ratio) => {
            setMergedProgress('encode', ratio * 0.1, totalFrames, totalFrames);
          },
        });
        audioBlob = mixed?.wavBlob ?? null;
      } catch {
        audioBlob = null;
      }
    }

    if (useExportStore.getState().cancelRequested) {
      exportStore.acknowledgeCancel();
      return null;
    }

    let finalBlob: Blob = recordedBlob;
    if (shouldTranscode(options)) {
      exportStore.setStatus('encoding');
      const transcoded = await transcodeRecording(recordedBlob, {
        preset,
        codec: options.codec,
        format: options.format,
        audioBlob,
        signal,
        onProgress: (ratio) => setMergedProgress('encode', ratio, totalFrames, totalFrames),
      });
      if (!transcoded) {
        exportStore.setError('Transcode failed.');
        return null;
      }
      finalBlob = transcoded;
    } else {
      setMergedProgress('encode', 1, totalFrames, totalFrames);
    }

    const filename = makeFilename(options);
    exportStore.setOutput(URL.createObjectURL(finalBlob));
    exportStore.finishExport();

    try {
      await downloadBlob(finalBlob, filename, options.outputPath);
    } catch {
      // download is best-effort; the blob URL is still available in the store
    }

    return { blob: finalBlob, filename };
  } catch (err) {
    if (isAbortError(err) || useExportStore.getState().cancelRequested) {
      exportStore.acknowledgeCancel();
      return null;
    }
    const message = err instanceof Error ? err.message : 'Export failed';
    if (useExportStore.getState().status !== 'cancelled') {
      exportStore.setError(message);
    }
    return null;
  } finally {
    activeAbortController = null;
  }
}

export function cancelExport(): void {
  const store = useExportStore.getState();
  if (store.status === 'rendering' || store.status === 'encoding' || store.status === 'preparing') {
    store.requestCancel();
    activeAbortController?.abort();
  }
}

export { inferAudioMime };
