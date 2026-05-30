# Oshi Stage 3D Editor Mode Design

Date: 2026-05-30

## Goal

Oshi Stage needs a real 3D editing workspace, not only a timeline player with asset panels. Users should be able to freely inspect the stage, select anything in the 3D scene, edit it with familiar transform controls, and then decide which properties become timeline animation.

The target mental model is Blender-lite plus CapCut timeline:

- Blender-like: Viewport, Outliner, Properties, object selection, transform gizmo, camera view.
- CapCut-like: timeline clips, tracks, playback, social video export.

The editor should make characters, cameras, Gaussian Splat scenes, HDR environments, text, stickers, lights, and future 3D props feel like scene objects first. Timeline tracks should animate those objects instead of secretly creating or owning them.

## Current Problems

The current app already has many pieces, but their responsibilities overlap.

- `ViewportCanvas` is mostly a playback viewport. It has transform tools, but the viewport is not the primary object editor.
- `LayerPanel` behaves like a visual/layer stack, while users need a scene object tree similar to Blender Outliner.
- `InspectorPanel2` has Camera, Layers, Model, Color, FX, Export, Debug tabs, but it does not consistently follow the selected scene object.
- Timeline tracks sometimes act like object containers. Dropping a motion clip can feel like it creates a new character instead of binding motion to an existing character.
- Camera is split across manual view controls, camera assets, timeline camera clips, and dollycurve state.
- Gaussian Splat and HDR assets are selected from Environment, but after selection they are not represented as editable scene objects.
- Text and sticker overlays are closer to 2D layer objects, but users still expect direct viewport editing and unified selection.

## Core Model

Introduce a canonical `SceneObject` model. Every editable thing in the stage becomes a scene object.

Scene object types:

- `character`: VRM/GLB model instance.
- `motionBinding`: optional child-like runtime binding for animation clips, not a standalone visible object.
- `camera`: user cameras and timeline cameras.
- `light`: key, rim, ambient helpers if exposed later.
- `environment`: HDR/EXR background or IBL source.
- `gaussianSplat`: `.splat` render source or `.ply` point-cloud preview source.
- `overlayText`: text object, 2D screen space initially, 3D placement later.
- `overlaySticker`: sticker/image object, 2D screen space initially, 3D placement later.
- `group`: transform parent and organization node.

Every scene object should share:

- `id`
- `name`
- `type`
- `parentId`
- `visible`
- `locked`
- `transform`: position, rotation, scale
- `renderOrder` or z/layer order where relevant
- `sourceRef`: reference to library asset, local blob, built-in asset, or project package asset
- `timelineBindings`: list of track ids that animate this object

Timeline clips reference scene objects by id. Scene objects do not disappear just because a clip is deleted, unless the user explicitly deletes the object.

## Workspace Layout

The main workspace should be organized as:

- Left: Asset Library
- Center: 3D Viewport
- Right upper: Scene Outliner
- Right lower or tabbed: Selection Properties
- Bottom: Timeline

This can reuse the existing shell, but the meaning changes:

- Current `LayerPanel` becomes `SceneOutliner`.
- Current right `Layers` and `Model` panels become object-aware `SelectionProperties`.
- Current Camera panel becomes active only when a camera object or viewport mode is selected.
- Environment stays in the library for import/presets, but active scene entries appear in Outliner.

## Viewport Modes

Viewport needs explicit modes. The current Manual Camera / Timeline Camera split is good, but it should become part of a larger mode system.

### Edit View

Default editing mode.

- Orbit, pan, zoom freely.
- Select objects in the viewport.
- W/E/R transform gizmo edits selected object.
- K records a keyframe for selected object property when Auto K or explicit K is active.
- Timeline still shows current frame, but does not force the editor camera.

### Camera View

Used to compose shots through a selected camera.

- Viewport looks through selected camera object.
- Camera can be transformed like any object.
- K records camera transform/lens keyframes.
- User can switch between saved cameras.

### Playback View

Used to preview final timeline output.

- Timeline camera clips drive the view.
- Object animation, blendshape, overlays, camera clips, and audio all follow timeline evaluation.
- Direct editing controls are reduced to avoid accidental edits.

## Scene Outliner

`SceneOutliner` is the canonical object tree.

Top-level groups:

- Characters
- Cameras
- Environment
- Gaussian Splat Scenes
- Overlays
- Lights
- Groups

Each row should include:

- type icon
- name
- selected state
- visibility toggle
- lock toggle
- delete action
- optional disclosure for children or animation channels

Expected actions:

- click selects object
- double-click renames object
- drag reorders or reparents
- right-click opens context menu: duplicate, delete, group, ungroup, focus, add child track
- delete object removes associated timeline tracks and clips after confirmation

This replaces the idea that timeline row order is the only way to understand scene structure.

## Selection Rules

One selection system should drive Viewport, Outliner, Properties, and Timeline.

Selection kinds:

- scene object
- timeline clip
- timeline track
- asset library item
- viewport tool

Primary behavior:

- Click object in viewport: selects scene object, highlights matching outliner row and timeline tracks.
- Click outliner row: selects scene object and focuses properties.
- Click timeline track header: selects the owning scene object when track has an object binding.
- Click timeline clip: selects clip, but properties panel should show clip timing first and owner object summary second.
- Drag asset into viewport: creates a scene object.
- Drag motion into timeline: binds to selected character or target character motion track. It should not create a surprise character.

If a motion is dropped with no selected/target character, show a small choice:

- choose an existing character
- create new character from default model
- cancel

## Properties Panel

Properties should follow selection.

### Character Properties

- source model
- transform
- model normalization status
- animation binding
- blendshape browser and current values
- retarget status
- thumbnail regeneration

### Camera Properties

- transform
- lens/fov
- target/focus controls
- camera asset save/update
- keyframe button
- curve editor shortcut

### Gaussian Splat Properties

- source file
- format status: `.splat` full render, `.ply` point-cloud preview, `.spz/.sog` needs conversion
- transform
- point size for PLY preview
- opacity
- reveal/loading effect toggle
- conversion hint

### Environment Properties

- HDR/EXR source
- intensity
- background visibility
- rotation
- transparent background compatibility

### Overlay Text / Sticker Properties

- content/source
- transform
- opacity
- text style or image settings
- screen-space placement initially
- future 3D placement toggle

### Clip Properties

When a timeline clip is selected:

- start frame
- duration
- speed
- blend in/out
- source asset
- owner scene object
- delete/split actions

## Timeline Relationship

Timeline should become animation data for scene objects.

Recommended track structure:

- Character object
  - Motion
  - Blendshape
  - Transform
  - Visibility
- Camera object
  - Transform / Lens
  - Dollycurve
- Gaussian Splat object
  - Visibility
  - Transform
  - Reveal
- Overlay object
  - Transform
  - Style / opacity
- Audio
  - independent audio tracks

Layer priority:

- For visual overlap, higher visual/outliner order should win unless a type-specific compositor says otherwise.
- For multiple clips on the same property at the same time, the topmost relevant track wins.
- Timeline order and scene outliner order should be visibly related but not conflated.

## Functionality To Merge Or Retire

Merge:

- `LayerPanel` and parts of SceneLayer controls into `SceneOutliner`.
- `Model` and `Layers` inspector tabs into selection-aware object properties.
- Camera asset editing, manual camera, and timeline camera into camera object editing.
- Environment asset selection and active scene state into environment/splat scene objects.

Retain:

- Asset Library as source browser.
- Timeline as time-based animation editor.
- Export panel as output workflow.
- FX and color controls as render/global settings, but selected-object FX should move into Properties.

Retire or reduce:

- Any behavior where dropping an animation silently creates a new character.
- Duplicate transform controls in layer rows and model panels once object properties are active.
- Environment cards that appear active but cannot render the chosen asset type.

## Implementation Phases

### Phase 1: Editor Shell And Selection

- Add `SceneObject` domain model and store.
- Map existing default character, camera, HDR, splat assets, text, and sticker overlays into scene objects.
- Introduce unified selection events between viewport, outliner, properties, and timeline.
- Rename or wrap `LayerPanel` as `SceneOutliner`.

Success criteria:

- Selecting a character in viewport selects the same object in Outliner.
- Selecting a timeline track selects the owner object.
- Right panel changes based on selected object type.

### Phase 2: Viewport Editing

- Make Edit View the default workspace mode.
- Wire W/E/R gizmo to selected scene object transform.
- Add focus selected, delete selected, duplicate selected.
- Add object lock and visibility behavior to viewport rendering.

Success criteria:

- User can freely inspect the scene and transform characters, cameras, splats, and overlays from the viewport.
- Locked objects cannot be transformed.
- Hidden objects disappear consistently from viewport and final playback.

### Phase 3: Timeline Binding Cleanup

- Convert timeline tracks to object-bound animation channels.
- Update drag/drop rules so motion clips bind to selected/target character.
- Make character object deletion cascade to its bound tracks and clips.
- Make clip selection show clip properties while preserving owner-object context.

Success criteria:

- Dragging a motion onto a character motion track does not create a new character.
- Dragging a motion with no target prompts the user.
- Multiple characters have clear parent/child track groups.

### Phase 4: Camera And Splat Editor Polish

- Treat cameras as first-class scene objects.
- Camera View uses selected camera.
- K records camera/object transform keyframes.
- Gaussian Splat `.ply` preview and `.splat` render share object properties.
- Add conversion status and reveal effect controls.

Success criteria:

- User can create a camera, position it, keyframe it, and preview timeline camera output.
- User can import a PLY/Splat scene, see it in Outliner, transform it, hide it, and animate reveal/visibility.

### Phase 5: Save/Load And Export Contract

- Persist scene objects in `.echuu`.
- Include object ids in timeline bindings.
- Keep old project migration path for current timeline/layer data.
- Export runner uses Playback View evaluation.

Success criteria:

- Existing projects still open.
- New editor objects survive save/load.
- Render output matches Playback View.

## Risks

- Current `VRMDressingRoom.tsx` is large and owns too many responsibilities. Implementation should extract object/selection/timeline glue instead of expanding it further.
- There are two timeline models in play: local legacy timeline state and `useTimelineStore`. The editor migration should choose `useTimelineStore` as the future source of truth.
- SceneLayer and new SceneObject can overlap. Avoid maintaining two separate object hierarchies long term.
- Blob URLs for imported local assets are not persistent across reload. Project save must package or re-request files.
- R3F transform changes must avoid high-frequency React state churn. Use refs during drag and commit state on transform end.

## Testing Plan

- Unit tests for scene object store: create, select, rename, delete, parent, visibility, lock.
- Unit tests for timeline binding: object delete cascades tracks/clips, motion drop binds to selected character.
- Component tests for Outliner selection and Properties routing.
- Browser walk-through:
  - create second character
  - bind motion to selected character
  - import PLY scene
  - select and transform PLY
  - create camera
  - keyframe camera
  - preview Playback View
- Build checks:
  - `npx tsc --noEmit`
  - focused Vitest suites
  - `npm run build:dressing-room`

## Product Decision

The recommended default is:

- first screen opens in `Edit View`
- timeline remains visible but secondary
- playback mode is explicit

This makes Oshi Stage feel like a stage editor first and a timeline editor second, which matches the user's current need: freely observe and edit 3D scene contents before composing animation.
