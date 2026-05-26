import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SOCIAL_CAPTURE_PRESET_ID,
  getSocialCapturePresetById,
  SOCIAL_CAPTURE_PRESETS,
} from './socialCapturePresets';

describe('socialCapturePresets', () => {
  it('covers common social screenshot ratios', () => {
    const ratios = new Set(SOCIAL_CAPTURE_PRESETS.map((preset) => preset.ratioLabel));
    expect(ratios.has('9:16')).toBe(true);
    expect(ratios.has('3:4')).toBe(true);
    expect(ratios.has('4:5')).toBe(true);
    expect(ratios.has('1:1')).toBe(true);
    expect(ratios.has('16:9')).toBe(true);
  });

  it('has unique ids and valid dimensions', () => {
    const ids = new Set<string>();
    for (const preset of SOCIAL_CAPTURE_PRESETS) {
      expect(ids.has(preset.id)).toBe(false);
      ids.add(preset.id);
      expect(preset.width).toBeGreaterThan(0);
      expect(preset.height).toBeGreaterThan(0);
      expect(preset.label).toBeTruthy();
    }
  });

  it('falls back to the default preset for an unknown id', () => {
    expect(getSocialCapturePresetById('missing').id).toBe(DEFAULT_SOCIAL_CAPTURE_PRESET_ID);
  });
});
