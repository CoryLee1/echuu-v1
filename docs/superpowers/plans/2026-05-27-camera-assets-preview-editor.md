# Camera Assets Preview Editor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build editable Camera assets with isolated hover previews and an explicit Free View / Track Preview keyframing workflow.

**Architecture:** Extend the existing library and timeline domain so camera cards carry reusable preset or Dollycurve action data, while clips hold their editable camera snapshot. Keep camera-card preview rendering in a small isolated R3F scene and keep the central viewport driven only by the selected control mode. Connect the existing camera snapshot/keyframe utility to the editor so user-authored actions can be saved back to the Camera library.

**Tech Stack:** React 18, Zustand, React Three Fiber, Three.js, Dollycurve, Vitest, Testing Library.

---

### Task 1: Camera Asset Domain and Store

**Files:**
- Modify: `echuu-ux-r3f-vite/src/components/lab/domain/types.ts`
- Modify: `echuu-ux-r3f-vite/src/components/lab/store/useLibraryStore.ts`
- Modify: `echuu-ux-r3f-vite/src/components/lab/store/useLibraryStore.test.ts`

- [ ] **Step 1: Write failing store tests**

Add assertions that default camera templates exist, saving a user Camera asset appends it, updating it preserves its id and marks preview for regeneration, and built-in camera assets cannot be updated.

- [ ] **Step 2: Verify RED**

Run: `npx vitest run src/components/lab/store/useLibraryStore.test.ts`

Expected: FAIL because `cameras`, `addCameraAsset`, and `updateCameraAsset` do not exist.

- [ ] **Step 3: Implement domain and store support**

Add:

```ts
export type CameraAsset = {
  id: string;
  name: string;
  origin: 'builtin' | 'user';
  cameraMode: 'preset' | 'dollycurve';
  cameraPreset: CameraPreset;
  durationFrames: number;
  fps: number;
  actionJson?: unknown;
  preview?: ThumbnailMetadata & { version?: string };
};
```

Seed the existing eight built-in camera cards through `useLibraryStore.cameras`, with actions for adding user assets, updating user assets only, and setting preview status.

- [ ] **Step 4: Verify GREEN**

Run: `npx vitest run src/components/lab/store/useLibraryStore.test.ts`

Expected: PASS.

### Task 2: Dragged Camera Assets Become Editable Clips

**Files:**
- Modify: `echuu-ux-r3f-vite/src/components/lab/domain/types.ts`
- Modify: `echuu-ux-r3f-vite/src/components/lab/timeline/dnd/payloadDrop.ts`
- Modify: `echuu-ux-r3f-vite/src/components/lab/timeline/dnd/payloadDrop.test.ts`
- Modify: `echuu-ux-r3f-vite/src/components/lab/timeline/timelineBridgeSync.ts`

- [ ] **Step 1: Write failing payload/bridge tests**

Test that dropping `{ kind: 'camera-asset', id: 'user-push' }` creates a camera clip containing `sourceCameraAssetId` and an independent `cameraActionJson` value copied from the asset.

- [ ] **Step 2: Verify RED**

Run: `npx vitest run src/components/lab/timeline/dnd/payloadDrop.test.ts src/components/lab/timeline/timelineBridgeSync.test.ts`

Expected: FAIL because camera-asset payloads and clip camera action fields do not exist.

- [ ] **Step 3: Implement clip payload fields**

Extend clips with:

```ts
sourceCameraAssetId?: string;
cameraActionJson?: unknown;
```

Allow `camera-asset` drag payloads, look up assets from `useLibraryStore`, and copy their editable action data into newly created clips. Preserve both fields through the legacy/lab timeline bridge.

- [ ] **Step 4: Verify GREEN**

Run the same two Vitest files and expect PASS.

### Task 3: Explicit Camera Control Mode and Key Recording

**Files:**
- Modify: `echuu-ux-r3f-vite/src/components/lab/viewport/PlayerFrame.tsx`
- Modify: `echuu-ux-r3f-vite/src/components/lab/viewport/PlayerFrame.test.tsx`
- Modify: `echuu-ux-r3f-vite/src/components/VRMDressingRoom.tsx`

- [ ] **Step 1: Write failing UI test**

Render `PlayerFrame` with camera mode props and assert `Free View` and `Track Preview` controls invoke the provided callback without affecting existing realtime/remotion selection.

- [ ] **Step 2: Verify RED**

Run: `npx vitest run src/components/lab/viewport/PlayerFrame.test.tsx`

Expected: FAIL because the new camera-mode props/buttons are absent.

- [ ] **Step 3: Implement editing mode and key action**

Add `cameraControlMode: 'free' | 'track'`. In `Free View`, pass `cameraPreset="free"` and `dollyEnabled={false}` while all non-camera timeline evaluation continues. Keep a ref to `onCameraSnapshot`, use `cloneCameraActionWithCapturedKey(...)` for `Add Camera Key` / `K`, and store the updated action on the selected Camera clip. In `Track Preview`, import the active clip action JSON when present and evaluate it.

- [ ] **Step 4: Verify GREEN**

Run focused tests and `npx tsc --noEmit`; expect zero failures.

### Task 4: Camera Card Hover Preview and Save/Update Workflow

**Files:**
- Create: `echuu-ux-r3f-vite/src/components/lab/library/CameraAssetPreview.tsx`
- Create: `echuu-ux-r3f-vite/src/components/lab/library/CameraLibrary.test.tsx`
- Modify: `echuu-ux-r3f-vite/src/components/lab/library/CameraLibrary.tsx`
- Modify: `echuu-ux-r3f-vite/src/components/lab/library/LibraryRail.tsx`
- Modify: `echuu-ux-r3f-vite/src/components/VRMDressingRoom.tsx`

- [ ] **Step 1: Write failing library tests**

Test that Camera library renders built-ins plus saved user assets, sends `camera-asset` drag data, and starts/stops a card-local preview state on hover.

- [ ] **Step 2: Verify RED**

Run: `npx vitest run src/components/lab/library/CameraLibrary.test.tsx`

Expected: FAIL because user camera assets and hover-preview UI are absent.

- [ ] **Step 3: Implement isolated preview and asset actions**

Render a miniature `Canvas` inside each hovered card with a neutral subject and camera motion driven by preset or action type. Pass save/update callbacks into `LibraryRail`; add `Save as Camera Asset` and user-only `Update Asset` controls based on the selected Camera clip and current `cameraAction`.

- [ ] **Step 4: Verify GREEN**

Run focused tests, full `npm run test`, and `npm run build:dressing-room`; expect zero failures.

### Task 5: Browser Verification and Reusable Guidance

**Files:**
- Modify: `.agents/skills/generating-vrm-asset-thumbnails/SKILL.md`

- [ ] **Step 1: Update workflow guidance**

Add the Camera preview rule: previews render in an isolated card-local scene, evaluate action time without mutating the primary viewport/timeline, and regenerate on action update.

- [ ] **Step 2: Validate skill**

Run: `python C:\Users\95801\.codex\skills\.system\skill-creator\scripts\quick_validate.py E:\nextjs-vtuber-mocap\.agents\skills\generating-vrm-asset-thumbnails`

Expected: `Skill is valid!`

- [ ] **Step 3: Verify in the running app**

In the Browser at `http://127.0.0.1:5175/dressing-room.html`, confirm Camera cards animate only on hover, `Free View` permits key recording while motion playback continues, `Track Preview` replays the authored camera action, and a saved user Camera asset appears and can be dragged into a Camera track.

- [ ] **Step 4: Commit and push exact scope**

Stage only plan, skill, and Camera feature/test files; commit and push on `refactor/ui-layout-decompose`.
