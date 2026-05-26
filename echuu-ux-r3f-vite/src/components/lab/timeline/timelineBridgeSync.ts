import type { TimelineClip as LabClip, TimelineTrack as LabTrack, TimelineTrackKind } from '../domain/types';

/** VRM dressing-room clip shape (includes blendshape). */
export type VrmTimelineClip = {
  id: string;
  track: 'avatar' | 'camera' | 'audio' | 'blendshape';
  trackRowId?: string;
  label: string;
  startFrame: number;
  durationFrames: number;
  enabled: boolean;
  sourceCharacterId?: string;
  sourceAnimationId?: string;
  sourceAudioId?: string;
  sourceBlendshape?: string;
  blendValue?: number;
  bezierInX?: number;
  bezierInY?: number;
  bezierOutX?: number;
  bezierOutY?: number;
  cameraPreset?: LabClip['cameraPreset'];
  cameraMode?: LabClip['cameraMode'];
  sourceCameraAssetId?: LabClip['sourceCameraAssetId'];
  cameraActionJson?: LabClip['cameraActionJson'];
  offsetFrame?: number;
  speed?: number;
  blendIn?: number;
  blendOut?: number;
  volume?: number;
};

/** Stable row id for each lab track — prevents multi-track collapse to camera-main. */
export const LAB_TRACK_ROW_PREFIX = 'lab-track:';

const LEGACY_ROW_BY_LAB_TRACK: Record<string, string> = {
  'avatar-cory': 'row-avatar',
  'camera-main': 'row-camera',
  'audio-main': 'row-audio',
};

const LEGACY_LAB_TRACK_BY_ROW: Record<string, string> = {
  'row-avatar': 'avatar-cory',
  'row-camera': 'camera-main',
  'row-audio': 'audio-main',
};

export function labTrackRowId(trackId: string): string {
  return `${LAB_TRACK_ROW_PREFIX}${trackId}`;
}

export function labTrackIdFromRow(trackRowId: string | undefined, tracks: LabTrack[]): string | null {
  if (!trackRowId) return null;
  if (trackRowId.startsWith(LAB_TRACK_ROW_PREFIX)) {
    const trackId = trackRowId.slice(LAB_TRACK_ROW_PREFIX.length);
    return tracks.some((track) => track.id === trackId) ? trackId : null;
  }
  if (LEGACY_LAB_TRACK_BY_ROW[trackRowId]) {
    return LEGACY_LAB_TRACK_BY_ROW[trackRowId];
  }
  return null;
}

export const DEFAULT_LAB_CLIPS: LabClip[] = [
  {
    id: 'avatar-running-intro',
    trackKind: 'avatar',
    trackId: 'avatar-cory',
    label: 'Running cycle',
    sourceCharacterId: 'cory',
    sourceAnimationId: 'running',
    startFrame: 1,
    durationFrames: 90,
    offsetFrame: 0,
    speed: 1,
    blendIn: 6,
    blendOut: 6,
    enabled: true,
  },
  {
    id: 'camera-dolly-intro',
    trackKind: 'camera',
    trackId: 'camera-main',
    label: 'Dolly reveal',
    cameraMode: 'dollycurve',
    cameraPreset: 'dollycurve',
    startFrame: 1,
    durationFrames: 120,
    blendIn: 8,
    blendOut: 8,
    enabled: true,
  },
];

function trackIdForVrmClip(clip: VrmTimelineClip, tracks: LabTrack[]): string {
  const mapped = labTrackIdFromRow(clip.trackRowId, tracks);
  if (mapped) return mapped;
  return tracks.find((track) => track.kind === clip.track)?.id ?? `${clip.track}-main`;
}

function isLabTrackKind(track: VrmTimelineClip['track']): track is VrmTimelineClip['track'] {
  return track === 'avatar' || track === 'camera' || track === 'audio' || track === 'blendshape';
}

export function vrmClipToLab(clip: VrmTimelineClip, tracks: LabTrack[]): LabClip | null {
  if (!isLabTrackKind(clip.track)) return null;
  return {
    id: clip.id,
    trackKind: clip.track,
    trackId: trackIdForVrmClip(clip, tracks),
    label: clip.label,
    startFrame: clip.startFrame,
    durationFrames: clip.durationFrames,
    enabled: clip.enabled,
    sourceCharacterId: clip.sourceCharacterId,
    sourceAnimationId: clip.sourceAnimationId,
    sourceAudioId: clip.sourceAudioId,
    sourceBlendshape: clip.sourceBlendshape,
    blendValue: clip.blendValue,
    cameraPreset: clip.cameraPreset,
    cameraMode: clip.cameraMode,
    sourceCameraAssetId: clip.sourceCameraAssetId,
    cameraActionJson: clip.cameraActionJson,
    offsetFrame: clip.offsetFrame,
    speed: clip.speed,
    blendIn: clip.blendIn,
    blendOut: clip.blendOut,
    volume: clip.volume,
  };
}

export function labClipToVrm(clip: LabClip): VrmTimelineClip {
  return {
    id: clip.id,
    track: clip.trackKind === 'overlay' ? 'camera' : clip.trackKind,
    trackRowId: LEGACY_ROW_BY_LAB_TRACK[clip.trackId] ?? labTrackRowId(clip.trackId),
    label: clip.label,
    startFrame: clip.startFrame,
    durationFrames: clip.durationFrames,
    enabled: clip.enabled,
    sourceCharacterId: clip.sourceCharacterId,
    sourceAnimationId: clip.sourceAnimationId,
    sourceAudioId: clip.sourceAudioId,
    sourceBlendshape: clip.sourceBlendshape,
    blendValue: clip.blendValue,
    cameraPreset: clip.cameraPreset,
    cameraMode: clip.cameraMode,
    sourceCameraAssetId: clip.sourceCameraAssetId,
    cameraActionJson: clip.cameraActionJson,
    offsetFrame: clip.offsetFrame,
    speed: clip.speed,
    blendIn: clip.blendIn,
    blendOut: clip.blendOut,
    volume: clip.volume,
  };
}

export function vrmClipsToLab(clips: VrmTimelineClip[], tracks: LabTrack[]): LabClip[] {
  return clips
    .map((clip) => vrmClipToLab(clip, tracks))
    .filter((clip): clip is LabClip => clip != null);
}

export function mergeVrmClipsFromLab(labClips: LabClip[], existing: VrmTimelineClip[]): VrmTimelineClip[] {
  const next = labClips.map(labClipToVrm);
  const nextIds = new Set(next.map((clip) => clip.id));
  const preserved = existing.filter((clip) => clip.track === 'blendshape' && !nextIds.has(clip.id));
  return [...next, ...preserved];
}

function clipSignature(clips: LabClip[]) {
  return clips
    .map((clip) => [
      clip.id,
      clip.trackId,
      clip.trackKind,
      clip.startFrame,
      clip.durationFrames,
      clip.enabled,
      clip.cameraPreset ?? '',
      clip.cameraMode ?? '',
      clip.sourceCameraAssetId ?? '',
      JSON.stringify(clip.cameraActionJson ?? null),
      clip.sourceAnimationId ?? '',
      clip.sourceBlendshape ?? '',
      clip.blendValue ?? '',
    ].join(':'))
    .join('|');
}

export function labClipsEqual(a: LabClip[], b: LabClip[]) {
  return clipSignature(a) === clipSignature(b);
}
