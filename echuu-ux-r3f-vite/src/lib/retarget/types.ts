/**
 * Rig retarget types.
 *
 * Source motion rigs differ in bone naming, hierarchy depth, up-axis, and
 * rest-pose convention. Instead of branching across rig kinds inside the
 * retarget kernel, each rig is described by a `RigPreset` that the kernel
 * reads. Adding a new rig is "add a preset", not "edit the kernel".
 */

export type RigUpAxis = 'y' | 'z';

export type RootMotionMode =
  /** Keep hips.position track from the source, scaled to VRM hips height. */
  | 'preserve'
  /** Drop hips.position — actor stays at origin (good when external mover handles displacement). */
  | 'origin'
  /** Subtract first-frame hips position so motion starts relative to origin but motion within the clip is preserved. */
  | 'normalize';

export type RigPreset = {
  /** Stable id used in UI + persistence. */
  id: string;
  /** Human-readable label shown in the source-rig dropdown. */
  displayName: string;
  /** Up-axis of the FBX. Three.js scene is Y-up; Z-up sources get extra conversion in the kernel. */
  upAxis: RigUpAxis;
  /** Regex patterns stripped from raw bone names before lookup (e.g. `^mixamorig1?`, `^Armature\|`). */
  prefixStrip: RegExp[];
  /** Exact bone-name map from source name (post-strip) to VRM humanoid bone name. */
  boneMap: Record<string, string>;
  /** Ranked candidate names for the hips node, used to read motionHipsHeight. */
  hipsNodeNames: string[];
  /** What to do with the hips translation track. */
  rootMotionMode: RootMotionMode;
  /** Set true if source coordinate system has the opposite handedness (Unity → Three). */
  isHandednessMirrored?: boolean;
  /** Optional matcher functions that bump the auto-detector score for this preset. */
  detect?: {
    /** Return true if any track name matches one of these patterns. */
    trackPatterns?: RegExp[];
    /** Return true if any object in the scene matches one of these names. */
    objectNames?: string[];
  };
  description?: string;
};

export type RetargetReport = {
  rawTracks: number;
  mappedTracks: number;
  duration: number;
  clipName: string;
  preset: string;
  mappedBones: string[];
  unmappedBones: string[];
  error?: string;
};
