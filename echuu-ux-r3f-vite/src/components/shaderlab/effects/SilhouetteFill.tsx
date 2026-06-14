import { useFrame, useThree } from '@react-three/fiber';
import { wrapEffect } from '@react-three/postprocessing';
import { useContext, useMemo, useRef, type ComponentType, type Ref } from 'react';
import * as THREE from 'three';
import { MediaContext } from '../media';
import { syncParamUniforms, type PostEffectProps } from './effectKit';
import { SilhouetteEffect, SILHOUETTE_PLACEHOLDER } from './silhouette';

const Wrapped = wrapEffect(SilhouetteEffect) as unknown as ComponentType<{ ref?: Ref<SilhouetteEffect> }>;

/**
 * Silhouette effect wrapper. Like `makePostEffect`, but also pumps the uploaded
 * "content" texture (image or video) from {@link MediaContext} into the shader
 * each frame so the VRM silhouette is filled with that media.
 */
export function SilhouetteFill({ controls, params, reducedMotion }: PostEffectProps) {
  const ref = useRef<SilhouetteEffect>(null);
  const { contentTexRef } = useContext(MediaContext);
  const paramsRef = useRef(params);
  paramsRef.current = params;
  const colorCache = useMemo(() => new Map<string, THREE.Color>(), []);
  const pointer = useThree((state) => state.pointer);

  useFrame((_, delta) => {
    const effect = ref.current;
    if (!effect) return;
    const u = effect.uniforms as Map<string, THREE.Uniform>;
    const scale = reducedMotion ? 0 : 1;
    u.get('uTimeScale')!.value = scale;
    u.get('uTime')!.value += Math.min(delta, 1 / 24) * scale;
    (u.get('uMouse')!.value as THREE.Vector2).set(pointer.x * 0.5 + 0.5, pointer.y * 0.5 + 0.5);
    syncParamUniforms(u, controls, paramsRef.current, colorCache);

    const tex = contentTexRef.current;
    u.get('uContent')!.value = tex ?? SILHOUETTE_PLACEHOLDER;
    u.get('uHasContent')!.value = tex ? 1 : 0;
    const image = tex?.image as { videoWidth?: number; videoHeight?: number; width?: number; height?: number } | undefined;
    if (image) {
      (u.get('uContentRes')!.value as THREE.Vector2).set(
        image.videoWidth || image.width || 1,
        image.videoHeight || image.height || 1,
      );
    }
  });

  return <Wrapped ref={ref} />;
}
