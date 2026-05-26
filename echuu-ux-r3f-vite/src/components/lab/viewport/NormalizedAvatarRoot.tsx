import { useLayoutEffect, useState, type ReactNode } from 'react';
import type { VRM } from '@pixiv/three-vrm';
import { computeAvatarNormalization } from './avatarNormalization';

export function NormalizedAvatarRoot({ vrm, children }: { vrm: VRM; children?: ReactNode }) {
  const [offset, setOffset] = useState<[number, number, number]>([0, 0, 0]);

  useLayoutEffect(() => {
    setOffset(computeAvatarNormalization(vrm).offset);
  }, [vrm]);

  return (
    <group name="AvatarNormalizationRoot" position={offset}>
      <primitive object={vrm.scene} />
      {children}
    </group>
  );
}
