type PlaybackCallbacks = {
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (error: unknown) => void;
  /** 当前段音频时长（ms），用于 caption 与声音同步 */
  onSegmentDuration?: (durationMs: number) => void;
};

const DEFAULT_MIME = 'audio/wav';

function base64ToBytes(b64: string): Uint8Array {
  try {
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return new Uint8Array();
  }
}

function detectAudioMime(bytes: Uint8Array): string {
  if (bytes.length < 4) return DEFAULT_MIME;
  // WAV: "RIFF"...."WAVE"
  if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46) {
    return 'audio/wav';
  }
  // MP3: "ID3" or 0xFF 0xFB
  if (bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) {
    return 'audio/mpeg';
  }
  if (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0) {
    return 'audio/mpeg';
  }
  return DEFAULT_MIME;
}

export function normalizeAudioSource(audioB64: string): string {
  if (!audioB64) return '';
  if (audioB64.startsWith('data:audio/')) return audioB64;
  const bytes = base64ToBytes(audioB64.slice(0, 2048));
  const mime = detectAudioMime(bytes);
  return `data:${mime};base64,${audioB64}`;
}

/** 段与段之间的自然停顿（ms），避免语音糊成一片、留出喘气和弹幕互动的空间 */
const SEGMENT_GAP_MS = 3500;

class EchuuAudioQueue {
  /** 队列里存的是「可直接播放的源」：绝对 URL 或 data: URI */
  private queue: string[] = [];
  private audio: HTMLAudioElement | null = null;
  private callbacks: PlaybackCallbacks;
  private isPlaying = false;
  private gapTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(callbacks: PlaybackCallbacks) {
    this.callbacks = callbacks;
  }

  /** src 必须是已就绪的播放源（绝对 URL 或 data:URI），调用方负责归一化 */
  enqueue(src: string) {
    if (!src) return;
    this.queue.push(src);
    if (!this.isPlaying) {
      this.playNext();
    }
  }

  stop() {
    if (this.gapTimer) {
      clearTimeout(this.gapTimer);
      this.gapTimer = null;
    }
    if (this.audio) {
      this.audio.pause();
      this.audio.src = '';
    }
    this.queue = [];
    this.isPlaying = false;
    this.callbacks.onEnd?.();
  }

  /** 一段结束 → 留 SEGMENT_GAP_MS 的停顿再播下一段（不截断、有呼吸感） */
  private scheduleNext() {
    if (this.gapTimer) clearTimeout(this.gapTimer);
    if (this.queue.length === 0) {
      // 没有后续段：直接结束，不必空等
      this.isPlaying = false;
      this.callbacks.onEnd?.();
      return;
    }
    this.gapTimer = setTimeout(() => {
      this.gapTimer = null;
      this.playNext();
    }, SEGMENT_GAP_MS);
  }

  private playNext() {
    const next = this.queue.shift();
    if (!next) {
      this.isPlaying = false;
      this.callbacks.onEnd?.();
      return;
    }

    const audio = new Audio(next);
    this.audio = audio;
    this.isPlaying = true;

    // 元数据加载 → 先发送 duration（在 play 之前就绪）
    audio.onloadedmetadata = () => {
      const durationMs = Number.isFinite(audio.duration) ? audio.duration * 1000 : 0;
      if (durationMs > 0) this.callbacks.onSegmentDuration?.(durationMs);
    };

    audio.onended = () => {
      this.scheduleNext();
    };

    audio.onerror = (event) => {
      this.callbacks.onError?.(event);
      this.scheduleNext();
    };

    // play() 返回 Promise — resolve 时音频真正开始播放，此时 metadata 已就绪
    audio.play().then(() => {
      // 音频真正开始播放 → 通知上层
      this.callbacks.onStart?.();
    }).catch((error) => {
      this.callbacks.onError?.(error);
      this.scheduleNext();
    });
  }
}

export function createEchuuAudioQueue(callbacks: PlaybackCallbacks) {
  return new EchuuAudioQueue(callbacks);
}
