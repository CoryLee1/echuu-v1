import { useFrame, useThree } from '@react-three/fiber';
import { CameraTrackBinding, type CameraAction } from 'dollycurve';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { CameraPreset, DrivenCameraPreset, RenderSettings, VrmBounds } from '../domain/types';
import { lensFromFov, type CameraKeySnapshot } from './cameraKeyframes';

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

/** Orbit / dolly look-at point; honors viewAnchorY relative to model bounds. */
export function getOrbitLookTarget(bounds: VrmBounds | null, settings: RenderSettings): [number, number, number] {
  const [cx, cy, cz] = getTransformedModelCenter(bounds, settings);
  const [, sy] = getScaledBoundsSize(bounds, settings);
  const viewY = cy + sy * settings.viewAnchorY;
  return [cx, viewY, cz];
}

/** Desired camera distance from look target for preset / free orbit modes. */
export function getOrbitRadius(bounds: VrmBounds | null, settings: RenderSettings): number {
  const [sx, sy, sz] = getScaledBoundsSize(bounds, settings);
  return Math.max(sx, sy, sz, 1) * settings.viewDistance;
}

export function buildOrbitTargets(bounds: VrmBounds | null, settings: RenderSettings) {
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
    front: { pos: [cx, viewY, cz - distance] as [number, number, number], target, up: [0, 1, 0] as [number, number, number], fov: 32 },
    back: { pos: [cx, viewY, cz + distance] as [number, number, number], target, up: [0, 1, 0] as [number, number, number], fov: 32 },
    left: { pos: [cx - distance, viewY, cz] as [number, number, number], target, up: [0, 1, 0] as [number, number, number], fov: 32 },
    right: { pos: [cx + distance, viewY, cz] as [number, number, number], target, up: [0, 1, 0] as [number, number, number], fov: 32 },
    top: { pos: [cx, verticalY + distance, cz] as [number, number, number], target: verticalTarget, up: [0, 0, -1] as [number, number, number], fov: 36 },
    bottom: { pos: [cx, verticalY - distance, cz] as [number, number, number], target: verticalTarget, up: [0, 0, 1] as [number, number, number], fov: 36 },
    orbit: {
      pos: [cx + diagonal, viewY + radius * 0.12, cz - diagonal] as [number, number, number],
      target,
      up: [0, 1, 0] as [number, number, number],
      fov: 34,
    },
  } as Record<DrivenCameraPreset, { pos: [number, number, number]; target: [number, number, number]; up: [number, number, number]; fov: number }>;
}

export function DollyCameraRig({
  action,
  enabled,
  timeSeconds,
  preset,
  bounds,
  settings,
  onCameraSnapshot,
}: {
  action: CameraAction;
  enabled: boolean;
  timeSeconds: number;
  preset: CameraPreset;
  bounds: VrmBounds | null;
  settings: RenderSettings;
  onCameraSnapshot?: (snapshot: CameraKeySnapshot) => void;
}) {
  const { camera } = useThree();
  const bindingRef = useRef<CameraTrackBinding | null>(null);
  const targetPositionRef = useRef(new THREE.Vector3());
  const targetUpRef = useRef(new THREE.Vector3(0, 1, 0));
  const lookTargetRef = useRef(new THREE.Vector3());
  const offsetRef = useRef(new THREE.Vector3());
  const worldUpRef = useRef(new THREE.Vector3(0, 1, 0));
  const snapshotRef = useRef<CameraKeySnapshot>({
    location: [0, 0, 0],
    rotationEuler: [0, 0, 0],
    lens: 35,
  });

  const orbitTargets = useMemo(
    () => buildOrbitTargets(bounds, settings),
    [
      bounds,
      settings.viewAnchorY,
      settings.viewDistance,
      settings.modelX,
      settings.modelY,
      settings.modelZ,
      settings.modelScale,
      settings.modelRotX,
      settings.modelRotY,
      settings.modelRotZ,
    ],
  );

  useEffect(() => {
    bindingRef.current = new CameraTrackBinding(camera as THREE.PerspectiveCamera, action);
  }, [action, camera]);

  useFrame(() => {
    const perspective = camera as THREE.PerspectiveCamera;
    const lookTarget = lookTargetRef.current.set(...getOrbitLookTarget(bounds, settings));
    const orbitRadius = getOrbitRadius(bounds, settings);

    if (enabled) {
      perspective.up.set(0, 1, 0);
      bindingRef.current?.evaluate(timeSeconds);
      const offset = offsetRef.current.copy(perspective.position).sub(lookTarget);
      if (offset.lengthSq() > 1e-6) {
        offset.setLength(orbitRadius);
        perspective.position.copy(lookTarget).add(offset);
      }
      perspective.lookAt(lookTarget);
      perspective.updateProjectionMatrix();
      const snapshot = snapshotRef.current;
      snapshot.location[0] = perspective.position.x;
      snapshot.location[1] = perspective.position.y;
      snapshot.location[2] = perspective.position.z;
      snapshot.rotationEuler[0] = perspective.rotation.x;
      snapshot.rotationEuler[1] = perspective.rotation.y;
      snapshot.rotationEuler[2] = perspective.rotation.z;
      snapshot.lens = lensFromFov(perspective.fov);
      onCameraSnapshot?.(snapshot);
      return;
    }
    if (preset === 'dollycurve' || preset === 'free') {
      perspective.up.lerp(worldUpRef.current, 0.16).normalize();
      const snapshot = snapshotRef.current;
      snapshot.location[0] = perspective.position.x;
      snapshot.location[1] = perspective.position.y;
      snapshot.location[2] = perspective.position.z;
      snapshot.rotationEuler[0] = perspective.rotation.x;
      snapshot.rotationEuler[1] = perspective.rotation.y;
      snapshot.rotationEuler[2] = perspective.rotation.z;
      snapshot.lens = lensFromFov(perspective.fov);
      onCameraSnapshot?.(snapshot);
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
    const snapshot = snapshotRef.current;
    snapshot.location[0] = perspective.position.x;
    snapshot.location[1] = perspective.position.y;
    snapshot.location[2] = perspective.position.z;
    snapshot.rotationEuler[0] = perspective.rotation.x;
    snapshot.rotationEuler[1] = perspective.rotation.y;
    snapshot.rotationEuler[2] = perspective.rotation.z;
    snapshot.lens = lensFromFov(perspective.fov);
    onCameraSnapshot?.(snapshot);
  });

  return null;
}
