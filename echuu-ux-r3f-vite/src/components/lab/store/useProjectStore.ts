import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import {
  type EchuuProjectMeta,
  type EchuuProjectPayload,
  deserializeEchuuProject,
  makeProjectMeta,
  refreshUpdatedAt,
  serializeEchuuProject,
} from '../project/echuuProject';
import { captureCanvasThumbnail, findActiveR3FCanvas } from '../viewport/captureCanvasThumbnail';
import { idbAll, idbDelete, idbSet } from './idb';
import { useSceneLayerStore } from './useSceneLayerStore';
import { useTimelineStore } from './useTimelineStore';
import { useOverlayStore } from './useOverlayStore';
import { useRenderStore } from './useRenderStore';

type ProjectRecord = {
  id: string;
  meta: EchuuProjectMeta;
  preview?: Blob;
  previewUrl?: string;
};

type ProjectState = {
  recent: ProjectRecord[];
  loaded: boolean;
  currentProjectId: string | null;
  isDirty: boolean;
  isSaving: boolean;
  lastError: string | null;
};

type SaveOptions = {
  name: string;
  description?: string;
  tags?: string[];
  capturePreview?: boolean;
};

type ProjectActions = {
  loadRecent: () => Promise<void>;
  buildSnapshotPayload: (meta: EchuuProjectMeta) => EchuuProjectPayload;
  saveCurrent: (options: SaveOptions) => Promise<string | null>;
  exportAsFile: (options: SaveOptions) => Promise<Blob | null>;
  importFromBytes: (bytes: Uint8Array) => Promise<EchuuProjectPayload | null>;
  removeRecent: (id: string) => Promise<void>;
  markDirty: () => void;
  markClean: () => void;
  setCurrentProjectId: (id: string | null) => void;
};

function makeProjectId(): string {
  return `proj-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function buildSnapshot(meta: EchuuProjectMeta): EchuuProjectPayload {
  const timeline = useTimelineStore.getState();
  const sceneLayers = useSceneLayerStore.getState();
  const overlays = useOverlayStore.getState();
  const render = useRenderStore.getState();
  return {
    meta,
    timeline: {
      tracks: timeline.tracks,
      clips: timeline.clips,
      currentFrame: timeline.currentFrame,
      fps: timeline.fps,
    },
    scene: { layers: sceneLayers.layers },
    overlays: overlays.overlays,
    render: render.settings as unknown as Record<string, unknown>,
  };
}

async function capturePreview(): Promise<Blob | null> {
  const canvas = findActiveR3FCanvas();
  if (!canvas) return null;
  return captureCanvasThumbnail(canvas, { width: 320, height: 180, format: 'webp', quality: 0.82 });
}

export const useProjectStore = create<ProjectState & ProjectActions>()(
  subscribeWithSelector((set, get) => ({
    recent: [],
    loaded: false,
    currentProjectId: null,
    isDirty: false,
    isSaving: false,
    lastError: null,

    loadRecent: async () => {
      try {
        const entries = await idbAll<{ meta: EchuuProjectMeta; preview?: Blob }>('projects');
        const recent: ProjectRecord[] = entries
          .filter((entry) => entry.value?.meta?.magic === 'OSHI_STAGE')
          .map(({ key, value }) => ({
            id: key,
            meta: value.meta,
            preview: value.preview,
            previewUrl: value.preview ? URL.createObjectURL(value.preview) : undefined,
          }))
          .sort((a, b) => (b.meta.updatedAt ?? 0) - (a.meta.updatedAt ?? 0));
        set({ recent, loaded: true });
      } catch {
        set({ loaded: true });
      }
    },

    buildSnapshotPayload: (meta) => buildSnapshot(meta),

    saveCurrent: async (options) => {
      set({ isSaving: true, lastError: null });
      const currentId = get().currentProjectId ?? makeProjectId();
      let meta: EchuuProjectMeta;
      const existing = get().recent.find((entry) => entry.id === currentId);
      if (existing) {
        meta = refreshUpdatedAt({
          ...existing.meta,
          name: options.name,
          description: options.description,
          tags: options.tags,
        });
      } else {
        meta = makeProjectMeta({
          name: options.name,
          description: options.description,
          tags: options.tags,
        });
      }
      const payload = buildSnapshot(meta);
      const previewBlob = options.capturePreview === false ? null : await capturePreview();
      try {
        await idbSet('projects', currentId, { meta, payload, preview: previewBlob ?? undefined });
        const record: ProjectRecord = {
          id: currentId,
          meta,
          preview: previewBlob ?? undefined,
          previewUrl: previewBlob ? URL.createObjectURL(previewBlob) : undefined,
        };
        set((state) => ({
          recent: [record, ...state.recent.filter((entry) => entry.id !== currentId)],
          currentProjectId: currentId,
          isSaving: false,
          isDirty: false,
        }));
        return currentId;
      } catch (err) {
        set({ isSaving: false, lastError: err instanceof Error ? err.message : 'save failed' });
        return null;
      }
    },

    exportAsFile: async (options) => {
      set({ lastError: null });
      const meta = makeProjectMeta({
        name: options.name,
        description: options.description,
        tags: options.tags,
      });
      const payload = buildSnapshot(meta);
      const previewBlob = options.capturePreview === false ? null : await capturePreview();
      try {
        const bytes = await serializeEchuuProject(payload, { previewBlob: previewBlob ?? undefined });
        return new Blob([bytes as BlobPart], { type: 'application/zip' });
      } catch (err) {
        set({ lastError: err instanceof Error ? err.message : 'serialize failed' });
        return null;
      }
    },

    importFromBytes: async (bytes) => {
      const entries = deserializeEchuuProject(bytes);
      if (!entries) {
        set({ lastError: 'Not a valid .echuu project' });
        return null;
      }
      return entries.payload;
    },

    removeRecent: async (id) => {
      const record = get().recent.find((entry) => entry.id === id);
      if (record?.previewUrl) URL.revokeObjectURL(record.previewUrl);
      try {
        await idbDelete('projects', id);
      } catch {
        // best-effort
      }
      set((state) => ({ recent: state.recent.filter((entry) => entry.id !== id) }));
    },

    markDirty: () => set({ isDirty: true }),
    markClean: () => set({ isDirty: false }),
    setCurrentProjectId: (id) => set({ currentProjectId: id }),
  })),
);
