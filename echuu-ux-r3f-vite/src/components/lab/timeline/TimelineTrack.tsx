import { dropEventToFrame } from './dnd/frameMath';
import { TrackHeader } from './TrackHeader';
import { TimelineClip } from './TimelineClip';
import type { CameraPreset, TimelineTrack as TimelineTrackType } from '../domain/types';
import { getTimelineDuration } from '../domain/timelineUtils';
import { useLibraryStore } from '../store/useLibraryStore';
import { useTimelineStore } from '../store/useTimelineStore';

type AssetPayload =
  | { kind: 'character'; id: string }
  | { kind: 'motion'; id: string }
  | { kind: 'audio'; id: string }
  | { kind: 'camera-preset'; id: string };

const trackHeights: Record<TimelineTrackType['kind'], string> = {
  avatar: 'h-11',
  camera: 'h-9',
  audio: 'h-9',
};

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

export function TimelineTrack({ track }: { track: TimelineTrackType }) {
  const clips = useTimelineStore((state) => state.clips);
  const totalFrames = getTimelineDuration(clips, 120);
  const trackClips = clips.filter((clip) => clip.trackId === track.id);
  const heightClass = trackHeights[track.kind] ?? 'h-11';

  const handleDrop: React.DragEventHandler<HTMLDivElement> = (event) => {
    event.preventDefault();
    const raw = event.dataTransfer.getData('application/x-echuu-asset');
    if (!raw) return;
    let payload: AssetPayload;
    try {
      payload = JSON.parse(raw) as AssetPayload;
    } catch {
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    const frame = Math.max(1, dropEventToFrame(event.clientX, rect, totalFrames));
    const store = useTimelineStore.getState();
    const library = useLibraryStore.getState();

    if (track.kind === 'avatar' && payload.kind === 'motion') {
      const motion = library.animations.find((item) => item.id === payload.id);
      store.addClip({
        trackKind: 'avatar',
        trackId: track.id,
        label: motion?.name.replace(/\.[^.]+$/, '') ?? 'Motion',
        startFrame: frame,
        durationFrames: 72,
        enabled: true,
        sourceAnimationId: payload.id,
        sourceCharacterId: track.characterId,
        speed: 1,
        blendIn: 6,
        blendOut: 6,
      });
      return;
    }

    if (track.kind === 'audio' && payload.kind === 'audio') {
      const audio = library.audios.find((item) => item.id === payload.id);
      const fps = store.fps;
      const durationFrames = audio?.durationSeconds ? Math.max(1, Math.round(audio.durationSeconds * fps)) : 90;
      store.addClip({
        trackKind: 'audio',
        trackId: track.id,
        label: audio?.name.replace(/\.[^.]+$/, '') ?? 'Audio',
        startFrame: frame,
        durationFrames,
        enabled: true,
        sourceAudioId: payload.id,
        volume: 1,
        speed: 1,
      });
      return;
    }

    if (track.kind === 'camera' && payload.kind === 'camera-preset') {
      const preset = cameraPresetIds[payload.id.replace(/^preset-/, '')] ?? 'front';
      store.addClip({
        trackKind: 'camera',
        trackId: track.id,
        label: preset,
        startFrame: frame,
        durationFrames: 60,
        enabled: true,
        cameraMode: preset === 'dollycurve' ? 'dollycurve' : 'preset',
        cameraPreset: preset,
        blendIn: 8,
        blendOut: 8,
      });
      return;
    }

    // Fallback: just move the playhead
    store.setCurrentFrame(frame);
  };

  return (
    <div className={`grid ${heightClass} grid-cols-[112px_minmax(0,1fr)] border-b border-[var(--lab-border)]`}>
      <TrackHeader track={track} />
      <div
        data-timeline-track-body="true"
        className="relative min-w-0 bg-[rgba(255,255,255,0.015)]"
        onDragOver={(event) => {
          if (event.dataTransfer.types.includes('application/x-echuu-asset')) {
            event.preventDefault();
            event.dataTransfer.dropEffect = 'copy';
          }
        }}
        onDrop={handleDrop}
      >
        {trackClips.map((clip) => (
          <TimelineClip key={clip.id} clip={clip} />
        ))}
      </div>
    </div>
  );
}
