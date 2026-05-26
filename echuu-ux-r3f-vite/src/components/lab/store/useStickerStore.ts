import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import { idbAll, idbDelete, idbSet, sha256Hex } from './idb';

export type StickerMime = 'image/png' | 'image/jpeg' | 'image/webp' | 'image/gif';

export type StickerAsset = {
  id: string;
  name: string;
  mime: StickerMime;
  width: number;
  height: number;
  isAnimated: boolean;
  blob: Blob;
  blobUrl?: string;
  thumbnailUrl?: string;
  createdAt: number;
};

type StickerState = {
  stickers: StickerAsset[];
  loaded: boolean;
};

type StickerActions = {
  loadAll: () => Promise<void>;
  upload: (file: File) => Promise<StickerAsset | null>;
  remove: (id: string) => Promise<void>;
  rename: (id: string, name: string) => Promise<void>;
  getBlobUrl: (id: string) => string | undefined;
};

const ACCEPTED_MIMES: Set<string> = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);

async function probeDimensions(blob: Blob): Promise<{ width: number; height: number } | null> {
  if (typeof Image === 'undefined') return null;
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => resolve(null);
    img.src = URL.createObjectURL(blob);
  });
}

function isGifAnimated(blob: Blob, mime: string): Promise<boolean> {
  if (mime !== 'image/gif') return Promise.resolve(false);
  return blob.arrayBuffer().then((buf) => {
    const bytes = new Uint8Array(buf);
    let count = 0;
    for (let i = 0; i < bytes.length - 3 && count < 2; i += 1) {
      if (bytes[i] === 0x00 && bytes[i + 1] === 0x21 && bytes[i + 2] === 0xf9 && bytes[i + 3] === 0x04) {
        count += 1;
      }
    }
    return count >= 2;
  });
}

export const useStickerStore = create<StickerState & StickerActions>()(
  subscribeWithSelector((set, get) => ({
    stickers: [],
    loaded: false,

    loadAll: async () => {
      try {
        const entries = await idbAll<StickerAsset>('stickers');
        const stickers = entries
          .map(({ value }) => value)
          .filter(Boolean)
          .sort((a, b) => b.createdAt - a.createdAt);
        for (const sticker of stickers) {
          if (sticker.blob) sticker.blobUrl = URL.createObjectURL(sticker.blob);
        }
        set({ stickers, loaded: true });
      } catch {
        set({ stickers: [], loaded: true });
      }
    },

    upload: async (file) => {
      if (!ACCEPTED_MIMES.has(file.type)) return null;
      const buffer = await file.arrayBuffer();
      const id = await sha256Hex(buffer);
      const existing = get().stickers.find((sticker) => sticker.id === id);
      if (existing) return existing;
      const blob = new Blob([buffer], { type: file.type });
      const dims = (await probeDimensions(blob)) ?? { width: 0, height: 0 };
      const isAnimated = await isGifAnimated(blob, file.type);
      const asset: StickerAsset = {
        id,
        name: file.name,
        mime: file.type as StickerMime,
        width: dims.width,
        height: dims.height,
        isAnimated,
        blob,
        blobUrl: URL.createObjectURL(blob),
        createdAt: Date.now(),
      };
      try {
        await idbSet('stickers', id, { ...asset, blobUrl: undefined });
      } catch {
        // best-effort persistence
      }
      set((state) => ({ stickers: [asset, ...state.stickers] }));
      return asset;
    },

    remove: async (id) => {
      const current = get().stickers.find((sticker) => sticker.id === id);
      if (current?.blobUrl) URL.revokeObjectURL(current.blobUrl);
      try {
        await idbDelete('stickers', id);
      } catch {
        // best-effort
      }
      set((state) => ({ stickers: state.stickers.filter((sticker) => sticker.id !== id) }));
    },

    rename: async (id, name) => {
      const sticker = get().stickers.find((entry) => entry.id === id);
      if (!sticker) return;
      const next = { ...sticker, name };
      try {
        await idbSet('stickers', id, { ...next, blobUrl: undefined });
      } catch {
        // best-effort
      }
      set((state) => ({
        stickers: state.stickers.map((entry) => (entry.id === id ? next : entry)),
      }));
    },

    getBlobUrl: (id) => get().stickers.find((sticker) => sticker.id === id)?.blobUrl,
  })),
);
