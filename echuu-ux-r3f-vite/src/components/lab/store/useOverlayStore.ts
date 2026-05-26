import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import {
  DEFAULT_TEXT_STYLE,
  type OverlayClip,
  type OverlayKind,
  makeOverlayId,
} from '../domain/overlay';

type OverlayState = {
  overlays: OverlayClip[];
};

type CreateOverlayInput = Partial<Omit<OverlayClip, 'id'>> & { kind: OverlayKind; trackId: string };

type OverlayActions = {
  addOverlay: (input: CreateOverlayInput) => string;
  updateOverlay: (id: string, patch: Partial<OverlayClip>) => void;
  removeOverlay: (id: string) => void;
  duplicateOverlay: (id: string) => string | null;
  setEnabled: (id: string, enabled: boolean) => void;
  moveToFrame: (id: string, startFrame: number) => void;
  reset: () => void;
};

const TEXT_DEFAULTS: Partial<OverlayClip> = {
  durationFrames: 90,
  enabled: true,
  x: 0.5,
  y: 0.5,
  scale: 1,
  rotation: 0,
  opacity: 1,
  text: DEFAULT_TEXT_STYLE,
};

const STICKER_DEFAULTS: Partial<OverlayClip> = {
  durationFrames: 60,
  enabled: true,
  x: 0.5,
  y: 0.5,
  scale: 1,
  rotation: 0,
  opacity: 1,
};

function resolveDefaults(kind: OverlayKind): Partial<OverlayClip> {
  if (kind === 'text') return TEXT_DEFAULTS;
  if (kind === 'sticker' || kind === 'image') return STICKER_DEFAULTS;
  return {};
}

export const useOverlayStore = create<OverlayState & OverlayActions>()(
  subscribeWithSelector((set, get) => ({
    overlays: [],

    addOverlay: (input) => {
      const id = makeOverlayId(input.kind);
      const defaults = resolveDefaults(input.kind);
      const next: OverlayClip = {
        startFrame: 1,
        durationFrames: 60,
        enabled: true,
        x: 0.5,
        y: 0.5,
        scale: 1,
        rotation: 0,
        opacity: 1,
        ...defaults,
        ...input,
        id,
      } as OverlayClip;
      set((state) => ({ overlays: [...state.overlays, next] }));
      return id;
    },

    updateOverlay: (id, patch) =>
      set((state) => ({
        overlays: state.overlays.map((entry) => (entry.id === id ? { ...entry, ...patch } : entry)),
      })),

    removeOverlay: (id) => set((state) => ({ overlays: state.overlays.filter((entry) => entry.id !== id) })),

    duplicateOverlay: (id) => {
      const source = get().overlays.find((entry) => entry.id === id);
      if (!source) return null;
      const nextId = makeOverlayId(source.kind);
      const copy: OverlayClip = {
        ...source,
        id: nextId,
        startFrame: source.startFrame + source.durationFrames,
      };
      set((state) => ({ overlays: [...state.overlays, copy] }));
      return nextId;
    },

    setEnabled: (id, enabled) =>
      set((state) => ({
        overlays: state.overlays.map((entry) => (entry.id === id ? { ...entry, enabled } : entry)),
      })),

    moveToFrame: (id, startFrame) =>
      set((state) => ({
        overlays: state.overlays.map((entry) =>
          entry.id === id ? { ...entry, startFrame: Math.max(1, Math.round(startFrame)) } : entry,
        ),
      })),

    reset: () => set({ overlays: [] }),
  })),
);
