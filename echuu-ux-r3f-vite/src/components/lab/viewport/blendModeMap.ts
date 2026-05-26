import * as THREE from 'three';
import type { SceneBlendMode } from '../domain/sceneLayer';

export type BlendingTuple = {
  blending: THREE.Blending;
  blendSrc?: THREE.BlendingSrcFactor;
  blendDst?: THREE.BlendingDstFactor;
  blendEquation?: THREE.BlendingEquation;
};

type OriginalBlendState = {
  blending: THREE.Blending;
  blendSrc: THREE.BlendingSrcFactor;
  blendDst: THREE.BlendingDstFactor;
  blendEquation: THREE.BlendingEquation;
  transparent: boolean;
  opacity: number;
};

const ORIGINAL_BLEND_KEY = '__oshiOriginalBlendState';

export function resolveBlending(mode: SceneBlendMode): BlendingTuple {
  switch (mode) {
    case 'additive':
      return { blending: THREE.AdditiveBlending };
    case 'multiply':
      return { blending: THREE.MultiplyBlending };
    case 'screen':
      return {
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcColorFactor,
        blendEquation: THREE.AddEquation,
      };
    case 'overlay':
    case 'normal':
    default:
      return { blending: THREE.NormalBlending };
  }
}

export function applyBlendingToMaterial(material: THREE.Material, mode: SceneBlendMode, opacity: number): void {
  const metadata = material.userData as { [ORIGINAL_BLEND_KEY]?: OriginalBlendState };
  if (!metadata[ORIGINAL_BLEND_KEY]) {
    metadata[ORIGINAL_BLEND_KEY] = {
      blending: material.blending,
      blendSrc: material.blendSrc,
      blendDst: material.blendDst,
      blendEquation: material.blendEquation,
      transparent: material.transparent,
      opacity: material.opacity,
    };
  }
  const original = metadata[ORIGINAL_BLEND_KEY];
  const layerOpacity = Math.max(0, Math.min(1, opacity));
  if (mode === 'normal' && layerOpacity === 1) {
    material.blending = original.blending;
    material.blendSrc = original.blendSrc;
    material.blendDst = original.blendDst;
    material.blendEquation = original.blendEquation;
    material.transparent = original.transparent;
    material.opacity = original.opacity;
    material.needsUpdate = true;
    return;
  }
  const tuple = resolveBlending(mode);
  material.blending = tuple.blending;
  if (tuple.blendSrc !== undefined) material.blendSrc = tuple.blendSrc;
  if (tuple.blendDst !== undefined) material.blendDst = tuple.blendDst;
  if (tuple.blendEquation !== undefined) material.blendEquation = tuple.blendEquation;
  material.transparent = original.transparent || layerOpacity < 1 || mode !== 'normal';
  material.opacity = original.opacity * layerOpacity;
  material.needsUpdate = true;
}

export function applyBlendingToObject(root: THREE.Object3D, mode: SceneBlendMode, opacity: number): void {
  root.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    const material = mesh.material;
    if (Array.isArray(material)) {
      material.forEach((entry) => applyBlendingToMaterial(entry, mode, opacity));
    } else if (material) {
      applyBlendingToMaterial(material as THREE.Material, mode, opacity);
    }
  });
}
