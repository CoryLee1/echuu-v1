import { beforeEach, describe, expect, it } from 'vitest';
import { useFontStore } from './useFontStore';
import { BUILT_IN_FONTS, PREMIUM_FONTS } from '../../../data/fonts';

describe('useFontStore', () => {
  beforeEach(() => {
    useFontStore.setState({ entries: [], unlockedTiers: [], loaded: false });
  });

  it('registerBuiltIns deduplicates by id', () => {
    useFontStore.getState().registerBuiltIns(BUILT_IN_FONTS);
    const before = useFontStore.getState().entries.length;
    useFontStore.getState().registerBuiltIns(BUILT_IN_FONTS);
    expect(useFontStore.getState().entries.length).toBe(before);
  });

  it('built-in fonts are always unlocked', () => {
    useFontStore.getState().registerBuiltIns(BUILT_IN_FONTS);
    for (const font of BUILT_IN_FONTS) {
      expect(useFontStore.getState().isUnlocked(font.id)).toBe(true);
    }
  });

  it('premium fonts require matching tier', () => {
    useFontStore.getState().registerBuiltIns(PREMIUM_FONTS);
    const studioFont = PREMIUM_FONTS.find((font) => font.tier === 'studio');
    if (!studioFont) throw new Error('expected studio-tier font');
    expect(useFontStore.getState().isUnlocked(studioFont.id)).toBe(false);
    useFontStore.getState().setUnlockedTiers(['spark']);
    expect(useFontStore.getState().isUnlocked(studioFont.id)).toBe(false);
    useFontStore.getState().setUnlockedTiers(['studio']);
    expect(useFontStore.getState().isUnlocked(studioFont.id)).toBe(true);
  });

  it('lifetime tier unlocks all', () => {
    useFontStore.getState().registerBuiltIns(PREMIUM_FONTS);
    useFontStore.getState().setUnlockedTiers(['lifetime']);
    for (const font of PREMIUM_FONTS) {
      expect(useFontStore.getState().isUnlocked(font.id)).toBe(true);
    }
  });

  it('getFamily resolves entry family', () => {
    useFontStore.getState().registerBuiltIns(BUILT_IN_FONTS);
    expect(useFontStore.getState().getFamily('builtin-inter')).toBe('Inter');
    expect(useFontStore.getState().getFamily('does-not-exist')).toBeUndefined();
  });
});
