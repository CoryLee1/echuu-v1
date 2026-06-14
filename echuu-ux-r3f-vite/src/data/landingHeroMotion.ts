import type { AnimationItem } from '@/components/lab/domain/types';
import { NAKED_CHARACTER_MODEL } from './characterModels';
import { VROID_ANIMATIONS } from './vroidAnimations';

function requireLandingMotion(name: string): AnimationItem {
  const item = VROID_ANIMATIONS.find((motion) => motion.name === name);
  if (!item) throw new Error(`Missing landing hero motion: ${name}`);
  return item;
}

export const LANDING_FRONT_TUCK_FLIP_MODEL = NAKED_CHARACTER_MODEL;
export const LANDING_FRONT_TUCK_FLIP_MOTION = requireLandingMotion('emote_front_tuck_flip');
