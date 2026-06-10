import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { describe, expect, it } from 'vitest';
import { pickBodyMotionClipIndex } from './motionLoader';

const publicDir = resolve(__dirname, '../../../public');

function loadFbxAnimations(relativePath: string) {
  const buffer = readFileSync(resolve(publicDir, relativePath));
  const arrayBuffer = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);
  return new FBXLoader().parse(arrayBuffer, '').animations;
}

function summarizeClips(clips: ReturnType<typeof loadFbxAnimations>) {
  return clips.map((clip, index) => ({
    index,
    name: clip.name,
    duration: Number(clip.duration.toFixed(3)),
    tracks: clip.tracks.length,
    keys: clip.tracks.find((t) => t.name.endsWith('.quaternion'))?.times.length ?? 0,
  }));
}

describe('step2 FBX clip layout', () => {
  it('step2pure.fbx selects longest ArmatureAction take', () => {
    const clips = loadFbxAnimations('assets/animation/step2pure.fbx');
    const picked = clips[pickBodyMotionClipIndex(clips) ?? 0];
    expect(picked?.name).toMatch(/ArmatureAction/i);
    expect(picked?.duration).toBeGreaterThan(1);
  }, 30_000);

  it('step2.fbx selects step2|ArmatureAction (2.5s)', () => {
    const clips = loadFbxAnimations('assets/animation/step2.fbx');
    console.log('step2.fbx clips:', summarizeClips(clips));
    const index = pickBodyMotionClipIndex(clips);
    const picked = clips[index ?? 0];
    console.log('picked:', { index, name: picked?.name, duration: picked?.duration });
    expect(picked?.name).toBe('step2|ArmatureAction');
    expect(picked?.duration).toBe(2.5);
  }, 30_000);

  it('Running.fbx selects the Mixamo body clip for loading and previews', () => {
    const clips = loadFbxAnimations('assets/loading/Running.fbx');
    const index = pickBodyMotionClipIndex(clips);
    const picked = clips[index ?? 0];
    expect(picked?.tracks.some((track) => track.name.endsWith('.quaternion'))).toBe(true);
    expect(picked?.duration).toBeGreaterThan(0.5);
  }, 30_000);
});
