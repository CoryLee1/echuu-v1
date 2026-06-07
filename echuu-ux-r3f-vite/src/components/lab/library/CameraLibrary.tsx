import { useEffect, useState } from 'react';
import { AssetTile } from './AssetTile';
import { requestCameraThumbnail } from './AssetThumbnailService';
import { CameraAssetPreview } from './CameraAssetPreview';
import { writeAssetPayload } from '../timeline/dnd/payloadDrop';
import { useLibraryStore } from '../store/useLibraryStore';

export function CameraLibrary() {
  const cameras = useLibraryStore((state) => state.cameras);
  const characters = useLibraryStore((state) => state.characters);
  const removeCameraAsset = useLibraryStore((state) => state.removeCameraAsset);
  const setCameraPreview = useLibraryStore((state) => state.setCameraPreview);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const referenceAvatar = characters.find((character) => character.id === 'cory') ?? characters[0];

  useEffect(() => {
    if (!referenceAvatar) return;
    cameras
      .filter((camera) => !camera.preview?.status || camera.preview.status === 'idle')
      .forEach((camera) => {
        setCameraPreview(camera.id, { ...camera.preview, status: 'loading' });
        void requestCameraThumbnail(camera, referenceAvatar)
          .then((url) => setCameraPreview(camera.id, url ? { status: 'ready', url, version: 'vrm-v1' } : { status: 'error' }))
          .catch(() => setCameraPreview(camera.id, { status: 'error' }));
      });
  }, [cameras, referenceAvatar, setCameraPreview]);

  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(148px,1fr))] gap-3">
      {cameras.map((camera) => (
        <AssetTile
          key={camera.id}
          id={camera.id}
          name={camera.name}
          kind="camera-preset"
          badge={camera.origin === 'user' ? 'USER' : undefined}
          media={
            <CameraAssetPreview
              asset={camera}
              playing={hoveredId === camera.id}
              previewUrl={camera.preview?.status === 'ready' ? camera.preview.url : undefined}
            />
          }
          onMouseEnter={() => setHoveredId(camera.id)}
          onMouseLeave={() => setHoveredId((current) => (current === camera.id ? null : current))}
          onFocus={() => setHoveredId(camera.id)}
          onBlur={() => setHoveredId((current) => (current === camera.id ? null : current))}
          onRemove={camera.origin === 'user' ? () => removeCameraAsset(camera.id) : undefined}
          onDragStart={(event) => {
            writeAssetPayload(event.dataTransfer, { kind: 'camera-asset', id: camera.id });
          }}
        />
      ))}
    </div>
  );
}
