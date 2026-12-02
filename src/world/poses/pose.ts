/**
 * Key poses as data (T-053, ADR 0006): stop-motion characters snap between held poses on the
 * stepped clock (src/world/animClock.ts), with no in-betweens and no crossfade. Pure TS (no React,
 * three or zustand), so the pose files stay unit-testable; src/world/characterRig.ts applies them.
 *
 * A pose turns the rigid parts of the split rig (tools/assets/rig.ts). Each turn is in degrees about
 * the character's own axes (it faces +z, its left is +x), relative to the parent part, applied z
 * first, then y, then x:
 * - x: pitch. Positive moves the lower end of a part forward: a hanging limb swings forward, a
 *   shin swings forward, toes come up; the head and body tip back.
 * - y: yaw. Positive turns the front of a part towards the character's left.
 * - z: roll. Positive raises the left arm and lowers the right; the head and body tip to the
 *   character's right.
 * The arms rest straight out (T-pose bind), so every pose lowers them itself.
 */
import { ANIM_FPS } from '../animClock';

/** Joints that carry a rigid part. Fused joints (spine, neck, shoulders, toes) never turn. */
export const PART_JOINTS = [
  'Hips',
  'Head',
  'LeftArm',
  'LeftForeArm',
  'LeftHand',
  'RightArm',
  'RightForeArm',
  'RightHand',
  'LeftUpLeg',
  'LeftLeg',
  'LeftFoot',
  'RightUpLeg',
  'RightLeg',
  'RightFoot',
] as const;

export type PartJoint = (typeof PART_JOINTS)[number];

export interface Turn {
  readonly x?: number;
  readonly y?: number;
  readonly z?: number;
}

/** `J` is the rig's joint set: the humanoid PART_JOINTS by default, REINDEER_JOINTS for reindeer. */
export interface Pose<J extends string = PartJoint> {
  /** Raises (or drops) the whole body, in metres. */
  readonly lift?: number;
  readonly joints: Partial<Record<J, Turn>>;
}

/** A pose held for a whole number of frames of the stepped clock. */
export interface Key<J extends string = PartJoint> {
  readonly name: string;
  readonly pose: Pose<J>;
  readonly frames: number;
}

export interface Clip<J extends string = PartJoint> {
  readonly name: string;
  readonly keys: readonly Key<J>[];
  /** Looping clips wrap; others hold their last key. */
  readonly loop: boolean;
}

/** Joint turns added axis by axis: a rest pose plus a gesture. */
export function addPoses(...poses: Pose[]): Pose {
  const joints: Partial<Record<PartJoint, Turn>> = {};
  let lift = 0;
  for (const pose of poses) {
    lift += pose.lift ?? 0;
    for (const name of PART_JOINTS) {
      const t = pose.joints[name];
      if (!t) continue;
      const a = joints[name] ?? {};
      joints[name] = {
        x: (a.x ?? 0) + (t.x ?? 0),
        y: (a.y ?? 0) + (t.y ?? 0),
        z: (a.z ?? 0) + (t.z ?? 0),
      };
    }
  }
  return { lift, joints };
}

/**
 * The same pose with left and right swapped (yaw and roll change sign). Humanoid joints by
 * default; other rigs pass their joint set (Left… and Right… names pair up).
 */
export function mirrorPose(pose: Pose): Pose;
export function mirrorPose<J extends string>(pose: Pose<J>, names: readonly J[]): Pose<J>;
export function mirrorPose(
  pose: Pose<string>,
  names: readonly string[] = PART_JOINTS,
): Pose<string> {
  const joints: Partial<Record<string, Turn>> = {};
  for (const name of names) {
    const t = pose.joints[name];
    if (!t) continue;
    const other = name.startsWith('Left')
      ? name.replace('Left', 'Right')
      : name.startsWith('Right')
        ? name.replace('Right', 'Left')
        : name;
    joints[other] = { x: t.x ?? 0, y: -(t.y ?? 0), z: -(t.z ?? 0) };
  }
  return { lift: pose.lift ?? 0, joints };
}

export function clipFrames<J extends string>(clip: Clip<J>): number {
  return clip.keys.reduce((s, k) => s + k.frames, 0);
}

/** The key showing on frame `frame` (whole frames since the clip started). */
export function keyAt<J extends string>(clip: Clip<J>, frame: number): Key<J> {
  const total = clipFrames(clip);
  let f = Math.max(0, Math.floor(frame));
  if (clip.loop) f %= total;
  else if (f >= total) return clip.keys[clip.keys.length - 1]!;
  for (const key of clip.keys) {
    if (f < key.frames) return key;
    f -= key.frames;
  }
  return clip.keys[clip.keys.length - 1]!;
}

/** Whole frames of the stepped clock between two times, in seconds. */
export function framesSince(start: number, now: number, fps: number = ANIM_FPS): number {
  return Math.max(0, Math.floor((now - start) * fps + 1e-6));
}

/** Joins clips into one: a looping timeline of several gestures. */
export function sequence(name: string, parts: readonly Clip[], loop = true): Clip {
  return { name, loop, keys: parts.flatMap((c) => c.keys) };
}

/**
 * Walk cycle driven by distance, sampled once per stepped frame: the next key shows after `step`
 * metres of travel, never more than one key per frame. At full speed the feet keep pace with the
 * ground; slower (an analog stick, accelerating) the keys hold longer instead of skating.
 */
export interface WalkPhase {
  readonly key: number;
  /** Metres travelled since the key last changed. */
  readonly carry: number;
}

export function advanceWalk(
  phase: WalkPhase,
  distance: number,
  step: number,
  keys: number,
): WalkPhase {
  const carry = phase.carry + distance;
  if (carry < step) return { key: phase.key, carry };
  return { key: (phase.key + 1) % keys, carry: Math.min(carry - step, step) };
}
