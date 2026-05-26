import { describe, expect, it } from 'vitest';
import {
  EXPORT_PRESETS,
  exceedsDurationLimit,
  formatAspectRatio,
  getPresetById,
  getPresetsByCategory,
  getPresetsByPlatform,
} from './exportPresets';

describe('exportPresets', () => {
  it('every preset has valid dimensions and bitrate', () => {
    for (const preset of EXPORT_PRESETS) {
      expect(preset.width).toBeGreaterThan(0);
      expect(preset.height).toBeGreaterThan(0);
      expect(preset.maxBitrate).toBeGreaterThan(0);
      expect([30, 60]).toContain(preset.fps);
    }
  });

  it('covers all major platforms', () => {
    const platforms = new Set(EXPORT_PRESETS.map((p) => p.platform).filter(Boolean));
    expect(platforms.has('douyin')).toBe(true);
    expect(platforms.has('xiaohongshu')).toBe(true);
    expect(platforms.has('bilibili')).toBe(true);
    expect(platforms.has('twitter')).toBe(true);
    expect(platforms.has('youtube')).toBe(true);
    expect(platforms.has('wechat')).toBe(true);
    expect(platforms.has('instagram')).toBe(true);
  });

  it('getPresetById returns the matching preset', () => {
    const preset = getPresetById('douyin-vertical-1080');
    expect(preset?.platform).toBe('douyin');
  });

  it('getPresetsByCategory filters correctly', () => {
    expect(getPresetsByCategory('social').length).toBeGreaterThan(5);
    expect(getPresetsByCategory('streaming').length).toBeGreaterThan(0);
    expect(getPresetsByCategory('custom').length).toBe(1);
  });

  it('getPresetsByPlatform returns all variants', () => {
    const yt = getPresetsByPlatform('youtube');
    expect(yt.length).toBeGreaterThanOrEqual(3);
  });

  it('formatAspectRatio computes simplified ratio', () => {
    expect(formatAspectRatio({ width: 1920, height: 1080 } as any)).toBe('16:9');
    expect(formatAspectRatio({ width: 1080, height: 1920 } as any)).toBe('9:16');
    expect(formatAspectRatio({ width: 1080, height: 1080 } as any)).toBe('1:1');
    expect(formatAspectRatio({ width: 1080, height: 1440 } as any)).toBe('3:4');
    expect(formatAspectRatio({ width: 1080, height: 1350 } as any)).toBe('4:5');
  });

  it('exceedsDurationLimit honors per-platform max', () => {
    const douyin = getPresetById('douyin-vertical-1080');
    expect(douyin).toBeTruthy();
    if (!douyin) return;
    expect(exceedsDurationLimit(douyin, 30)).toBe(false);
    expect(exceedsDurationLimit(douyin, 61)).toBe(true);
  });

  it('streaming presets have no duration cap', () => {
    const yt = getPresetById('youtube-1080p');
    expect(yt?.maxDurationSeconds).toBeUndefined();
    expect(exceedsDurationLimit(yt!, 99999)).toBe(false);
  });
});
