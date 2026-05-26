import { AssetTile } from './AssetTile';
import { DropZone } from './DropZone';
import { useLibraryStore } from '../store/useLibraryStore';
import { EmptyState } from '../ui/empty-state';
import { useI18n } from '../../../hooks/use-i18n';

export function HdrLibrary() {
  const hdrUrl = useLibraryStore((state) => state.hdrUrl);
  const setHdrUrl = useLibraryStore((state) => state.setHdrUrl);
  const { t } = useI18n();

  return (
    <div className="grid gap-3">
      <DropZone
        accept=".hdr,.exr"
        onFiles={(files) => {
          const file = files[0];
          if (file) setHdrUrl(URL.createObjectURL(file));
        }}
      >
        {t('drop_hdr')}
      </DropZone>
      {hdrUrl ? (
        <AssetTile id="active-hdr" name={hdrUrl.split('/').pop() || 'Current HDR'} kind="hdr" draggable={false} />
      ) : (
        <EmptyState title={t('no_hdr')} hint={t('drop_hdr')} />
      )}
    </div>
  );
}
