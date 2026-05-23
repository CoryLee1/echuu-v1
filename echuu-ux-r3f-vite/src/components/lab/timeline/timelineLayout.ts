/** Track label column width — must match `grid-cols-[120px_…]` in timeline rows. */
export const TIMELINE_TRACK_LABEL_WIDTH = 120;

/** Pixels per frame at zoom = 1 (preview scale only, not clip duration). */
export const TIMELINE_BASE_PPF = 4;

export const TIMELINE_ZOOM_MIN = 0.2;
export const TIMELINE_ZOOM_MAX = 6;

export function clampTimelineZoom(zoom: number) {
  return Math.max(TIMELINE_ZOOM_MIN, Math.min(TIMELINE_ZOOM_MAX, zoom));
}

export function getTimelineContentWidthPx(totalFrames: number, zoom: number, minLaneWidth = 420) {
  const frames = Math.max(1, Math.round(totalFrames));
  return Math.max(minLaneWidth, Math.round(frames * TIMELINE_BASE_PPF * clampTimelineZoom(zoom)));
}

export function formatRulerClock(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

/** Jianying-style ruler label from frame (MM:SS, or HH:MM:SS when long). */
export function formatRulerLabel(frame: number, fps: number) {
  const totalSec = Math.max(0, frame / Math.max(1, fps));
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  const wholeSeconds = Math.round(seconds);
  const isWhole = Math.abs(seconds - wholeSeconds) < 0.02;

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(wholeSeconds).padStart(2, '0')}`;
  }

  if (isWhole) {
    return `${String(minutes).padStart(2, '0')}:${String(wholeSeconds).padStart(2, '0')}`;
  }

  const secText = seconds.toFixed(2).padStart(5, '0');
  return `${String(minutes).padStart(2, '0')}:${secText}`;
}

/** Playhead position inside the zoomed lane content box (0–100%). */
export function playheadLeftPercent(currentFrame: number, totalFrames: number) {
  const ratio = totalFrames > 0 ? currentFrame / totalFrames : 0;
  const clamped = Math.max(0, Math.min(1, ratio));
  return `${clamped * 100}%`;
}
