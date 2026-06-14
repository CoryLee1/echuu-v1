# Retargeting VRM Animations Skill

Canonical agent skill:

- `.agents/skills/retargeting-vrm-animations/SKILL.md`

Use it when working on FBX, GLB, BVH, or VRMA animation retargeting onto VRM avatars, especially if clip switching makes poses progressively worse or a T-pose calibration clip is unreliable.

The core lesson is to prove the retarget inputs are clean before changing bone math:

1. Restore the target VRM to a captured rest snapshot before each bake.
2. Fully uncache old `AnimationMixer` actions/clips/roots after preview.
3. Apply zero-duration T/A-pose calibration clips by directly reading their first keyframe.
4. For VRoid Studio Unity Humanoid `m_MuscleClip` data, use Unity `Animator`/`PlayableGraph` plus UniVRM export; do not decode muscles with ad hoc Python.
5. In Unity batch exports, restore/rebind/restore around every clip before sampling. A structurally valid VRMA can still be semantically wrong if the previous clip polluted the humanoid rest state.
6. Only then tune rig presets, quaternion order, or per-bone axes.
