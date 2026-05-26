import { publicUrl } from '@/lib/publicUrl';
import type { AnimationItem } from '@/components/lab/domain/types';

export const CHARACTER_ANIMATION_ASSET_DIR = 'assets/animation';

const ANIMATION_FILE_NAMES = [
  'Aiming Gun.fbx',
  'Angry.fbx',
  'Arm Stretching.fbx',
  'Dismissing Gesture.fbx',
  'Female Dynamic Pose.fbx',
  'Female Laying Pose.fbx',
  'Idle.fbx',
  'Joyful Jump.fbx',
  'Kneeling Pointing.fbx',
  'Male Laying Pose.fbx',
  'Male Sitting Pose.fbx',
  'Running.fbx',
  'Shooting Arrow (1).fbx',
  'Sitting.fbx',
  'Standing Greeting (1).fbx',
  'Surprised.fbx',
  'Telling A Secret.fbx',
  'Thankful.fbx',
  'Thinking.fbx',
  'Thoughtful Head Shake.fbx',
] as const;

function animationIdFromFileName(fileName: string) {
  return fileName
    .replace(/\.[^.]+$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export const DEFAULT_CHARACTER_ANIMATIONS: AnimationItem[] = ANIMATION_FILE_NAMES.map((fileName) => ({
  id: animationIdFromFileName(fileName),
  name: fileName,
  url: publicUrl(`${CHARACTER_ANIMATION_ASSET_DIR}/${fileName}`),
}));
