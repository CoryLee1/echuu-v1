export type TemplateCategory = 'scene' | 'rhythm' | 'expression' | 'grade' | 'project';

export type TemplateMeta = {
  id: string;
  category: TemplateCategory;
  name: string;
  description?: string;
  tags: string[];
  thumbnail?: string;
  source: 'builtin' | 'user' | 'remote';
  authorName?: string;
  createdAt?: number;
  updatedAt?: number;
  file?: string;
};

export type TemplatePayload = {
  meta: TemplateMeta;
  timeline?: unknown;
  scene?: unknown;
  overlays?: unknown;
  render?: unknown;
};

export const TEMPLATE_CATEGORIES: { id: TemplateCategory; label: string }[] = [
  { id: 'scene', label: '场景' },
  { id: 'rhythm', label: '节奏' },
  { id: 'expression', label: '表情包' },
  { id: 'grade', label: '调色' },
  { id: 'project', label: '完整工程' },
];
