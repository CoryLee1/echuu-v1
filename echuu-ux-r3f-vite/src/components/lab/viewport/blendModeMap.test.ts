import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { applyBlendingToMaterial, applyBlendingToObject, resolveBlending } from './blendModeMap';

describe('blendModeMap', () => {
  it('resolveBlending maps known modes', () => {
    expect(resolveBlending('normal').blending).toBe(THREE.NormalBlending);
    expect(resolveBlending('additive').blending).toBe(THREE.AdditiveBlending);
    expect(resolveBlending('multiply').blending).toBe(THREE.MultiplyBlending);
    expect(resolveBlending('screen').blending).toBe(THREE.CustomBlending);
    expect(resolveBlending('overlay').blending).toBe(THREE.NormalBlending);
  });

  it('applyBlendingToMaterial sets transparent when opacity < 1', () => {
    const material = new THREE.MeshBasicMaterial();
    applyBlendingToMaterial(material, 'normal', 0.5);
    expect(material.transparent).toBe(true);
    expect(material.opacity).toBe(0.5);
  });

  it('applyBlendingToMaterial keeps opaque normal at 1', () => {
    const material = new THREE.MeshBasicMaterial();
    applyBlendingToMaterial(material, 'normal', 1);
    expect(material.transparent).toBe(false);
    expect(material.opacity).toBe(1);
  });

  it('preserves transparent VRM facial materials for normal fully opaque layers', () => {
    const iris = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85 });
    applyBlendingToMaterial(iris, 'normal', 1);
    expect(iris.transparent).toBe(true);
    expect(iris.opacity).toBe(0.85);
  });

  it('restores the original material state after a layer opacity override is removed', () => {
    const iris = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85 });
    applyBlendingToMaterial(iris, 'normal', 0.4);
    expect(iris.opacity).toBeCloseTo(0.34);
    applyBlendingToMaterial(iris, 'normal', 1);
    expect(iris.transparent).toBe(true);
    expect(iris.opacity).toBe(0.85);
  });

  it('additive mode forces transparency regardless of opacity', () => {
    const material = new THREE.MeshBasicMaterial();
    applyBlendingToMaterial(material, 'additive', 1);
    expect(material.transparent).toBe(true);
    expect(material.blending).toBe(THREE.AdditiveBlending);
  });

  it('applyBlendingToObject walks meshes and applies', () => {
    const root = new THREE.Group();
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshBasicMaterial();
    const mesh = new THREE.Mesh(geo, mat);
    root.add(mesh);
    applyBlendingToObject(root, 'multiply', 0.7);
    expect(mat.opacity).toBe(0.7);
    expect(mat.blending).toBe(THREE.MultiplyBlending);
  });

  it('handles material arrays', () => {
    const root = new THREE.Group();
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat1 = new THREE.MeshBasicMaterial();
    const mat2 = new THREE.MeshBasicMaterial();
    const mesh = new THREE.Mesh(geo, [mat1, mat2]);
    root.add(mesh);
    applyBlendingToObject(root, 'additive', 0.5);
    expect(mat1.blending).toBe(THREE.AdditiveBlending);
    expect(mat2.blending).toBe(THREE.AdditiveBlending);
  });

  it('clamps opacity to [0, 1]', () => {
    const material = new THREE.MeshBasicMaterial();
    applyBlendingToMaterial(material, 'normal', 2);
    expect(material.opacity).toBe(1);
    applyBlendingToMaterial(material, 'normal', -1);
    expect(material.opacity).toBe(0);
  });
});
