import * as THREE from 'three';
import {
  CAROUSEL_BODY_HEIGHT,
  CAROUSEL_SLOT_SPACING,
  CAROUSEL_STAGE_LIFT,
  CENTER_SLOT_SCALE,
  WING_FAR_SCALE,
  CAMERA_Y_DROP,
  CAMERA_LOOK_AT_RATIO,
} from './obCarouselConstants';

export type CameraFrame = {
  position: THREE.Vector3;
  lookAt: THREE.Vector3;
  fov: number;
  near?: number;
  far?: number;
};

/**
 * Blender Camera.002 — onboarding step2 引导结束机位（guidancestep2 场景）。
 * Location (m): X -0.15834, Y -0.37348, Z 1.2962
 * Rotation XYZ Euler (deg): 60.934, 0.000146, -28.267
 * Lens: 19.97 mm, sensor 36 mm (full frame), clip 0.001–1038 m
 */
export const BLENDER_STEP2_CAMERA = {
  location: new THREE.Vector3(-0.15834, -0.37348, 1.2962),
  rotationDeg: new THREE.Vector3(60.934, 0.000146, -28.267),
  focalLengthMm: 19.97,
  /** Full-frame sensor height for vertical FOV (Blender 36×24 mm). */
  sensorHeightMm: 24,
  near: 0.001,
  far: 1038,
} as const;

/** Blender Z-up → Three.js Y-up position. */
export function blenderPositionToThree(v: THREE.Vector3) {
  return new THREE.Vector3(v.x, v.z, -v.y);
}

/** Blender XYZ Euler (Z-up) → Three.js camera quaternion (Y-up, -Z forward). */
export function blenderCameraRotationToThreeQuaternion(rotationDeg: THREE.Vector3) {
  const euler = new THREE.Euler(
    THREE.MathUtils.degToRad(rotationDeg.x),
    THREE.MathUtils.degToRad(rotationDeg.y),
    THREE.MathUtils.degToRad(rotationDeg.z),
    'XYZ',
  );
  const cameraQuat = new THREE.Quaternion().setFromEuler(euler);
  const zUpToYUp = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
  return zUpToYUp.multiply(cameraQuat);
}

export function focalLengthToVerticalFovDeg(focalLengthMm: number, sensorHeightMm: number) {
  return THREE.MathUtils.radToDeg(2 * Math.atan(sensorHeightMm / (2 * focalLengthMm)));
}

/** Step2 肖像机位 — 与 Blender 中角色在原点时 Camera.002 对齐（Three 坐标）。 */
export function step2PortraitCameraFrameLocal(): CameraFrame {
  const position = blenderPositionToThree(BLENDER_STEP2_CAMERA.location);
  const quaternion = blenderCameraRotationToThreeQuaternion(BLENDER_STEP2_CAMERA.rotationDeg);
  const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(quaternion);
  const lookAt = position.clone().add(forward);

  return {
    position,
    lookAt,
    fov: focalLengthToVerticalFovDeg(
      BLENDER_STEP2_CAMERA.focalLengthMm,
      BLENDER_STEP2_CAMERA.sensorHeightMm,
    ),
    near: BLENDER_STEP2_CAMERA.near,
    far: BLENDER_STEP2_CAMERA.far,
  };
}

/**
 * 将 Blender 机位平移到角色根节点世界坐标（Blender 里角色在原点时的相对关系）。
 */
/** Step2 Persona 机位运行时微调 — 贴近参考图的大头近景，右侧留 UI 云朵空间。 */
export function tuneStep2PortraitCameraFrame(frame: CameraFrame): CameraFrame {
  const position = frame.position.clone();
  const lookAt = frame.lookAt.clone();
  const viewDir = position.clone().sub(lookAt);
  const distance = viewDir.length();
  if (distance > 1e-4) {
    viewDir.normalize();
    position.addScaledVector(viewDir, -0.14);
  }
  position.x -= 0.36;
  lookAt.x -= 0.2;
  position.y += 0.28;
  lookAt.y += 0.24;

  return {
    ...frame,
    position,
    lookAt,
    fov: frame.fov * 0.82,
  };
}

export function step2PortraitCameraFrameAtCharacterRoot(characterRootWorld: THREE.Vector3): CameraFrame {
  const local = step2PortraitCameraFrameLocal();
  return tuneStep2PortraitCameraFrame({
    ...local,
    position: local.position.clone().add(characterRootWorld),
    lookAt: local.lookAt.clone().add(characterRootWorld),
  });
}

/** Step3 Topic 机位 — 更近、更低一点，让角色脸部成为背景主体。 */
export function step3TopicCameraFrameAtCharacterRoot(characterRootWorld: THREE.Vector3): CameraFrame {
  const frame = step2PortraitCameraFrameAtCharacterRoot(characterRootWorld);
  const position = frame.position.clone();
  const lookAt = frame.lookAt.clone();
  const viewDir = position.clone().sub(lookAt);
  if (viewDir.length() > 1e-4) {
    viewDir.normalize();
    position.addScaledVector(viewDir, -0.42);
  }
  position.x -= 0.2;
  lookAt.x -= 0.16;
  position.y += 0.08;
  lookAt.y += 0.1;

  return {
    ...frame,
    position,
    lookAt,
    fov: frame.fov * 0.78,
  };
}

export function getObjectWorldPosition(object: THREE.Object3D) {
  object.updateWorldMatrix(true, false);
  return object.getWorldPosition(new THREE.Vector3());
}

export function carouselCameraFrame(aspect: number): CameraFrame {
  const focusY = CAROUSEL_BODY_HEIGHT * 0.5 + CAROUSEL_STAGE_LIFT;
  const visibleHeight = CAROUSEL_BODY_HEIGHT * CENTER_SLOT_SCALE * 1.38;
  const fov = 46;
  const fovRad = (fov * Math.PI) / 180;
  const verticalDistance = visibleHeight / 2 / Math.tan(fovRad / 2);

  const halfSpan = 2 * CAROUSEL_SLOT_SPACING + WING_FAR_SCALE * 0.38;
  const horizontalFov = 2 * Math.atan(Math.tan(fovRad / 2) * Math.max(aspect, 0.85));
  const horizontalDistance = halfSpan / Math.tan(horizontalFov / 2);

  const distance = Math.max(verticalDistance, horizontalDistance) * 0.96;

  return {
    position: new THREE.Vector3(0, focusY - CAMERA_Y_DROP, distance),
    lookAt: new THREE.Vector3(0, focusY * CAMERA_LOOK_AT_RATIO, 0),
    fov,
  };
}

/** @deprecated 使用 step2PortraitCameraFrameAtCharacterRoot */
export function portraitCameraFrame(box: THREE.Box3): CameraFrame {
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const fov = 26;
  const fovRad = (fov * Math.PI) / 180;
  const focusY = box.max.y - size.y * 0.17;
  const visibleHeight = size.y * 0.62;
  const distance = visibleHeight / 2 / Math.tan(fovRad / 2);

  return {
    position: new THREE.Vector3(center.x, focusY, box.max.z + distance),
    lookAt: new THREE.Vector3(center.x, focusY, center.z),
    fov,
  };
}

export function applyCameraFrame(camera: THREE.PerspectiveCamera, frame: CameraFrame) {
  camera.fov = frame.fov;
  if (frame.near != null) camera.near = frame.near;
  if (frame.far != null) camera.far = frame.far;
  camera.position.copy(frame.position);
  camera.lookAt(frame.lookAt);
  camera.updateProjectionMatrix();
}

export function lerpCameraFrame(
  camera: THREE.PerspectiveCamera,
  from: CameraFrame,
  to: CameraFrame,
  alpha: number,
) {
  const t = THREE.MathUtils.clamp(alpha, 0, 1);
  camera.fov = THREE.MathUtils.lerp(from.fov, to.fov, t);
  if (to.near != null && from.near != null) {
    camera.near = THREE.MathUtils.lerp(from.near, to.near, t);
  }
  if (to.far != null && from.far != null) {
    camera.far = THREE.MathUtils.lerp(to.far, from.far, t);
  }
  camera.position.lerpVectors(from.position, to.position, t);
  const lookAt = new THREE.Vector3().lerpVectors(from.lookAt, to.lookAt, t);
  camera.lookAt(lookAt);
  camera.updateProjectionMatrix();
}

export function easeInOutCubic(t: number) {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
}
