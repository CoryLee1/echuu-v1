import type { CameraPreset } from '../../domain/types';
import { useLibraryStore } from '../../store/useLibraryStore';
import { useTimelineStore } from '../../store/useTimelineStore';

export const ECHUU_ASSET_MIME = 'application/x-echuu-asset';
const ECHUU_KIND_MIME_PREFIX = 'application/x-echuu-asset-kind+';

export type AssetPayload =
  | { kind: 'character'; id: string }
  | { kind: 'motion'; id: string }
  | { kind: 'audio'; id: string }
  | { kind: 'camera-preset'; id: string };

export type AssetKind = AssetPayload['kind'];
export type DropTrackKind = 'avatar' | 'camera' | 'audio';

export function sniffAssetKind(types: ReadonlyArray<string>): AssetKind | null {
  for (const type of types) {
    if (type.startsWith(ECHUU_KIND_MIME_PREFIX)) {
      const kind = type.slice(ECHUU_KIND_MIME_PREFIX.length) as AssetKind;
      if (kind === 'character' || kind === 'motion' || kind === 'audio' || kind === 'camera-preset') {
        return kind;
      }
    }
  }
  return null;
}

export function sniffTrackKind(types: ReadonlyArray<string>): DropTrackKind | null {
  const kind = sniffAssetKind(types);
  if (!kind) return null;
  return targetTrackKindFor({ kind, id: '' } as AssetPayload);
}

export function isEchuuAssetDrag(types: ReadonlyArray<string>): boolean {
  return types.includes(ECHUU_ASSET_MIME)
    || types.some((type) => type.startsWith(ECHUU_KIND_MIME_PREFIX));
}

function parseDragPayloadJson(raw: string): { kind: string; id: string } | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as { kind?: string; id?: string };
    if (!parsed?.kind || !parsed?.id) return null;
    if (
      parsed.kind === 'character'
      || parsed.kind === 'motion'
      || parsed.kind === 'audio'
      || parsed.kind === 'camera-preset'
      || parsed.kind === 'blendshape'
    ) {
      return { kind: parsed.kind, id: parsed.id };
    }
    return null;
  } catch {
    return null;
  }
}

export function writeAssetPayload(
  dataTransfer: DataTransfer,
  payload: AssetPayload | { kind: 'blendshape'; id: string },
) {
  const json = JSON.stringify(payload);
  dataTransfer.setData(ECHUU_ASSET_MIME, json);
  dataTransfer.setData(`application/x-echuu-asset-kind+${payload.kind}`, '1');
  dataTransfer.setData('text/plain', json);
  dataTransfer.effectAllowed = 'copy';
}

export function readAssetPayload(dataTransfer: DataTransfer): AssetPayload | null {
  const parsed = readDragPayload(dataTransfer);
  if (!parsed || parsed.kind === 'blendshape') return null;
  return parsed as AssetPayload;
}

export function readDragPayload(dataTransfer: DataTransfer): { kind: string; id: string } | null {
  const primary = parseDragPayloadJson(dataTransfer.getData(ECHUU_ASSET_MIME));
  if (primary) return primary;
  return parseDragPayloadJson(dataTransfer.getData('text/plain'));
}

export function targetTrackKindFor(payload: AssetPayload): DropTrackKind | null {
  switch (payload.kind) {
    case 'character':
    case 'motion':
      return 'avatar';
    case 'camera-preset':
      return 'camera';
    case 'audio':
      return 'audio';
    default:
      return null;
  }
}

const cameraPresetIds: Record<string, CameraPreset> = {
  front: 'front',
  back: 'back',
  left: 'left',
  right: 'right',
  top: 'top',
  bottom: 'bottom',
  orbit: 'orbit',
  free: 'free',
  dollycurve: 'dollycurve',
};

export function addClipForPayload(
  payload: AssetPayload,
  trackId: string,
  trackKind: DropTrackKind,
  startFrame: number,
  trackCharacterId?: string,
): string | null {
  const store = useTimelineStore.getState();
  const library = useLibraryStore.getState();

  if (trackKind === 'avatar' && payload.kind === 'motion') {
    const motion = library.animations.find((item) => item.id === payload.id);
    return store.addClip({
      trackKind: 'avatar',
      trackId,
      label: motion?.name.replace(/\.[^.]+$/, '') ?? 'Motion',
      startFrame,
      durationFrames: 72,
      enabled: true,
      sourceAnimationId: payload.id,
      sourceCharacterId: trackCharacterId,
      speed: 1,
      blendIn: 6,
      blendOut: 6,
    });
  }

  if (trackKind === 'audio' && payload.kind === 'audio') {
    const audio = library.audios.find((item) => item.id === payload.id);
    const fps = store.fps;
    const durationFrames = audio?.durationSeconds
      ? Math.max(1, Math.round(audio.durationSeconds * fps))
      : 90;
    return store.addClip({
      trackKind: 'audio',
      trackId,
      label: audio?.name.replace(/\.[^.]+$/, '') ?? 'Audio',
      startFrame,
      durationFrames,
      enabled: true,
      sourceAudioId: payload.id,
      volume: 1,
      speed: 1,
    });
  }

  if (trackKind === 'camera' && payload.kind === 'camera-preset') {
    const preset = cameraPresetIds[payload.id.replace(/^preset-/, '')] ?? 'front';
    return store.addClip({
      trackKind: 'camera',
      trackId,
      label: preset,
      startFrame,
      durationFrames: 60,
      enabled: true,
      cameraMode: preset === 'dollycurve' ? 'dollycurve' : 'preset',
      cameraPreset: preset,
      blendIn: 8,
      blendOut: 8,
    });
  }

  return null;
}

export function createTrackAndClipFromPayload(
  payload: AssetPayload,
  startFrame: number,
  insertIndex?: number,
): { trackId: string; clipId: string | null } | null {
  const store = useTimelineStore.getState();
  const library = useLibraryStore.getState();
  const kind = targetTrackKindFor(payload);
  if (!kind) return null;

  if (kind === 'avatar') {
    let characterId: string | undefined;
    if (payload.kind === 'character') {
      characterId = payload.id;
    } else {
      characterId = library.characters[0]?.id;
    }
    if (!characterId) return null;
    const character = library.characters.find((item) => item.id === characterId);
    const trackId = store.addAvatarTrack({
      characterId,
      label: character?.name?.replace(/\.[^.]+$/, '') ?? characterId,
      insertIndex,
    });
    if (payload.kind === 'character') {
      return { trackId, clipId: null };
    }
    const clipId = addClipForPayload(payload, trackId, 'avatar', startFrame, characterId);
    return { trackId, clipId };
  }

  if (kind === 'camera') {
    const trackId = store.addCameraTrack({ insertIndex });
    const clipId = addClipForPayload(payload, trackId, 'camera', startFrame);
    return { trackId, clipId };
  }

  if (kind === 'audio') {
    const trackId = store.addAudioTrack({ insertIndex });
    const clipId = addClipForPayload(payload, trackId, 'audio', startFrame);
    return { trackId, clipId };
  }

  return null;
}

/** Move a clip onto a newly inserted track (never merge into an existing row). */
export function moveClipToNewTrackAtIndex(clipId: string, insertIndex: number): string | null {
  const store = useTimelineStore.getState();
  const clip = store.clips.find((entry) => entry.id === clipId);
  if (!clip) return null;

  if (clip.trackKind === 'avatar') {
    const sourceTrack = store.tracks.find((entry) => entry.id === clip.trackId);
    const characterId =
      sourceTrack?.characterId
      ?? clip.sourceCharacterId
      ?? store.tracks.find((track) => track.kind === 'avatar')?.characterId;
    if (!characterId) return null;
    const trackId = store.addAvatarTrack({
      characterId,
      label: clip.label,
      insertIndex,
    });
    store.updateClip(clipId, { trackId });
    return trackId;
  }

  if (clip.trackKind === 'camera') {
    const trackId = store.addCameraTrack({ label: clip.label, insertIndex });
    store.updateClip(clipId, { trackId });
    return trackId;
  }

  if (clip.trackKind === 'audio') {
    const trackId = store.addAudioTrack({ label: clip.label, insertIndex });
    store.updateClip(clipId, { trackId });
    return trackId;
  }

  return null;
}
