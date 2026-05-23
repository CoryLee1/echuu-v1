import { AssetTile } from './AssetTile';
import { DropZone } from './DropZone';
import { makeObjectUrlAsset } from './fileAssets';
import { useLibraryStore } from '../store/useLibraryStore';
import { EmptyState } from '../ui/empty-state';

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

  return (
    <div className="grid gap-3">
      <DropZone accept=".vrm,.glb,.gltf" onFiles={(files) => files.forEach((file) => addCharacter(makeObjectUrlAsset(file)))}>
        Drop VRM/GLB files or click to import
      </DropZone>
      {characters.length === 0 ? (
        <EmptyState title="No characters" hint="Drop a VRM, GLB, or GLTF file to start." />
      ) : (
        <div className="grid grid-cols-2 gap-2">
          {characters.map((character) => (
            <AssetTile
              key={character.id}
              id={character.id}
              name={character.name}
              kind="character"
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
