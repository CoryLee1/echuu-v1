import { useFrame, useThree } from '@react-three/fiber';
import { CameraTrackBinding, type CameraAction } from 'dollycurve';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import type { CameraPreset, DrivenCameraPreset, RenderSettings, VrmBounds } from '../domain/types';

export function getTransformedModelCenter(bounds: VrmBounds | null, settings: RenderSettings): [number, number, number] {
  if (!bounds) return [settings.modelX, settings.modelY + 1.25, settings.modelZ];
  return [
    bounds.center[0] * settings.modelScale + settings.modelX,
    bounds.center[1] * settings.modelScale + settings.modelY,
    bounds.center[2] * settings.modelScale + settings.modelZ,
  ];
}

function getScaledBoundsSize(bounds: VrmBounds | null, settings: RenderSettings): [number, number, number] {
  if (!bounds) return [1, 1.8, 1];
  return [
    Math.max(bounds.size[0] * settings.modelScale, 0.01),
    Math.max(bounds.size[1] * settings.modelScale, 0.01),
    Math.max(bounds.size[2] * settings.modelScale, 0.01),
  ];
}

export function DollyCameraRig({
  action,
  enabled,
  timeSeconds,
  preset,
  bounds,
  settings,
}: {
  action: CameraAction;
  enabled: boolean;
  timeSeconds: number;
  preset: CameraPreset;
  bounds: VrmBounds | null;
  settings: RenderSettings;
}) {
  const { camera } = useThree();
  const bindingRef = useRef<CameraTrackBinding | null>(null);
  const targetPositionRef = useRef(new THREE.Vector3());
  const targetUpRef = useRef(new THREE.Vector3(0, 1, 0));
  const worldUpRef = useRef(new THREE.Vector3(0, 1, 0));
  const orbitTargets = (() => {
    const [cx, cy, cz] = getTransformedModelCenter(bounds, settings);
    const [sx, sy, sz] = getScaledBoundsSize(bounds, settings);
    const radius = Math.max(sx, sy, sz, 1);
    const viewY = cy + sy * settings.viewAnchorY;
    const verticalY = cy + sy * settings.viewAnchorY * 0.45;
    const distance = radius * settings.viewDistance;
    const diagonal = radius * settings.viewDistance * 0.62;
    const target: [number, number, number] = [cx, viewY, cz];
    const verticalTarget: [number, number, number] = [cx, verticalY, cz];
    return {
      front: { pos: [cx, viewY, cz - distance], target, up: [0, 1, 0], fov: 32 },
      back: { pos: [cx, viewY, cz + distance], target, up: [0, 1, 0], fov: 32 },
      left: { pos: [cx - distance, viewY, cz], target, up: [0, 1, 0], fov: 32 },
      right: { pos: [cx + distance, viewY, cz], target, up: [0, 1, 0], fov: 32 },
      top: { pos: [cx, verticalY + distance, cz], target: verticalTarget, up: [0, 0, -1], fov: 36 },
      bottom: { pos: [cx, verticalY - distance, cz], target: verticalTarget, up: [0, 0, 1], fov: 36 },
      orbit: { pos: [cx + diagonal, viewY + radius * 0.12, cz - diagonal], target, up: [0, 1, 0], fov: 34 },
    } as Record<DrivenCameraPreset, { pos: [number, number, number]; target: [number, number, number]; up: [number, number, number]; fov: number }>;
  })();

  useEffect(() => {
    bindingRef.current = new CameraTrackBinding(camera as THREE.PerspectiveCamera, action);
  }, [action, camera]);

  useFrame(() => {
    const perspective = camera as THREE.PerspectiveCamera;
    if (enabled) {
      perspective.up.set(0, 1, 0);
      bindingRef.current?.evaluate(timeSeconds);
      perspective.lookAt(0, 1.25, 0);
      perspective.updateProjectionMatrix();
      return;
    }
    if (preset === 'dollycurve' || preset === 'free') {
      perspective.up.lerp(worldUpRef.current, 0.16).normalize();
      return;
    }
    const next = orbitTargets[preset];
    targetPositionRef.current.set(...next.pos);
    targetUpRef.current.set(...next.up);
    perspective.position.lerp(targetPositionRef.current, 0.08);
    perspective.up.lerp(targetUpRef.current, 0.16).normalize();
    perspective.fov = THREE.MathUtils.lerp(perspective.fov, next.fov, 0.08);
    perspective.lookAt(...next.target);
    perspective.updateProjectionMatrix();
  });

  return null;
}
