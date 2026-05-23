import { describe, expect, it } from 'vitest';
import type { TimelineClip, TimelineTrack } from '../domain/types';
import {
  labClipToVrm,
  labTrackIdFromRow,
  labTrackRowId,
  vrmClipToLab,
  vrmClipsToLab,
} from './timelineBridgeSync';

const legacyTracks: TimelineTrack[] = [
  { id: 'avatar-cory', kind: 'avatar', label: 'Cory', characterId: 'cory', locked: false },
  { id: 'camera-main', kind: 'camera', label: 'Camera', locked: false },
];

describe('timelineBridgeSync', () => {
  it('keeps legacy rows mapped to default lab tracks', () => {
    const clip = labClipToVrm({
      id: 'camera-dolly-intro',
      trackKind: 'camera',
      trackId: 'camera-main',
      label: 'Dolly reveal',
      startFrame: 1,
      durationFrames: 120,
      enabled: true,
    });
    expect(clip.trackRowId).toBe('row-camera');
    expect(vrmClipToLab(clip, legacyTracks)?.trackId).toBe('camera-main');
  });

  it('round-trips extra camera tracks without collapsing to camera-main', () => {
    const extraTrackId = 'camera-left';
    const tracks: TimelineTrack[] = [
      ...legacyTracks,
      { id: extraTrackId, kind: 'camera', label: 'Left', locked: false },
    ];
    const labClip: TimelineClip = {
      id: 'camera-left-clip',
      trackKind: 'camera',
      trackId: extraTrackId,
      label: 'left',
      startFrame: 111,
      durationFrames: 60,
      enabled: true,
      cameraPreset: 'left',
    };

    const vrm = labClipToVrm(labClip);
    expect(vrm.trackRowId).toBe(labTrackRowId(extraTrackId));
    expect(labTrackIdFromRow(vrm.trackRowId, tracks)).toBe(extraTrackId);

    const roundTrip = vrmClipToLab(vrm, tracks);
    expect(roundTrip?.trackId).toBe(extraTrackId);
    expect(vrmClipsToLab([vrm], tracks)[0]?.trackId).toBe(extraTrackId);
  });
});
