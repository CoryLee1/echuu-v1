export type KeyframeInterp = 'linear' | 'hold' | 'ease';

export type Keyframe = {
  frame: number;
  value: number;
  interp?: KeyframeInterp;
};

export type KeyframeTrack = Keyframe[];

export function findKeyAt(track: KeyframeTrack, frame: number): Keyframe | undefined {
  return track.find((key) => key.frame === frame);
}

export function upsertKey(track: KeyframeTrack, key: Keyframe): KeyframeTrack {
  const filtered = track.filter((existing) => existing.frame !== key.frame);
  filtered.push(key);
  filtered.sort((a, b) => a.frame - b.frame);
  return filtered;
}

export function removeKeyAt(track: KeyframeTrack, frame: number): KeyframeTrack {
  return track.filter((key) => key.frame !== frame);
}

function easeInOut(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

export function sampleTrack(track: KeyframeTrack, frame: number): number | null {
  if (track.length === 0) return null;
  if (track.length === 1) return track[0].value;

  if (frame <= track[0].frame) return track[0].value;
  if (frame >= track[track.length - 1].frame) return track[track.length - 1].value;

  let prevIdx = 0;
  for (let i = 0; i < track.length - 1; i += 1) {
    if (track[i].frame <= frame && track[i + 1].frame > frame) {
      prevIdx = i;
      break;
    }
  }
  const prev = track[prevIdx];
  const next = track[prevIdx + 1];

  if ((prev.interp ?? 'linear') === 'hold') return prev.value;

  const span = next.frame - prev.frame;
  const t = span <= 0 ? 0 : (frame - prev.frame) / span;
  const eased = prev.interp === 'ease' ? easeInOut(t) : t;
  return prev.value + (next.value - prev.value) * eased;
}
