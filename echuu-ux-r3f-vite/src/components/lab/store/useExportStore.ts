import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import type { ExportPreset } from '../export/exportPresets';

export type ExportStatus = 'idle' | 'preparing' | 'rendering' | 'encoding' | 'done' | 'error' | 'cancelled';

export type ExportCodec = 'h264' | 'vp9' | 'av1';
export type ExportFormat = 'mp4' | 'webm' | 'mov';

export type ExportOptions = {
  title: string;
  outputPath?: string;
  codec: ExportCodec;
  format: ExportFormat;
  transparent: boolean;
  includeAudio: boolean;
  audioCodec?: 'aac' | 'mp3' | 'opus';
};

type ExportState = {
  status: ExportStatus;
  progress: number;
  currentFrame: number;
  totalFrames: number;
  preset: ExportPreset | null;
  options: ExportOptions | null;
  outputBlobUrl: string | null;
  errorMessage: string | null;
  startedAt: number | null;
  finishedAt: number | null;
  cancelRequested: boolean;
};

type ExportActions = {
  beginExport: (preset: ExportPreset, options: ExportOptions, totalFrames: number) => void;
  setStatus: (status: ExportStatus) => void;
  setProgress: (progress: number, currentFrame: number) => void;
  setOutput: (blobUrl: string | null) => void;
  setError: (message: string) => void;
  finishExport: () => void;
  requestCancel: () => void;
  acknowledgeCancel: () => void;
  reset: () => void;
};

const INITIAL: ExportState = {
  status: 'idle',
  progress: 0,
  currentFrame: 0,
  totalFrames: 0,
  preset: null,
  options: null,
  outputBlobUrl: null,
  errorMessage: null,
  startedAt: null,
  finishedAt: null,
  cancelRequested: false,
};

export const useExportStore = create<ExportState & ExportActions>()(
  subscribeWithSelector((set, get) => ({
    ...INITIAL,

    beginExport: (preset, options, totalFrames) =>
      set({
        ...INITIAL,
        preset,
        options,
        totalFrames,
        status: 'preparing',
        startedAt: Date.now(),
      }),

    setStatus: (status) => set({ status }),

    setProgress: (progress, currentFrame) =>
      set({
        progress: Math.max(0, Math.min(1, progress)),
        currentFrame,
      }),

    setOutput: (blobUrl) => set({ outputBlobUrl: blobUrl }),

    setError: (message) => set({ status: 'error', errorMessage: message, finishedAt: Date.now() }),

    finishExport: () => set({ status: 'done', progress: 1, finishedAt: Date.now() }),

    requestCancel: () => set({ cancelRequested: true }),

    acknowledgeCancel: () =>
      set({ status: 'cancelled', cancelRequested: false, finishedAt: Date.now() }),

    reset: () => {
      const { outputBlobUrl } = get();
      if (outputBlobUrl) URL.revokeObjectURL(outputBlobUrl);
      set(INITIAL);
    },
  })),
);
