import { DEFAULT_TEXT_STYLE, type OverlayTextStyle } from '../../domain/overlay';
import type { CameraPreset } from '../../domain/types';
import { useLibraryStore } from '../../store/useLibraryStore';
import { useOverlayStore } from '../../store/useOverlayStore';
import { useSceneLayerStore } from '../../store/useSceneLayerStore';
import { useSelectionStore } from '../../store/useSelectionStore';
import { useStickerStore } from '../../store/useStickerStore';
import { useTimelineStore } from '../../store/useTimelineStore';
import { DEFAULT_LAYER_TRANSFORM } from '../../domain/sceneLayer';
import { getDefaultActorPositionX } from '../../viewport/avatarNormalization';

export const ECHUU_ASSET_MIME = 'application/x-echuu-asset';
const ECHUU_KIND_MIME_PREFIX = 'application/x-echuu-asset-kind+';

export type AssetPayload =
  | { kind: 'character'; id: string }
  | { kind: 'motion'; id: string }
  | { kind: 'audio'; id: string }
  | { kind: 'camera-preset'; id: string }
  | { kind: 'camera-asset'; id: string }
  | { kind: 'hdr'; id: string }
  | { kind: 'scene'; id: string }
  | { kind: 'blendshape'; id: string }
  | { kind: 'text-preset'; id: string; label?: string; text?: Partial<OverlayTextStyle> }
  | { kind: 'sticker'; id: string };

export type AssetKind = AssetPayload['kind'];
export type DropTrackKind = 'avatar' | 'camera' | 'audio' | 'blendshape' | 'overlay';

export function sniffAssetKind(types: ReadonlyArray<string>): AssetKind | null {
  for (const type of types) {
    if (type.startsWith(ECHUU_KIND_MIME_PREFIX)) {
      const kind = type.slice(ECHUU_KIND_MIME_PREFIX.length) as AssetKind;
      if (
        kind === 'character'
        || kind === 'motion'
        || kind === 'audio'
        || kind === 'camera-preset'
        || kind === 'camera-asset'
        || kind === 'hdr'
        || kind === 'scene'
        || kind === 'blendshape'
        || kind === 'text-preset'
        || kind === 'sticker'
      ) {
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

function parseDragPayloadJson(raw: string): AssetPayload | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<AssetPayload> & { kind?: string; id?: string };
    if (!parsed?.kind || !parsed?.id) return null;
    if (
      parsed.kind === 'character'
      || parsed.kind === 'motion'
      || parsed.kind === 'audio'
      || parsed.kind === 'camera-preset'
      || parsed.kind === 'camera-asset'
      || parsed.kind === 'hdr'
      || parsed.kind === 'scene'
      || parsed.kind === 'blendshape'
      || parsed.kind === 'text-preset'
      || parsed.kind === 'sticker'
    ) {
      return parsed as AssetPayload;
    }
    return null;
  } catch {
    return null;
  }
}

export function writeAssetPayload(
  dataTransfer: DataTransfer,
  payload: AssetPayload,
) {
  const json = JSON.stringify(payload);
  dataTransfer.setData(ECHUU_ASSET_MIME, json);
  dataTransfer.setData(`application/x-echuu-asset-kind+${payload.kind}`, '1');
  dataTransfer.setData('text/plain', json);
  dataTransfer.effectAllowed = 'copy';
}

export function readAssetPayload(dataTransfer: DataTransfer): AssetPayload | null {
  const parsed = readDragPayload(dataTransfer);
  if (!parsed) return null;
  return parsed as AssetPayload;
}

export function readDragPayload(dataTransfer: DataTransfer): AssetPayload | null {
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
    case 'camera-asset':
      return 'camera';
    case 'audio':
      return 'audio';
    case 'blendshape':
      return 'blendshape';
    case 'text-preset':
    case 'sticker':
      return 'overlay';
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

  if (trackKind === 'camera' && payload.kind === 'camera-asset') {
    const asset = library.cameras.find((item) => item.id === payload.id);
    if (!asset) return null;
    return store.addClip({
      trackKind: 'camera',
      trackId,
      label: asset.name,
      startFrame,
      durationFrames: asset.durationFrames,
      enabled: true,
      sourceCameraAssetId: asset.id,
      cameraMode: asset.cameraMode,
      cameraPreset: asset.cameraPreset,
      cameraActionJson: asset.actionJson == null ? undefined : structuredClone(asset.actionJson),
      blendIn: 8,
      blendOut: 8,
    });
  }

  if (trackKind === 'blendshape' && payload.kind === 'blendshape') {
    return store.addClip({
      trackKind: 'blendshape',
      trackId,
      label: payload.id,
      startFrame,
      durationFrames: 30,
      enabled: true,
      sourceBlendshape: payload.id,
      sourceCharacterId: trackCharacterId,
      blendValue: 1,
      blendIn: 4,
      blendOut: 4,
    });
  }

  if (trackKind === 'overlay' && payload.kind === 'text-preset') {
    const text = {
      ...DEFAULT_TEXT_STYLE,
      ...payload.text,
    };
    const overlayId = useOverlayStore.getState().addOverlay({
      kind: 'text',
      trackId,
      startFrame,
      durationFrames: 90,
      text,
    });
    const clipId = store.addClip({
      trackKind: 'overlay',
      trackId,
      label: payload.label ?? text.content ?? 'Text',
      startFrame,
      durationFrames: 90,
      enabled: true,
      sourceOverlayId: overlayId,
    });
    useSelectionStore.getState().selectOverlay(overlayId);
    return clipId;
  }

  if (trackKind === 'overlay' && payload.kind === 'sticker') {
    const sticker = useStickerStore.getState().stickers.find((item) => item.id === payload.id);
    const overlayId = useOverlayStore.getState().addOverlay({
      kind: 'sticker',
      trackId,
      startFrame,
      durationFrames: 60,
      sticker: { presetId: payload.id, src: sticker?.blobUrl },
    });
    const clipId = store.addClip({
      trackKind: 'overlay',
      trackId,
      label: sticker?.name.replace(/\.[^.]+$/, '') ?? 'Sticker',
      startFrame,
      durationFrames: 60,
      enabled: true,
      sourceOverlayId: overlayId,
    });
    useSelectionStore.getState().selectOverlay(overlayId);
    return clipId;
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

  if (kind === 'avatar' && payload.kind === 'motion') {
    const selection = useSelectionStore.getState().selection;
    const selectedTrackId = selection.kind === 'actor' || selection.kind === 'track'
      ? selection.trackId
      : selection.kind === 'clip'
        ? store.clips.find((clip) => clip.id === selection.clipId)?.trackId
        : undefined;
    const selectedTrack = store.tracks.find((track) => track.id === selectedTrackId);
    const targetTrack = selectedTrack?.kind === 'avatar'
      ? selectedTrack
      : selectedTrack?.actorId
        ? store.tracks.find((track) => track.actorId === selectedTrack.actorId && track.actorRole === 'motion')
        : store.tracks.find((track) => track.kind === 'avatar' && track.actorRole === 'motion')
          ?? store.tracks.find((track) => track.kind === 'avatar');
    if (!targetTrack?.characterId) return null;
    const clipId = addClipForPayload(payload, targetTrack.id, 'avatar', startFrame, targetTrack.characterId);
    return { trackId: targetTrack.id, clipId };
  }

  if (kind === 'avatar' && payload.kind === 'character') {
    const characterId = payload.id;
    if (!characterId) return null;
    const character = library.characters.find((item) => item.id === characterId);
    const actor = store.addActor({
      modelId: characterId,
      name: character?.name?.replace(/\.[^.]+$/, '') ?? characterId,
      insertIndex,
    });
    const existingAvatarCount = useSceneLayerStore.getState().layers.filter((layer) => layer.kind === 'avatar').length;
    useSceneLayerStore.getState().addLayer({
      id: `layer-${actor.actorId}`,
      kind: 'avatar',
      name: character?.name?.replace(/\.[^.]+$/, '') ?? characterId,
      visible: true,
      locked: false,
      opacity: 1,
      blendMode: 'normal',
      trackId: actor.motionTrackId,
      characterId,
      transform: {
        ...DEFAULT_LAYER_TRANSFORM,
        positionX: getDefaultActorPositionX(existingAvatarCount),
      },
      insertIndex: 0,
    });
    const defaultMotion = library.animations.find((item) => item.id === 'running') ?? library.animations[0];
    const clipId = defaultMotion
      ? addClipForPayload({ kind: 'motion', id: defaultMotion.id }, actor.motionTrackId, 'avatar', startFrame, characterId)
      : null;
    return { trackId: actor.motionTrackId, clipId };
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

  if (kind === 'blendshape') {
    const selection = useSelectionStore.getState().selection;
    const selectedTrackId = selection.kind === 'actor' || selection.kind === 'track'
      ? selection.trackId
      : selection.kind === 'clip'
        ? store.clips.find((clip) => clip.id === selection.clipId)?.trackId
        : undefined;
    const selectedActorId = store.tracks.find((track) => track.id === selectedTrackId)?.actorId;
    const actor = store.actors.find((entry) => entry.id === selectedActorId) ?? store.actors[0];
    const characterId = actor?.modelId ?? library.characters[0]?.id;
    if (!characterId) return null;
    const trackId = actor
      ? (store.tracks.find((track) => track.actorId === actor.id && track.actorRole === 'blendshape')?.id
        ?? store.addBlendshapeTrack({ characterId, label: 'Blendshape', insertIndex }))
      : store.addActor({ modelId: characterId, name: characterId, insertIndex }).blendshapeTrackId;
    const clipId = addClipForPayload(payload, trackId, 'blendshape', startFrame, characterId);
    return { trackId, clipId };
  }

  if (kind === 'overlay') {
    const trackId = store.addOverlayTrack({
      label: payload.kind === 'text-preset' ? (payload.label ?? 'text') : 'sticker',
      insertIndex,
    });
    const clipId = addClipForPayload(payload, trackId, 'overlay', startFrame);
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

  if (clip.trackKind === 'blendshape') {
    const sourceTrack = store.tracks.find((entry) => entry.id === clip.trackId);
    const characterId =
      sourceTrack?.characterId
      ?? clip.sourceCharacterId
      ?? store.tracks.find((track) => track.kind === 'avatar')?.characterId;
    const trackId = store.addBlendshapeTrack({ characterId, label: clip.label, insertIndex });
    store.updateClip(clipId, { trackId });
    return trackId;
  }

  if (clip.trackKind === 'overlay') {
    const trackId = store.addOverlayTrack({ label: clip.label, insertIndex });
    store.updateClip(clipId, { trackId });
    if (clip.sourceOverlayId) {
      useOverlayStore.getState().updateOverlay(clip.sourceOverlayId, { trackId });
    }
    return trackId;
  }

  return null;
}
