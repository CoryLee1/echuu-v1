import { beforeEach, describe, expect, it, vi } from 'vitest';
import { captureSocialScreenshot, SOCIAL_CAPTURE_FRAME_SELECTOR } from './captureSocialScreenshot';
import { getSocialCapturePresetById } from './socialCapturePresets';

const toPngMock = vi.fn(async (_node: unknown, _options: unknown) => 'data:image/png;base64,ok');

vi.mock('html-to-image', () => ({
  toPng: (node: unknown, options: unknown) => toPngMock(node, options),
}));

describe('captureSocialScreenshot', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    toPngMock.mockClear();
  });

  it('captures the mounted social frame at preset output size', async () => {
    const preset = getSocialCapturePresetById('xhs-portrait-1080');
    const frame = document.createElement('div');
    frame.setAttribute('data-social-capture-frame', 'true');
    Object.defineProperty(frame, 'offsetWidth', { configurable: true, value: 360 });
    Object.defineProperty(frame, 'offsetHeight', { configurable: true, value: 480 });
    document.body.appendChild(frame);

    const click = vi.fn();
    vi.spyOn(document, 'createElement').mockImplementation((tagName: string) => {
      const element = document.createElementNS('http://www.w3.org/1999/xhtml', tagName) as HTMLElement;
      if (tagName === 'a') {
        element.click = click;
      }
      return element;
    });

    await expect(captureSocialScreenshot(preset)).resolves.toBe('data:image/png;base64,ok');
    expect(document.querySelector(SOCIAL_CAPTURE_FRAME_SELECTOR)).toBe(frame);
    expect(toPngMock).toHaveBeenCalledWith(
      frame,
      expect.objectContaining({
        canvasWidth: 1080,
        canvasHeight: 1440,
        width: 360,
        height: 480,
        backgroundColor: '#f5faf9',
      }),
    );
    expect(click).toHaveBeenCalledTimes(1);

    vi.restoreAllMocks();
  });

  it('throws when the social frame is missing', async () => {
    await expect(captureSocialScreenshot(getSocialCapturePresetById('xhs-square-1080'))).rejects.toThrow(
      'Social capture frame is not mounted.',
    );
  });

  it('does not force a background color in transparent mode', async () => {
    const preset = getSocialCapturePresetById('xhs-square-1080');
    const frame = document.createElement('div');
    frame.setAttribute('data-social-capture-frame', 'true');
    Object.defineProperty(frame, 'offsetWidth', { configurable: true, value: 240 });
    Object.defineProperty(frame, 'offsetHeight', { configurable: true, value: 240 });
    document.body.appendChild(frame);

    vi.spyOn(document, 'createElement').mockImplementation((tagName: string) => {
      const element = document.createElementNS('http://www.w3.org/1999/xhtml', tagName) as HTMLElement;
      if (tagName === 'a') {
        element.click = vi.fn();
      }
      return element;
    });

    await captureSocialScreenshot(preset, undefined, { transparentBackground: true });

    expect(toPngMock).toHaveBeenCalledWith(
      frame,
      expect.not.objectContaining({
        backgroundColor: expect.any(String),
      }),
    );

    vi.restoreAllMocks();
  });
});
