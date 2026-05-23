import { AssetTile } from './AssetTile';
import { DropZone } from './DropZone';
import { useLibraryStore } from '../store/useLibraryStore';

export function HdrLibrary() {
  const hdrUrl = useLibraryStore((state) => state.hdrUrl);
  const setHdrUrl = useLibraryStore((state) => state.setHdrUrl);

  return (
    <div className="grid gap-3">
      <DropZone
        accept=".hdr,.exr"
        onFiles={(files) => {
          const file = files[0];
          if (file) setHdrUrl(URL.createObjectURL(file));
        }}
      >
        Drop HDR/EXR environment files or click to import
      </DropZone>
      <AssetTile id="active-hdr" name={hdrUrl.split('/').pop() || 'Current HDR'} kind="hdr" draggable={false} />
    </div>
  );
}
