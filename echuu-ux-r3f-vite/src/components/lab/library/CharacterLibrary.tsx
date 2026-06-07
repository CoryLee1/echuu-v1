import { useEffect } from 'react';
import { AssetTile } from './AssetTile';
import { requestCharacterThumbnail } from './AssetThumbnailService';
import { DropZone } from './DropZone';
import { makeObjectUrlAsset } from './fileAssets';
import { useLibraryStore } from '../store/useLibraryStore';
import { EmptyState } from '../ui/empty-state';
import { useI18n } from '../../../hooks/use-i18n';

export function CharacterLibrary({
  activeCharacterId,
  onSelectCharacter,
}: {
  activeCharacterId?: string;
  onSelectCharacter?: (id: string) => void;
}) {
  const characters = useLibraryStore((state) => state.characters);
  const addCharacter = useLibraryStore((state) => state.addCharacter);
  const removeCharacter = useLibraryStore((state) => state.removeCharacter);
  const setCharacterThumbnail = useLibraryStore((state) => state.setCharacterThumbnail);
  const { t } = useI18n();

  useEffect(() => {
    characters
      .filter((character) => !character.thumbnail?.status || character.thumbnail.status === 'idle')
      .slice(0, 4)
      .forEach((character) => {
        setCharacterThumbnail(character.id, { status: 'loading' });
        void requestCharacterThumbnail(character)
          .then((url) => setCharacterThumbnail(character.id, url ? { status: 'ready', url } : { status: 'error' }))
          .catch(() => setCharacterThumbnail(character.id, { status: 'error' }));
      });
  }, [characters, setCharacterThumbnail]);

  return (
    <div className="grid gap-3">
      <DropZone accept=".vrm,.glb,.gltf" onFiles={(files) => files.forEach((file) => addCharacter(makeObjectUrlAsset(file)))}>
        {t('drop_files')}
      </DropZone>
      {characters.length === 0 ? (
        <EmptyState title={t('no_characters')} hint={t('drop_files')} />
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(132px,1fr))] gap-3">
          {characters.map((character) => (
            <AssetTile
              key={character.id}
              id={character.id}
              name={character.name}
              kind="character"
              thumbnail={character.thumbnail?.status === 'ready' ? character.thumbnail.url : undefined}
              thumbnailStatus={character.thumbnail?.status}
              selected={character.id === activeCharacterId}
              onSelect={() => onSelectCharacter?.(character.id)}
              onRemove={characters.length > 1 ? () => removeCharacter(character.id) : undefined}
              onDragStart={(event) => {
                event.dataTransfer.setData('application/x-echuu-asset', JSON.stringify({ kind: 'character', id: character.id }));
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
