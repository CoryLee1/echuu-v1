/** Insert index for a track row: drop on top half → index, bottom half → index + 1. */
export function resolveInsertIndexFromTrackRow(clientY: number, trackIndex: number, rowRect: DOMRect): number {
  return clientY < rowRect.top + rowRect.height / 2 ? trackIndex : trackIndex + 1;
}

/** Nearest gap between tracks from insert-slot markers (expanded hit targets). */
export function resolveTrackInsertIndex(clientY: number, scope: HTMLElement | null): number | null {
  if (!scope) return null;
  const markers = scope.querySelectorAll<HTMLElement>('[data-track-insert-index]');
  if (!markers.length) return 0;

  let bestIndex = 0;
  let bestDist = Infinity;
  markers.forEach((el) => {
    const index = Number(el.dataset.trackInsertIndex);
    if (Number.isNaN(index)) return;
    const rect = el.getBoundingClientRect();
    const centerY = rect.top + rect.height / 2;
    const dist = Math.abs(clientY - centerY);
    if (dist < bestDist) {
      bestDist = dist;
      bestIndex = index;
    }
  });
  return bestIndex;
}

/** Offset from top of `scope` scroll container to the center of an insert marker. */
export function getInsertMarkerOffsetTop(insertIndex: number, scope: HTMLElement | null): number | null {
  if (!scope) return null;
  const marker = scope.querySelector<HTMLElement>(`[data-track-insert-index="${insertIndex}"]`);
  if (!marker) return null;
  const scopeRect = scope.getBoundingClientRect();
  const markerRect = marker.getBoundingClientRect();
  return markerRect.top - scopeRect.top + scope.scrollTop + markerRect.height / 2;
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
