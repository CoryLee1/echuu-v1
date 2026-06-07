import { AssetTile } from './AssetTile';
import { DropZone } from './DropZone';
import { makeObjectUrlAsset } from './fileAssets';
import { useLibraryStore } from '../store/useLibraryStore';
import { EmptyState } from '../ui/empty-state';
import { useI18n } from '../../../hooks/use-i18n';

export function AudioLibrary() {
  const audios = useLibraryStore((state) => state.audios);
  const addAudio = useLibraryStore((state) => state.addAudio);
  const removeAudio = useLibraryStore((state) => state.removeAudio);
  const { t } = useI18n();

  const handleFiles = (files: File[]) => {
    files.forEach((file) => {
      const asset = makeObjectUrlAsset(file);
      const audioElement = new Audio(asset.url);
      audioElement.addEventListener(
        'loadedmetadata',
        () => {
          // Update the store with duration once loaded
          useLibraryStore.setState((state) => ({
            audios: state.audios.map((item) =>
              item.id === asset.id ? { ...item, durationSeconds: audioElement.duration } : item,
            ),
          }));
        },
        { once: true },
      );
      addAudio(asset);
    });
  };

  return (
    <div className="grid gap-3">
      <DropZone accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac" onFiles={handleFiles}>
        {t('drop_audio')}
      </DropZone>
      {audios.length === 0 ? (
        <EmptyState title={t('no_audio')} hint={t('drop_audio')} />
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(132px,1fr))] gap-3">
          {audios.map((audio) => (
            <AssetTile
              key={audio.id}
              id={audio.id}
              name={audio.name}
              kind="audio"
              onRemove={() => removeAudio(audio.id)}
              onDragStart={(event) => {
                event.dataTransfer.setData(
                  'application/x-echuu-asset',
                  JSON.stringify({ kind: 'audio', id: audio.id }),
                );
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
