import { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Lock, Search, Sparkles, Upload } from 'lucide-react';
import { cn } from '../ui/utils';
import {
  type FontCategory,
  type FontEntry,
  type FontSource,
  useFontStore,
} from '../store/useFontStore';

const CATEGORIES: { id: FontCategory | 'all'; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'sans', label: 'Sans' },
  { id: 'serif', label: 'Serif' },
  { id: 'handwriting', label: 'Handwriting' },
  { id: 'display', label: 'Display' },
  { id: 'mono', label: 'Mono' },
  { id: 'pixel', label: 'Pixel' },
];

type ManifestEntry = {
  id: string;
  family: string;
  displayName: string;
  file: string;
  category: FontCategory;
  languages: string[];
  source: FontSource;
  tier?: 'spark' | 'creator' | 'studio' | 'lifetime';
};

type Manifest = {
  builtIn?: ManifestEntry[];
  premium?: ManifestEntry[];
};

let manifestPromise: Promise<void> | null = null;

async function loadManifestOnce(): Promise<void> {
  if (manifestPromise) return manifestPromise;
  manifestPromise = (async () => {
    try {
      const response = await fetch('/fonts/manifest.json');
      if (!response.ok) return;
      const manifest = (await response.json()) as Manifest;
      const entries: Omit<FontEntry, 'loaded'>[] = [];
      for (const entry of manifest.builtIn ?? []) {
        entries.push({
          id: entry.id,
          family: entry.family,
          displayName: entry.displayName,
          source: 'builtin',
          category: entry.category,
          languages: (entry.languages ?? ['all']) as FontEntry['languages'],
          file: entry.file,
        });
      }
      for (const entry of manifest.premium ?? []) {
        entries.push({
          id: entry.id,
          family: entry.family,
          displayName: entry.displayName,
          source: 'premium',
          tier: entry.tier,
          category: entry.category,
          languages: (entry.languages ?? ['all']) as FontEntry['languages'],
          file: entry.file,
        });
      }
      if (entries.length > 0) useFontStore.getState().registerBuiltIns(entries);
      await useFontStore.getState().loadFromIdb();
    } catch {
      // best-effort
    }
  })();
  return manifestPromise;
}

export type FontPickerProps = {
  selectedFamily?: string;
  onSelect: (entry: FontEntry) => void;
  showUpload?: boolean;
};

export function FontPicker({ selectedFamily, onSelect, showUpload = true }: FontPickerProps) {
  const entries = useFontStore((state) => state.entries);
  const isUnlocked = useFontStore((state) => state.isUnlocked);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<FontCategory | 'all'>('all');
  const uploadRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    void loadManifestOnce();
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter((entry) => {
      if (category !== 'all' && entry.category !== category) return false;
      if (!q) return true;
      return entry.displayName.toLowerCase().includes(q) || entry.family.toLowerCase().includes(q);
    });
  }, [entries, query, category]);

  const handleUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    void useFontStore.getState().uploadFont(file);
    event.target.value = '';
  };

  return (
    <div className="flex h-full min-h-0 flex-col gap-2">
      <div className="flex items-center gap-1">
        <div className="relative flex-1">
          <Search size={11} className="absolute left-2 top-1/2 -translate-y-1/2 text-[var(--lab-text-mute)]" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search fonts"
            className="h-6 w-full rounded border border-[var(--lab-border)] bg-[var(--lab-bg)] pl-6 pr-2 text-[11px] text-[var(--lab-text)] focus:border-[var(--lab-cyan)] focus:outline-none"
          />
        </div>
        {showUpload ? (
          <button
            type="button"
            onClick={() => uploadRef.current?.click()}
            title="Upload custom font (.ttf, .otf, .woff2)"
            className="flex h-6 w-6 items-center justify-center rounded border border-[var(--lab-border)] text-[var(--lab-text-mute)] hover:text-[var(--lab-cyan)]"
          >
            <Upload size={11} />
          </button>
        ) : null}
        <input
          ref={uploadRef}
          type="file"
          accept=".ttf,.otf,.woff,.woff2,font/*"
          hidden
          onChange={handleUpload}
        />
      </div>

      <div className="flex shrink-0 flex-wrap gap-1">
        {CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setCategory(cat.id)}
            className={cn(
              'rounded-full px-2 py-0.5 text-[10px] uppercase tracking-wide transition',
              category === cat.id
                ? 'bg-[var(--lab-cyan)] text-[#06121e]'
                : 'border border-[var(--lab-border)] bg-[var(--lab-bg)] text-[var(--lab-text-mute)] hover:text-[var(--lab-text)]',
            )}
          >
            {cat.label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto rounded border border-[var(--lab-border)] bg-[var(--lab-bg)]">
        {filtered.length === 0 ? (
          <div className="p-3 text-center text-[10px] text-[var(--lab-text-mute)]">
            No fonts loaded. Run <code className="font-mono">npm run bundle:fonts</code> or upload a font.
          </div>
        ) : (
          <ul className="divide-y divide-[var(--lab-border)]">
            {filtered.map((entry) => {
              const unlocked = isUnlocked(entry.id);
              const isSelected = entry.family === selectedFamily;
              return (
                <li key={entry.id}>
                  <button
                    type="button"
                    onClick={() => {
                      if (!unlocked) return;
                      void useFontStore.getState().loadFont(entry.id);
                      onSelect(entry);
                    }}
                    disabled={!unlocked}
                    className={cn(
                      'flex w-full items-center justify-between gap-2 px-2 py-1.5 text-left transition',
                      unlocked ? 'hover:bg-[var(--lab-panel-2)]' : 'cursor-not-allowed opacity-60',
                      isSelected && 'bg-[var(--lab-panel-2)]',
                    )}
                  >
                    <span
                      className="min-w-0 flex-1 truncate text-[12px] text-[var(--lab-text)]"
                      style={{ fontFamily: entry.family }}
                    >
                      {entry.displayName}
                    </span>
                    <span className="flex shrink-0 items-center gap-1 text-[10px] text-[var(--lab-text-mute)]">
                      {entry.source === 'user' ? (
                        <span className="rounded bg-[var(--lab-cyan)]/20 px-1 py-px text-[var(--lab-cyan)]">user</span>
                      ) : entry.source === 'builtin' ? (
                        <CheckCircle2 size={10} className="text-emerald-400" />
                      ) : unlocked ? (
                        <Sparkles size={10} className="text-amber-400" />
                      ) : (
                        <Lock size={10} className="text-[var(--lab-text-mute)]" />
                      )}
                      <span className="uppercase">{entry.category}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
