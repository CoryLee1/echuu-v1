import * as THREE from 'three';
import type { SceneEffectMode } from '../domain/sceneLayer';

const ORIGINAL_MATERIAL_KEY = '__oshiLayerOriginalMaterial';

type Mesh = THREE.Mesh & { material: THREE.Material | THREE.Material[] };

export function isMesh(object: THREE.Object3D): object is Mesh {
  return (object as Mesh).isMesh === true;
}

export function createSilhouetteMaterial(color: string): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color: new THREE.Color(color),
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: true,
  });
}

export function createOutlineMaterial(color: string): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color: new THREE.Color(color),
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
  });
}

export function applyLayerEffect(
  root: THREE.Object3D,
  effectMode: SceneEffectMode | undefined,
  effectColor: string | undefined,
): () => void {
  if (!effectMode || effectMode === 'none') {
    restoreOriginalMaterials(root);
    return () => {};
  }
  const color = effectColor ?? defaultColorFor(effectMode);
  const material = createMaterialForEffect(effectMode, color);
  if (!material) {
    restoreOriginalMaterials(root);
    return () => {};
  }
  root.traverse((child) => {
    if (!isMesh(child)) return;
    if (!child.userData[ORIGINAL_MATERIAL_KEY]) {
      child.userData[ORIGINAL_MATERIAL_KEY] = child.material;
    }
    child.material = material;
  });
  return () => {
    restoreOriginalMaterials(root);
    material.dispose();
  };
}

export function restoreOriginalMaterials(root: THREE.Object3D): void {
  root.traverse((child) => {
    if (!isMesh(child)) return;
    const original = child.userData[ORIGINAL_MATERIAL_KEY] as THREE.Material | THREE.Material[] | undefined;
    if (original) {
      child.material = original;
      delete child.userData[ORIGINAL_MATERIAL_KEY];
    }
  });
}

function defaultColorFor(mode: SceneEffectMode): string {
  if (mode === 'silhouette-black') return '#000000';
  if (mode === 'silhouette-white') return '#ffffff';
  if (mode === 'outline') return '#00ffff';
  return '#ffffff';
}

function createMaterialForEffect(mode: SceneEffectMode, color: string): THREE.Material | null {
  switch (mode) {
    case 'silhouette-white':
    case 'silhouette-black':
      return createSilhouetteMaterial(color);
    case 'outline':
      return createOutlineMaterial(color);
    case 'poster':
      return new THREE.MeshBasicMaterial({ color: new THREE.Color(color), transparent: true });
    default:
      return null;
  }
}
