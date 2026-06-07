import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import { idbAll, idbDelete, idbSet, sha256Hex } from './idb';

export type StickerMime = 'image/png' | 'image/jpeg' | 'image/webp' | 'image/gif' | 'image/svg+xml';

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

const ACCEPTED_MIMES: Set<string> = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/svg+xml']);

const BUILTIN_STICKER_SVGS: { id: string; name: string; svg: string }[] = [
  {
    id: 'builtin-spark',
    name: 'Spark pop',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><rect width="128" height="128" rx="28" fill="none"/><path d="M64 8l9 34 33-12-19 30 31 17-36 4 7 35-25-25-25 25 7-35-36-4 31-17-19-30 33 12z" fill="#8bffea" stroke="#12342f" stroke-width="6" stroke-linejoin="round"/><circle cx="64" cy="64" r="14" fill="#fff7b8"/></svg>`,
  },
  {
    id: 'builtin-heart',
    name: 'Soft heart',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><rect width="128" height="128" rx="28" fill="none"/><path d="M64 109S18 82 18 47c0-16 12-27 27-27 9 0 16 4 19 11 4-7 11-11 20-11 15 0 26 11 26 27 0 35-46 62-46 62z" fill="#ff8ab3" stroke="#5c1730" stroke-width="6" stroke-linejoin="round"/><path d="M36 41c4-8 13-11 21-7" fill="none" stroke="#ffd7e5" stroke-width="6" stroke-linecap="round"/></svg>`,
  },
  {
    id: 'builtin-caption-burst',
    name: 'Caption burst',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 96"><path d="M9 30l30-6L51 3l23 15L99 5l14 23 36 3-16 24 18 28-39-3-15 14-16-15-32 12-8-26-31-7z" fill="#fff7b8" stroke="#142b28" stroke-width="6" stroke-linejoin="round"/><text x="80" y="57" text-anchor="middle" font-family="Arial,sans-serif" font-size="24" font-weight="900" fill="#142b28">WOW</text></svg>`,
  },
];

function svgToDataUrl(svg: string) {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function createBuiltinStickers(): StickerAsset[] {
  return BUILTIN_STICKER_SVGS.map((entry, index) => {
    const blob = new Blob([entry.svg], { type: 'image/svg+xml' });
    return {
      id: entry.id,
      name: entry.name,
      mime: 'image/svg+xml',
      width: 128,
      height: 128,
      isAnimated: false,
      blob,
      blobUrl: svgToDataUrl(entry.svg),
      thumbnailUrl: svgToDataUrl(entry.svg),
      createdAt: 1000 - index,
    };
  });
}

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
        const userIds = new Set(stickers.map((sticker) => sticker.id));
        const builtins = createBuiltinStickers().filter((sticker) => !userIds.has(sticker.id));
        set({ stickers: [...builtins, ...stickers], loaded: true });
      } catch {
        set({ stickers: createBuiltinStickers(), loaded: true });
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
