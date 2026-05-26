import { describe, expect, it } from 'vitest';
import { exportCameraActionToJson, makeCameraAction } from 'dollycurve';
import { cloneCameraActionWithCapturedKey, lensFromFov } from './cameraKeyframes';

describe('cameraKeyframes', () => {
  it('converts perspective fov to a dollycurve lens value', () => {
    expect(lensFromFov(36)).toBeGreaterThan(30);
    expect(lensFromFov(36)).toBeLessThan(40);
  });

  it('inserts current camera transform channels at the requested frame', () => {
    const action = makeCameraAction([], 30, { markers: [] });
    const next = cloneCameraActionWithCapturedKey(action, 42, {
      location: [1, 2, 3],
      rotationEuler: [0.1, 0.2, 0.3],
      lens: 35,
    });
    const json = exportCameraActionToJson(next);

    expect(json.metadata?.markers?.some((marker) => marker.frame === 42)).toBe(true);
    expect(json.fcurves.some((curve) => (
      curve.rnaPath === 'location' &&
      curve.arrayIndex === 0 &&
      curve.keyframes.some((key) => key.vec[1][0] === 42 && key.vec[1][1] === 1)
    ))).toBe(true);
    expect(json.fcurves.some((curve) => (
      curve.rnaPath === 'rotation_euler' &&
      curve.arrayIndex === 2 &&
      curve.keyframes.some((key) => key.vec[1][0] === 42 && key.vec[1][1] === 0.3)
    ))).toBe(true);
    expect(json.fcurves.some((curve) => (
      curve.rnaPath === 'lens' &&
      curve.keyframes.some((key) => key.vec[1][0] === 42 && key.vec[1][1] === 35)
    ))).toBe(true);
  });
});
