import type { AnimationItem } from '@/components/lab/domain/types';
import { VROID_ALL } from './vroidAnimations';

export type StreamMotionState =
  | 'onboarding-step2'
  | 'onboarding-step3'
  | 'greet'
  | 'idle'
  | 'listening'
  | 'thinking'
  | 'speaking'
  | 'reacting'
  | 'danmaku'
  | 'success';

export type StreamMotionSpec = {
  state: StreamMotionState;
  animation: AnimationItem;
  loop: boolean;
  mirrored?: boolean;
};

export type EchuuAgentMotionHint = Partial<{
  state: StreamMotionState;
  clip: string;
  animation_id: string;
  loop: boolean;
}>;

export type EchuuAgentEventLike = Partial<{
  type: string;
  motion: EchuuAgentMotionHint | null;
  unit: Partial<{
    axis: string;
    density: string;
    rupture_kind: string | null;
  }> | null;
  line: Partial<{
    stage: string;
    is_rupture: boolean;
  }> | null;
  is_danmaku_response: boolean;
}>;

const motionByName = new Map<string, AnimationItem>();
const motionById = new Map<string, AnimationItem>();
const motionByNormalizedName = new Map<string, AnimationItem>();

function normalizeMotionKey(name: string) {
  const withoutPath = name.split(/[\\/]/).pop() ?? name;
  return withoutPath
    .replace(/\.(vrma|fbx|glb|gltf)$/i, '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_');
}

for (const item of VROID_ALL) {
  if (!motionByName.has(item.name)) motionByName.set(item.name, item);
  motionById.set(item.id, item);
  const normalized = normalizeMotionKey(item.name);
  if (!motionByNormalizedName.has(normalized)) motionByNormalizedName.set(normalized, item);
}

function requireMotion(name: string): AnimationItem {
  const item = motionByName.get(name);
  if (!item) throw new Error(`Missing VRoid motion: ${name}`);
  return item;
}

function findMotion(name: string): AnimationItem | null {
  const normalized = normalizeMotionKey(name);
  return motionByName.get(name) ?? motionByNormalizedName.get(normalized) ?? null;
}

function pickBySeed<T>(items: readonly T[], seed = 0): T {
  return items[Math.abs(Math.trunc(seed)) % items.length];
}

export const ONBOARDING_STEP2_GUIDANCE_MOTION = requireMotion('spot_gazing_up_2');
export const ONBOARDING_STEP2_GUIDANCE_MIRRORED = true;
export const ONBOARDING_STEP3_TOPIC_MOTION = requireMotion('spot_target_locked');

export const STREAM_GREET_MOTIONS = [
  requireMotion('greet_00'),
  requireMotion('greet_02'),
  requireMotion('greet_03'),
] as const;

export const STREAM_IDLE_MOTIONS = [
  requireMotion('Hub_Idle01'),
  requireMotion('Hub_Idle02'),
  requireMotion('Hub_Idle03'),
  requireMotion('Hub_Idle04'),
] as const;

export const STREAM_SUCCESS_MOTION = requireMotion('WIN00');

const STREAM_REACTION_MOTIONS = [
  requireMotion('emote_hey'),
  requireMotion('elated'),
  requireMotion('determined'),
  requireMotion('lmao'),
] as const;

const STREAM_THINKING_MOTIONS = [
  requireMotion('spot_gazing_up_2'),
  requireMotion('spot_gazing_up_1'),
  requireMotion('WAIT00'),
  requireMotion('WAIT01'),
] as const;

const STREAM_DANMAKU_MOTIONS = [
  requireMotion('emote_hey'),
  requireMotion('finger_gun'),
] as const;

export function pickStreamGreeting(seed = Date.now()) {
  return pickBySeed(STREAM_GREET_MOTIONS, seed);
}

export function pickStreamIdle(seed = 0) {
  return pickBySeed(STREAM_IDLE_MOTIONS, seed);
}

export function resolveStreamMotionFromAgentEvent(event: EchuuAgentEventLike | null | undefined): StreamMotionSpec {
  const hintedById = event?.motion?.animation_id ? motionById.get(event.motion.animation_id) : null;
  const hintedMotion = hintedById ?? (event?.motion?.clip ? findMotion(event.motion.clip) : null);
  if (hintedMotion) {
    return {
      state: event?.motion?.state ?? 'speaking',
      animation: hintedMotion,
      loop: event?.motion?.loop ?? (event?.motion?.state === 'idle'),
    };
  }

  if (event?.motion?.state === 'greet') {
    return { state: 'greet', animation: pickStreamGreeting(0), loop: false };
  }

  if (event?.motion?.state === 'idle') {
    return { state: 'idle', animation: pickStreamIdle(0), loop: true };
  }

  if (event?.motion?.state === 'success' || /victory|win/i.test(event?.motion?.clip ?? '')) {
    return { state: 'success', animation: STREAM_SUCCESS_MOTION, loop: false };
  }

  if (event?.type === 'stream_success') {
    return { state: 'success', animation: STREAM_SUCCESS_MOTION, loop: false };
  }

  if (event?.is_danmaku_response || event?.line?.stage === 'danmaku') {
    return { state: 'danmaku', animation: pickBySeed(STREAM_DANMAKU_MOTIONS, 0), loop: false };
  }

  if (event?.line?.is_rupture || event?.unit?.rupture_kind) {
    return { state: 'reacting', animation: requireMotion('lmao'), loop: false };
  }

  if (event?.line?.stage === 'intro') {
    return { state: 'greet', animation: pickStreamGreeting(0), loop: false };
  }

  if (event?.unit?.axis === 'planning' || event?.line?.stage === 'setup') {
    return { state: 'thinking', animation: pickBySeed(STREAM_THINKING_MOTIONS, 0), loop: false };
  }

  if (event?.line?.stage === 'listening') {
    return { state: 'listening', animation: requireMotion('spot_target_locked'), loop: false };
  }

  if (event?.line?.stage === 'idle') {
    return { state: 'idle', animation: pickStreamIdle(0), loop: true };
  }

  return {
    state: 'speaking',
    animation: pickBySeed(STREAM_REACTION_MOTIONS, (event?.line?.stage ?? '').length),
    loop: false,
  };
}
