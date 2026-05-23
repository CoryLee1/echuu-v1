export function frameToSeconds(frame: number, fps: number): number {
  return frame / fps;
}

export function secondsToFrame(seconds: number, fps: number): number {
  return Math.round(seconds * fps);
}

export function xToFrame(x: number, widthPx: number, totalFrames: number): number {
  if (widthPx <= 0) return 0;
  return Math.round((x / widthPx) * totalFrames);
}

export function frameToX(frame: number, widthPx: number, totalFrames: number): number {
  if (totalFrames <= 0) return 0;
  return (frame / totalFrames) * widthPx;
}

export function clampFrame(frame: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, frame));
}
