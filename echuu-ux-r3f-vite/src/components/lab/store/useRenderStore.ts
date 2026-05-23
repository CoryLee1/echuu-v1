import { create } from 'zustand';
import type { RenderSettings } from '../domain/types';

export const defaultRenderSettings: RenderSettings = {
  envIntensity: 1,
  ambient: 0.55,
  key: 1.7,
  rim: 1.15,
  exposure: 1,
  modelX: 0,
  modelScale: 1,
  modelY: 0.62,
  modelZ: 0,
  modelRotX: 0,
  modelRotY: 0,
  modelRotZ: 0,
  showGrid: true,
  showStats: false,
  transparentBackground: false,
  viewAnchorY: -0.32,
  viewDistance: 3.05,
  avatarEffectMode: 'none',
  avatarEffectStrength: 0.65,
  avatarEffectGranularity: 18,
  avatarEffectColor: '#3d0bc4',
};

type RenderState = {
  settings: RenderSettings;
};

type RenderActions = {
  updateSetting: <K extends keyof RenderSettings>(key: K, value: RenderSettings[K]) => void;
  updateSettings: (patch: Partial<RenderSettings>) => void;
  reset: () => void;
};

export const useRenderStore = create<RenderState & RenderActions>((set) => ({
  settings: defaultRenderSettings,
  updateSetting: (key, value) => set((state) => ({ settings: { ...state.settings, [key]: value } })),
  updateSettings: (patch) => set((state) => ({ settings: { ...state.settings, ...patch } })),
  reset: () => set({ settings: defaultRenderSettings }),
}));
