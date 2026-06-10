---
name: retargeting-vrm-animations
description: Use when debugging or implementing FBX, GLB, BVH, or VRMA animation retargeting onto VRM avatars, especially when clip switching makes poses progressively worse, T-pose calibration is unreliable, bones twist, or source and VRM previews disagree.
---

# Retargeting VRM Animations

## Core Principle

Retargeting only works when both inputs are clean. Before changing bone math, prove that the source rest pose, target rest pose, selected clip, and mixer lifecycle are not polluted by a previous preview.

## First Triage

| Symptom | Investigate First |
| --- | --- |
| Every clip switch makes the VRM more distorted | Target VRM state pollution and AnimationMixer cache |
| A rest/T-pose clip maps to a posed target | Source rest calibration is not being applied |
| One source works but another rig twists | Preset bone map, up-axis, and rest-pose convention |
| Arms/legs are mirrored or rotated but stable | Per-bone local axis signs or quaternion order |
| Preview differs from exported animation | Preview mixer lifecycle or stale root state |

Do not tune quaternion formulas until the first two rows are ruled out.

## Required Lifecycle

1. Clone the source skeleton for preview and retarget evaluation. Do not animate the loader-cached source instance used for rest-pose reads.
2. Capture a local transform snapshot of every target VRM object immediately after normalization and before any animation plays.
3. Before each retarget bake, restore the VRM snapshot and call `vrm.update(0)`.
4. Create a fresh `AnimationMixer` for the baked clip.
5. On cleanup, call `action.stop()`, `mixer.stopAllAction()`, `mixer.uncacheAction(clip, root)`, `mixer.uncacheClip(clip)`, and `mixer.uncacheRoot(root)`.
6. Restore the VRM snapshot again after cleanup.
7. When changing motion source, clip, model, preset, rotation mode, or root-motion mode, reset preview time to `0`.

This lifecycle prevents the classic "the more I switch clips, the more twisted the avatar becomes" failure.

## Rest Calibration Rules

- Prefer an explicit calibration clip named like `T-Pose`, `A-Pose`, or `Armature|T-Pose` when present.
- Do not rely on `AnimationMixer` to sample a `0.00s` calibration clip. Some zero-duration clips do not reliably write their frame into the skeleton.
- Instead, read the first quaternion/position keyframe directly and write it onto the cloned source skeleton, then call `updateWorldMatrix(true, true)`.
- Compute source world deltas only after this calibration frame is applied.
- If there is no calibration clip, report `restPoseSource: firstFrameFallback` or equivalent and treat the result as lower confidence.

## Quaternion Retarget Pattern

For cross-rig rest-offset retargeting, sample the animated source world rotation, compare it to the calibrated source rest world rotation, then apply that delta in target rest space.

```ts
sourceDeltaWorld.copy(sourceAnimatedWorld).multiply(sourceRestWorldInverse);
targetAnimatedWorld.copy(sourceDeltaWorld).multiply(targetRestWorld);
targetLocal.copy(parentAnimatedWorldInverse).multiply(targetAnimatedWorld).normalize();
```

Compute parents before children. If a parent is mapped, use its animated target world rotation for child local conversion. If not, use the target parent's rest world inverse.

For same-rig VRoid/J_Bip local-copy experiments, still restore the VRM snapshot before baking; local-copy is not a substitute for lifecycle cleanup.

## Debug Page Pattern

When debugging risky retarget changes:

- Use a dedicated test page, for example `/step2-retarget`.
- Show source preview and VRM retarget side by side.
- Expose motion source, clip, rig preset, rotation mode, root-motion mode, and VRM model as controls.
- Print a report with `clipName`, `mappedTracks`, `preset`, `rotationMode`, `rootMotionMode`, `restPoseSource`, `mappedBones`, and `unmappedBones`.
- Verify clip switching back and forth does not accumulate deformation before judging pose accuracy.

## Main Project Safety

Do not patch onboarding, dressing room, or production animation flows while diagnosing a new rig unless the test page proves the retarget kernel and lifecycle are stable. Keep experiments in debug pages and focused retarget utilities first.

## Validation

Run focused retarget tests and the app build:

```bash
npm run test -- --run src/lib/retarget/retarget.test.ts src/lib/retarget/motionLoader.test.ts src/lib/retarget/step2pureInspect.test.ts
npm run build
```

Then browser-check the debug page:

- Reload `/step2-retarget`.
- Switch between at least one real motion clip and one T/A-pose clip three times.
- Confirm the VRM does not progressively twist.
- Confirm browser error logs are empty.

## Key Repo Paths

- `echuu-ux-r3f-vite/src/lib/retarget/retarget.ts` - retarget kernel and calibration.
- `echuu-ux-r3f-vite/src/lib/retarget/presets.ts` - source rig presets and bone maps.
- `echuu-ux-r3f-vite/src/components/debug/Step2RetargetDebug.tsx` - side-by-side test page.
- `docs/mixamo-vrm-retargeting.md` - existing Mixamo to VRM notes.
- `docs/animation-retargeting-multi-rig.md` - multi-rig retargeting notes.
- `docs/retargeting-why-and-workflow.md` - why retargeting drifts or twists.

## Common Mistakes

- Animating the same source object that retargeting later uses as rest pose.
- Calling only `stopAllAction()` and assuming the mixer is clean.
- Reading target rest rotations after a preview action has already posed the VRM.
- Treating a zero-duration T-pose clip as playable instead of directly applying its first keyframe.
- Fixing per-bone signs before proving there is no state pollution.
