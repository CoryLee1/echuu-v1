import { useMemo } from 'react';
import { SceneLayerAvatar } from './SceneLayerAvatar';
import { useSceneLayerStore } from '../store/useSceneLayerStore';
import { useLibraryStore } from '../store/useLibraryStore';
import { useTimelineStore } from '../store/useTimelineStore';
import { evaluateActiveBlendshapeValues } from '../timeline/timelinePlayback';
import type { SceneLayer } from '../domain/sceneLayer';
import type { TimelineClip } from '../domain/types';

type Props = {
  primaryAvatarLayerId?: string;
};

function resolveCharacterUrl(layer: SceneLayer, characters: Array<{ id: string; url: string }>): string | undefined {
  if (!layer.characterId) return undefined;
  return characters.find((entry) => entry.id === layer.characterId)?.url;
}

function findActiveAvatarClip(clips: TimelineClip[], trackId: string | undefined, frame: number): TimelineClip | null {
  if (!trackId) return null;
  return [...clips]
    .filter((clip) => (
      clip.enabled
      && clip.trackKind === 'avatar'
      && clip.trackId === trackId
      && frame >= clip.startFrame
      && frame < clip.startFrame + clip.durationFrames
    ))
    .sort((a, b) => b.startFrame - a.startFrame)[0] ?? null;
}

export function SceneCompositor({ primaryAvatarLayerId }: Props) {
  const layers = useSceneLayerStore((state) => state.layers);
  const characters = useLibraryStore((state) => state.characters);
  const animations = useLibraryStore((state) => state.animations);
  const clips = useTimelineStore((state) => state.clips);
  const tracks = useTimelineStore((state) => state.tracks);
  const currentFrame = useTimelineStore((state) => state.currentFrame);
  const playing = useTimelineStore((state) => state.playing);
  const loop = useTimelineStore((state) => state.loop);
  const timelineSpeed = useTimelineStore((state) => state.timeScale);
  const fps = useTimelineStore((state) => state.fps);

  const renderable = useMemo(() => {
    return [...layers]
      .reverse()
      .filter((layer) => layer.visible && layer.kind === 'avatar')
      .filter((layer) => layer.id !== primaryAvatarLayerId);
  }, [layers, primaryAvatarLayerId]);

  return (
    <group name="SceneCompositor">
      {renderable.map((layer) => {
        const url = resolveCharacterUrl(layer, characters);
        if (!url) return null;
        const activeClip = findActiveAvatarClip(clips, layer.trackId, currentFrame);
        const animationUrl = activeClip?.sourceAnimationId
          ? animations.find((entry) => entry.id === activeClip.sourceAnimationId)?.url
          : undefined;
        const animationTimeSeconds = activeClip
          ? (((currentFrame - activeClip.startFrame) + (activeClip.offsetFrame ?? 0)) / Math.max(1, fps)) * (activeClip.speed ?? 1)
          : null;
        const actorId = tracks.find((track) => track.id === layer.trackId)?.actorId;
        const blendshapeTrackIds = new Set(tracks
          .filter((track) => track.actorId === actorId && track.actorRole === 'blendshape')
          .map((track) => track.id));
        const blendshapeValues = evaluateActiveBlendshapeValues(clips, currentFrame, blendshapeTrackIds);
        return (
          <SceneLayerAvatar
            key={layer.id}
            layer={layer}
            modelUrl={url}
            animationUrl={animationUrl}
            playing={playing}
            loop={loop}
            timeScale={(activeClip?.speed ?? 1) * timelineSpeed}
            animationTimeSeconds={animationTimeSeconds}
            blendshapeValues={blendshapeValues}
          />
        );
      })}
    </group>
  );
}
