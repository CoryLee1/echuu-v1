import { describe, expect, it } from 'vitest';
import {
  ECHUU_FORMAT_VERSION,
  ECHUU_MAGIC,
  deserializeEchuuProject,
  makeProjectMeta,
  serializeEchuuProject,
  refreshUpdatedAt,
} from './echuuProject';

describe('echuuProject', () => {
  it('makeProjectMeta sets format + magic', () => {
    const meta = makeProjectMeta({ name: 'Hello' });
    expect(meta.formatVersion).toBe(ECHUU_FORMAT_VERSION);
    expect(meta.magic).toBe(ECHUU_MAGIC);
    expect(meta.name).toBe('Hello');
    expect(meta.createdAt).toBeGreaterThan(0);
  });

  it('serialize → deserialize roundtrip preserves payload', async () => {
    const meta = makeProjectMeta({ name: 'Test', tags: ['demo'] });
    const payload = {
      meta,
      timeline: { tracks: [], clips: [], currentFrame: 1, fps: 30 },
      scene: { layers: [] },
      overlays: [],
      render: { exposure: 1.2 },
    };
    const zipped = await serializeEchuuProject(payload);
    expect(zipped.byteLength).toBeGreaterThan(0);

    const entries = deserializeEchuuProject(zipped);
    expect(entries).not.toBeNull();
    if (!entries) return;
    expect(entries.payload.meta.name).toBe('Test');
    expect(entries.payload.meta.magic).toBe(ECHUU_MAGIC);
    expect(entries.payload.timeline?.fps).toBe(30);
    expect((entries.payload.render as { exposure: number })?.exposure).toBe(1.2);
  });

  it('deserialize rejects payloads without OSHI_STAGE magic', async () => {
    const fake = new Uint8Array([0, 1, 2, 3]);
    expect(deserializeEchuuProject(fake)).toBeNull();
  });

  it('preview blob embeds and round-trips', async () => {
    const meta = makeProjectMeta({ name: 'WithPreview' });
    const previewBlob = new Blob([new Uint8Array([0xff, 0xd8, 0xff])], { type: 'image/webp' });
    const zipped = await serializeEchuuProject({ meta }, { previewBlob });
    const entries = deserializeEchuuProject(zipped);
    expect(entries?.preview).toBeTruthy();
    expect(entries?.previewMime).toBe('image/webp');
    expect(entries?.preview?.byteLength).toBe(3);
  });

  it('refreshUpdatedAt only changes updatedAt', () => {
    const meta = makeProjectMeta({ name: 'X' });
    const orig = meta.updatedAt;
    const later = refreshUpdatedAt({ ...meta, updatedAt: orig - 1000 });
    expect(later.updatedAt).toBeGreaterThan(orig - 1000);
    expect(later.name).toBe('X');
  });
});
