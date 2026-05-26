import { toPng } from 'html-to-image';
import type { SocialCapturePreset } from './socialCapturePresets';

export const SOCIAL_CAPTURE_FRAME_SELECTOR = '[data-social-capture-frame="true"]';

function makeScreenshotFileName(preset: SocialCapturePreset) {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  return `oshi-stage-${preset.id}-${preset.width}x${preset.height}-${stamp}.png`;
}

function downloadDataUrl(dataUrl: string, fileName: string) {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

export type CaptureSocialScreenshotOptions = {
  transparentBackground?: boolean;
};

export async function captureSocialScreenshot(
  preset: SocialCapturePreset,
  node?: HTMLElement,
  options: CaptureSocialScreenshotOptions = {},
): Promise<string> {
  const target = node ?? document.querySelector<HTMLElement>(SOCIAL_CAPTURE_FRAME_SELECTOR);
  if (!target) {
    throw new Error('Social capture frame is not mounted.');
  }

  const captureOptions = {
    cacheBust: true,
    pixelRatio: 1,
    width: target.offsetWidth,
    height: target.offsetHeight,
    canvasWidth: preset.width,
    canvasHeight: preset.height,
    skipFonts: true,
    ...(options.transparentBackground ? {} : { backgroundColor: '#f5faf9' }),
  };

  const dataUrl = await toPng(target, captureOptions);

  downloadDataUrl(dataUrl, makeScreenshotFileName(preset));
  return dataUrl;
}
