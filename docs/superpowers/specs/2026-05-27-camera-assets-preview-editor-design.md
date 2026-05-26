# Oshi Stage Camera Assets, Preview, and Editing Design

## Purpose

Camera work should follow the same asset-first model as characters and motions: users can understand a camera move before placing it, edit it while watching performance timing, save useful results, and reuse them later. The same asset and preview contract should be reusable in the main application.

This design covers Camera assets only. Broader scene/project template editing can adopt the same copy-edit-save principle later, but is not part of this delivery.

## Existing Foundation

The current dressing room already has:

- Camera library cards for fixed presets and `dollycurve`.
- Camera timeline tracks and clips.
- A `free` camera state and track-driven camera playback.
- Dollycurve keyframe insertion, curve editing, and JSON import/export.
- Automatic static thumbnails for character and motion assets.

The feature is therefore an integration and UX pass around existing camera primitives, plus a new dynamic-preview pipeline.

## Goals

- Let users preview Camera assets without disturbing their editing viewport.
- Make camera control state explicit: editing view versus final track playback.
- Allow all camera templates to produce editable clips.
- Save edited camera actions as reusable user assets.
- Define a portable preview-generation contract for reuse by the main program.

## Non-Goals

- Replacing the current curve engine or timeline track model.
- Adding a separate Camera Studio workspace.
- Editing built-in camera templates in place.
- Building the general scene/project template editor in this phase.

## Interaction Model

### Camera Control Modes

The Player chrome exposes a segmented control:

- `Free View`: the user controls the viewport camera. Motion, blendshape, audio, playhead movement, and playback continue to evaluate. Camera clips do not drive the viewport. Users can add camera keys while reviewing character timing.
- `Track Preview`: the effective Camera track drives the viewport. This is the authoritative playback state for review and export.

Switching back to `Track Preview` immediately evaluates the camera track at the current playhead position. Export always uses track-driven camera evaluation, even if the editor is currently in `Free View`.

### Keyframing Flow

1. Place or select a Camera clip on a Camera track.
2. Switch to `Free View`.
3. Play or scrub performance timing while orbiting, panning, changing distance, or lens settings.
4. Press `K` or `Add Camera Key` to record camera location, rotation, and lens at the current frame.
5. Switch to `Track Preview` to review the authored move.
6. Refine in the existing camera curves view when needed.

The UI surfaces `Add Camera Key`, `Camera Curves`, and `Save as Camera Asset` near playback controls or in the Camera inspector so they are not hidden behind a specialist panel.

## Camera Assets

### Asset Types

The Camera library uses one `CameraAsset` concept for:

- Built-in assets: shipped presets and authored starter moves.
- User assets: saved or updated camera actions.

A Camera asset includes:

```ts
type CameraAsset = {
  id: string;
  name: string;
  origin: 'builtin' | 'user';
  action: CameraAction;
  durationFrames: number;
  fps: number;
  thumbnail?: ThumbnailMetadata;
  preview?: {
    status: 'idle' | 'loading' | 'ready' | 'error';
    url?: string;
    version: string;
  };
};
```

An implementation may extend metadata for timestamps or ownership, but the asset should remain independent of any one timeline clip.

### Editable Template Rule

Every Camera asset is editable after it is dropped into the timeline. Dropping an asset creates a clip-owned editable copy of the action.

- Built-in assets are never overwritten. After editing, users save a personal variant.
- User assets support both `Save as New` and `Update Asset`.
- A clip can continue to diverge from the saved source until the user explicitly saves or updates.

This preserves recovery while treating templates as practical starting points rather than locked presets.

## Dynamic Card Previews

### User Experience

- Camera cards display a stable poster frame when idle.
- Hovering over a card starts a silent short looping preview inside that card only.
- Pointer leave returns to the poster frame.
- Hover preview does not move the central viewport, seek the timeline, change selection, or create history entries.

### Preview Generation Contract

The automatic preview service renders each Camera asset against a standard preview stage:

- A fixed reference VRM avatar, normalized using the same feet-centered and facing-normalized rules as other asset thumbnails.
- A neutral environment and lighting configuration for comparable camera results.
- A defined idle or lightly posed animation so movement communicates framing without competing with the camera action.
- Camera action evaluation for a short representative loop, encoded as a lightweight playable preview or generated as frames suitable for card playback.

The Camera preview module should share conventions with existing character/motion thumbnail generation: queued rendering, indexed storage, generation status, cache versioning, and visible failure handling.

### Cache Invalidation

A Camera preview cache key must include the Camera asset identifier, action content/version, reference avatar/stage contract, and preview renderer version. Updating a user Camera asset invalidates and regenerates its preview automatically.

## Timeline and Priority Behavior

Camera clips continue to use Camera tracks. Track-driven playback resolves the currently active enabled Camera clip according to the established upper-track priority rule. A saved Camera asset dragged to the timeline behaves like built-in camera content and remains editable after insertion.

`Free View` is an editor override only. It does not mutate clip priority, suppress non-camera tracks, or alter exported playback.

## Component and State Boundaries

- `CameraLibrary`: renders built-in and user Camera assets and their preview states; initiates drag payloads.
- `CameraAssetTile` or an extended `AssetTile`: renders poster/hover playback without connecting to viewport state.
- `CameraPreviewService`: generates, caches, invalidates, and retrieves card previews.
- `useLibraryStore`: owns Camera asset collections and preview metadata alongside character and motion assets.
- `useTimelineStore`: continues to own Camera tracks and clips; clips reference source Camera asset IDs and contain editable action snapshots.
- `PlayerFrame` / Camera inspector: owns the explicit `Free View` and `Track Preview` mode UI and editing commands.
- `DollyCameraRig`: evaluates either user-controlled editor camera behavior or track action behavior according to mode.

The dynamic card preview renderer must remain isolated from the main viewport renderer to avoid preview interactions changing the active scene.

## Saving and Error Handling

- `Save as Camera Asset` asks for a name and creates a user asset from the selected camera clip or current editable action.
- `Update Asset` is offered only for user-owned assets.
- If preview generation is pending, the new asset remains usable immediately and shows a generating state.
- If preview generation fails, the asset remains draggable/editable with an error placeholder and a regeneration action.
- Attempting to save without an editable Camera clip should disable the action or present a short actionable prompt.

## Testing and Acceptance

### Logic Tests

- In `Free View`, camera clips do not drive the viewport while timeline playback continues for motion and audio.
- In `Track Preview`, active Camera clips drive the camera, and export evaluates track-driven results.
- A built-in Camera asset creates an editable timeline copy without mutating its original action.
- A user asset can be saved as new or updated, and updating invalidates preview cache metadata.
- Camera track selection respects established upper-track priority.

### UI Tests

- The two camera modes are visible and correctly indicate active control.
- Adding a key is available while editing a Camera clip.
- Camera library renders user assets alongside built-in assets.
- Hovering a Camera tile starts only its internal preview and pointer leave restores its idle state.
- Hover preview produces no main viewport, playhead, selection, or history state mutation.

### Browser Verification

- Author a camera move while a character animation plays, then switch modes and review the same frame range.
- Save it as a Camera asset; confirm automatic preview generation and hover playback.
- Drag the saved asset to another Camera track and edit it independently.
- Confirm an original built-in template remains unchanged after creating an edited variant.

## Delivery Sequence

1. Add Camera asset types and persistence in the library store.
2. Separate camera editor-control mode from track-driven evaluation.
3. Connect keyframe creation and save/update asset commands to the Camera workflow.
4. Add Camera card preview generation and isolated hover playback.
5. Verify portability of the preview contract for the main application and update the reusable thumbnail-generation skill with Camera-specific guidance.
