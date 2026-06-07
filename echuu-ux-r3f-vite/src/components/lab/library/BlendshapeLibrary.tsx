import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LoaderCircle, SmilePlus } from 'lucide-react';
import { requestBlendshapeThumbnail } from './AssetThumbnailService';
import type { CharacterItem, ThumbnailMetadata } from '../domain/types';
import { writeAssetPayload } from '../timeline/dnd/payloadDrop';
import { cn } from '../ui/utils';

type BlendshapeGroup = {
  title: string;
  items: string[];
};

type Props = {
  options: readonly string[];
  selectedName: string;
  value: number;
  previewCharacter?: CharacterItem;
  onSelectName: (name: string) => void;
  onValueChange: (value: number) => void;
  onAddKeyframe: () => void;
};

const MOUTH = ['aa', 'ih', 'ou', 'ee', 'oh'];
const EXPRESSIONS = [
  'happy',
  'angry',
  'sad',
  'relaxed',
  'surprised',
  'blink',
  'blinkLeft',
  'blinkRight',
  'lookUp',
  'lookDown',
  'lookLeft',
  'lookRight',
];

function groupBlendshapes(options: readonly string[]): BlendshapeGroup[] {
  const available = new Set(options);
  const used = new Set<string>();
  const take = (names: string[]) => names.filter((name) => {
    if (!available.has(name)) return false;
    used.add(name);
    return true;
  });
  const groups: BlendshapeGroup[] = [
    { title: '口型', items: take(MOUTH) },
    { title: '表情', items: take(EXPRESSIONS) },
  ];
  const other = options.filter((name) => !used.has(name));
  if (other.length) groups.push({ title: '其他', items: other });
  return groups.filter((group) => group.items.length > 0);
}

export function BlendshapeLibrary({
  options,
  selectedName,
  value,
  previewCharacter,
  onSelectName,
  onValueChange,
  onAddKeyframe,
}: Props) {
  const groups = groupBlendshapes(options);
  const [previews, setPreviews] = useState<Record<string, ThumbnailMetadata>>({});
  const requestedPreviewKeysRef = useRef(new Set<string>());
  const previewNames = useMemo(() => {
    const names = new Set<string>([selectedName]);
    options.slice(0, 24).forEach((name) => names.add(name));
    return Array.from(names).filter(Boolean);
  }, [options, selectedName]);
  const previewCharacterKey = previewCharacter?.url ?? 'none';

  const requestPreview = useCallback((name: string) => {
    if (!previewCharacter) return;
    const key = `${previewCharacter.url}:${name}`;
    if (requestedPreviewKeysRef.current.has(key)) return;
    requestedPreviewKeysRef.current.add(key);
    setPreviews((current) => ({ ...current, [key]: { status: 'loading' } }));
    void requestBlendshapeThumbnail(previewCharacter, name)
      .then((url) => {
        setPreviews((current) => ({ ...current, [key]: url ? { status: 'ready', url } : { status: 'error' } }));
      })
      .catch(() => {
        setPreviews((current) => ({ ...current, [key]: { status: 'error' } }));
      });
  }, [previewCharacter, previewCharacterKey]);

  useEffect(() => {
    previewNames.forEach(requestPreview);
  }, [previewNames, requestPreview]);

  const previewFor = (name: string) => previews[`${previewCharacter?.url ?? 'none'}:${name}`];
  const selectedPreview = previewFor(selectedName);

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <section className="shrink-0 rounded-md border border-[var(--lab-border)] bg-[var(--lab-panel-2)] p-2.5">
        <div className="mb-2 grid grid-cols-[76px_minmax(0,1fr)_32px] items-center gap-2">
          <div className="relative flex aspect-square items-center justify-center overflow-hidden rounded-md bg-[var(--lab-bg)] text-[var(--lab-text-mute)]">
            {selectedPreview?.status === 'ready' && selectedPreview.url ? (
              <img
                src={selectedPreview.url}
                alt={`${selectedName} preview`}
                width={96}
                height={96}
                className="h-full w-full object-cover"
                draggable={false}
              />
            ) : selectedPreview?.status === 'loading' ? (
              <LoaderCircle aria-hidden size={18} className="animate-spin text-[var(--lab-cyan)]" />
            ) : (
              <SmilePlus aria-hidden size={24} />
            )}
          </div>
          <div className="min-w-0">
            <div className="truncate text-xs font-medium text-[var(--lab-text)]">{selectedName}</div>
            <div className="text-[10px] text-[var(--lab-text-mute)]">Value {value.toFixed(2)}</div>
          </div>
          <button
            type="button"
            aria-label="K"
            onClick={onAddKeyframe}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-[var(--lab-border)] bg-[var(--lab-bg)] text-xs font-semibold text-[var(--lab-text)] hover:border-[var(--lab-cyan)] hover:text-[var(--lab-cyan)]"
            title="Add keyframe"
          >
            K
          </button>
        </div>
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={value}
          onChange={(event) => onValueChange(Number(event.target.value))}
          className="w-full accent-[var(--lab-cyan)]"
          aria-label="Blendshape value"
        />
      </section>

      {groups.map((group) => (
        <section key={group.title} className="space-y-2">
          <h3 className="text-[10px] font-semibold uppercase tracking-wider text-[var(--lab-text-mute)]">
            {group.title}
          </h3>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(132px,1fr))] gap-3">
            {group.items.map((name) => {
              const selected = name === selectedName;
              const preview = previewFor(name);
              return (
                <button
                  key={name}
                  type="button"
                  aria-label={name}
                  draggable
                  onDragStart={(event) => writeAssetPayload(event.dataTransfer, { kind: 'blendshape', id: name })}
                  onClick={() => onSelectName(name)}
                  onMouseEnter={() => requestPreview(name)}
                  onFocus={() => requestPreview(name)}
                  onDoubleClick={() => {
                    onSelectName(name);
                    onAddKeyframe();
                  }}
                  className={cn(
                    'group flex min-h-[122px] flex-col items-stretch justify-start gap-2 rounded-md border border-[var(--lab-border)] bg-[var(--lab-panel-2)] p-2.5 text-center transition-colors',
                    'hover:border-[var(--lab-cyan)]',
                    selected && 'border-[var(--lab-cyan)] ring-1 ring-[var(--lab-cyan)]',
                  )}
                  title={`Drag ${name} to timeline`}
                >
                  <span className="relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-md bg-[var(--lab-bg)] text-[var(--lab-text-mute)]">
                    {preview?.status === 'ready' && preview.url ? (
                      <img
                        src={preview.url}
                        alt=""
                        width={132}
                        height={132}
                        className="h-full w-full object-cover"
                        draggable={false}
                      />
                    ) : preview?.status === 'loading' ? (
                      <LoaderCircle aria-hidden size={18} className="animate-spin text-[var(--lab-cyan)]" />
                    ) : (
                      <SmilePlus
                        aria-hidden
                        size={24}
                        className={selected ? 'text-[var(--lab-cyan)]' : 'text-[var(--lab-text-mute)]'}
                      />
                    )}
                  </span>
                  <span className="max-w-full truncate text-xs text-[var(--lab-text)]">{name}</span>
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
