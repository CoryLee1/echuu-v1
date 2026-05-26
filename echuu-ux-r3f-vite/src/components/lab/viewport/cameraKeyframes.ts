import {
  HandleType,
  importCameraActionFromJson,
  insertScalarKey,
  insertVec3Key,
  Interpolation,
  exportCameraActionToJson,
  type CameraAction,
} from 'dollycurve';

export type CameraKeySnapshot = {
  location: [number, number, number];
  rotationEuler: [number, number, number];
  lens: number;
};

export function lensFromFov(fovDeg: number, sensorHeight = 24): number {
  const fovRad = (Math.max(1, Math.min(179, fovDeg)) * Math.PI) / 180;
  return sensorHeight / (2 * Math.tan(fovRad / 2));
}

export function cloneCameraActionWithCapturedKey(
  action: CameraAction,
  frame: number,
  snapshot: CameraKeySnapshot,
): CameraAction {
  const next = importCameraActionFromJson(exportCameraActionToJson(action));
  const keyFrame = Math.max(1, Math.round(frame));
  const opts = { ipo: Interpolation.BEZIER, h1: HandleType.AUTO_CLAMPED, h2: HandleType.AUTO_CLAMPED };

  insertVec3Key(next, 'location', keyFrame, snapshot.location, opts);
  insertVec3Key(next, 'rotation_euler', keyFrame, snapshot.rotationEuler, opts);
  insertScalarKey(next, 'lens', keyFrame, snapshot.lens, opts);

  const markers = next.metadata?.markers ?? [];
  next.metadata = {
    ...next.metadata,
    markers: [
      ...markers.filter((marker) => Math.round(marker.frame) !== keyFrame),
      { frame: keyFrame, name: `User K ${keyFrame}`, color: '#38bdf8' },
    ].sort((a, b) => a.frame - b.frame),
  };

  return next;
}
