/**
 * Santa's poses (T-053): idle, wave and knock at his office window, and the walk out to the sleigh
 * in the finale. His head is fused to his body in the rig (tools/assets/config.ts), so no pose turns
 * Head: he nods and leans with his whole body.
 */
import { framesSince, keyAt, mirrorPose, sequence, type Clip, type Pose } from './pose';

/** Arms down at his sides, clear of his belly. */
export const SANTA_REST: Pose = {
  joints: {
    LeftArm: { z: -58 },
    RightArm: { z: 58 },
    LeftForeArm: { y: -20 },
    RightForeArm: { y: 20 },
  },
};

const hold = (name: string, pose: Pose, frames: number) => ({ name, pose, frames });

export const SANTA_IDLE: Clip = {
  name: 'santa-idle',
  loop: true,
  keys: [
    hold('rest', SANTA_REST, 18),
    hold(
      'breathe',
      {
        lift: 0.01,
        joints: { ...SANTA_REST.joints, Hips: { x: 2 }, LeftArm: { z: -55 }, RightArm: { z: 55 } },
      },
      10,
    ),
  ],
};

/** Right hand up beside his head, the forearm rocking side to side. */
const WAVE_UP: Pose = {
  joints: {
    ...SANTA_REST.joints,
    Hips: { z: 3 },
    RightArm: { z: -42, y: 15 },
    RightForeArm: { z: -55 },
  },
};
const WAVE_OVER: Pose = {
  joints: { ...WAVE_UP.joints, RightForeArm: { z: -20 } },
};

export const SANTA_WAVE: Clip = {
  name: 'santa-wave',
  loop: true,
  keys: [hold('wave-up', WAVE_UP, 3), hold('wave-over', WAVE_OVER, 3)],
};

/** Right fist raised forward against the glass, rapping twice, then a pause. */
const KNOCK_BACK: Pose = {
  joints: {
    ...SANTA_REST.joints,
    Hips: { x: -3 },
    RightArm: { z: 25, y: 80 },
    RightForeArm: { z: -75 },
  },
};
const KNOCK_HIT: Pose = {
  joints: { ...KNOCK_BACK.joints, Hips: { x: -6 }, RightForeArm: { z: -40 } },
};

export const SANTA_KNOCK: Clip = {
  name: 'santa-knock',
  loop: true,
  keys: [
    hold('knock-back', KNOCK_BACK, 2),
    hold('knock-hit', KNOCK_HIT, 1),
    hold('knock-back', KNOCK_BACK, 1),
    hold('knock-hit', KNOCK_HIT, 1),
    hold('knock-back', KNOCK_BACK, 7),
  ],
};

/** A stiff toy waddle: straight legs, the body rolling over the planted foot. */
const WADDLE_L: Pose = {
  joints: {
    ...SANTA_REST.joints,
    Hips: { z: -4 },
    LeftUpLeg: { x: 22 },
    LeftFoot: { x: 8 },
    RightUpLeg: { x: -18 },
    RightFoot: { x: -6 },
    LeftArm: { z: -58, x: -18 },
    RightArm: { z: 58, x: 18 },
  },
};
const WADDLE_PASS_L: Pose = {
  lift: 0.03,
  joints: {
    ...SANTA_REST.joints,
    Hips: { z: -2 },
    LeftUpLeg: { x: -6 },
    RightUpLeg: { x: 10 },
    RightLeg: { x: -30 },
  },
};

export const SANTA_WALK: Clip = {
  name: 'santa-walk',
  loop: true,
  keys: [
    hold('contact-L', WADDLE_L, 2),
    hold('passing-L', WADDLE_PASS_L, 2),
    hold('contact-R', mirrorPose(WADDLE_L), 2),
    hold('passing-R', mirrorPose(WADDLE_PASS_L), 2),
  ],
};

const repeat = (clip: Clip, times: number): Clip => sequence(clip.name, Array(times).fill(clip));

/** At the window: idle, wave, idle, knock (about 9 s). Waiting for the fix, he only knocks. */
export const SANTA_WINDOW: Clip = sequence('santa-window', [
  repeat(SANTA_IDLE, 2),
  repeat(SANTA_WAVE, 6),
  SANTA_IDLE,
  repeat(SANTA_KNOCK, 2),
]);

export interface SantaInput {
  /** Seconds on the page clock. */
  now: number;
  /** Milliseconds into the takeoff cutscene, or null outside it. */
  cutsceneMs: number | null;
  /** The cold open, or the fix waiting for review: he knocks to be let out. */
  urgent: boolean;
  reduced: boolean;
}

/** Cutscene beats (src/world/cutscene.ts): walk 0–7 s, stand by the sleigh, wave once aboard (8 s). */
const WALK_UNTIL_S = 7;
const ABOARD_S = 8;

export function santaPose({ now, cutsceneMs, urgent, reduced }: SantaInput): Pose {
  if (cutsceneMs !== null) {
    const t = cutsceneMs / 1000;
    if (reduced) return SANTA_REST;
    if (t < WALK_UNTIL_S) return keyAt(SANTA_WALK, framesSince(0, t)).pose;
    if (t < ABOARD_S) return keyAt(SANTA_IDLE, framesSince(WALK_UNTIL_S, t)).pose;
    return keyAt(SANTA_WAVE, framesSince(ABOARD_S, t)).pose;
  }
  // A still wave reads as "help, I'm in here" without motion.
  if (reduced) return WAVE_UP;
  return keyAt(urgent ? SANTA_KNOCK : SANTA_WINDOW, framesSince(0, now)).pose;
}
