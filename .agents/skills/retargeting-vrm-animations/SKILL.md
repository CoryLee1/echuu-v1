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
8. In React Three Fiber, do not let separate UX stages share the same loader-cached VRM object if one stage poses the avatar differently. Either clone the loaded VRM scene or give each stage a distinct loader cache key, for example `model.vrm?scope=step3`.

This lifecycle prevents the classic "the more I switch clips, the more twisted the avatar becomes" failure.

## Rest Calibration Rules

- Prefer an explicit calibration clip named like `T-Pose`, `A-Pose`, or `Armature|T-Pose` when present.
- Do not rely on `AnimationMixer` to sample a `0.00s` calibration clip. Some zero-duration clips do not reliably write their frame into the skeleton.
- Instead, read the first quaternion/position keyframe directly and write it onto the cloned source skeleton, then call `updateWorldMatrix(true, true)`.
- Compute source world deltas only after this calibration frame is applied.
- If there is no calibration clip, report `restPoseSource: firstFrameFallback` or equivalent and treat the result as lower confidence.

## VRoid Studio Unity Humanoid to VRMA Export

VRoid Studio `data.unity3d` animation clips can be Unity Humanoid muscle clips (`m_MuscleClip`). Do not try to decode these with ad hoc Python quaternion parsing. Use Unity's `Animator` / `PlayableGraph` to evaluate the clip on a humanoid VRM, then use UniVRM's `VrmAnimationExporter` to record VRMA frames.

When batch-exporting many clips, treat every clip as a fresh bake:

1. Load one humanoid VRM and strip renderers if only skeleton animation is needed.
2. Capture all local transforms immediately after the VRM is loaded and normalized.
3. Before each clip, restore the transform snapshot, call `animator.Rebind()`, `animator.Update(0f)`, then restore the snapshot again.
4. Create a fresh manual `PlayableGraph` and `AnimationClipPlayable` for the clip.
5. Call `graph.Play()`, then for each frame set `clipPlayable.SetTime(t)`, call `graph.Evaluate()`, and record `vrma.AddFrame(...)`.
6. Destroy the graph in `finally`, restore the snapshot, and repeat the same restore/rebind/restore after the export.
7. Preserve source subdirectories in output paths because different folders can contain clips with the same internal name.

If a VRMA validates structurally but a known pose is visually wrong, suspect exporter state pollution before changing browser-side VRMA binding. In the Oshi/Echuu VRoid Studio 2.4.1 case, `yay.vrma` first rendered as one arm high and one arm folded; restoring the target skeleton around every Unity export fixed it, and the same file then rendered as the expected raised-arm V/Y pose via `createVRMAnimationClip`.

Use sentinel exports before publishing all files:

```powershell
$env:VRMA_RUN='all'
$env:VRMA_OUT='E:\vroid_extract\vrma_probe_restored'
$env:VRMA_FILTER='Resources/animations/pv/female/yay;Resources/animations/defaultposes/VRoid_F00_DefaultPose;Resources/animations/VRoid_UMA_APose;AnimationClip/VRoid_F00_DefaultPose'
& 'C:\Program Files\Unity\Hub\Editor\2022.3.17f1\Editor\Unity.exe' -batchmode -nographics -projectPath 'E:\vroid_extract\UnityVRMA' -logFile 'E:\vroid_extract\unity_probe_restored.log'
```

Only publish after both checks pass:

- Structural validation: every file has VRMC_vrm_animation data, expected humanoid bone channels, duration, and moving/static classification.
- Browser visual validation: render sentinel clips through the real app path (`createVRMAnimationClip`), sample known timestamps such as `yay` at `0.85s`, and compare to the expected pose.

## Quaternion Retarget Pattern

For cross-rig rest-offset retargeting, sample the animated source world rotation, compare it to the calibrated source rest world rotation, then apply that delta in target rest space.

```ts
sourceDeltaWorld.copy(sourceAnimatedWorld).multiply(sourceRestWorldInverse);
targetAnimatedWorld.copy(sourceDeltaWorld).multiply(targetRestWorld);
targetLocal.copy(parentAnimatedWorldInverse).multiply(targetAnimatedWorld).normalize();
```

Compute parents before children. If a parent is mapped, use its animated target world rotation for child local conversion. If not, use the target parent's rest world inverse.

For same-rig VRoid/J_Bip local-copy experiments, still restore the VRM snapshot before baking; local-copy is not a substitute for lifecycle cleanup.

## React / R3F Loader Cache Pollution

`useLoader(GLTFLoader, vrmUrl)` caches by URL. If Step 1, loading, a carousel, or a thumbnail preview mutates the loaded VRM, another stage using the same URL can receive the already-posed object. The next stage may then capture that dirty pose as its "rest pose", making a previously correct retarget look wrong.

When a later stage suddenly breaks after a previous stage was fixed, check this before changing bone math:

1. Does the broken stage load the same `vrmUrl` as an earlier preview stage?
2. Does the earlier stage set display poses, play Mixamo clips, or leave the mixer cached?
3. Is `restPoseRef.current = captureLocalTransforms(vrm.scene)` called after that mutation?
4. Does a hard reload temporarily fix the issue?

The durable fix is to isolate stage ownership:

```tsx
function scopedAssetUrl(url: string, scope: string) {
  return `${url}${url.includes('?') ? '&' : '?'}scope=${encodeURIComponent(scope)}`;
}

// Step 1 carousel and Step 2/3 focused scenes must not share the same cached VRM.
<CarouselVrmSlot vrmUrl={character.vrmUrl} />
<FocusedCharacterStage vrmUrl={scopedAssetUrl(character.vrmUrl, 'focused')} />
```

Still reset before taking a rest snapshot:

```ts
vrm.humanoid?.resetNormalizedPose?.();
vrm.humanoid?.update();
vrm.update(0);
vrm.scene.updateMatrixWorld(true);
restPoseRef.current = captureLocalTransforms(vrm.scene);
```

Case study from Oshi/Echuu onboarding: Step 1 carousel used a Mixamo preview pose, while Step 3 used a J_Bip/VRoid topic motion. The Step 3 retarget math was correct, but `useLoader` returned the Step 1 cached VRM object, so Step 3 captured a dirty rest pose and the avatar appeared rolled/tilted. Giving the focused stage a scoped URL and resetting normalized pose before capture fixed it without touching the J_Bip retarget kernel.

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
