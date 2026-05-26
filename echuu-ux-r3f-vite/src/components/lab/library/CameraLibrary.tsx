import { useState } from 'react';
import { AssetTile } from './AssetTile';
import { CameraAssetPreview } from './CameraAssetPreview';
import { writeAssetPayload } from '../timeline/dnd/payloadDrop';
import { useLibraryStore } from '../store/useLibraryStore';

export function CameraLibrary() {
  const cameras = useLibraryStore((state) => state.cameras);
  const characters = useLibraryStore((state) => state.characters);
  const removeCameraAsset = useLibraryStore((state) => state.removeCameraAsset);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const referenceAvatar = characters.find((character) => character.id === 'cory') ?? characters[0];
  const avatarThumbnail = referenceAvatar?.thumbnail?.status === 'ready' ? referenceAvatar.thumbnail.url : undefined;

  return (
    <div className="grid grid-cols-2 gap-2">
      {cameras.map((camera) => (
        <AssetTile
          key={camera.id}
          id={camera.id}
          name={camera.name}
          kind="camera-preset"
          badge={camera.origin === 'user' ? 'USER' : undefined}
          media={<CameraAssetPreview asset={camera} playing={hoveredId === camera.id} avatarThumbnail={avatarThumbnail} />}
          onMouseEnter={() => setHoveredId(camera.id)}
          onMouseLeave={() => setHoveredId((current) => (current === camera.id ? null : current))}
          onRemove={camera.origin === 'user' ? () => removeCameraAsset(camera.id) : undefined}
          onDragStart={(event) => {
            writeAssetPayload(event.dataTransfer, { kind: 'camera-asset', id: camera.id });
          }}
        />
      ))}
    </div>
  );
}
