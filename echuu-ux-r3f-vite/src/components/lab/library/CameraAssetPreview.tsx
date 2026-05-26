import { Camera } from 'lucide-react';
import type { CameraAsset } from '../domain/types';

export function CameraAssetPreview({
  asset,
  playing,
  avatarThumbnail,
}: {
  asset: CameraAsset;
  playing: boolean;
  avatarThumbnail?: string;
}) {
  return (
    <div
      data-camera-preview
      data-playing={playing ? 'true' : 'false'}
      data-camera-motion={asset.cameraPreset}
      className="lab-camera-preview"
    >
      <div className={`lab-camera-preview__frame lab-camera-preview__frame--${asset.cameraPreset}${playing ? ' is-playing' : ''}`}>
        {avatarThumbnail ? (
          <img src={avatarThumbnail} alt="" className="lab-camera-preview__avatar" draggable={false} />
        ) : (
          <div className="lab-camera-preview__standin">
            <Camera aria-hidden size={20} />
          </div>
        )}
        <span className="lab-camera-preview__floor" aria-hidden />
      </div>
      {playing ? <span className="lab-camera-preview__badge">Preview</span> : null}
    </div>
  );
}
