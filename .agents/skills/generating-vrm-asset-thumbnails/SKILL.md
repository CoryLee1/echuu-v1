---
name: generating-vrm-asset-thumbnails
description: Use when generating or debugging automatic VRM character portraits or animation preview thumbnails in a Three.js/R3F editor, especially when heads are clipped, motion frames are off-center, or spring bones obscure the subject.
---

# Generating VRM Asset Thumbnails

## Goal

Produce stable, useful library previews without asking users to capture images manually:
- Character assets show a readable face portrait.
- Motion assets show the complete posed character, centered with safe margins.

## Workflow

1. Add or update focused tests first. Cover camera framing, settle duration, posed-bounds centering, and cache-version invalidation.
2. Load the VRM and apply the same normalization used by the viewport: canonical facing direction and a feet-centered parent transform.
3. Render with a neutral transparent or simple background and consistent lights. Do not let preview-only staging change authored character transforms.
4. Advance VRM physics before capture. Hold the selected pose and call `vrm.update(1 / 60)` for at least 3 seconds so hair, clothing, and spring bones have settled.
5. Capture after settlement, then verify in the real asset browser after forcing fresh thumbnails.

## Character Portraits

- Resolve the normalized head world position after loading and settlement.
- Aim at the head with a small upward bias so hair and headwear do not clip the top edge.
- Use head-scale distance; do not fit against the full body or accessory width.
- A portrait is successful when the face dominates the thumbnail while the top of the head remains visible.

## Motion Previews

- Apply a representative frame of the animation before measuring the subject.
- After physics settlement, compute `Box3().setFromObject(normalizedGroup)` from the posed visible result.
- Aim at `bounds.getCenter()` and calculate distance from both vertical and horizontal FOV.
- Add a safety margin of roughly 12-18 percent for limbs, hair, and wide poses; prefer slight extra margin over clipped feet or hands.
- Never reuse rest-pose bounds for an animated thumbnail.

## Camera Previews

- Render Camera asset media from a normalized 3D VRM scene with neutral lighting; never substitute the character portrait thumbnail.
- Keep heavyweight VRM loading and spring settlement out of the hover handler. Generate settled card media asynchronously and cache it before lightweight hover playback.
- Hover playback must stay card-local and must not seek, select, or mutate the main viewport, timeline, or undo history.
- Built-in camera templates remain recoverable originals; editable clips and user-saved variants carry their own action data.
- Invalidate and regenerate the card preview whenever a saved camera action changes.

## Cache Contract

Bump the thumbnail cache version whenever capture timing, orientation, camera framing, rendering, or source-selection behavior changes. Cache keys should include thumbnail kind, source asset, and the preview avatar used for motion.

## Verification

- Run the focused framing tests, then the app test/build commands.
- Open the asset browser in the running app with a new cache version and observe generation progress.
- Confirm portraits keep headroom, motion thumbnails show the entire character near center, and the browser console has no capture errors.

## Frequent Failure Modes

- Hair covers the face: capture happened before spring settlement.
- Character is cropped or shifted: bounds were measured before pose/normalization, or the fit margin is too small.
- A code fix appears absent: the cached thumbnail version was not changed.
