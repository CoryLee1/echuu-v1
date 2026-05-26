import { unzipSync, zipSync, strToU8, strFromU8 } from 'fflate';
import type { SceneLayer } from '../domain/sceneLayer';
import type { TimelineClip, TimelineTrack } from '../domain/types';
import type { OverlayClip } from '../domain/overlay';
import type { TemplateMeta } from '../domain/template';

export const ECHUU_FORMAT_VERSION = 1;
export const ECHUU_MAGIC = 'OSHI_STAGE';

export type EchuuProjectMeta = {
  formatVersion: number;
  magic: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  description?: string;
  tags?: string[];
  template?: TemplateMeta;
};

export type EchuuProjectPayload = {
  meta: EchuuProjectMeta;
  timeline?: {
    tracks?: TimelineTrack[];
    clips?: TimelineClip[];
    currentFrame?: number;
    fps?: number;
  };
  scene?: {
    layers?: SceneLayer[];
  };
  overlays?: OverlayClip[];
  render?: Record<string, unknown>;
};

export type EchuuFileEntries = {
  payload: EchuuProjectPayload;
  preview?: Uint8Array;
  previewMime?: string;
};

const META_FILENAME = 'meta.json';
const TIMELINE_FILENAME = 'timeline.json';
const SCENE_FILENAME = 'scene.json';
const OVERLAYS_FILENAME = 'overlays.json';
const RENDER_FILENAME = 'render.json';
const PREVIEW_FILENAME = 'preview.webp';
const PREVIEW_FALLBACK_PNG = 'preview.png';

function toJsonBytes(value: unknown): Uint8Array {
  return strToU8(JSON.stringify(value, null, 2));
}

function fromJsonBytes<T>(bytes: Uint8Array | undefined): T | undefined {
  if (!bytes) return undefined;
  try {
    return JSON.parse(strFromU8(bytes)) as T;
  } catch {
    return undefined;
  }
}

async function blobToUint8Array(blob: Blob): Promise<Uint8Array> {
  const buffer = await blob.arrayBuffer();
  return new Uint8Array(buffer);
}

export async function serializeEchuuProject(
  payload: EchuuProjectPayload,
  options: { previewBlob?: Blob | null } = {},
): Promise<Uint8Array> {
  const files: Record<string, Uint8Array> = {
    [META_FILENAME]: toJsonBytes(payload.meta),
  };
  if (payload.timeline) files[TIMELINE_FILENAME] = toJsonBytes(payload.timeline);
  if (payload.scene) files[SCENE_FILENAME] = toJsonBytes(payload.scene);
  if (payload.overlays) files[OVERLAYS_FILENAME] = toJsonBytes(payload.overlays);
  if (payload.render) files[RENDER_FILENAME] = toJsonBytes(payload.render);
  if (options.previewBlob) {
    const bytes = await blobToUint8Array(options.previewBlob);
    const name = options.previewBlob.type === 'image/png' ? PREVIEW_FALLBACK_PNG : PREVIEW_FILENAME;
    files[name] = bytes;
  }
  return zipSync(files, { level: 6 });
}

export function deserializeEchuuProject(zipped: Uint8Array): EchuuFileEntries | null {
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(zipped);
  } catch {
    return null;
  }
  const meta = fromJsonBytes<EchuuProjectMeta>(files[META_FILENAME]);
  if (!meta || meta.magic !== ECHUU_MAGIC) return null;
  const payload: EchuuProjectPayload = {
    meta,
    timeline: fromJsonBytes(files[TIMELINE_FILENAME]),
    scene: fromJsonBytes(files[SCENE_FILENAME]),
    overlays: fromJsonBytes(files[OVERLAYS_FILENAME]),
    render: fromJsonBytes(files[RENDER_FILENAME]),
  };
  const preview = files[PREVIEW_FILENAME] ?? files[PREVIEW_FALLBACK_PNG];
  const previewMime = files[PREVIEW_FILENAME] ? 'image/webp' : files[PREVIEW_FALLBACK_PNG] ? 'image/png' : undefined;
  return { payload, preview, previewMime };
}

export function previewBytesToBlob(entries: EchuuFileEntries): Blob | null {
  if (!entries.preview || !entries.previewMime) return null;
  return new Blob([entries.preview as BlobPart], { type: entries.previewMime });
}

export function makeProjectMeta(input: { name: string; description?: string; tags?: string[]; template?: TemplateMeta }): EchuuProjectMeta {
  const now = Date.now();
  return {
    formatVersion: ECHUU_FORMAT_VERSION,
    magic: ECHUU_MAGIC,
    name: input.name,
    createdAt: now,
    updatedAt: now,
    description: input.description,
    tags: input.tags,
    template: input.template,
  };
}

export function refreshUpdatedAt(meta: EchuuProjectMeta): EchuuProjectMeta {
  return { ...meta, updatedAt: Date.now() };
}
