import { useEffect, useMemo, useState } from 'react';
import { Folder, Plus, Save, Trash2 } from 'lucide-react';
import { Button } from '../ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import { cn } from '../ui/utils';
import { useTemplateStore } from '../store/useTemplateStore';
import { useProjectStore } from '../store/useProjectStore';
import { TEMPLATE_CATEGORIES, type TemplateCategory, type TemplateMeta } from '../domain/template';
import { makeProjectMeta } from '../project/echuuProject';
import { findActiveR3FCanvas, captureCanvasThumbnailDataURL } from '../viewport/captureCanvasThumbnail';

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

function TemplateCard({
  template,
  onApply,
  onRemove,
}: {
  template: TemplateMeta;
  onApply: () => void;
  onRemove?: () => void;
}) {
  const [thumbFailed, setThumbFailed] = useState(false);
  return (
    <button
      type="button"
      onDoubleClick={onApply}
      onClick={onApply}
      className="group relative flex flex-col gap-2 rounded-lg border border-[var(--lab-border)] bg-[var(--lab-panel-2)] p-2 text-left transition hover:border-[var(--lab-cyan)]"
    >
      <div className="aspect-video w-full overflow-hidden rounded-md bg-[var(--lab-bg)]">
        {template.thumbnail && !thumbFailed ? (
          <img
            src={template.thumbnail}
            alt={template.name}
            onError={() => setThumbFailed(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-[10px] text-[var(--lab-text-mute)]">
            no preview
          </div>
        )}
      </div>
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-2">
          <span className="line-clamp-1 text-[12px] font-semibold text-[var(--lab-text)]">
            {template.name}
          </span>
          {template.source === 'user' ? (
            <span className="rounded bg-[var(--lab-cyan)]/20 px-1 py-px text-[9px] uppercase text-[var(--lab-cyan)]">
              user
            </span>
          ) : null}
        </div>
        {template.description ? (
          <p className="line-clamp-2 text-[10px] text-[var(--lab-text-mute)]">
            {template.description}
          </p>
        ) : null}
        {template.tags.length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {template.tags.slice(0, 4).map((tag) => (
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
      {onRemove ? (
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onRemove();
          }}
          aria-label="Remove template"
          className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded bg-[var(--lab-bg)] text-[var(--lab-text-mute)] opacity-0 transition hover:text-[var(--lab-red)] group-hover:opacity-100"
        >
          <Trash2 size={11} />
        </button>
      ) : null}
    </button>
  );
}

export function TemplateGallery({ open, onOpenChange }: Props) {
  const builtIn = useTemplateStore((state) => state.builtIn);
  const user = useTemplateStore((state) => state.user);
  const loaded = useTemplateStore((state) => state.loaded);
  const applying = useTemplateStore((state) => state.applying);
  const lastError = useTemplateStore((state) => state.lastError);

  const [activeCategory, setActiveCategory] = useState<TemplateCategory>('scene');
  const [showSave, setShowSave] = useState(false);
  const [saveName, setSaveName] = useState('');
  const [saveCategory, setSaveCategory] = useState<TemplateCategory>('project');

  useEffect(() => {
    if (open && !loaded) void useTemplateStore.getState().loadAll();
  }, [open, loaded]);

  const visibleTemplates = useMemo(() => {
    return [...builtIn, ...user].filter((meta) => meta.category === activeCategory);
  }, [builtIn, user, activeCategory]);

  const applyTemplate = async (id: string) => {
    await useTemplateStore.getState().applyTemplateToProject(id);
    if (!useTemplateStore.getState().lastError) {
      onOpenChange(false);
    }
  };

  const removeUserTemplate = async (id: string) => {
    await useTemplateStore.getState().removeUserTemplate(id);
  };

  const saveCurrent = async () => {
    const name = saveName.trim() || 'Untitled template';
    const meta = makeProjectMeta({ name });
    const payload = useProjectStore.getState().buildSnapshotPayload(meta);

    let thumbnail: string | undefined;
    const canvas = findActiveR3FCanvas();
    if (canvas) {
      try {
        thumbnail = (await captureCanvasThumbnailDataURL(canvas, { width: 320, height: 180 })) ?? undefined;
      } catch {
        thumbnail = undefined;
      }
    }

    await useTemplateStore.getState().saveCurrentAsTemplate(
      { name, category: saveCategory, tags: [], thumbnail },
      {
        timeline: payload.timeline,
        scene: payload.scene,
        overlays: payload.overlays,
        render: payload.render,
      },
    );
    setSaveName('');
    setShowSave(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl bg-[var(--lab-panel)] text-[var(--lab-text)]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <Folder size={16} className="text-[var(--lab-cyan)]" />
            模板库
          </DialogTitle>
          <DialogDescription className="text-xs text-[var(--lab-text-mute)]">
            一键套用 · 内置 + 自建模板
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center justify-between gap-3">
          <nav className="flex items-center gap-1 rounded-md border border-[var(--lab-border)] bg-[var(--lab-bg)] p-0.5">
            {TEMPLATE_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategory(cat.id)}
                className={cn(
                  'rounded px-2 py-1 text-[11px] transition',
                  activeCategory === cat.id
                    ? 'bg-[var(--lab-cyan)] text-[#06121e]'
                    : 'text-[var(--lab-text-mute)] hover:text-[var(--lab-text)]',
                )}
              >
                {cat.label}
              </button>
            ))}
          </nav>
          <Button variant="secondary" size="sm" onClick={() => setShowSave((value) => !value)}>
            <Save size={12} className="mr-1" />
            保存当前为模板
          </Button>
        </div>

        {showSave ? (
          <div className="space-y-2 rounded border border-[var(--lab-border)] bg-[var(--lab-bg)] p-3 text-xs">
            <label className="flex flex-col gap-1">
              <span className="text-[10px] uppercase tracking-wide text-[var(--lab-text-mute)]">名称</span>
              <input
                value={saveName}
                onChange={(event) => setSaveName(event.target.value)}
                className="h-7 rounded border border-[var(--lab-border)] bg-[var(--lab-panel)] px-2 text-[11px] text-[var(--lab-text)] focus:border-[var(--lab-cyan)] focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[10px] uppercase tracking-wide text-[var(--lab-text-mute)]">分类</span>
              <select
                value={saveCategory}
                onChange={(event) => setSaveCategory(event.target.value as TemplateCategory)}
                className="h-7 rounded border border-[var(--lab-border)] bg-[var(--lab-panel)] px-2 text-[11px] text-[var(--lab-text)] focus:border-[var(--lab-cyan)] focus:outline-none"
              >
                {TEMPLATE_CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setShowSave(false)}>
                取消
              </Button>
              <Button variant="default" size="sm" onClick={saveCurrent}>
                保存
              </Button>
            </div>
          </div>
        ) : null}

        {lastError ? (
          <p className="rounded border border-[var(--lab-red)]/50 bg-[var(--lab-red)]/10 p-2 text-[11px] text-[var(--lab-red)]">
            {lastError}
          </p>
        ) : null}

        <div className="max-h-[60vh] overflow-y-auto">
          {visibleTemplates.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-12 text-[10px] text-[var(--lab-text-mute)]">
              <Plus size={20} className="opacity-50" />
              这个分类还没有模板
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-3">
              {visibleTemplates.map((template) => (
                <TemplateCard
                  key={template.id}
                  template={template}
                  onApply={() => void applyTemplate(template.id)}
                  onRemove={template.source === 'user' ? () => void removeUserTemplate(template.id) : undefined}
                />
              ))}
            </div>
          )}
        </div>

        {applying ? (
          <p className="text-center text-[10px] text-[var(--lab-text-mute)]">套用中…</p>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
