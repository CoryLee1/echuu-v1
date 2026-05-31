'use client';

import React, { useEffect, useRef } from 'react';
import { useEchuuWebSocket } from '@/hooks/use-echuu-websocket';
import { useEchuuConfigStore } from '@/stores/use-echuu-config-store';
import { createEchuuAudioQueue, normalizeAudioSource } from '@/lib/echuu-audio';
import { resolveEchuuMediaUrl } from '@/lib/echuu-client';

/**
 * 主应用内实时播放 ECHUU WebSocket 返回的语音，并同步 cue/playing 到 store（驱动 VRM 嘴型）。
 *
 * 音频-字幕同步策略：
 *   1. step 到达 → 暂存 pendingCaption 文本（不立即展示）
 *   2. onSegmentDuration → 先写入 echuuSegmentDurationMs
 *   3. onStart（audio.play 成功）→ 把 pendingCaption 写入 echuuCaptionText
 *   这样 CaptionTypewriter 拿到文本时，duration 一定已经就绪。
 */
export function EchuuLiveAudio() {
  const { currentStep } = useEchuuWebSocket();
  const setEchuuCue = useEchuuConfigStore((s) => s.setEchuuCue);
  const setEchuuAudioPlaying = useEchuuConfigStore((s) => s.setEchuuAudioPlaying);
  const setEchuuSegmentDurationMs = useEchuuConfigStore((s) => s.setEchuuSegmentDurationMs);
  const setEchuuCaptionText = useEchuuConfigStore((s) => s.setEchuuCaptionText);
  const echuuConfig = useEchuuConfigStore((s) => s.echuuConfig);

  /** 等待音频开始时要展示的字幕（含角色名前缀） */
  const pendingCaptionRef = useRef('');

  const audioQueueRef = useRef(
    createEchuuAudioQueue({
      onStart: () => {
        setEchuuAudioPlaying(true);
        // 音频真正开始播放 → 此时 duration 已就绪 → 把字幕推给 typewriter
        const caption = pendingCaptionRef.current;
        if (caption) {
          setEchuuCaptionText(caption);
        }
      },
      onEnd: () => {
        setEchuuAudioPlaying(false);
      },
      onError: () => {
        setEchuuAudioPlaying(false);
        // 音频失败时，仍然展示字幕（用 fallback 速度）
        const caption = pendingCaptionRef.current;
        if (caption) {
          setEchuuSegmentDurationMs(null);
          setEchuuCaptionText(caption);
        }
      },
      onSegmentDuration: (ms) => {
        // 音频元数据加载完 → 先写入时长（此时音频还没 play）
        setEchuuSegmentDurationMs(ms);
      },
    })
  );
  const lastEnqueuedKeyRef = useRef<string | null>(null);

  // Sync cue to store
  useEffect(() => {
    if (currentStep?.cue != null) {
      setEchuuCue(currentStep.cue);
    }
  }, [currentStep?.cue, setEchuuCue]);

  // Enqueue audio and prepare pending caption
  useEffect(() => {
    const step = currentStep?.step;
    const audioUrl = currentStep?.audio_url;
    const audioB64 = currentStep?.audio_b64;
    const speech = currentStep?.speech;
    if (step == null) return;

    // 后端现在发 audio_url（/audio/.. 静态文件）；audio_b64 为旧路径兜底。
    const src = audioUrl
      ? resolveEchuuMediaUrl(audioUrl)
      : audioB64
        ? normalizeAudioSource(audioB64)
        : '';

    const key = `${step}-${src ? src.slice(-32) : 'no-audio'}`;
    if (lastEnqueuedKeyRef.current === key) return;
    lastEnqueuedKeyRef.current = key;

    // 组装字幕文本
    const captionText = speech
      ? `${echuuConfig.characterName}：${speech}`
      : '';
    pendingCaptionRef.current = captionText;

    if (src) {
      // 清除上一句的 duration，等新音频 onloadedmetadata 重新设置
      setEchuuSegmentDurationMs(null);
      audioQueueRef.current.enqueue(src);
    } else {
      // 没有音频 → 直接展示字幕（用 fallback 速度）
      if (captionText) {
        setEchuuSegmentDurationMs(null);
        setEchuuCaptionText(captionText);
      }
      if (speech && process.env.NODE_ENV === 'development') {
        console.warn('[EchuuLiveAudio] Step has speech but no audio_url/audio_b64 – backend TTS may have failed');
      }
    }
  }, [currentStep?.step, currentStep?.audio_url, currentStep?.audio_b64, currentStep?.speech, echuuConfig.characterName, setEchuuSegmentDurationMs, setEchuuCaptionText]);

  // Cleanup
  useEffect(() => {
    return () => {
      audioQueueRef.current.stop();
      setEchuuAudioPlaying(false);
      setEchuuCaptionText('');
    };
  }, [setEchuuAudioPlaying, setEchuuCaptionText]);

  return null;
}
