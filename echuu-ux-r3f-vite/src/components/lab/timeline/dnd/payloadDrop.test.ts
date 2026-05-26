import { beforeEach, describe, expect, it } from 'vitest';
import { addClipForPayload, createTrackAndClipFromPayload, targetTrackKindFor } from './payloadDrop';
import { useOverlayStore } from '../../store/useOverlayStore';
import { useSceneLayerStore } from '../../store/useSceneLayerStore';
import { useSelectionStore } from '../../store/useSelectionStore';
import { useStickerStore } from '../../store/useStickerStore';
import { useTimelineStore } from '../../store/useTimelineStore';
import { useLibraryStore } from '../../store/useLibraryStore';

describe('payloadDrop overlay payloads', () => {
  beforeEach(() => {
    useTimelineStore.getState().reset();
    useLibraryStore.getState().reset();
    useSceneLayerStore.getState().reset();
    useOverlayStore.getState().reset();
    useSelectionStore.getState().clear();
    useStickerStore.setState({ stickers: [], loaded: true });
  });

  it('creates an editable overlay clip from a text preset payload', () => {
    expect(targetTrackKindFor({ kind: 'text-preset', id: 'caption' })).toBe('overlay');

    const result = createTrackAndClipFromPayload(
      {
        kind: 'text-preset',
        id: 'caption',
        label: '字幕条',
        text: { content: 'Hello', fontSize: 64 },
      },
      18,
    );

    expect(result?.clipId).toBeTruthy();

    const clip = useTimelineStore.getState().clips.find((entry) => entry.id === result?.clipId);
    expect(clip).toMatchObject({
      trackKind: 'overlay',
      label: '字幕条',
      startFrame: 18,
      durationFrames: 90,
    });
    expect(clip?.sourceOverlayId).toBeTruthy();

    const overlay = useOverlayStore.getState().overlays.find((entry) => entry.id === clip?.sourceOverlayId);
    expect(overlay).toMatchObject({
      kind: 'text',
      trackId: result?.trackId,
      startFrame: 18,
      durationFrames: 90,
    });
    expect(overlay?.text?.content).toBe('Hello');
    expect(overlay?.text?.fontSize).toBe(64);
    expect(useSelectionStore.getState().selection).toEqual({ kind: 'overlay', overlayId: overlay?.id });
  });

  it('creates an editable overlay clip from a sticker payload on an existing overlay track', () => {
    const blob = new Blob(['sticker'], { type: 'image/png' });
    useStickerStore.setState({
      stickers: [{
        id: 'sticker-1',
        name: 'Spark',
        mime: 'image/png',
        width: 64,
        height: 64,
        isAnimated: false,
        blob,
        blobUrl: 'blob:spark',
        createdAt: 1,
      }],
      loaded: true,
    });
    const trackId = useTimelineStore.getState().addOverlayTrack({ label: 'overlay' });

    const clipId = addClipForPayload({ kind: 'sticker', id: 'sticker-1' }, trackId, 'overlay', 24);

    const clip = useTimelineStore.getState().clips.find((entry) => entry.id === clipId);
    expect(clip).toMatchObject({
      trackKind: 'overlay',
      trackId,
      label: 'Spark',
      startFrame: 24,
      durationFrames: 60,
    });

    const overlay = useOverlayStore.getState().overlays.find((entry) => entry.id === clip?.sourceOverlayId);
    expect(overlay).toMatchObject({
      kind: 'sticker',
      trackId,
      startFrame: 24,
      durationFrames: 60,
      sticker: { presetId: 'sticker-1', src: 'blob:spark' },
    });
    expect(useSelectionStore.getState().selection).toEqual({ kind: 'overlay', overlayId: overlay?.id });
  });

  it('creates an actor group and scene layer from a character payload', () => {
    const result = createTrackAndClipFromPayload({ kind: 'character', id: 'sample' }, 1);

    expect(result?.clipId).toBeTruthy();
    const actor = useTimelineStore.getState().actors.find((entry) => entry.modelId === 'sample');
    expect(actor).toBeTruthy();
    expect(useTimelineStore.getState().tracks.filter((track) => track.actorId === actor?.id).map((track) => track.actorRole)).toEqual([
      'motion',
      'blendshape',
    ]);
    expect(useSceneLayerStore.getState().layers.some((layer) => (
      layer.characterId === 'sample' && layer.trackId === result?.trackId
    ))).toBe(true);
    expect(useTimelineStore.getState().clips.find((clip) => clip.id === result?.clipId)).toMatchObject({
      trackKind: 'avatar',
      trackId: result?.trackId,
      sourceCharacterId: 'sample',
      sourceAnimationId: 'running',
    });
  });

  it('spaces additional character layers so they do not start overlapped', () => {
    createTrackAndClipFromPayload({ kind: 'character', id: 'sample' }, 1);
    createTrackAndClipFromPayload({ kind: 'character', id: 'avatar-sample-b' }, 1);

    const added = useSceneLayerStore.getState().layers
      .filter((layer) => layer.kind === 'avatar' && layer.characterId !== 'cory')
      .reverse();
    expect(added.map((layer) => layer.transform?.positionX)).toEqual([1.1, -1.1]);
  });

  it('adds a motion dropped between tracks to the existing primary actor instead of creating a character', () => {
    const actorCount = useTimelineStore.getState().actors.length;

    const result = createTrackAndClipFromPayload({ kind: 'motion', id: 'running' }, 36, 0);

    expect(useTimelineStore.getState().actors).toHaveLength(actorCount);
    expect(result?.trackId).toBe('avatar-cory');
    expect(useSceneLayerStore.getState().layers).toHaveLength(3);
    expect(useTimelineStore.getState().clips.find((clip) => clip.id === result?.clipId)).toMatchObject({
      trackId: 'avatar-cory',
      trackKind: 'avatar',
      sourceAnimationId: 'running',
      sourceCharacterId: 'cory',
      startFrame: 36,
    });
  });

  it('adds a blank-area blendshape drop to the selected secondary actor blendshape lane', () => {
    const secondary = useTimelineStore.getState().addActor({ modelId: 'sample', name: 'Sample' });
    useSelectionStore.getState().selectTrack(secondary.blendshapeTrackId);

    const result = createTrackAndClipFromPayload({ kind: 'blendshape', id: 'happy' }, 48);

    expect(result?.trackId).toBe(secondary.blendshapeTrackId);
    expect(useTimelineStore.getState().clips.find((clip) => clip.id === result?.clipId)).toMatchObject({
      trackId: secondary.blendshapeTrackId,
      sourceBlendshape: 'happy',
      sourceCharacterId: 'sample',
    });
  });

  it('copies a user camera asset action into an editable camera clip', () => {
    useLibraryStore.getState().addCameraAsset({
      id: 'camera-user-push',
      name: 'Concert push-in',
      origin: 'user',
      cameraMode: 'dollycurve',
      cameraPreset: 'dollycurve',
      durationFrames: 84,
      fps: 30,
      actionJson: { fcurves: [{ rnaPath: 'location', marker: 'owned-copy' }] },
    });

    expect(targetTrackKindFor({ kind: 'camera-asset', id: 'camera-user-push' })).toBe('camera');
    const result = createTrackAndClipFromPayload({ kind: 'camera-asset', id: 'camera-user-push' }, 24);
    const clip = useTimelineStore.getState().clips.find((entry) => entry.id === result?.clipId);

    expect(clip).toMatchObject({
      trackKind: 'camera',
      sourceCameraAssetId: 'camera-user-push',
      cameraMode: 'dollycurve',
      cameraPreset: 'dollycurve',
      durationFrames: 84,
      cameraActionJson: { fcurves: [{ rnaPath: 'location', marker: 'owned-copy' }] },
    });
    expect(clip?.cameraActionJson).not.toBe(
      useLibraryStore.getState().cameras.find((camera) => camera.id === 'camera-user-push')?.actionJson,
    );
  });
});
