import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { applyLayerEffect, createOutlineMaterial, createSilhouetteMaterial } from './layerEffectMaterial';

describe('layerEffectMaterial', () => {
  it('createSilhouetteMaterial uses color and DoubleSide', () => {
    const mat = createSilhouetteMaterial('#ff0000');
    expect((mat.color as THREE.Color).getHex()).toBe(0xff0000);
    expect(mat.side).toBe(THREE.DoubleSide);
    expect(mat.transparent).toBe(true);
  });

  it('createOutlineMaterial uses BackSide', () => {
    const mat = createOutlineMaterial('#00ffff');
    expect(mat.side).toBe(THREE.BackSide);
  });

  it('applyLayerEffect with none restores originals', () => {
    const root = new THREE.Group();
    const original = new THREE.MeshBasicMaterial({ color: 0xff00ff });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), original);
    root.add(mesh);
    applyLayerEffect(root, 'none', undefined);
    expect(mesh.material).toBe(original);
  });

  it('applyLayerEffect swaps to silhouette material', () => {
    const root = new THREE.Group();
    const original = new THREE.MeshBasicMaterial({ color: 0xff00ff });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), original);
    root.add(mesh);
    applyLayerEffect(root, 'silhouette-white', undefined);
    expect(mesh.material).not.toBe(original);
    expect((mesh.material as THREE.MeshBasicMaterial).color.getHex()).toBe(0xffffff);
  });

  it('cleanup function restores materials', () => {
    const root = new THREE.Group();
    const original = new THREE.MeshBasicMaterial({ color: 0x123456 });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), original);
    root.add(mesh);
    const dispose = applyLayerEffect(root, 'silhouette-black', undefined);
    expect(mesh.material).not.toBe(original);
    dispose();
    expect(mesh.material).toBe(original);
  });
});
