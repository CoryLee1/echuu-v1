import type { TimelineClip, TimelineTrack, TimelineTrackKind } from './types';

export function makeTimelineId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function getTimelineDuration(clips: TimelineClip[], fallback = 120): number {
  return Math.max(fallback, ...clips.map((clip) => clip.startFrame + clip.durationFrames));
}

export function findActiveClipForTrack(
  clips: TimelineClip[],
  trackId: string,
  frame: number,
): TimelineClip | null {
  return (
    [...clips]
      .filter(
        (clip) =>
          clip.enabled &&
          clip.trackId === trackId &&
          frame >= clip.startFrame &&
          frame < clip.startFrame + clip.durationFrames,
      )
      .sort((a, b) => b.startFrame - a.startFrame)[0] ?? null
  );
}

export function resolveTopActiveClip(
  tracks: TimelineTrack[],
  clips: TimelineClip[],
  kind: TimelineTrackKind,
  frame: number,
): { track: TimelineTrack; clip: TimelineClip } | null {
  for (const track of tracks) {
    if (track.kind !== kind) continue;
    const clip = findActiveClipForTrack(clips, track.id, frame);
    if (clip) return { track, clip };
  }
  return null;
}

export function resolveActiveClipsBottomUp(
  tracks: TimelineTrack[],
  clips: TimelineClip[],
  kind: TimelineTrackKind,
  frame: number,
): Array<{ track: TimelineTrack; clip: TimelineClip }> {
  const out: Array<{ track: TimelineTrack; clip: TimelineClip }> = [];
  for (let i = tracks.length - 1; i >= 0; i -= 1) {
    const track = tracks[i];
    if (track.kind !== kind) continue;
    const clip = findActiveClipForTrack(clips, track.id, frame);
    if (clip) out.push({ track, clip });
  }
  return out;
}

export function normalizeTimelineClip(clip: TimelineClip): TimelineClip {
  return {
    ...clip,
    startFrame: Math.max(1, Math.round(clip.startFrame || 1)),
    durationFrames: Math.max(1, Math.round(clip.durationFrames || 1)),
    offsetFrame: Math.max(0, Math.round(clip.offsetFrame ?? 0)),
    speed: Math.max(0.05, Number(clip.speed ?? 1)),
    blendIn: Math.max(0, Math.round(clip.blendIn ?? 0)),
    blendOut: Math.max(0, Math.round(clip.blendOut ?? 0)),
    enabled: clip.enabled !== false,
  };
}
