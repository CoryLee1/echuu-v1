import { beforeEach, describe, expect, it } from 'vitest';
import { useLibraryStore } from './useLibraryStore';

describe('useLibraryStore', () => {
  beforeEach(() => {
    useLibraryStore.getState().reset();
  });

  it('starts with defaults', () => {
    const { animations, characters } = useLibraryStore.getState();
    expect(characters.map((character) => character.name)).toEqual([
      'AvatarSample_B.vrm',
      'AvatarSample_C.vrm',
      'AvatarSample_X.vrm',
      'corynorootbone.vrm',
      'sample.vrm',
    ]);
    expect(characters.find((character) => character.id === 'cory')?.url).toContain('/assets/charactermodel/corynorootbone.vrm');
    expect(animations).toHaveLength(20);
    expect(animations.find((animation) => animation.id === 'running')?.url).toContain('/assets/animation/Running.fbx');
    expect(animations.find((animation) => animation.id === 'shooting-arrow-1')?.url).toContain(
      '/assets/animation/Shooting%20Arrow%20(1).fbx',
    );
  });

  it('seeds Floral Glitches sound effects as audio assets', () => {
    const { audios } = useLibraryStore.getState();
    expect(audios).toHaveLength(149);
    expect(audios[0]).toMatchObject({
      id: 'floral-glitches-foleys-foley1',
      name: 'Floral Glitches / foleys / foley1.wav',
    });
    expect(audios[0]?.url).toContain('/assets/soundmusic/bespoke%20-%20Floral%20Glitches/foleys/foley1.wav');
  });

  it('addCharacter appends to characters', () => {
    const before = useLibraryStore.getState().characters.length;
    useLibraryStore.getState().addCharacter({ id: 'x', name: 'x.vrm', url: 'blob:x' });
    expect(useLibraryStore.getState().characters.length).toBe(before + 1);
  });

  it('addAnimation appends to animations', () => {
    const before = useLibraryStore.getState().animations.length;
    useLibraryStore.getState().addAnimation({ id: 'y', name: 'y.fbx', url: 'blob:y' });
    expect(useLibraryStore.getState().animations.length).toBe(before + 1);
  });

  it('removeCharacter / removeAnimation remove by id', () => {
    useLibraryStore.getState().addCharacter({ id: 'z', name: 'z.vrm', url: 'blob:z' });
    useLibraryStore.getState().addAnimation({ id: 'z-fbx', name: 'z.fbx', url: 'blob:z-fbx' });
    useLibraryStore.getState().removeCharacter('z');
    useLibraryStore.getState().removeAnimation('z-fbx');
    expect(useLibraryStore.getState().characters.find((character) => character.id === 'z')).toBeUndefined();
    expect(useLibraryStore.getState().animations.find((animation) => animation.id === 'z-fbx')).toBeUndefined();
  });

  it('reorderAnimation moves item between positions', () => {
    useLibraryStore.getState().addAnimation({ id: 'second', name: 'second.fbx', url: 'blob:second' });
    const before = useLibraryStore.getState().animations.map((animation) => animation.id);
    useLibraryStore.getState().reorderAnimation(0, 1);
    const after = useLibraryStore.getState().animations.map((animation) => animation.id);
    expect(after[0]).toBe(before[1]);
    expect(after[1]).toBe(before[0]);
  });

  it('stores generated character and motion thumbnail state independently', () => {
    useLibraryStore.getState().setCharacterThumbnail('cory', { status: 'ready', url: 'blob:cory' });
    useLibraryStore.getState().setAnimationThumbnail('running', { status: 'loading' });

    expect(useLibraryStore.getState().characters.find((item) => item.id === 'cory')?.thumbnail).toEqual({
      status: 'ready',
      url: 'blob:cory',
    });
    expect(useLibraryStore.getState().animations.find((item) => item.id === 'running')?.thumbnail).toEqual({
      status: 'loading',
    });
  });

  it('seeds editable camera templates for the camera library', () => {
    expect(useLibraryStore.getState().cameras.map((camera) => camera.id)).toEqual([
      'front',
      'back',
      'left',
      'right',
      'top',
      'bottom',
      'orbit',
      'dollycurve',
    ]);
    expect(useLibraryStore.getState().cameras.every((camera) => camera.origin === 'builtin')).toBe(true);
  });

  it('saves and updates user camera assets while invalidating preview state', () => {
    useLibraryStore.getState().addCameraAsset({
      id: 'camera-user-push',
      name: 'Concert push-in',
      origin: 'user',
      cameraMode: 'dollycurve',
      cameraPreset: 'dollycurve',
      durationFrames: 120,
      fps: 30,
      actionJson: { revision: 1 },
      preview: { status: 'ready', url: 'blob:preview', version: 'camera-v1' },
    });

    const updated = useLibraryStore.getState().updateCameraAsset('camera-user-push', {
      name: 'Concert push-in revised',
      actionJson: { revision: 2 },
    });

    expect(updated).toBe(true);
    expect(useLibraryStore.getState().cameras.find((camera) => camera.id === 'camera-user-push')).toMatchObject({
      name: 'Concert push-in revised',
      actionJson: { revision: 2 },
      preview: { status: 'idle', version: 'camera-v1' },
    });
  });

  it('does not overwrite built-in camera templates', () => {
    const updated = useLibraryStore.getState().updateCameraAsset('front', { name: 'changed' });
    expect(updated).toBe(false);
    expect(useLibraryStore.getState().cameras.find((camera) => camera.id === 'front')?.name).toBe('Front');
  });
});
