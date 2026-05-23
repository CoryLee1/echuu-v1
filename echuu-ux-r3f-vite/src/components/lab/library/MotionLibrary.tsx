import { AssetTile } from './AssetTile';
import { DropZone } from './DropZone';
import { makeObjectUrlAsset } from './fileAssets';
import { useLibraryStore } from '../store/useLibraryStore';
import { EmptyState } from '../ui/empty-state';
import { detectMotionFormat } from '@/lib/retarget';

export function MotionLibrary() {
  const animations = useLibraryStore((state) => state.animations);
  const addAnimation = useLibraryStore((state) => state.addAnimation);
  const removeAnimation = useLibraryStore((state) => state.removeAnimation);

  return (
    <div className="grid gap-3">
      <DropZone
        accept=".fbx,.bvh,.vrma,.glb,.gltf"
        onFiles={(files) => files.forEach((file) => addAnimation(makeObjectUrlAsset(file)))}
      >
        Drop FBX / BVH / VRMA / glTF motion — click to import
      </DropZone>
      {animations.length === 0 ? (
        <EmptyState title="No motions" hint="Drop an FBX motion to add it to the timeline." />
      ) : (
        <div className="grid grid-cols-2 gap-2">
          {animations.map((animation) => {
            const format = detectMotionFormat(animation.name).toUpperCase();
            return (
              <AssetTile
                key={animation.id}
                id={animation.id}
                name={animation.name}
                kind="motion"
                badge={format !== 'UNKNOWN' ? format : undefined}
                onRemove={animations.length > 1 ? () => removeAnimation(animation.id) : undefined}
                onDragStart={(event) => {
                  event.dataTransfer.setData(
                    'application/x-echuu-asset',
                    JSON.stringify({ kind: 'motion', id: animation.id }),
                  );
                }}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
