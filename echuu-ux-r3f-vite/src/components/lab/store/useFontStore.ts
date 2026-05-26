import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import { idbAll, idbDelete, idbSet } from './idb';

export type FontSource = 'builtin' | 'premium' | 'user';
export type FontTier = 'spark' | 'creator' | 'studio' | 'lifetime';
export type FontCategory = 'sans' | 'serif' | 'handwriting' | 'display' | 'mono' | 'pixel';
export type FontLanguage = 'zh' | 'en' | 'ja' | 'ko' | 'symbol' | 'all';

export type FontEntry = {
  id: string;
  family: string;
  displayName: string;
  source: FontSource;
  tier?: FontTier;
  category: FontCategory;
  languages: FontLanguage[];
  file?: string;
  fileBlob?: Blob;
  loaded: boolean;
  preview?: string;
};

type FontState = {
  entries: FontEntry[];
  unlockedTiers: FontTier[];
  loaded: boolean;
};

type FontActions = {
  registerBuiltIns: (entries: Omit<FontEntry, 'loaded'>[]) => void;
  loadFromIdb: () => Promise<void>;
  loadFont: (id: string) => Promise<void>;
  uploadFont: (file: File, displayName?: string) => Promise<string | null>;
  removeFont: (id: string) => Promise<void>;
  setUnlockedTiers: (tiers: FontTier[]) => void;
  isUnlocked: (id: string) => boolean;
  getFamily: (id: string) => string | undefined;
};

const TIER_ORDER: FontTier[] = ['spark', 'creator', 'studio', 'lifetime'];

function tierUnlocks(tier: FontTier | undefined, unlocked: FontTier[]): boolean {
  if (!tier) return true;
  if (unlocked.includes('lifetime')) return true;
  const required = TIER_ORDER.indexOf(tier);
  return unlocked.some((entry) => TIER_ORDER.indexOf(entry) >= required);
}

async function loadFontFace(entry: FontEntry): Promise<boolean> {
  if (typeof FontFace === 'undefined') return false;
  if (entry.loaded) return true;
  const source = entry.fileBlob ? URL.createObjectURL(entry.fileBlob) : entry.file;
  if (!source) return false;
  try {
    const face = new FontFace(entry.family, `url(${source})`);
    await face.load();
    (document as any).fonts?.add(face);
    return true;
  } catch {
    return false;
  }
}

export const useFontStore = create<FontState & FontActions>()(
  subscribeWithSelector((set, get) => ({
    entries: [],
    unlockedTiers: [],
    loaded: false,

    registerBuiltIns: (entries) =>
      set((state) => {
        const existingIds = new Set(state.entries.map((entry) => entry.id));
        const next = [...state.entries];
        for (const entry of entries) {
          if (existingIds.has(entry.id)) continue;
          next.push({ ...entry, loaded: false });
        }
        return { entries: next };
      }),

    loadFromIdb: async () => {
      try {
        const stored = await idbAll<FontEntry>('fonts');
        const userEntries = stored
          .map(({ value }) => value)
          .filter((entry): entry is FontEntry => !!entry && entry.source === 'user');
        set((state) => ({
          entries: [...state.entries.filter((entry) => entry.source !== 'user'), ...userEntries],
          loaded: true,
        }));
      } catch {
        set({ loaded: true });
      }
    },

    loadFont: async (id) => {
      const entry = get().entries.find((font) => font.id === id);
      if (!entry || entry.loaded) return;
      const ok = await loadFontFace(entry);
      if (ok) {
        set((state) => ({
          entries: state.entries.map((font) => (font.id === id ? { ...font, loaded: true } : font)),
        }));
      }
    },

    uploadFont: async (file, displayName) => {
      const id = `user-${file.name}-${file.size}-${file.lastModified}`;
      const buffer = await file.arrayBuffer();
      const blob = new Blob([buffer], { type: file.type || 'font/ttf' });
      const family = displayName ?? file.name.replace(/\.[^.]+$/, '');
      const entry: FontEntry = {
        id,
        family,
        displayName: family,
        source: 'user',
        category: 'sans',
        languages: ['all'],
        fileBlob: blob,
        loaded: false,
      };
      try {
        await idbSet('fonts', id, entry);
      } catch {
        // best-effort
      }
      set((state) => ({ entries: [...state.entries, entry] }));
      await get().loadFont(id);
      return id;
    },

    removeFont: async (id) => {
      try {
        await idbDelete('fonts', id);
      } catch {
        // best-effort
      }
      set((state) => ({ entries: state.entries.filter((font) => font.id !== id) }));
    },

    setUnlockedTiers: (tiers) => set({ unlockedTiers: tiers }),

    isUnlocked: (id) => {
      const entry = get().entries.find((font) => font.id === id);
      if (!entry) return false;
      if (entry.source === 'builtin' || entry.source === 'user') return true;
      return tierUnlocks(entry.tier, get().unlockedTiers);
    },

    getFamily: (id) => get().entries.find((font) => font.id === id)?.family,
  })),
);
