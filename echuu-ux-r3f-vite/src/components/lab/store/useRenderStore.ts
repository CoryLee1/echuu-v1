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
  postProcessingEnabled: true,
  ppAvatarFxEnabled: true,
  ppColorAdjustEnabled: true,
  ppCurveLutEnabled: true,
  ppImportedLutEnabled: true,
  ppHue: 0,
  ppSaturation: 0,
  ppBrightness: 0,
  ppContrast: 0,
  curveEnabled: false,
  curveMaster: 1,
  curveR: 1,
  curveG: 1,
  curveB: 1,
  curveA: 1,
  curvePointsMaster: [0, 0.25, 0.5, 0.75, 1],
  curvePointsR: [0, 0.25, 0.5, 0.75, 1],
  curvePointsG: [0, 0.25, 0.5, 0.75, 1],
  curvePointsB: [0, 0.25, 0.5, 0.75, 1],
  liftX: 0,
  liftY: 0,
  liftStrength: 0,
  gammaX: 0,
  gammaY: 0,
  gammaStrength: 0,
  gainX: 0,
  gainY: 0,
  gainStrength: 0,
  lutEnabled: false,
  lutTetrahedral: true,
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
