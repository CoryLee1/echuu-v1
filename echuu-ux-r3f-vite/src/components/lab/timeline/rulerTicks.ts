import { formatRulerClock } from './timelineLayout';

export const TIMELINE_RULER_HEIGHT_PX = 32;

/** Minimum horizontal gap between time labels (px). */
const MIN_LABEL_GAP_PX = 56;
/** Target gap between minor tick marks (px). */
const TARGET_MINOR_GAP_PX = 14;

export type RulerTickKind = 'major' | 'mid' | 'minor';

export type RulerTickMark = {
  frame: number;
  leftPercent: number;
  kind: RulerTickKind;
  label: string | null;
};

const LABEL_INTERVALS_SEC = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 1800] as const;

function pickLabelIntervalSec(durationSec: number, laneWidthPx: number): number {
  const safe = Math.max(1 / 30, durationSec);
  const width = Math.max(1, laneWidthPx);
  const pixelsPerSec = width / safe;
  const idealSec = MIN_LABEL_GAP_PX / Math.max(8, pixelsPerSec);
  for (const interval of LABEL_INTERVALS_SEC) {
    if (interval >= idealSec * 0.9) return interval;
  }
  return LABEL_INTERVALS_SEC[LABEL_INTERVALS_SEC.length - 1];
}

export function buildRulerTickMarks(
  durationFrames: number,
  fps: number,
  laneWidthPx: number,
): RulerTickMark[] {
  const duration = Math.max(1, Math.round(durationFrames));
  const safeFps = Math.max(1, fps);
  const width = Math.max(420, laneWidthPx);
  const durationSec = duration / safeFps;

  const labelIntervalSec = pickLabelIntervalSec(durationSec, width);
  const labelStepFrames = Math.max(1, Math.round(labelIntervalSec * safeFps));
  const minorStepFrames = Math.max(1, Math.round((duration / width) * TARGET_MINOR_GAP_PX));
  const midStepFrames = Math.max(minorStepFrames, Math.round(labelStepFrames / 2));

  const marks: RulerTickMark[] = [];
  let lastLabelPx = -Infinity;

  for (let frame = 0; frame <= duration; frame += minorStepFrames) {
    const leftPx = (frame / duration) * width;
    const isLabelFrame = frame % labelStepFrames === 0;
    const isMid = !isLabelFrame && frame % midStepFrames === 0;
    const kind: RulerTickKind = isLabelFrame ? 'major' : isMid ? 'mid' : 'minor';

    let label: string | null = null;
    if (isLabelFrame && leftPx - lastLabelPx >= MIN_LABEL_GAP_PX * 0.85) {
      const second = Math.round(frame / safeFps);
      label = formatRulerClock(second);
      lastLabelPx = leftPx;
    }

    marks.push({
      frame,
      leftPercent: (frame / duration) * 100,
      kind: isLabelFrame && !label ? 'mid' : kind,
      label,
    });
  }

  const endFrame = duration;
  if (marks[marks.length - 1]?.frame !== endFrame) {
    const leftPx = width;
    let label: string | null = null;
    if (leftPx - lastLabelPx >= MIN_LABEL_GAP_PX * 0.85) {
      label = formatRulerClock(Math.round(endFrame / safeFps));
    }
    marks.push({
      frame: endFrame,
      leftPercent: 100,
      kind: label ? 'major' : 'minor',
      label,
    });
  }

  return marks;
}
