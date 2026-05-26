import { SmilePlus } from 'lucide-react';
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
  onSelectName,
  onValueChange,
  onAddKeyframe,
}: Props) {
  const groups = groupBlendshapes(options);

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <section className="shrink-0 rounded-md border border-[var(--lab-border)] bg-[var(--lab-panel-2)] p-2">
        <div className="mb-2 flex items-center justify-between gap-2">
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
          <div className="grid grid-cols-2 gap-2">
            {group.items.map((name) => {
              const selected = name === selectedName;
              return (
                <button
                  key={name}
                  type="button"
                  draggable
                  onDragStart={(event) => writeAssetPayload(event.dataTransfer, { kind: 'blendshape', id: name })}
                  onClick={() => onSelectName(name)}
                  onDoubleClick={() => {
                    onSelectName(name);
                    onAddKeyframe();
                  }}
                  className={cn(
                    'group flex min-h-14 flex-col items-center justify-center gap-1 rounded-md border border-[var(--lab-border)] bg-[var(--lab-panel-2)] p-2 text-center transition',
                    'hover:border-[var(--lab-cyan)]',
                    selected && 'border-[var(--lab-cyan)] ring-1 ring-[var(--lab-cyan)]',
                  )}
                  title={`Drag ${name} to timeline`}
                >
                  <SmilePlus
                    aria-hidden
                    size={18}
                    className={selected ? 'text-[var(--lab-cyan)]' : 'text-[var(--lab-text-mute)]'}
                  />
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
