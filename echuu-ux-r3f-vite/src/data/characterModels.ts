import { publicUrl } from '@/lib/publicUrl';
import type { CharacterItem } from '@/components/lab/domain/types';

export const CHARACTER_MODEL_ASSET_DIR = 'assets/charactermodel';

export const DEFAULT_CHARACTER_MODELS: CharacterItem[] = [
  { id: 'avatar-sample-b', name: 'AvatarSample_B.vrm', url: publicUrl(`${CHARACTER_MODEL_ASSET_DIR}/AvatarSample_B.vrm`) },
  { id: 'avatar-sample-c', name: 'AvatarSample_C.vrm', url: publicUrl(`${CHARACTER_MODEL_ASSET_DIR}/AvatarSample_C.vrm`) },
  { id: 'avatar-sample-x', name: 'AvatarSample_X.vrm', url: publicUrl(`${CHARACTER_MODEL_ASSET_DIR}/AvatarSample_X.vrm`) },
  { id: 'cory', name: 'corynorootbone.vrm', url: publicUrl(`${CHARACTER_MODEL_ASSET_DIR}/corynorootbone.vrm`) },
  { id: 'sample', name: 'sample.vrm', url: publicUrl(`${CHARACTER_MODEL_ASSET_DIR}/sample.vrm`) },
];
