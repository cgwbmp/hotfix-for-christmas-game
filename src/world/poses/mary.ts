/**
 * Mary's poses (T-053, reworked in T-095 to the owner's doll limits): a calm stand with both arms
 * down, a small scissor walk, a toy-like settle when she stops, a one-handed phone
 * check while the in-game phone is open, and her start when it buzzes in the cold open (T-060).
 * Pure data plus a small per-frame state machine.
 *
 * Owner's limits (2026-12-01), unit-tested in poses.test.ts: hips swing 15–20° fore and aft when
 * she moves, knees bend 5° at most, shoulders swing 10–25° with the elbows held at rest, and the
 * phone takes one hand only. Swings are measured from her standing pose (MARY_REST).
 */
import { ANIM_FPS } from '../animClock';
import { PLAYER_SPEED } from '../layout';
import {
  addPoses,
  advanceWalk,
  clipFrames,
  keyAt,
  mirrorPose,
  type Clip,
  type Pose,
  type WalkPhase,
} from './pose';

/** Left leg in bind pose, side view (z forward, y up), metres: from the shipped rig's joints. */
export const MARY_LEG = {
  hipY: 0.592,
  ankleY: 0.13,
  thigh: [0.038, -0.244],
  shin: [0.012, -0.218],
} as const;

type Point = readonly [number, number, number];

/**
 * Arms in bind pose (T-pose), model metres, from the shipped rig: the shoulder, elbow and wrist
 * joints, and the middle of the hand (the mean of its vertices). With the hip joint and the top of
 * the satchel, enough for the arm kinematics the tests check poses with.
 */
export const MARY_ARMS: Record<
  'Left' | 'Right',
  Record<'shoulder' | 'elbow' | 'wrist' | 'hand', Point>
> = {
  Left: {
    shoulder: [0.176, 0.9898, -0.0111],
    elbow: [0.3383, 0.9519, -0.0259],
    wrist: [0.5316, 0.9519, -0.0283],
    hand: [0.5994, 0.9438, -0.0168],
  },
  Right: {
    shoulder: [-0.1726, 0.9898, -0.0112],
    elbow: [-0.3555, 0.9553, -0.0259],
    wrist: [-0.5488, 0.9484, -0.0285],
    hand: [-0.6076, 0.9424, -0.0206],
  },
};

/** The hip joint (the torso part's pivot), model metres. */
export const MARY_HIPS: Point = [0, 0.6536, 0.0047];

/**
 * The satchel on her left hip, model metres, measured on the shipped model: the bag spans x
 * 0.11–0.39 and z −0.06–0.25, its flap's top edge is at 0.75 m (the tools stick up to 0.81 m), and
 * the flap's inner edge is at x 0.15.
 */
export const MARY_BAG = { top: 0.75, innerX: 0.15, x: [0.11, 0.39], z: [-0.06, 0.25] } as const;

/**
 * Standing, arms down like a doll's, elbows straight. The left arm hangs a little out and back so
 * its hand shows behind the satchel instead of sinking into it; the right one just clears her hip.
 * The walk swings the arms from here, and its elbows stay as they are.
 */
export const MARY_REST: Pose = {
  joints: {
    LeftArm: { x: -8, z: -58 },
    RightArm: { z: 64 },
  },
};

/**
 * Calm: both arms hang, as in her standing pose (owner, 2026-12-01: "no need right hand shipped
 * pos, just keep it down"; T-095 had the right hand resting above the satchel).
 */
export const MARY_CALM: Pose = { joints: { ...MARY_REST.joints } };

/**
 * Metres Mary travels per frame at full speed. The walk shows one key per frame then: 4 keys =
 * 1/3 s and 1.67 m per cycle at 5 m/s.
 */
export const MARY_WALK_STEP = PLAYER_SPEED / ANIM_FPS;

/**
 * Contact, left foot forward: a stiff scissor, the left heel and the right toe on the snow. The
 * back leg reaches lower (her legs lean a little forward in the bind pose), so it swings further
 * and bends its knee 5°; `lift` splits the difference so both ankles sit within 6 mm of the snow.
 * The arms swing opposite the legs. The feet turn with the legs: turned flat, the ankle cut opens
 * and shows its cap; this way the front heel and the back toe dip 3–5 cm into the snow.
 */
const CONTACT_L: Pose = {
  lift: -0.023,
  joints: {
    LeftUpLeg: { x: 15 },
    RightUpLeg: { x: -20 },
    RightLeg: { x: -5 },
    LeftArm: { x: -18 },
    RightArm: { x: 18 },
  },
};

/**
 * Passing: legs together under her and the right knee bent 5° as it swings through, arms at her
 * sides, and her feet just off the snow (a small hop, 1 cm). Her short, stiff legs cover about
 * 0.3 m of the 0.83 m she travels per step at full speed, so at that speed her feet cannot keep
 * pace with the ground and she glides. The hop only means no foot is planted on two keys in a row.
 */
const PASSING_L: Pose = {
  lift: 0.012,
  joints: {
    LeftUpLeg: { x: -5 },
    RightUpLeg: { x: 3 },
    RightLeg: { x: -5 },
  },
};

export const MARY_WALK: Clip = {
  name: 'mary-walk',
  loop: true,
  keys: [
    { name: 'contact-L', pose: addPoses(MARY_REST, CONTACT_L), frames: 1 },
    { name: 'passing-L', pose: addPoses(MARY_REST, PASSING_L), frames: 1 },
    { name: 'contact-R', pose: addPoses(MARY_REST, mirrorPose(CONTACT_L)), frames: 1 },
    { name: 'passing-R', pose: addPoses(MARY_REST, mirrorPose(PASSING_L)), frames: 1 },
  ],
};

/** Toy inertia: she tips a little forward past her feet, rocks back, then stands. */
export const MARY_STOP: Clip = {
  name: 'mary-stop',
  loop: false,
  keys: [
    {
      name: 'overshoot',
      frames: 2,
      pose: addPoses(MARY_REST, {
        lift: -0.005,
        joints: {
          Hips: { x: -4 },
          LeftArm: { x: 12 },
          RightArm: { x: 12 },
          LeftUpLeg: { x: 4 },
          RightUpLeg: { x: 4 },
        },
      }),
    },
    {
      name: 'rock-back',
      frames: 2,
      pose: addPoses(MARY_REST, {
        joints: {
          Hips: { x: 2 },
          LeftArm: { x: -6 },
          RightArm: { x: -6 },
          LeftUpLeg: { x: -2 },
          RightUpLeg: { x: -2 },
        },
      }),
    },
  ],
};

const calm = (frames: number) => ({ name: 'calm', pose: MARY_CALM, frames });

/** Calm, with a tiny breath and a small glance every few seconds. */
export const MARY_IDLE: Clip = {
  name: 'mary-idle',
  loop: true,
  keys: [
    calm(36),
    { name: 'breathe', frames: 12, pose: { lift: 0.006, joints: MARY_CALM.joints } },
    calm(30),
    {
      name: 'glance',
      frames: 14,
      pose: { joints: { ...MARY_CALM.joints, Head: { y: 10, x: -3 } } },
    },
    calm(20),
  ],
};

/**
 * Reading the phone: the right hand up in front of her chest, palm towards her, head down; the left
 * arm hangs. The upper arm comes forward to clear her round front.
 */
const PHONE: Pose = {
  joints: {
    ...MARY_REST.joints,
    Head: { x: -9 },
    RightArm: { x: 40, y: 10, z: 72 },
    RightForeArm: { x: -10, y: 90 },
  },
};

/** A thumb tap: the wrist dips, the head nods closer. */
const TAP: Pose = {
  joints: { ...PHONE.joints, Head: { x: -11 }, RightHand: { x: -8 } },
};

export const MARY_PHONE: Clip = {
  name: 'mary-phone',
  loop: true,
  keys: [
    { name: 'read', pose: PHONE, frames: 20 },
    { name: 'tap', pose: TAP, frames: 3 },
    { name: 'read', pose: PHONE, frames: 14 },
    { name: 'tap', pose: TAP, frames: 3 },
  ],
};

/**
 * The cold open's first buzz: a small start; the right hand dips into the satchel on her left hip
 * as she looks down at it; then it brings the phone up (into MARY_PHONE while the chat is open).
 * The left arm stays down, but for a twitch out on the start. Her head never tips back: the neck
 * cut opens a dark slit at the front of the hood when it does.
 */
export const MARY_BUZZ: Clip = {
  name: 'mary-buzz',
  loop: false,
  keys: [
    {
      name: 'jolt',
      frames: 3,
      pose: {
        lift: 0.02,
        joints: {
          Hips: { x: 2 },
          LeftArm: { x: -8, z: -52 },
          RightArm: { z: 56 },
        },
      },
    },
    {
      name: 'dig-bag',
      frames: 6,
      pose: {
        joints: {
          ...MARY_CALM.joints,
          Head: { x: -14, y: 10 },
          RightArm: { x: 32, y: 45, z: 84 },
          RightForeArm: { x: -35, y: 78 },
        },
      },
    },
    {
      name: 'pull-out',
      frames: 3,
      pose: {
        joints: {
          ...PHONE.joints,
          Head: { x: -5 },
          RightArm: { x: 40, y: 25, z: 76 },
          RightForeArm: { x: -20, y: 85 },
        },
      },
    },
  ],
};

/** Ground speed (m/s) above which Mary walks rather than stands. */
export const MARY_MOVING_SPEED = 0.3;

export type MaryMode = 'idle' | 'walk' | 'stop' | 'phone' | 'buzz';

export interface MaryAnim {
  readonly mode: MaryMode;
  /** Stepped frames since the game started; `since` is the frame the mode began. */
  readonly frame: number;
  readonly since: number;
  readonly walk: WalkPhase;
}

export const MARY_START: MaryAnim = {
  mode: 'idle',
  frame: 0,
  since: 0,
  walk: { key: 0, carry: 0 },
};

export interface MaryFrameInput {
  /** Metres walked since the previous frame. */
  distance: number;
  speed: number;
  phoneOpen: boolean;
  /** Her phone buzzed this frame (the cold open). */
  buzz?: boolean;
}

/** One frame of the stepped clock. Clip changes cut abruptly; nothing blends. */
export function stepMary(s: MaryAnim, input: MaryFrameInput): MaryAnim {
  const frame = s.frame + 1;
  if (input.speed > MARY_MOVING_SPEED) {
    if (s.mode !== 'walk') return { mode: 'walk', frame, since: frame, walk: { key: 0, carry: 0 } };
    return { ...s, frame, walk: advanceWalk(s.walk, input.distance, MARY_WALK_STEP, 4) };
  }
  if (input.buzz) return { ...s, mode: 'buzz', frame, since: frame };
  const settle = (mode: MaryMode) =>
    s.mode === mode ? { ...s, frame } : { ...s, mode, frame, since: frame };
  if (s.mode === 'walk') return settle('stop');
  const once = s.mode === 'stop' ? MARY_STOP : s.mode === 'buzz' ? MARY_BUZZ : null;
  if (once && frame - s.since < clipFrames(once)) return { ...s, frame };
  return settle(input.phoneOpen ? 'phone' : 'idle');
}

/** The pose to show. Reduced motion holds her calm pose whatever she does. */
export function maryPose(s: MaryAnim, reduced: boolean): Pose {
  if (reduced) return MARY_CALM;
  const t = s.frame - s.since;
  switch (s.mode) {
    case 'walk':
      return MARY_WALK.keys[s.walk.key]!.pose;
    case 'stop':
      return keyAt(MARY_STOP, t).pose;
    case 'phone':
      return keyAt(MARY_PHONE, t).pose;
    case 'buzz':
      return keyAt(MARY_BUZZ, t).pose;
    case 'idle':
      return keyAt(MARY_IDLE, t).pose;
  }
}
