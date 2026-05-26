import type { EchuuProjectPayload } from './echuuProject';
import { useTimelineStore } from '../store/useTimelineStore';
import { useSceneLayerStore } from '../store/useSceneLayerStore';
import { useOverlayStore } from '../store/useOverlayStore';
import { useRenderStore } from '../store/useRenderStore';
import { useProjectStore } from '../store/useProjectStore';
import type { RenderSettings } from '../domain/types';

export function applyProjectPayload(payload: EchuuProjectPayload): void {
  const timeline = useTimelineStore.getState();
  const sceneLayers = useSceneLayerStore.getState();
  const overlays = useOverlayStore.getState();
  const render = useRenderStore.getState();

  if (payload.timeline) {
    useTimelineStore.setState((state) => ({
      ...state,
      tracks: payload.timeline?.tracks ?? state.tracks,
      clips: payload.timeline?.clips ?? state.clips,
      currentFrame: payload.timeline?.currentFrame ?? 1,
      fps: payload.timeline?.fps ?? state.fps,
      playing: false,
    }));
  }

  if (payload.scene) {
    useSceneLayerStore.setState((state) => ({
      ...state,
      layers: payload.scene?.layers ?? state.layers,
    }));
  }

  if (payload.overlays) {
    useOverlayStore.setState((state) => ({
      ...state,
      overlays: payload.overlays ?? state.overlays,
    }));
  }

  if (payload.render && typeof payload.render === 'object') {
    const next: Partial<RenderSettings> = payload.render as Partial<RenderSettings>;
    render.updateSettings(next);
  }

  useProjectStore.getState().markClean();
}

export function resetAllProjectStores(): void {
  useTimelineStore.getState().reset();
  useSceneLayerStore.getState().reset();
  useOverlayStore.getState().reset();
  useRenderStore.getState().reset();
  useProjectStore.getState().markClean();
}
