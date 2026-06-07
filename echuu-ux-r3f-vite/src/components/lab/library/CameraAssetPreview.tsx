import { Camera } from 'lucide-react';
import type { CameraAsset } from '../domain/types';

export function CameraAssetPreview({
  asset,
  playing,
  previewUrl,
}: {
  asset: CameraAsset;
  playing: boolean;
  previewUrl?: string;
}) {
  return (
    <div
      data-camera-preview
      data-playing={playing ? 'true' : 'false'}
      data-camera-motion={asset.cameraPreset}
      className="lab-camera-preview"
    >
      <div className={`lab-camera-preview__frame lab-camera-preview__frame--${asset.cameraPreset}${playing ? ' is-playing' : ''}`}>
        {previewUrl ? (
          <img src={previewUrl} alt="" width={160} height={90} className="lab-camera-preview__still" draggable={false} />
        ) : (
          <div className="lab-camera-preview__standin">
            <Camera aria-hidden size={20} />
          </div>
        )}
      </div>
      {playing ? <span className="lab-camera-preview__badge">Preview</span> : null}
    </div>
  );
}
