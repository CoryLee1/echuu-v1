import { AssetTile } from './AssetTile';
import type { CameraPreset } from '../domain/types';

const cameraPresets: Array<{ id: CameraPreset; name: string }> = [
  { id: 'front', name: 'Front' },
  { id: 'back', name: 'Back' },
  { id: 'left', name: 'Left' },
  { id: 'right', name: 'Right' },
  { id: 'top', name: 'Top' },
  { id: 'bottom', name: 'Bottom' },
  { id: 'orbit', name: 'Orbit 3/4' },
  { id: 'dollycurve', name: 'Dollycurve' },
];

export function CameraLibrary() {
  return (
    <div className="grid grid-cols-2 gap-2">
      {cameraPresets.map((preset) => (
        <AssetTile
          key={preset.id}
          id={preset.id}
          name={preset.name}
          kind="camera-preset"
          onDragStart={(event) => {
            event.dataTransfer.setData('application/x-echuu-asset', JSON.stringify({ kind: 'camera-preset', id: preset.id }));
          }}
        />
      ))}
    </div>
  );
}
