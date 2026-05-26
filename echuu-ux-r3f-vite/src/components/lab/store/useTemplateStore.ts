import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import type { TemplateCategory, TemplateMeta, TemplatePayload } from '../domain/template';
import { BUILT_IN_TEMPLATES } from '../../../data/templates';
import { idbAll, idbDelete, idbSet } from './idb';
import { applyProjectPayload, resetAllProjectStores } from '../project/applyProjectPayload';
import type { EchuuProjectPayload } from '../project/echuuProject';

type TemplateState = {
  builtIn: TemplateMeta[];
  user: TemplateMeta[];
  loaded: boolean;
  applying: boolean;
  lastAppliedId: string | null;
  lastError: string | null;
};

type ApplyHandler = (payload: TemplatePayload) => void | Promise<void>;

type TemplateActions = {
  loadAll: () => Promise<void>;
  applyTemplate: (id: string, handler: ApplyHandler) => Promise<void>;
  applyTemplateToProject: (id: string, options?: { resetFirst?: boolean }) => Promise<void>;
  saveCurrentAsTemplate: (meta: {
    name: string;
    category: TemplateCategory;
    tags: string[];
    description?: string;
    thumbnail?: string;
  }, payload: Omit<TemplatePayload, 'meta'>) => Promise<string>;
  removeUserTemplate: (id: string) => Promise<void>;
  listAll: () => TemplateMeta[];
  filterByCategory: (category: TemplateCategory) => TemplateMeta[];
};

async function fetchTemplatePayload(template: TemplateMeta): Promise<TemplatePayload | null> {
  if (!template.file) return null;
  try {
    const response = await fetch(template.file);
    if (!response.ok) return null;
    const ct = response.headers.get('content-type') ?? '';
    if (ct.includes('application/json')) {
      const json = (await response.json()) as Partial<TemplatePayload>;
      return { meta: template, ...json };
    }
    return { meta: template };
  } catch {
    return null;
  }
}

function makeUserTemplateId(): string {
  return `user-template-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export const useTemplateStore = create<TemplateState & TemplateActions>()(
  subscribeWithSelector((set, get) => ({
    builtIn: BUILT_IN_TEMPLATES,
    user: [],
    loaded: false,
    applying: false,
    lastAppliedId: null,
    lastError: null,

    loadAll: async () => {
      try {
        const entries = await idbAll<TemplatePayload>('projects');
        const userTemplates = entries
          .map(({ value }) => value?.meta)
          .filter((meta): meta is TemplateMeta => !!meta && meta.source === 'user')
          .sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0));
        set({ user: userTemplates, loaded: true });
      } catch {
        set({ loaded: true });
      }
    },

    applyTemplate: async (id, handler) => {
      const template = [...get().builtIn, ...get().user].find((entry) => entry.id === id);
      if (!template) {
        set({ lastError: `Template not found: ${id}` });
        return;
      }
      set({ applying: true, lastError: null });
      let payload: TemplatePayload | null;
      if (template.source === 'user') {
        try {
          payload = (await idbAll<TemplatePayload>('projects'))
            .map(({ value }) => value)
            .find((entry) => entry?.meta.id === id) ?? null;
        } catch {
          payload = null;
        }
      } else {
        payload = await fetchTemplatePayload(template);
      }
      if (!payload) {
        set({ applying: false, lastError: 'Failed to load template payload' });
        return;
      }
      try {
        await handler(payload);
        set({ applying: false, lastAppliedId: id });
      } catch (err) {
        set({
          applying: false,
          lastError: err instanceof Error ? err.message : 'apply failed',
        });
      }
    },

    applyTemplateToProject: async (id, options = {}) => {
      await get().applyTemplate(id, async (payload) => {
        if (options.resetFirst !== false) resetAllProjectStores();
        applyProjectPayload(payload as unknown as EchuuProjectPayload);
      });
    },

    saveCurrentAsTemplate: async (meta, payload) => {
      const id = makeUserTemplateId();
      const now = Date.now();
      const fullMeta: TemplateMeta = {
        id,
        category: meta.category,
        name: meta.name,
        description: meta.description,
        tags: meta.tags,
        thumbnail: meta.thumbnail,
        source: 'user',
        createdAt: now,
        updatedAt: now,
      };
      const fullPayload: TemplatePayload = { meta: fullMeta, ...payload };
      try {
        await idbSet('projects', id, fullPayload);
      } catch {
        // best-effort
      }
      set((state) => ({ user: [fullMeta, ...state.user] }));
      return id;
    },

    removeUserTemplate: async (id) => {
      try {
        await idbDelete('projects', id);
      } catch {
        // best-effort
      }
      set((state) => ({ user: state.user.filter((meta) => meta.id !== id) }));
    },

    listAll: () => [...get().builtIn, ...get().user],

    filterByCategory: (category) => get().listAll().filter((meta) => meta.category === category),
  })),
);
