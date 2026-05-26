# Oshi Stage Avatar Normalization And Automatic Thumbnails Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make every avatar stand on a consistent feet-centered origin, prevent new actors from visually stacking, preserve VRoid facial rendering, and generate cached character/motion thumbnails automatically.

**Architecture:** Add one pure avatar-normalization module shared by primary/secondary rendering and thumbnail capture. Keep user placement in `SceneLayer.transform`, apply computed import correction in an inner group, and store generated WebP thumbnail blobs through the existing IndexedDB/store pattern.

**Tech Stack:** React 18, React Three Fiber, Three.js, `@pixiv/three-vrm`, Zustand, `idb-keyval`, Vitest.

---

## File Map

| File | Responsibility |
|---|---|
| `echuu-ux-r3f-vite/src/components/lab/viewport/avatarNormalization.ts` | Pure foot-ground offset calculation and alternating actor placement. |
| `echuu-ux-r3f-vite/src/components/lab/viewport/avatarNormalization.test.ts` | Normalization and placement behavior. |
| `echuu-ux-r3f-vite/src/components/lab/viewport/NormalizedAvatarRoot.tsx` | Render an avatar scene through the derived correction offset. |
| `echuu-ux-r3f-vite/src/components/lab/viewport/VrmActor.tsx` | Use normalized root for primary avatar without changing editable transform semantics. |
| `echuu-ux-r3f-vite/src/components/lab/viewport/SceneLayerAvatar.tsx` | Use normalized root for secondary avatars; preserve internal transparent render order. |
| `echuu-ux-r3f-vite/src/components/lab/timeline/dnd/payloadDrop.ts` | Assign readable initial X positions to newly created actors. |
| `echuu-ux-r3f-vite/src/components/lab/timeline/dnd/payloadDrop.test.ts` | New actors obtain alternating placement and motion drops do not move actors. |
| `echuu-ux-r3f-vite/src/components/lab/domain/types.ts` | Thumbnail metadata for character and animation items. |
| `echuu-ux-r3f-vite/src/components/lab/store/idb.ts` | Thumbnail cache store registration. |
| `echuu-ux-r3f-vite/src/components/lab/store/useLibraryStore.ts` | Thumbnail status actions. |
| `echuu-ux-r3f-vite/src/components/lab/store/useLibraryStore.test.ts` | Store update behavior. |
| `echuu-ux-r3f-vite/src/components/lab/library/AssetThumbnailService.ts` | Versioned cache keys, request de-duplication, cached URL ownership. |
| `echuu-ux-r3f-vite/src/components/lab/library/AssetThumbnailService.test.ts` | Cache key and concurrent request tests. |
| `echuu-ux-r3f-vite/src/components/lab/library/AssetThumbnailRenderer.tsx` | Hidden normalized scene rendering portraits and full-body action frames. |
| `echuu-ux-r3f-vite/src/components/lab/library/CharacterLibrary.tsx` | Trigger portrait generation and display it through `AssetTile`. |
| `echuu-ux-r3f-vite/src/components/lab/library/MotionLibrary.tsx` | Trigger action preview generation and display it through `AssetTile`. |

### Task 1: Pure Avatar Normalization And Actor Layout

**Files:**
- Create: `echuu-ux-r3f-vite/src/components/lab/viewport/avatarNormalization.ts`
- Create: `echuu-ux-r3f-vite/src/components/lab/viewport/avatarNormalization.test.ts`

- [ ] **Step 1: Write failing tests for feet-centered offsets and actor slots**

```ts
import { describe, expect, it } from 'vitest';
import { computeAvatarNormalizationOffset, getDefaultActorPositionX } from './avatarNormalization';

describe('avatarNormalization', () => {
  it('moves the lowest model point onto stage ground and centers the feet', () => {
    expect(computeAvatarNormalizationOffset({
      min: [-0.4, -0.12, -0.1],
      max: [0.6, 1.9, 0.2],
      footCenter: [0.08, 0, 0.03],
    })).toEqual([-0.08, 0.12, -0.03]);
  });

  it('assigns readable alternating positions to additional actors', () => {
    expect([0, 1, 2, 3, 4].map(getDefaultActorPositionX)).toEqual([0, 1.1, -1.1, 2.2, -2.2]);
  });
});
```

- [ ] **Step 2: Run the test and verify RED**

Run: `npx vitest run src/components/lab/viewport/avatarNormalization.test.ts`  
Expected: FAIL because `avatarNormalization` does not exist.

- [ ] **Step 3: Implement pure helpers**

```ts
export function computeAvatarNormalizationOffset(input: {
  min: [number, number, number];
  max: [number, number, number];
  footCenter?: [number, number, number] | null;
}): [number, number, number] {
  const center = input.footCenter ?? [
    (input.min[0] + input.max[0]) / 2,
    input.min[1],
    (input.min[2] + input.max[2]) / 2,
  ];
  return [-center[0], -input.min[1], -center[2]];
}

export function getDefaultActorPositionX(existingActorCount: number): number {
  if (existingActorCount === 0) return 0;
  const step = Math.ceil(existingActorCount / 2) * 1.1;
  return existingActorCount % 2 === 1 ? step : -step;
}
```

- [ ] **Step 4: Run the test and verify GREEN**

Run: `npx vitest run src/components/lab/viewport/avatarNormalization.test.ts`  
Expected: PASS.

### Task 2: Render Through A Feet-Centered Avatar Root

**Files:**
- Create: `echuu-ux-r3f-vite/src/components/lab/viewport/NormalizedAvatarRoot.tsx`
- Modify: `echuu-ux-r3f-vite/src/components/lab/viewport/VrmActor.tsx`
- Modify: `echuu-ux-r3f-vite/src/components/lab/viewport/SceneLayerAvatar.tsx`
- Modify: `echuu-ux-r3f-vite/src/components/lab/viewport/SceneLayerAvatar.test.tsx`

- [ ] **Step 1: Write failing wiring tests**

```ts
it('renders secondary VRM content through NormalizedAvatarRoot', () => {
  const source = readFileSync(resolve(__dirname, 'SceneLayerAvatar.tsx'), 'utf8');
  expect(source).toContain('<NormalizedAvatarRoot vrm={vrm}>');
  expect(source).not.toContain('mesh.renderOrder = renderOrder');
});
```

- [ ] **Step 2: Verify RED**

Run: `npx vitest run src/components/lab/viewport/SceneLayerAvatar.test.tsx`  
Expected: FAIL because normalized root is not rendered and internal order is flattened.

- [ ] **Step 3: Implement normalized wrapper and route both actor renderers through it**

`NormalizedAvatarRoot` computes mesh bounds after initialization, prefers the midpoint of normalized left/right foot world positions, and wraps `vrm.scene` in:

```tsx
return <group position={offset}><primitive object={vrm.scene}>{children}</primitive></group>;
```

Keep `AnimationMixer` targeting `vrm.scene`, so retargeted track names remain valid. In `SceneLayerAvatar`, remove per-mesh `renderOrder` assignment for normal rendering; the R3F actor group owns layer placement without flattening MToon eye/face ordering.

- [ ] **Step 4: Verify GREEN and type safety**

Run: `npx vitest run src/components/lab/viewport/avatarNormalization.test.ts src/components/lab/viewport/SceneLayerAvatar.test.tsx`  
Run: `npx tsc -b --pretty false`  
Expected: PASS.

### Task 3: Place Newly Dropped Actors Apart

**Files:**
- Modify: `echuu-ux-r3f-vite/src/components/lab/timeline/dnd/payloadDrop.ts`
- Modify: `echuu-ux-r3f-vite/src/components/lab/timeline/dnd/payloadDrop.test.ts`

- [ ] **Step 1: Write a failing actor-drop placement test**

```ts
it('spaces additional character layers so they do not start overlapped', () => {
  createTrackAndClipFromPayload({ kind: 'character', id: 'sample' }, 1);
  createTrackAndClipFromPayload({ kind: 'character', id: 'avatar-sample-b' }, 1);
  const added = useSceneLayerStore.getState().layers.filter((layer) => layer.characterId !== 'cory');
  expect(added.map((layer) => layer.transform?.positionX)).toEqual([1.1, -1.1]);
});
```

- [ ] **Step 2: Verify RED**

Run: `npx vitest run src/components/lab/timeline/dnd/payloadDrop.test.ts`  
Expected: FAIL because created scene layers have no initial transform.

- [ ] **Step 3: Apply layout helper only when new character actors are created**

Before `addLayer`, calculate the existing avatar actor count and set:

```ts
transform: {
  ...DEFAULT_LAYER_TRANSFORM,
  positionX: getDefaultActorPositionX(existingAvatarCount),
}
```

Do not alter the existing motion-drop path.

- [ ] **Step 4: Verify GREEN**

Run: `npx vitest run src/components/lab/timeline/dnd/payloadDrop.test.ts src/components/lab/store/useSceneLayerStore.test.ts`  
Expected: PASS.

### Task 4: Thumbnail Data And Cache Foundation

**Files:**
- Modify: `echuu-ux-r3f-vite/src/components/lab/domain/types.ts`
- Modify: `echuu-ux-r3f-vite/src/components/lab/store/idb.ts`
- Modify: `echuu-ux-r3f-vite/src/components/lab/store/useLibraryStore.ts`
- Modify: `echuu-ux-r3f-vite/src/components/lab/store/useLibraryStore.test.ts`
- Create: `echuu-ux-r3f-vite/src/components/lab/library/AssetThumbnailService.ts`
- Create: `echuu-ux-r3f-vite/src/components/lab/library/AssetThumbnailService.test.ts`

- [ ] **Step 1: Write failing store and service tests**

```ts
it('tracks a generated thumbnail for one character without replacing assets', () => {
  useLibraryStore.getState().setCharacterThumbnail('cory', { status: 'ready', url: 'blob:cory' });
  expect(useLibraryStore.getState().characters.find((item) => item.id === 'cory')?.thumbnail?.url).toBe('blob:cory');
});

it('builds versioned preview keys for asset changes', () => {
  expect(makeThumbnailCacheKey('character', 'cory', '/cory.vrm')).toContain('character:cory');
});
```

- [ ] **Step 2: Verify RED**

Run: `npx vitest run src/components/lab/store/useLibraryStore.test.ts src/components/lab/library/AssetThumbnailService.test.ts`  
Expected: FAIL because thumbnail state/actions/service are absent.

- [ ] **Step 3: Implement metadata and cache request coalescing**

Add:

```ts
export type ThumbnailMetadata = { url?: string; status?: 'idle' | 'loading' | 'ready' | 'error' };
```

Add `thumbnail?: ThumbnailMetadata` to `CharacterItem` and `AnimationItem`, register `thumbnails` in `idb.ts`, and implement service keys in the form:

```ts
const THUMBNAIL_VERSION = 'v1';
return `${THUMBNAIL_VERSION}:${kind}:${id}:${sourceUrl}`;
```

The service keeps `Map<string, Promise<string | null>>` in-flight requests and caches successful WebP blobs in IndexedDB.

- [ ] **Step 4: Verify GREEN**

Run: `npx vitest run src/components/lab/store/useLibraryStore.test.ts src/components/lab/library/AssetThumbnailService.test.ts`  
Expected: PASS.

### Task 5: Offscreen Portrait And Motion Rendering

**Files:**
- Create: `echuu-ux-r3f-vite/src/components/lab/library/AssetThumbnailRenderer.tsx`
- Create: `echuu-ux-r3f-vite/src/components/lab/library/motionThumbnailFrame.ts`
- Create: `echuu-ux-r3f-vite/src/components/lab/library/motionThumbnailFrame.test.ts`

- [ ] **Step 1: Write failing representative-frame scoring tests**

```ts
it('picks the candidate with the strongest motion delta', () => {
  expect(selectRepresentativeCandidate([0.08, 0.62, 0.21], [0.2, 0.45, 0.7])).toBe(0.45);
});
```

- [ ] **Step 2: Verify RED**

Run: `npx vitest run src/components/lab/library/motionThumbnailFrame.test.ts`  
Expected: FAIL because frame scoring does not exist.

- [ ] **Step 3: Implement deterministic hidden capture renderer**

Create a single hidden thumbnail rendering host capable of:

```ts
renderCharacterThumbnail(character): Promise<Blob | null>
renderMotionThumbnail(animation, previewCharacter): Promise<Blob | null>
```

Both paths load and normalize the avatar using `avatarNormalization.ts`; motion rendering retargets the animation, evaluates `20%`, `45%`, and `70%`, then captures the chosen full-body pose as WebP.

- [ ] **Step 4: Verify helper GREEN and render integration builds**

Run: `npx vitest run src/components/lab/library/motionThumbnailFrame.test.ts`  
Run: `npx tsc -b --pretty false`  
Expected: PASS.

### Task 6: Surface Generated Previews In The Library

**Files:**
- Modify: `echuu-ux-r3f-vite/src/components/lab/library/CharacterLibrary.tsx`
- Modify: `echuu-ux-r3f-vite/src/components/lab/library/MotionLibrary.tsx`
- Modify: `echuu-ux-r3f-vite/src/components/lab/library/AssetTile.test.tsx`

- [ ] **Step 1: Write failing library rendering tests**

```ts
it('renders a resolved thumbnail image inside an asset tile', () => {
  render(<AssetTile id="cory" name="cory" kind="character" thumbnail="blob:cory" />);
  expect(screen.getByRole('img')).toHaveAttribute('src', 'blob:cory');
});
```

Add library tests asserting missing assets request generation once and ready metadata is passed as `thumbnail`.

- [ ] **Step 2: Verify RED for generation integration**

Run: `npx vitest run src/components/lab/library/AssetTile.test.tsx src/components/lab/library/LabLibrary.test.tsx`  
Expected: FAIL on missing generation/display wiring.

- [ ] **Step 3: Request thumbnails lazily and display cached URLs**

Character and motion library tiles render:

```tsx
<AssetTile thumbnail={item.thumbnail?.status === 'ready' ? item.thumbnail.url : undefined} />
```

Use an effect keyed by missing visible asset IDs to enqueue generation through `AssetThumbnailService`; failures set status to `error` and retain the icon.

- [ ] **Step 4: Verify GREEN**

Run: `npm run test`  
Expected: all tests pass.

### Task 7: Rendered QA, Build, And Publication

**Files:**
- Modify only if QA exposes a directly related defect.

- [ ] **Step 1: Verify compilation and dressing-room production build**

Run: `npx tsc -b --pretty false`  
Run: `npm run build:dressing-room`  
Expected: both complete without errors.

- [ ] **Step 2: Verify stage rendering in Browser**

Flow: `dressing-room.html -> add two non-cory characters -> three avatars appear feet-on-ground and separated -> close-up VRoid face still shows eyes`.

Capture screenshots proving actor placement and face rendering.

- [ ] **Step 3: Verify thumbnail rendering in Browser**

Flow: `Character tab -> portraits appear without manual import -> Motion tab -> representative full-body previews appear`.

Check page identity, nonblank content, no framework overlay, console health, and evidence screenshots.

- [ ] **Step 4: Commit only the normalization/thumbnail implementation scope and push**

```bash
git add docs/superpowers/plans/2026-05-27-oshi-stage-avatar-normalization-thumbnails.md \
  echuu-ux-r3f-vite/src/components/lab/viewport \
  echuu-ux-r3f-vite/src/components/lab/timeline/dnd/payloadDrop.ts \
  echuu-ux-r3f-vite/src/components/lab/timeline/dnd/payloadDrop.test.ts \
  echuu-ux-r3f-vite/src/components/lab/domain/types.ts \
  echuu-ux-r3f-vite/src/components/lab/store/idb.ts \
  echuu-ux-r3f-vite/src/components/lab/store/useLibraryStore.ts \
  echuu-ux-r3f-vite/src/components/lab/store/useLibraryStore.test.ts \
  echuu-ux-r3f-vite/src/components/lab/library
git commit -m "feat: normalize avatars and generate asset thumbnails"
git push origin refactor/ui-layout-decompose
```

Expected: explicit-scope commit succeeds; unrelated working-tree files stay unstaged.

