import type { TimelineClip, TimelineTrack, TimelineTrackKind } from '../domain/types';

export function findActiveTimelineClip(
  clips: TimelineClip[],
  tracks: TimelineTrack[],
  kind: TimelineTrackKind,
  frame: number,
  allowedTrackIds?: ReadonlySet<string>,
): TimelineClip | null {
  const priority = new Map(tracks.map((track, index) => [track.id, index]));

  return clips
    .filter((clip) => (
      clip.enabled
      && clip.trackKind === kind
      && (!allowedTrackIds || allowedTrackIds.has(clip.trackId))
      && frame >= clip.startFrame
      && frame < clip.startFrame + clip.durationFrames
    ))
    .sort((a, b) => {
      const orderDelta = (priority.get(a.trackId) ?? Number.MAX_SAFE_INTEGER)
        - (priority.get(b.trackId) ?? Number.MAX_SAFE_INTEGER);
      if (orderDelta !== 0) return orderDelta;
      return b.startFrame - a.startFrame;
    })[0] ?? null;
}

export function evaluateActiveBlendshapeValues(
  clips: TimelineClip[],
  frame: number,
  allowedTrackIds: ReadonlySet<string>,
): Record<string, number> {
  const values: Record<string, number> = {};
  const active = clips
    .filter((clip) => (
      clip.enabled
      && clip.trackKind === 'blendshape'
      && !!clip.sourceBlendshape
      && allowedTrackIds.has(clip.trackId)
      && frame >= clip.startFrame
      && frame < clip.startFrame + clip.durationFrames
    ))
    .sort((a, b) => a.startFrame - b.startFrame);

  for (const clip of active) {
    values[clip.sourceBlendshape as string] = Math.max(0, Math.min(1, clip.blendValue ?? 0));
  }
  return values;
}
