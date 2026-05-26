import { useLibraryStore } from '../store/useLibraryStore';
import { useTimelineStore } from '../store/useTimelineStore';
import type { TimelineClip } from '../domain/types';

export type MixAudioInput = {
  totalFrames: number;
  fps: number;
  sampleRate?: number;
  channels?: number;
  onProgress?: (ratio: number) => void;
  signal?: AbortSignal;
};

export type MixAudioResult = {
  buffer: AudioBuffer;
  wavBlob: Blob;
};

function audioBufferToWav(buffer: AudioBuffer): Blob {
  const { numberOfChannels, sampleRate, length } = buffer;
  const bytesPerSample = 2;
  const blockAlign = numberOfChannels * bytesPerSample;
  const dataLength = length * blockAlign;
  const headerLength = 44;
  const ab = new ArrayBuffer(headerLength + dataLength);
  const view = new DataView(ab);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i += 1) view.setUint8(offset + i, str.charCodeAt(i));
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + dataLength, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numberOfChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bytesPerSample * 8, true);
  writeString(36, 'data');
  view.setUint32(40, dataLength, true);

  const channels: Float32Array[] = [];
  for (let c = 0; c < numberOfChannels; c += 1) channels.push(buffer.getChannelData(c));

  let offset = headerLength;
  for (let i = 0; i < length; i += 1) {
    for (let c = 0; c < numberOfChannels; c += 1) {
      const sample = Math.max(-1, Math.min(1, channels[c][i] ?? 0));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }

  return new Blob([ab], { type: 'audio/wav' });
}

async function fetchAndDecode(
  ctx: BaseAudioContext,
  url: string,
  signal?: AbortSignal,
): Promise<AudioBuffer | null> {
  try {
    if (signal?.aborted) throw new DOMException('Export cancelled', 'AbortError');
    const response = await fetch(url, { signal });
    if (!response.ok) return null;
    const arrayBuffer = await response.arrayBuffer();
    if (signal?.aborted) throw new DOMException('Export cancelled', 'AbortError');
    return await ctx.decodeAudioData(arrayBuffer);
  } catch {
    if (signal?.aborted) throw new DOMException('Export cancelled', 'AbortError');
    return null;
  }
}

function resolveAudioUrl(clip: TimelineClip): string | null {
  if (!clip.sourceAudioId) return null;
  const audios = useLibraryStore.getState().audios;
  const asset = audios.find((entry) => entry.id === clip.sourceAudioId);
  return asset?.url ?? null;
}

export async function mixAudio(input: MixAudioInput): Promise<MixAudioResult | null> {
  const { totalFrames, fps } = input;
  if (totalFrames <= 0 || fps <= 0) return null;
  if (typeof OfflineAudioContext === 'undefined') return null;
  if (input.signal?.aborted) throw new DOMException('Export cancelled', 'AbortError');

  const sampleRate = input.sampleRate ?? 48000;
  const channels = input.channels ?? 2;
  const totalSeconds = totalFrames / fps;
  const totalSamples = Math.max(1, Math.ceil(totalSeconds * sampleRate));

  const audioClips = useTimelineStore
    .getState()
    .clips.filter((clip) => clip.trackKind === 'audio' && clip.enabled);

  if (audioClips.length === 0) {
    const empty = new OfflineAudioContext(channels, totalSamples, sampleRate);
    const rendered = await empty.startRendering();
    return { buffer: rendered, wavBlob: audioBufferToWav(rendered) };
  }

  const ctx = new OfflineAudioContext(channels, totalSamples, sampleRate);

  const decoded: { clip: TimelineClip; buffer: AudioBuffer }[] = [];
  for (let i = 0; i < audioClips.length; i += 1) {
    const clip = audioClips[i];
    const url = resolveAudioUrl(clip);
    if (!url) continue;
    const buffer = await fetchAndDecode(ctx, url, input.signal);
    if (buffer) decoded.push({ clip, buffer });
    input.onProgress?.(((i + 1) / audioClips.length) * 0.5);
  }

  if (input.signal?.aborted) throw new DOMException('Export cancelled', 'AbortError');

  for (const { clip, buffer } of decoded) {
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.value = clip.volume ?? 1;
    source.connect(gain).connect(ctx.destination);

    const startSec = Math.max(0, (clip.startFrame - 1) / fps);
    const offsetSec = Math.max(0, (clip.offsetFrame ?? 0) / fps);
    const durationSec = clip.durationFrames / fps;

    if (startSec >= totalSeconds) continue;
    const playableDuration = Math.min(durationSec, totalSeconds - startSec);
    if (playableDuration <= 0) continue;

    source.start(startSec, offsetSec, playableDuration);
  }

  const rendered = await ctx.startRendering();
  if (input.signal?.aborted) throw new DOMException('Export cancelled', 'AbortError');
  input.onProgress?.(1);
  return { buffer: rendered, wavBlob: audioBufferToWav(rendered) };
}
