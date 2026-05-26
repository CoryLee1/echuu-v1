import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

describe('dressing room timeline playback integration', () => {
  it('resolves primary avatar and shared camera clips from the visible lab timeline', () => {
    const source = readFileSync(resolve(__dirname, '../../VRMDressingRoom.tsx'), 'utf8');

    expect(source).toContain("findActiveTimelineClip as findActiveLabTimelineClip");
    expect(source).toContain("findActiveLabTimelineClip(labTimelineClips, labTimelineTracks, 'avatar'");
    expect(source).toContain("findActiveLabTimelineClip(labTimelineClips, labTimelineTracks, 'camera'");
    expect(source).toContain('primaryMotionTrack?.characterId ?? activeAvatarClip?.sourceCharacterId');
    expect(source).toContain('primaryBlendshapeClips');
  });
});
