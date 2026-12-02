/**
 * Pip's poses (T-053): he paces outside Santa's office and frets at each end; once the finale
 * starts he jumps for joy. Position and pose are both functions of the stepped clock.
 */
import { ANIM_FPS } from '../animClock';
import { PIP } from '../layout';
import { framesSince, keyAt, mirrorPose, type Clip, type Pose } from './pose';

/** Left leg in bind pose, side view (z forward, y up), metres; ankles averaged (curled shoes). */
export const PIP_LEG = {
  hipY: 0.318,
  ankleY: 0.0835,
  thigh: [0.02, -0.136],
  shin: [-0.0395, -0.0985],
} as const;

export const PIP_REST: Pose = {
  joints: {
    LeftArm: { z: -70 },
    RightArm: { z: 70 },
    LeftForeArm: { y: -15 },
    RightForeArm: { y: 15 },
  },
};

/** Walk keys are held this many frames; each moves the planted foot back by PIP_WALK_STEP. */
const WALK_HOLD = 2;
/** Pacing speed, 1 m/s: one sixth of a metre per walk key. */
export const PIP_SPEED = 1;
export const PIP_WALK_STEP = (PIP_SPEED * WALK_HOLD) / ANIM_FPS;

const CONTACT_L: Pose = {
  lift: -0.01,
  joints: {
    LeftUpLeg: { x: 23 },
    LeftLeg: { x: 3 },
    LeftFoot: { x: 8 },
    RightUpLeg: { x: -26 },
    RightLeg: { x: -30 },
    LeftArm: { z: -70, x: -25 },
    RightArm: { z: 70, x: 25 },
    LeftForeArm: { y: -25 },
    RightForeArm: { y: 25 },
  },
};
const PASSING_L: Pose = {
  lift: -0.01,
  joints: {
    LeftUpLeg: { x: -18 },
    LeftLeg: { x: 4 },
    RightUpLeg: { x: 22 },
    RightLeg: { x: -45 },
    LeftArm: { z: -70, x: 4 },
    RightArm: { z: 70, x: -4 },
    LeftForeArm: { y: -25 },
    RightForeArm: { y: 25 },
  },
};

export const PIP_WALK: Clip = {
  name: 'pip-walk',
  loop: true,
  keys: [
    { name: 'contact-L', pose: CONTACT_L, frames: WALK_HOLD },
    { name: 'passing-L', pose: PASSING_L, frames: WALK_HOLD },
    { name: 'contact-R', pose: mirrorPose(CONTACT_L), frames: WALK_HOLD },
    { name: 'passing-R', pose: mirrorPose(PASSING_L), frames: WALK_HOLD },
  ],
};

/** Hands wrung together in front, head down, glancing one way and the other. */
const WRING: Pose['joints'] = {
  LeftArm: { z: -66, x: 34 },
  RightArm: { z: 66, x: 34 },
  LeftForeArm: { y: -80 },
  RightForeArm: { y: 80 },
};

export const PIP_WORRY: Clip = {
  name: 'pip-worry',
  loop: true,
  keys: [
    { name: 'fret-left', pose: { joints: { ...WRING, Head: { x: -10, y: 14 } } }, frames: 5 },
    {
      name: 'fret-shuffle',
      pose: { lift: 0.012, joints: { ...WRING, Head: { x: -12 }, LeftUpLeg: { x: 6 } } },
      frames: 2,
    },
    { name: 'fret-right', pose: { joints: { ...WRING, Head: { x: -10, y: -14 } } }, frames: 5 },
    {
      name: 'fret-shuffle',
      pose: { lift: 0.012, joints: { ...WRING, Head: { x: -12 }, RightUpLeg: { x: 6 } } },
      frames: 2,
    },
  ],
};

const CROUCH: Pose = {
  lift: -0.035,
  joints: {
    ...PIP_REST.joints,
    Head: { x: -6 },
    LeftArm: { z: -75, x: -20 },
    RightArm: { z: 75, x: -20 },
    LeftUpLeg: { x: 28 },
    RightUpLeg: { x: 28 },
    LeftLeg: { x: -45 },
    RightLeg: { x: -45 },
    LeftFoot: { x: 17 },
    RightFoot: { x: 17 },
  },
};

/** Crouch, spring up with both arms high, land, beam. One jump a second. */
export const PIP_JUMP: Clip = {
  name: 'pip-jump',
  loop: true,
  keys: [
    { name: 'crouch', pose: CROUCH, frames: 2 },
    {
      name: 'air',
      frames: 3,
      pose: {
        lift: 0.24,
        joints: {
          Head: { x: 10 },
          LeftArm: { z: 55 },
          RightArm: { z: -55 },
          LeftForeArm: { z: 20 },
          RightForeArm: { z: -20 },
          LeftLeg: { x: -35 },
          RightLeg: { x: -35 },
          LeftFoot: { x: -15 },
          RightFoot: { x: -15 },
        },
      },
    },
    { name: 'land', pose: { ...CROUCH, lift: -0.02 }, frames: 2 },
    {
      name: 'beam',
      frames: 5,
      pose: {
        joints: {
          Head: { x: 6 },
          LeftArm: { z: 30 },
          RightArm: { z: -30 },
          LeftForeArm: { z: 30 },
          RightForeArm: { z: -30 },
        },
      },
    },
  ],
};

/** Pacing: walk across, fret facing the camera, walk back, fret. */
const PACE_M = Math.hypot(PIP.to.x - PIP.from.x, PIP.to.z - PIP.from.z);
const WALK_FRAMES = Math.round((PACE_M / PIP_SPEED) * ANIM_FPS);
const WORRY_FRAMES = 28;
export const PIP_PACE_FRAMES = 2 * (WALK_FRAMES + WORRY_FRAMES);

export interface PipState {
  x: number;
  z: number;
  /** Facing angle around +y; 0 faces +z (towards the camera). */
  facing: number;
  pose: Pose;
}

const along = (k: number) => ({
  x: PIP.from.x + (PIP.to.x - PIP.from.x) * k,
  z: PIP.from.z + (PIP.to.z - PIP.from.z) * k,
});
const OUT = Math.atan2(PIP.to.x - PIP.from.x, PIP.to.z - PIP.from.z);
const BACK = Math.atan2(PIP.from.x - PIP.to.x, PIP.from.z - PIP.to.z);

/** Where Pip is and how he stands, `now` seconds on the page clock. */
export function pipState(now: number, celebrating: boolean, reduced: boolean): PipState {
  const mid = along(0.5);
  if (reduced) return { ...mid, facing: 0, pose: celebrating ? PIP_REST : PIP_WORRY.keys[0]!.pose };
  const frame = framesSince(0, now);
  if (celebrating) return { ...mid, facing: 0, pose: keyAt(PIP_JUMP, frame).pose };
  let f = frame % PIP_PACE_FRAMES;
  for (const leg of [
    { from: 0, dir: 1, facing: OUT },
    { from: 1, dir: -1, facing: BACK },
  ]) {
    if (f < WALK_FRAMES) {
      // The ground position steps with the pose: one frame of walking is PIP_SPEED / ANIM_FPS.
      const k = leg.from + (leg.dir * f) / WALK_FRAMES;
      return { ...along(k), facing: leg.facing, pose: keyAt(PIP_WALK, f).pose };
    }
    f -= WALK_FRAMES;
    if (f < WORRY_FRAMES) {
      const end = along(leg.from + leg.dir);
      return { ...end, facing: 0, pose: keyAt(PIP_WORRY, f).pose };
    }
    f -= WORRY_FRAMES;
  }
  return { ...mid, facing: 0, pose: PIP_REST };
}
