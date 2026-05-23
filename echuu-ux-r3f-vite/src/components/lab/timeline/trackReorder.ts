export type TrackRowRect = {
  id: string;
  index: number;
  rect: DOMRect;
};

const MAX_BELOW_LAST_TRACK_PX = 18;

/** Collect one rect per track from header (preferred) or body nodes. */
export function getTrackRowRects(scope: HTMLElement | null): TrackRowRect[] {
  if (!scope) return [];
  const nodes = scope.querySelectorAll<HTMLElement>(
    '[data-timeline-track-header], [data-timeline-track-body]',
  );
  const byId = new Map<string, TrackRowRect>();
  nodes.forEach((el) => {
    const id = el.dataset.timelineTrackId;
    const index = Number(el.dataset.timelineTrackIndex);
    if (!id || Number.isNaN(index)) return;
    const isHeader = el.hasAttribute('data-timeline-track-header');
    const existing = byId.get(id);
    if (!existing || isHeader) {
      byId.set(id, { id, index, rect: el.getBoundingClientRect() });
    }
  });
  return Array.from(byId.values()).sort((a, b) => a.index - b.index);
}

function resolveSourceTrackIndex(scope: HTMLElement | null, sourceTrackId?: string): number | undefined {
  if (!sourceTrackId) return undefined;
  const row = getTrackRowRects(scope).find((entry) => entry.id === sourceTrackId);
  return row?.index;
}

/**
 * Insert index when pointer is on a track row.
 * Biases toward moving up/down based on source position so bottom tracks are not stuck.
 */
export function resolveInsertIndexFromTrackRow(
  clientY: number,
  trackIndex: number,
  rowRect: DOMRect,
  sourceTrackIndex?: number,
): number {
  const height = Math.max(rowRect.height, 1);
  const relative = (clientY - rowRect.top) / height;

  if (sourceTrackIndex !== undefined && sourceTrackIndex > trackIndex) {
    return relative < 0.8 ? trackIndex : trackIndex + 1;
  }
  if (sourceTrackIndex !== undefined && sourceTrackIndex < trackIndex) {
    return relative > 0.2 ? trackIndex + 1 : trackIndex;
  }
  return relative < 0.5 ? trackIndex : trackIndex + 1;
}

/**
 * Resolve which gap (0..trackCount) the pointer is in.
 * Uses midpoints between adjacent tracks instead of nearest 2px insert slot.
 */
export function resolveTrackInsertIndex(
  clientY: number,
  scope: HTMLElement | null,
  sourceTrackId?: string,
): number | null {
  const rows = getTrackRowRects(scope);
  if (!rows.length) return 0;

  const sourceTrackIndex = resolveSourceTrackIndex(scope, sourceTrackId);

  if (clientY < rows[0].rect.top) return 0;

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    if (clientY >= row.rect.top && clientY <= row.rect.bottom) {
      return resolveInsertIndexFromTrackRow(clientY, row.index, row.rect, sourceTrackIndex);
    }

    const next = rows[i + 1];
    if (!next) break;

    const gapMid = (row.rect.bottom + next.rect.top) / 2;
    if (clientY > row.rect.bottom && clientY < gapMid) {
      return row.index + 1;
    }
    if (clientY >= gapMid && clientY < next.rect.top) {
      return next.index;
    }
  }

  const last = rows[rows.length - 1];
  const belowLast = clientY - last.rect.bottom;
  if (belowLast <= MAX_BELOW_LAST_TRACK_PX) {
    return rows.length;
  }

  // Pointer in empty area below tracks — treat as "before last" so bottom track can move up.
  if (sourceTrackIndex !== undefined && sourceTrackIndex >= rows.length - 1) {
    return Math.max(0, rows.length - 1);
  }

  return rows.length;
}

/** Offset from top of content wrapper for the cyan insert line. */
export function getInsertMarkerOffsetTop(
  insertIndex: number,
  contentScope: HTMLElement | null,
  scrollScope?: HTMLElement | null,
): number | null {
  if (!contentScope) return null;
  const rows = getTrackRowRects(contentScope);
  if (!rows.length) return null;

  let clientY: number;
  if (insertIndex <= 0) {
    clientY = rows[0].rect.top;
  } else if (insertIndex >= rows.length) {
    clientY = rows[rows.length - 1].rect.bottom;
  } else {
    const above = rows[insertIndex - 1];
    const below = rows[insertIndex];
    clientY = (above.rect.bottom + below.rect.top) / 2;
  }

  return clientY - contentScope.getBoundingClientRect().top + (scrollScope?.scrollTop ?? 0);
}

/** Insert index when dropping library assets to create a new track. */
export function resolveNewTrackInsertIndex(clientY: number, scope: HTMLElement | null): number {
  return resolveTrackInsertIndex(clientY, scope) ?? 0;
}

/** Insert index when dropping a library asset onto a track row (default: new track, not same row). */
export function resolveLibraryDropInsertIndex(
  clientY: number,
  trackIndex: number,
  rowRect: DOMRect,
): number {
  const height = Math.max(rowRect.height, 1);
  const relative = (clientY - rowRect.top) / height;
  return relative < 0.5 ? trackIndex : trackIndex + 1;
}

/** Track body under pointer (for moving clips between layers). */
export function resolveTrackIdAtClientY(clientY: number, scope: HTMLElement | null): string | null {
  if (!scope) return null;
  const bodies = scope.querySelectorAll<HTMLElement>('[data-timeline-track-body]');
  for (const el of bodies) {
    const rect = el.getBoundingClientRect();
    if (clientY >= rect.top && clientY <= rect.bottom) {
      return el.dataset.timelineTrackId ?? null;
    }
  }
  return null;
}

/** Edge auto-scroll while dragging track headers. */
export function autoScrollTimelineOnDrag(
  clientY: number,
  labelsScroll: HTMLElement | null,
  lanesScroll?: HTMLElement | null,
): void {
  if (!labelsScroll) return;
  const rect = labelsScroll.getBoundingClientRect();
  const edge = 44;
  const step = 14;

  if (clientY < rect.top + edge) {
    labelsScroll.scrollTop -= step;
  } else if (clientY > rect.bottom - edge) {
    labelsScroll.scrollTop += step;
  }

  if (lanesScroll) {
    lanesScroll.scrollTop = labelsScroll.scrollTop;
  }
}
