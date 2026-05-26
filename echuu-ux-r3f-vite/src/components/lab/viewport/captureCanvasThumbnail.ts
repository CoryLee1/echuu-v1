export type ThumbnailOptions = {
  width?: number;
  height?: number;
  format?: 'webp' | 'png' | 'jpeg';
  quality?: number;
};

const DEFAULT_OPTIONS: Required<ThumbnailOptions> = {
  width: 256,
  height: 144,
  format: 'webp',
  quality: 0.85,
};

export async function captureCanvasThumbnail(
  source: HTMLCanvasElement,
  options: ThumbnailOptions = {},
): Promise<Blob | null> {
  const config = { ...DEFAULT_OPTIONS, ...options };
  if (source.width === 0 || source.height === 0) return null;

  const target = document.createElement('canvas');
  target.width = config.width;
  target.height = config.height;
  const ctx = target.getContext('2d');
  if (!ctx) return null;

  const srcAspect = source.width / source.height;
  const dstAspect = config.width / config.height;
  let drawW = config.width;
  let drawH = config.height;
  let offsetX = 0;
  let offsetY = 0;
  if (srcAspect > dstAspect) {
    drawH = config.height;
    drawW = config.height * srcAspect;
    offsetX = (config.width - drawW) / 2;
  } else {
    drawW = config.width;
    drawH = config.width / srcAspect;
    offsetY = (config.height - drawH) / 2;
  }
  ctx.fillStyle = '#0a0a0f';
  ctx.fillRect(0, 0, config.width, config.height);
  ctx.drawImage(source, offsetX, offsetY, drawW, drawH);

  const mime = `image/${config.format}`;
  return new Promise<Blob | null>((resolve) => {
    target.toBlob(
      (blob) => resolve(blob),
      mime,
      config.format === 'png' ? undefined : config.quality,
    );
  });
}

export async function captureCanvasThumbnailDataURL(
  source: HTMLCanvasElement,
  options: ThumbnailOptions = {},
): Promise<string | null> {
  const blob = await captureCanvasThumbnail(source, options);
  if (!blob) return null;
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

export function findActiveR3FCanvas(): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const candidates = Array.from(document.querySelectorAll('canvas')) as HTMLCanvasElement[];
  if (candidates.length === 0) return null;
  return candidates.reduce<HTMLCanvasElement>((best, current) => {
    const bestArea = best.width * best.height;
    const currentArea = current.width * current.height;
    return currentArea > bestArea ? current : best;
  }, candidates[0]);
}
