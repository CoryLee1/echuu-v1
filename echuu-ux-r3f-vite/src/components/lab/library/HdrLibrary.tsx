import { AssetTile } from './AssetTile';
import { DropZone } from './DropZone';
import { useLibraryStore } from '../store/useLibraryStore';
import { writeAssetPayload } from '../timeline/dnd/payloadDrop';
import { EmptyState } from '../ui/empty-state';
import { useI18n } from '../../../hooks/use-i18n';

export function HdrLibrary() {
  const hdrUrl = useLibraryStore((state) => state.hdrUrl);
  const setHdrUrl = useLibraryStore((state) => state.setHdrUrl);
  const sceneAssets = useLibraryStore((state) => state.sceneAssets);
  const activeSceneAssetId = useLibraryStore((state) => state.activeSceneAssetId);
  const addSceneAsset = useLibraryStore((state) => state.addSceneAsset);
  const setActiveSceneAsset = useLibraryStore((state) => state.setActiveSceneAsset);
  const removeSceneAsset = useLibraryStore((state) => state.removeSceneAsset);
  const { t } = useI18n();

  return (
    <div className="grid gap-3">
      <DropZone
        accept=".hdr,.exr,.splat,.ply,.spz,.sog"
        onFiles={(files) => {
          const file = files[0];
          if (!file) return;
          const url = URL.createObjectURL(file);
          const lower = file.name.toLowerCase();
          if (lower.endsWith('.hdr') || lower.endsWith('.exr')) {
            setHdrUrl(url);
            addSceneAsset({
              id: `scene-${file.name}-${file.lastModified}`,
              name: file.name,
              kind: 'hdr',
              origin: 'user',
              url,
              format: lower.endsWith('.exr') ? 'exr' : 'hdr',
            });
            return;
          }
          const isPly = lower.endsWith('.ply');
          addSceneAsset({
            id: `scene-${file.name}-${file.lastModified}`,
            name: file.name,
            kind: 'gaussian-splat',
            origin: 'user',
            url,
            format: isPly ? 'ply' : lower.endsWith('.spz') ? 'spz' : lower.endsWith('.sog') ? 'sog' : 'splat',
            note: lower.endsWith('.splat')
              ? 'Ready for the built-in drei Splat preview.'
              : isPly
                ? 'PLY point-cloud preview is enabled. Convert to .splat for full Gaussian rendering.'
                : 'Imported as a Gaussian Splat source. Convert to .splat for the current preview renderer.',
          });
        }}
      >
        Drop HDR / EXR / Gaussian Splat (.splat, .ply, .spz, .sog)
      </DropZone>
      {hdrUrl ? (
        <AssetTile id="active-hdr" name={hdrUrl.split('/').pop() || 'Current HDR'} kind="hdr" draggable={false} />
      ) : (
        <EmptyState title={t('no_hdr')} hint={t('drop_hdr')} />
      )}
      <section className="grid gap-2">
        <h3 className="text-[10px] font-semibold uppercase tracking-wider text-[var(--lab-text-mute)]">
          Scene presets
        </h3>
        <div className="grid grid-cols-1 gap-2">
          {sceneAssets.map((scene) => (
            <div
              key={scene.id}
              draggable
              onDragStart={(event) => {
                writeAssetPayload(event.dataTransfer, { kind: 'scene', id: scene.id });
              }}
              className={`rounded-md border p-2 text-left transition ${
                scene.id === activeSceneAssetId
                  ? 'border-[var(--lab-cyan)] bg-[rgba(139,255,234,0.10)]'
                  : 'border-[var(--lab-border)] bg-[var(--lab-panel-2)] hover:border-[var(--lab-cyan)]'
              }`}
              title={scene.sourceUrl ?? scene.url ?? scene.note}
            >
              <button
                type="button"
                className="block w-full text-left"
                onClick={() => {
                  setActiveSceneAsset(scene.id);
                }}
              >
                <span className="flex items-center justify-between gap-2">
                  <strong className="truncate text-[11px] text-[var(--lab-text)]">{scene.name}</strong>
                  <span className="shrink-0 rounded bg-[rgba(18,36,33,0.06)] px-1.5 py-0.5 font-mono text-[10px] uppercase text-[var(--lab-text-mute)]">
                    {scene.format ?? scene.kind}
                  </span>
                </span>
                <span className="mt-1 block text-[10px] leading-snug text-[var(--lab-text-mute)]">
                  {scene.note ?? scene.license ?? 'Scene asset'}
                </span>
              </button>
              {scene.sourceUrl ? (
                <a
                  className="mt-2 mr-2 inline-flex rounded border border-[var(--lab-border)] px-2 py-1 text-[10px] text-[var(--lab-text-mute)] hover:border-[var(--lab-cyan)] hover:text-[var(--lab-text)]"
                  href={scene.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  onClick={(event) => event.stopPropagation()}
                >
                  Source
                </a>
              ) : null}
              {scene.origin === 'user' ? (
                <button
                  type="button"
                  className="mt-2 inline-flex rounded border border-[var(--lab-border)] px-2 py-1 text-[10px] text-[var(--lab-text-mute)] hover:text-[var(--lab-red)]"
                  onClick={(event) => {
                    event.stopPropagation();
                    removeSceneAsset(scene.id);
                  }}
                  onKeyDown={(event) => {
                    if (event.key !== 'Enter' && event.key !== ' ') return;
                    event.stopPropagation();
                    removeSceneAsset(scene.id);
                  }}
                >
                  Remove
                </button>
              ) : null}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
