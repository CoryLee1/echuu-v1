# Oshi Stage Avatar Normalization And Automatic Thumbnails Design

**Date:** 2026-05-27  
**Scope:** `echuu-ux-r3f-vite` dressing room  
**Status:** Approved direction, written specification for implementation planning

---

## 1. Purpose

Oshi Stage must treat every imported character as a consistent stage object regardless of how its VRM file was authored. A character's user-facing origin should be the point on the ground between its feet, its front should follow the app's canonical `+Z` convention, and adding multiple characters must not stack them invisibly at the same location.

The same normalized representation should power automatically generated library thumbnails:

- Character assets receive a head-and-shoulders portrait.
- Motion assets receive a representative full-body action frame.
- Users do not manually take or upload preview screenshots.

This scope intentionally combines normalization and previews because a thumbnail rendered before origin and facing normalization would encode the same visual bugs into the library.

## 2. Confirmed Findings

Investigation on 2026-05-27 established:

- `corynorootbone.vrm` is VRM 0.0; `AvatarSample_B`, `AvatarSample_C`, `AvatarSample_X`, and `sample` are VRM 1.0 assets exported by VRoid Studio.
- With the current `VRMUtils.rotateVRM0(vrm)` initialization and an isolated camera, all five character files face the camera correctly.
- The VRoid assets render iris and eye-highlight materials correctly when shown alone.
- Applying the bundled `Running.fbx` did not rotate an isolated VRoid sample backward.
- The broken screenshot is produced by multiple actor layers occupying the same stage transform, visually occluding one another.
- Current character drops create a `SceneLayer` without an initial spacing transform in `src/components/lab/timeline/dnd/payloadDrop.ts`.

Therefore this feature does not alter the VRM0/VRM1 facing rule. It adds a missing normalization/presentation layer and avoids coincident multi-character placement.

## 3. Design Decisions

### 3.1 Two Transform Layers

Every avatar render uses two nested transforms:

```text
actorTransformGroup        user/editor-controlled scene placement
  normalizationGroup       computed asset correction, not editable as placement
    vrm.scene              loaded VRM, animation target
```

`actorTransformGroup` corresponds to `SceneLayer.transform` and gizmo edits. It expresses creative placement: where a character stands, rotates, and scales in a scene.

`normalizationGroup` is derived from the loaded model and expresses import correction:

- Feet-on-ground offset: translate by `-bounds.min.y` after initialization so local ground is `y = 0`.
- Horizontal foot-center offset: center at the midpoint of left/right foot bones when both exist; otherwise use model bounds center on `x/z`.
- Facing: keep the existing `VRMUtils.rotateVRM0(vrm)` convention only. Do not rotate VRM 1.0 assets merely because another actor was occluding them.

The underlying `vrm.scene` remains the animation mixer root. The normalization offset wraps it rather than modifying humanoid bones or embedding compensation into retarget tracks.

### 3.2 Normalization Data

Introduce an asset-level computed descriptor:

```ts
export type AvatarNormalization = {
  offset: [number, number, number];
  groundY: number;
  footCenter: [number, number, number];
  bounds: VrmBounds;
  normalizedFacing: '+Z';
};
```

The descriptor is computed once after VRM initialization and may be reused by the stage renderer and thumbnail renderer. It is runtime derived data; scene documents save user transforms, not model-specific foot corrections.

### 3.3 Default Multi-Actor Layout

When a new character is dropped into the timeline as a new actor, the corresponding `SceneLayer` gets an explicit initial `transform.positionX`. The first actor stays centered. Subsequent actors are arranged in alternating slots:

```ts
0, +1.1, -1.1, +2.2, -2.2
```

This preserves a readable first result while remaining completely editable through the existing layer transform UI. Dropping a motion onto an existing actor never creates or repositions a character.

### 3.4 Automated Character Thumbnails

Character portraits are generated in an offscreen R3F/Three rendering surface using the same VRM initialization and normalization helper as the viewport.

Portrait framing:

- Output: WebP, `256 x 256`.
- Pose: neutral loaded pose, after VRM update settles for a small fixed frame count.
- Camera: front-facing head-and-shoulders framing computed from the normalized head position and model width.
- Background: restrained neutral background suitable for the library grid.

Thumbnail lifecycle:

- Built-in models generate lazily when first visible in the Character library.
- Imported models generate after successful import.
- The generated blob is cached in IndexedDB by stable key derived from asset URL or imported-file hash plus thumbnail version.
- While pending or on failure, `AssetTile` keeps its existing icon fallback.

### 3.5 Automated Motion Thumbnails

Motion previews render a known preview avatar through the ordinary retarget pipeline rather than requiring a screenshot supplied with every FBX.

Motion framing:

- Output: WebP, `320 x 180`.
- Avatar: `cory` initially, because it is bundled and is the default authored stage character; changing preview avatar is outside this slice.
- Pose: full-body, feet visible, front three-quarter camera angle.
- Frame selection: sample candidate frames at `20%`, `45%`, and `70%` of duration and choose the pose with the greatest summed normalized-bone rotation distance from the first frame. This avoids blank-looking first frames without manual curation.

Thumbnail lifecycle:

- Built-in and imported motion assets generate lazily from Motion library visibility.
- Cache key includes animation asset identity, preview-avatar identity, and thumbnail version.
- Mapping or load failures keep the icon fallback and record a non-blocking failed status so the editor remains usable.

### 3.6 Library Integration

Extend asset entries with optional preview state:

```ts
export type AssetThumbnailStatus = 'idle' | 'loading' | 'ready' | 'error';

export type ThumbnailMetadata = {
  url?: string;
  status?: AssetThumbnailStatus;
};
```

`CharacterItem` and `AnimationItem` receive an optional `thumbnail` field. The library store exposes narrow actions to update the thumbnail state for a single asset. `CharacterLibrary` and `MotionLibrary` trigger missing generations and pass resolved URLs into the already-supported `AssetTile.thumbnail` prop.

Blob URL creation and revocation remain owned by the thumbnail service/store boundary so library rerenders do not leak object URLs.

### 3.7 Eye Rendering Safety

The thumbnail and secondary-avatar implementations must preserve VRM material ordering. VRoid iris and eye-highlight layers depend on transparent MToon ordering.

For regular blend mode and full opacity, the compositor must leave each mesh's material transparency/order configuration intact. Scene layer z-order should be handled at actor composition level, not by assigning a single `renderOrder` value across every internal eye, face, hair, and clothing mesh.

This requirement is validated visually with a VRoid portrait close-up and with a scene containing a second avatar.

## 4. Component Boundaries

| Unit | Responsibility |
|---|---|
| `viewport/avatarNormalization.ts` | Compute ground/foot-center normalization from an initialized VRM and expose pure layout helpers. |
| `viewport/NormalizedAvatarRoot.tsx` | Apply normalization around `vrm.scene` for primary and secondary stage actors. |
| `viewport/VrmActor.tsx` | Primary actor playback and editable stage transform; delegates asset correction to normalized root. |
| `viewport/SceneLayerAvatar.tsx` | Secondary actor playback, same normalized root, no internal-material render-order flattening. |
| `timeline/dnd/payloadDrop.ts` | Set default non-overlapping layer placement when creating a new actor. |
| `library/AssetThumbnailService.ts` | Schedule/load/cache character and motion preview rendering. |
| `library/AssetThumbnailRenderer.tsx` | Offscreen render scene and deterministic camera framing. |
| `store/useLibraryStore.ts` | Persist asset thumbnail status/URL within session and expose update actions. |
| `store/idb.ts` | Add a thumbnail cache object store. |
| `library/CharacterLibrary.tsx` / `MotionLibrary.tsx` | Request generation for visible missing thumbnails and render results. |

## 5. Data Flow

### 5.1 Stage Rendering

```text
Load VRM
  -> initialize VRM + rotateVRM0 where applicable
  -> compute AvatarNormalization
  -> actor SceneLayer transform
  -> normalization group offset
  -> VRM scene + retargeted animation
```

### 5.2 Character Thumbnail

```text
CharacterLibrary visible asset without cached preview
  -> AssetThumbnailService request(character)
  -> IndexedDB cache lookup
  -> offscreen normalized avatar portrait render when absent
  -> WebP blob cache write
  -> store thumbnail URL/status update
  -> AssetTile displays portrait
```

### 5.3 Motion Thumbnail

```text
MotionLibrary visible asset without cached preview
  -> AssetThumbnailService request(motion)
  -> load bundled preview avatar + animation
  -> normalize avatar + retarget animation
  -> score candidate frames and render selected full-body pose
  -> cache WebP blob
  -> AssetTile displays pose preview
```

## 6. Error Handling And Performance

- Model or animation load failure does not block the library; the tile remains usable with its fallback icon.
- Cache keys are versioned so framing changes can invalidate old previews without database migration.
- Generation requests are deduplicated while in flight and queued with low concurrency to avoid loading several VRMs simultaneously.
- Model normalization is computed after load, outside `useFrame`; playback continues to avoid per-frame allocation.
- Thumbnail generation is lazy rather than generating the entire asset library on app startup.
- Object URLs created for cached blobs are revoked when replaced or when the owning store is reset.

## 7. Validation

Automated tests cover:

- Foot-centered normalization offset calculation from known bounds/foot positions.
- Stable alternating default positions for newly added actors.
- Thumbnail cache key/version and in-flight deduplication behavior.
- Library store thumbnail status updates.
- Motion candidate-frame scoring.
- Secondary avatar code does not overwrite all internal mesh `renderOrder` values for normal full-opacity layers.

Rendered verification covers:

- Isolated cory and all four VRM1 built-in characters face front after normalization.
- `corynorootbone.vrm` stands with the stage ground beneath its feet rather than at hips.
- Adding two secondary characters initially places three visible avatars side by side.
- VRoid portrait close-up shows iris/highlight correctly.
- Character library tiles fill with portrait thumbnails.
- Motion library tiles fill with full-body pose thumbnails.
- Desktop viewport and one narrower viewport show no new overlap or broken tile layout.

## 8. Delivery Slices

This feature is delivered in two commits with a shared architecture:

1. **Normalized stage actors:** compute/apply foot-ground normalization, stop internal ordering damage, and apply readable initial multi-actor offsets.
2. **Automatic thumbnails:** cache service, offscreen portrait/action renderer, and library integration.

The first commit fixes the currently observed stage defect independently. The second builds on the same normalized-avatar API and does not require a second coordinate convention.

## 9. Out Of Scope

- User-editable normalization overrides for malformed models.
- Regenerating or mutating uploaded VRM binary files.
- A dedicated thumbnail selection UI or manually curated action frames.
- Per-layer independent camera/render target work.
- Replacing the retarget kernel or changing VRM0/VRM1 canonical facing policy.

