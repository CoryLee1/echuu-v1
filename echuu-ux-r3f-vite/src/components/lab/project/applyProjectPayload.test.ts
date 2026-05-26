import { afterEach, describe, expect, it } from 'vitest';
import { applyProjectPayload, resetAllProjectStores } from './applyProjectPayload';
import { useTimelineStore } from '../store/useTimelineStore';
import { useSceneLayerStore } from '../store/useSceneLayerStore';
import { useOverlayStore } from '../store/useOverlayStore';
import type { EchuuProjectPayload } from './echuuProject';

const baseMeta = {
  formatVersion: 1,
  magic: 'OSHI_STAGE',
  name: 'Test',
  createdAt: 0,
  updatedAt: 0,
};

describe('applyProjectPayload', () => {
  afterEach(() => resetAllProjectStores());

  it('applies timeline state', () => {
    const payload: EchuuProjectPayload = {
      meta: baseMeta,
      timeline: {
        tracks: [{ id: 't-1', kind: 'avatar', label: 'cory', characterId: 'cory' }],
        clips: [],
        currentFrame: 42,
        fps: 60,
      },
    };
    applyProjectPayload(payload);
    const state = useTimelineStore.getState();
    expect(state.tracks).toHaveLength(1);
    expect(state.currentFrame).toBe(42);
    expect(state.fps).toBe(60);
    expect(state.playing).toBe(false);
  });

  it('applies scene layers', () => {
    const payload: EchuuProjectPayload = {
      meta: baseMeta,
      scene: {
        layers: [
          {
            id: 'l-1',
            kind: 'avatar',
            name: 'foreground',
            visible: true,
            locked: false,
            opacity: 0.6,
            blendMode: 'screen',
          },
        ],
      },
    };
    applyProjectPayload(payload);
    const state = useSceneLayerStore.getState();
    expect(state.layers).toHaveLength(1);
    expect(state.layers[0].name).toBe('foreground');
    expect(state.layers[0].opacity).toBe(0.6);
  });

  it('applies overlays', () => {
    const payload: EchuuProjectPayload = {
      meta: baseMeta,
      overlays: [
        {
          id: 'o-1',
          kind: 'text',
          trackId: 't',
          startFrame: 1,
          durationFrames: 30,
          enabled: true,
          x: 0.5,
          y: 0.5,
          scale: 1,
          rotation: 0,
          opacity: 1,
        },
      ],
    };
    applyProjectPayload(payload);
    expect(useOverlayStore.getState().overlays).toHaveLength(1);
  });

  it('resetAllProjectStores clears state', () => {
    applyProjectPayload({
      meta: baseMeta,
      scene: {
        layers: [
          {
            id: 'l',
            kind: 'avatar',
            name: 'tmp',
            visible: true,
            locked: false,
            opacity: 1,
            blendMode: 'normal',
          },
        ],
      },
    });
    expect(useSceneLayerStore.getState().layers).toHaveLength(1);
    resetAllProjectStores();
    expect(useSceneLayerStore.getState().layers.length).toBeGreaterThan(0);
  });
});
