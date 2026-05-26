import { useEffect } from 'react';
import { useSceneLayerStore } from '../store/useSceneLayerStore';
import { useTimelineStore } from '../store/useTimelineStore';
import type { TimelineTrack } from '../domain/types';
import type { SceneLayer } from '../domain/sceneLayer';

function trackKindToLayer(track: TimelineTrack): SceneLayer | null {
  if (track.kind === 'avatar') {
    return {
      id: `layer-${track.id}`,
      kind: 'avatar',
      name: track.label,
      visible: !track.muted,
      locked: !!track.locked,
      opacity: 1,
      blendMode: 'normal',
      trackId: track.id,
      characterId: track.characterId,
    };
  }
  if (track.kind === 'camera') {
    return {
      id: `layer-${track.id}`,
      kind: 'camera',
      name: track.label,
      visible: !track.muted,
      locked: !!track.locked,
      opacity: 1,
      blendMode: 'normal',
      trackId: track.id,
    };
  }
  return null;
}

export function useSceneLayerSync() {
  useEffect(() => {
    let lastTracks = useTimelineStore.getState().tracks;
    const unsub = useTimelineStore.subscribe((state) => {
      const tracks = state.tracks;
      if (tracks === lastTracks) return;
      lastTracks = tracks;

      const layerStore = useSceneLayerStore.getState();
      const currentLayers = layerStore.layers;

      const visualTracks = tracks.filter((track) => track.kind === 'avatar' || track.kind === 'camera');
      const visualTrackIds = new Set(visualTracks.map((track) => track.id));

      currentLayers.forEach((layer) => {
        if (layer.trackId && !visualTrackIds.has(layer.trackId)) {
          layerStore.removeLayer(layer.id);
        }
      });

      const layersAfterRemove = useSceneLayerStore.getState().layers;
      const existingByTrackId = new Map<string, SceneLayer>();
      layersAfterRemove.forEach((layer) => {
        if (layer.trackId) existingByTrackId.set(layer.trackId, layer);
      });

      visualTracks.forEach((track) => {
        const existing = existingByTrackId.get(track.id);
        if (!existing) {
          const next = trackKindToLayer(track);
          if (next) {
            useSceneLayerStore.getState().addLayer({
              kind: next.kind,
              name: next.name,
              visible: next.visible,
              locked: next.locked,
              opacity: next.opacity,
              blendMode: next.blendMode,
              trackId: next.trackId,
              characterId: next.characterId,
              insertIndex: 0,
            });
          }
          return;
        }
        const patch: Partial<SceneLayer> = {};
        if (existing.name !== track.label) patch.name = track.label;
        if (existing.visible === !!track.muted) patch.visible = !track.muted;
        if (existing.locked !== !!track.locked) patch.locked = !!track.locked;
        if (track.kind === 'avatar' && existing.characterId !== track.characterId) {
          patch.characterId = track.characterId;
        }
        if (Object.keys(patch).length > 0) layerStore.updateLayer(existing.id, patch);
      });
    });

    return unsub;
  }, []);
}
