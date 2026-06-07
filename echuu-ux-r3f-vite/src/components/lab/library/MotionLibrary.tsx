import { useEffect } from 'react';
import { AssetTile } from './AssetTile';
import { requestMotionThumbnail } from './AssetThumbnailService';
import { DropZone } from './DropZone';
import { makeObjectUrlAsset } from './fileAssets';
import { useLibraryStore } from '../store/useLibraryStore';
import { EmptyState } from '../ui/empty-state';
import { detectMotionFormat } from '@/lib/retarget';
import { useI18n } from '../../../hooks/use-i18n';

export function MotionLibrary() {
  const animations = useLibraryStore((state) => state.animations);
  const characters = useLibraryStore((state) => state.characters);
  const addAnimation = useLibraryStore((state) => state.addAnimation);
  const removeAnimation = useLibraryStore((state) => state.removeAnimation);
  const setAnimationThumbnail = useLibraryStore((state) => state.setAnimationThumbnail);
  const { t } = useI18n();
  const previewCharacter = characters.find((character) => character.id === 'cory') ?? characters[0];

  useEffect(() => {
    if (!previewCharacter) return;
    animations
      .filter((animation) => !animation.thumbnail?.status || animation.thumbnail.status === 'idle')
      .slice(0, 4)
      .forEach((animation) => {
        setAnimationThumbnail(animation.id, { status: 'loading' });
        void requestMotionThumbnail(animation, previewCharacter)
          .then((url) => setAnimationThumbnail(animation.id, url ? { status: 'ready', url } : { status: 'error' }))
          .catch(() => setAnimationThumbnail(animation.id, { status: 'error' }));
      });
  }, [animations, previewCharacter, setAnimationThumbnail]);

  return (
    <div className="grid gap-3">
      <DropZone
        accept=".fbx,.bvh,.vrma,.glb,.gltf"
        onFiles={(files) => files.forEach((file) => addAnimation(makeObjectUrlAsset(file)))}
      >
        {t('drop_fbx')}
      </DropZone>
      {animations.length === 0 ? (
        <EmptyState title={t('no_motions')} hint={t('drop_fbx')} />
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(132px,1fr))] gap-3">
          {animations.map((animation) => {
            const format = detectMotionFormat(animation.name).toUpperCase();
            return (
              <AssetTile
                key={animation.id}
                id={animation.id}
                name={animation.name}
                kind="motion"
                thumbnail={animation.thumbnail?.status === 'ready' ? animation.thumbnail.url : undefined}
                thumbnailStatus={animation.thumbnail?.status}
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
