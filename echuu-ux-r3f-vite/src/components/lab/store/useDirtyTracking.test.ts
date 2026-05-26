import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { applyProjectPayload } from '../project/applyProjectPayload';
import { useOverlayStore } from './useOverlayStore';
import { useProjectStore } from './useProjectStore';
import { useSceneLayerStore } from './useSceneLayerStore';
import { useTimelineStore } from './useTimelineStore';
import { installDirtyTracking } from './useDirtyTracking';

let stopTracking: (() => void) | null = null;

describe('useDirtyTracking', () => {
  beforeEach(() => {
    useTimelineStore.getState().reset();
    useSceneLayerStore.getState().reset();
    useOverlayStore.getState().reset();
    useProjectStore.setState({ isDirty: false, currentProjectId: null, lastError: null });
    useProjectStore.getState().markClean();
    stopTracking = installDirtyTracking();
  });

  afterEach(() => {
    stopTracking?.();
    stopTracking = null;
  });

  it('marks the project dirty when editable project stores change', () => {
    useSceneLayerStore.getState().rename('layer-avatar-cory', 'main avatar');

    expect(useProjectStore.getState().isDirty).toBe(true);
  });

  it('does not mark timeline playback changes as dirty', () => {
    useTimelineStore.getState().setCurrentFrame(48);
    useTimelineStore.getState().setPlaying(true);

    expect(useProjectStore.getState().isDirty).toBe(false);
  });

  it('keeps imported project payloads clean after applying them', () => {
    applyProjectPayload({
      meta: {
        formatVersion: 1,
        magic: 'OSHI_STAGE',
        name: 'Imported',
        createdAt: 1,
        updatedAt: 1,
      },
      overlays: [
        {
          id: 'text-1',
          kind: 'text',
          trackId: 'overlay-main',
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
    });

    expect(useProjectStore.getState().isDirty).toBe(false);
  });
});
