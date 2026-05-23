import { useEffect, useRef } from 'react';

export type AudioClipSpec = {
  id: string;
  url: string;
  startFrame: number;
  durationFrames: number;
  offsetFrame?: number;
  enabled?: boolean;
  volume?: number;
};

type Props = {
  clips: AudioClipSpec[];
  currentFrame: number;
  fps: number;
  playing: boolean;
};

type AudioRecord = {
  audio: HTMLAudioElement;
  url: string;
};

/**
 * Plays audio clips placed on audio tracks in sync with the timeline.
 * Mounts in the React tree but renders nothing.
 */
export function AudioEngine({ clips, currentFrame, fps, playing }: Props) {
  const cache = useRef<Map<string, AudioRecord>>(new Map());
  const lastFrameRef = useRef(currentFrame);
  const lastPlayingRef = useRef(playing);

  useEffect(() => {
    const cacheMap = cache.current;
    const wanted = new Set<string>();

    for (const clip of clips) {
      if (clip.enabled === false) continue;
      wanted.add(clip.id);
      let record = cacheMap.get(clip.id);
      if (!record || record.url !== clip.url) {
        if (record) {
          record.audio.pause();
          record.audio.src = '';
        }
        const audio = new Audio(clip.url);
        audio.preload = 'auto';
        audio.volume = clip.volume ?? 1;
        record = { audio, url: clip.url };
        cacheMap.set(clip.id, record);
      }
      const audio = record.audio;
      const startFrame = clip.startFrame;
      const endFrame = clip.startFrame + clip.durationFrames;
      const inside = currentFrame >= startFrame && currentFrame < endFrame;
      const localSeconds = ((currentFrame - startFrame) + (clip.offsetFrame ?? 0)) / fps;
      const frameDelta = Math.abs(currentFrame - lastFrameRef.current);
      const scrubbed = frameDelta > 4;

      if (!inside) {
        if (!audio.paused) audio.pause();
        continue;
      }

      if (
        scrubbed ||
        playing !== lastPlayingRef.current ||
        Number.isFinite(audio.duration) && Math.abs(audio.currentTime - localSeconds) > 0.3
      ) {
        try {
          audio.currentTime = Math.max(0, localSeconds);
        } catch {
          // metadata not yet loaded
        }
      }

      if (typeof clip.volume === 'number' && Math.abs(audio.volume - clip.volume) > 0.01) {
        audio.volume = Math.max(0, Math.min(1, clip.volume));
      }

      if (playing) {
        if (audio.paused) {
          void audio.play().catch(() => undefined);
        }
      } else if (!audio.paused) {
        audio.pause();
      }
    }

    for (const [id, record] of cacheMap.entries()) {
      if (!wanted.has(id)) {
        record.audio.pause();
        record.audio.src = '';
        cacheMap.delete(id);
      }
    }

    lastFrameRef.current = currentFrame;
    lastPlayingRef.current = playing;
  }, [clips, currentFrame, fps, playing]);

  useEffect(() => {
    const cacheMap = cache.current;
    return () => {
      for (const record of cacheMap.values()) {
        record.audio.pause();
        record.audio.src = '';
      }
      cacheMap.clear();
    };
  }, []);

  return null;
}
