import { useEffect, useState } from 'react';
import { FolderOpen, Save, Trash2 } from 'lucide-react';
import { Button } from '../ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import { useProjectStore } from '../store/useProjectStore';
import { applyProjectPayload, resetAllProjectStores } from '../project/applyProjectPayload';
import { idbAll } from '../store/idb';

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

function formatDate(timestamp?: number): string {
  if (!timestamp) return '';
  const date = new Date(timestamp);
  return date.toLocaleString();
}

export function ProjectGallery({ open, onOpenChange }: Props) {
  const recent = useProjectStore((state) => state.recent);
  const loaded = useProjectStore((state) => state.loaded);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [saveName, setSaveName] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open && !loaded) void useProjectStore.getState().loadRecent();
  }, [open, loaded]);

  const openProject = async (id: string) => {
    setLoadingId(id);
    try {
      const entries = await idbAll<{ payload?: unknown }>('projects');
      const entry = entries.find((row) => row.key === id);
      const payload = (entry?.value as { payload?: any })?.payload;
      if (payload) {
        resetAllProjectStores();
        applyProjectPayload(payload);
        useProjectStore.getState().setCurrentProjectId(id);
        onOpenChange(false);
      }
    } finally {
      setLoadingId(null);
    }
  };

  const removeProject = async (id: string) => {
    await useProjectStore.getState().removeRecent(id);
  };

  const saveCurrent = async () => {
    setSaving(true);
    try {
      const name = saveName.trim() || 'Untitled project';
      await useProjectStore.getState().saveCurrent({ name, capturePreview: true });
      setSaveName('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl bg-[var(--lab-panel)] text-[var(--lab-text)]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <FolderOpen size={16} className="text-[var(--lab-cyan)]" />
            最近工程
          </DialogTitle>
          <DialogDescription className="text-xs text-[var(--lab-text-mute)]">
            点击卡片打开 · 自动保存预览图
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center gap-2 rounded border border-[var(--lab-border)] bg-[var(--lab-bg)] p-2">
          <input
            value={saveName}
            onChange={(event) => setSaveName(event.target.value)}
            placeholder="新工程名称…"
            className="h-7 flex-1 rounded border border-[var(--lab-border)] bg-[var(--lab-panel)] px-2 text-[11px] text-[var(--lab-text)] focus:border-[var(--lab-cyan)] focus:outline-none"
          />
          <Button variant="default" size="sm" onClick={saveCurrent} disabled={saving}>
            <Save size={12} className="mr-1" />
            保存当前
          </Button>
        </div>

        <div className="max-h-[55vh] overflow-y-auto">
          {recent.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-12 text-[10px] text-[var(--lab-text-mute)]">
              还没有保存过工程
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-3">
              {recent.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  onDoubleClick={() => void openProject(entry.id)}
                  onClick={() => void openProject(entry.id)}
                  className="group relative flex flex-col gap-2 rounded-lg border border-[var(--lab-border)] bg-[var(--lab-panel-2)] p-2 text-left transition hover:border-[var(--lab-cyan)]"
                  disabled={loadingId === entry.id}
                >
                  <div className="aspect-video w-full overflow-hidden rounded-md bg-[var(--lab-bg)]">
                    {entry.previewUrl ? (
                      <img src={entry.previewUrl} alt={entry.meta.name} className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[10px] text-[var(--lab-text-mute)]">
                        no preview
                      </div>
                    )}
                  </div>
                  <div className="space-y-0.5">
                    <span className="line-clamp-1 text-[12px] font-semibold text-[var(--lab-text)]">
                      {entry.meta.name}
                    </span>
                    <span className="text-[9px] text-[var(--lab-text-mute)]">
                      {formatDate(entry.meta.updatedAt)}
                    </span>
                    {entry.meta.tags?.length ? (
                      <div className="flex flex-wrap gap-1 pt-1">
                        {entry.meta.tags.slice(0, 3).map((tag) => (
                          <span
                            key={tag}
                            className="rounded-full border border-[var(--lab-border)] px-1.5 py-px text-[9px] text-[var(--lab-text-mute)]"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      void removeProject(entry.id);
                    }}
                    aria-label="Delete project"
                    className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded bg-[var(--lab-bg)] text-[var(--lab-text-mute)] opacity-0 transition hover:text-[var(--lab-red)] group-hover:opacity-100"
                  >
                    <Trash2 size={11} />
                  </button>
                </button>
              ))}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
