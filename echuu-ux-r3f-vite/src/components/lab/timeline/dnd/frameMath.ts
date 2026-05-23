import { clampFrame, xToFrame } from '../../domain/frame';

export function dropEventToFrame(clientX: number, rect: DOMRect, totalFrames: number): number {
  const offsetX = clientX - rect.left;
  const frame = xToFrame(offsetX, rect.width, totalFrames);
  return clampFrame(frame, 0, totalFrames);
}
