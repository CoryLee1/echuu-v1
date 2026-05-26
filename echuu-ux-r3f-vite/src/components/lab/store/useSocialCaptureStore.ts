import { create } from 'zustand';
import { DEFAULT_SOCIAL_CAPTURE_PRESET_ID } from '../viewport/socialCapturePresets';

type SocialCaptureState = {
  presetId: string;
  setPresetId: (presetId: string) => void;
};

export const useSocialCaptureStore = create<SocialCaptureState>((set) => ({
  presetId: DEFAULT_SOCIAL_CAPTURE_PRESET_ID,
  setPresetId: (presetId) => set({ presetId }),
}));
