import type { ExportFormat, ExportCodec } from '../store/useExportStore';
import type { ExportPreset } from './exportPresets';

let ffmpegInstance: any | null = null;
let loadingPromise: Promise<any> | null = null;

type TranscodeOptions = {
  preset: ExportPreset;
  codec: ExportCodec;
  format: ExportFormat;
  onProgress?: (ratio: number) => void;
  audioBlob?: Blob | null;
  signal?: AbortSignal;
};

async function loadFFmpeg(): Promise<any> {
  if (ffmpegInstance) return ffmpegInstance;
  if (loadingPromise) return loadingPromise;
  loadingPromise = (async () => {
    const mod = await import('@ffmpeg/ffmpeg');
    const FFmpegCtor = (mod as any).FFmpeg as any;
    const ffmpeg = new FFmpegCtor();
    await ffmpeg.load();
    ffmpegInstance = ffmpeg;
    return ffmpeg;
  })();
  return loadingPromise;
}

function chooseOutputName(format: ExportFormat): string {
  if (format === 'mp4') return 'out.mp4';
  if (format === 'webm') return 'out.webm';
  if (format === 'mov') return 'out.mov';
  return 'out.mp4';
}

function codecArgs(codec: ExportCodec): string[] {
  if (codec === 'h264') return ['-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-preset', 'medium', '-crf', '21'];
  if (codec === 'vp9') return ['-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '32'];
  if (codec === 'av1') return ['-c:v', 'libaom-av1', '-b:v', '0', '-crf', '34'];
  return ['-c:v', 'libx264', '-pix_fmt', 'yuv420p'];
}

export async function transcodeRecording(
  inputBlob: Blob,
  { preset, codec, format, onProgress, audioBlob, signal }: TranscodeOptions,
): Promise<Blob | null> {
  if (signal?.aborted) throw new DOMException('Export cancelled', 'AbortError');
  const ffmpeg = await loadFFmpeg();
  const utilMod = await import('@ffmpeg/util');
  const fetchFile = (utilMod as any).fetchFile as (input: Blob | string) => Promise<Uint8Array>;

  await ffmpeg.writeFile('input.webm', await fetchFile(inputBlob), { signal });
  if (audioBlob) {
    await ffmpeg.writeFile('input.audio', await fetchFile(audioBlob), { signal });
  }

  if (onProgress) {
    ffmpeg.on('progress', ({ progress }: { progress: number }) => {
      onProgress(Math.max(0, Math.min(1, progress)));
    });
  }

  const outName = chooseOutputName(format);
  const args: string[] = ['-i', 'input.webm'];
  if (audioBlob) args.push('-i', 'input.audio');
  args.push(...codecArgs(codec));
  if (audioBlob) args.push('-c:a', 'aac', '-shortest');
  args.push('-b:v', String(preset.maxBitrate));
  args.push('-r', String(preset.fps));
  args.push('-vf', `scale=${preset.width}:${preset.height}:force_original_aspect_ratio=decrease,pad=${preset.width}:${preset.height}:(ow-iw)/2:(oh-ih)/2:black`);
  args.push('-y', outName);

  await ffmpeg.exec(args, undefined, { signal });
  const output = await ffmpeg.readFile(outName, undefined, { signal });
  const mimeByFormat: Record<ExportFormat, string> = {
    mp4: 'video/mp4',
    webm: 'video/webm',
    mov: 'video/quicktime',
  };
  return new Blob([output as Uint8Array<ArrayBuffer> as BlobPart], { type: mimeByFormat[format] });
}

export function isFFmpegLoaded(): boolean {
  return ffmpegInstance !== null;
}
