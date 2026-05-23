import type { TimelineClip } from './types';

export type SnapResult = {
  frame: number;
  snapped: boolean;
  anchor?: number;
};

export function snapFrame(frame: number, anchors: number[], toleranceFrames = 3): SnapResult {
  let bestAnchor: number | undefined;
  let bestDistance = Number.POSITIVE_INFINITY;

  for (const anchor of anchors) {
    const distance = Math.abs(anchor - frame);
    if (distance < bestDistance) {
      bestDistance = distance;
      bestAnchor = anchor;
    }
  }

  if (bestAnchor !== undefined && bestDistance <= toleranceFrames) {
    return { frame: bestAnchor, snapped: true, anchor: bestAnchor };
  }

  return { frame, snapped: false };
}

export function getClipEdgeAnchors(clips: TimelineClip[], excludedClipId?: string): number[] {
  return clips
    .filter((clip) => clip.id !== excludedClipId)
    .flatMap((clip) => [clip.startFrame, clip.startFrame + clip.durationFrames]);
}
