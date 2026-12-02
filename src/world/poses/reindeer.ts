/**
 * Reindeer poses (T-054) for the piece rig (tools/assets/config.ts, ADR 0010): rigid parts on
 * hand-placed hinges, turned in the reindeer's own axes like the characters (it faces +z, its left
 * is +x; see ./pose.ts). For these parts, x reads:
 * - Head: positive lifts the nose, negative drops it.
 * - Legs: positive swings the hoof forward.
 * - Tail: positive drops it, negative flicks it up.
 * - Body: positive tips the chest up (a rear), negative dips it.
 * - Legs, z: positive swings a left hoof out to the left (a right hoof in).
 * Poses: idle (head up and down), locked, a 3-pose happy hop on the solve (crouch, airborne, land)
 * and a 4-pose trot (diagonal pairs) to the sleigh in the takeoff cutscene. The trot advances by
 * the metres walked, like Mary's walk (ADR 0009), but the cutscene timing sets the speed: past
 * 4.3 m/s (one 0.36 m step per frame) it is capped at a key per frame and the hooves slide, which
 * is most of each walk (peaks 7–16 m/s). The legs are rigid (no knees): a crouch spreads them, and
 * `planted` sets each pose's lift so its hooves meet the snow.
 */
import { ANIM_FPS } from '../animClock';
import {
  advanceWalk,
  clipFrames,
  framesSince,
  keyAt,
  mirrorPose,
  type Clip,
  type Pose,
  type WalkPhase,
} from './pose';

/** Joints of the reindeer rig, in pose order; Body is the root part. */
export const REINDEER_JOINTS = [
  'Body',
  'Head',
  'Tail',
  'LeftFrontLeg',
  'RightFrontLeg',
  'LeftHindLeg',
  'RightHindLeg',
] as const;

export type ReindeerJoint = (typeof REINDEER_JOINTS)[number];
export type ReindeerPose = Pose<ReindeerJoint>;

/** Head up, ears and antlers high, tail perked: the alert half of the idle. */
export const REINDEER_HEAD_UP: ReindeerPose = {
  joints: { Head: { x: 8 }, Tail: { x: -15 } },
};

/** Nose down towards the snow, weight on the forelegs. */
export const REINDEER_HEAD_DOWN: ReindeerPose = {
  joints: {
    Body: { x: -3 },
    Head: { x: -32 },
    Tail: { x: -5 },
    LeftFrontLeg: { x: 3 },
    RightFrontLeg: { x: 3 },
  },
};

/**
 * Locked in the harness: stiff, legs braced apart, head hung low and turned a little aside, tail
 * clamped down. Held without a twitch, so it reads as stuck next to the bouncing idle.
 */
export const REINDEER_LOCKED: ReindeerPose = {
  joints: {
    Body: { x: -2 },
    Head: { x: -24, y: -10 },
    Tail: { x: 25 },
    LeftFrontLeg: { x: 6, z: 3 },
    RightFrontLeg: { x: 6, z: -3 },
    LeftHindLeg: { x: -6, z: 3 },
    RightHindLeg: { x: -6, z: -3 },
  },
};

export const REINDEER_IDLE: Clip<ReindeerJoint> = {
  name: 'reindeer-idle',
  loop: true,
  keys: [
    { name: 'head-up', pose: REINDEER_HEAD_UP, frames: 20 },
    { name: 'head-down', pose: REINDEER_HEAD_DOWN, frames: 12 },
  ],
};

type Side = readonly [z: number, y: number];

/**
 * Side view of the shipped rig in its bind pose (z forward, y up, metres; measured from the GLB,
 * ADR 0010): the body's pivot, and each leg's hinge and the toe and heel of its hoof sole. Meshy
 * stood it with the forehooves a little ahead of their hinges and the hind hooves well behind, and
 * the legs are rigid with long soles, so a swung leg rocks onto its toe or heel.
 */
export const REINDEER_BIND = {
  body: [-0.057, 0.857],
  front: { hinge: [0.214, 0.829], toe: [0.458, 0], heel: [0.16, 0] },
  hind: { hinge: [-0.379, 0.829], toe: [-0.406, 0], heel: [-0.693, 0] },
} as const satisfies {
  body: Side;
  front: Record<'hinge' | 'toe' | 'heel', Side>;
  hind: Record<'hinge' | 'toe' | 'heel', Side>;
};

export type ReindeerLeg = 'LeftFrontLeg' | 'RightFrontLeg' | 'LeftHindLeg' | 'RightHindLeg';
export const REINDEER_LEGS: readonly ReindeerLeg[] = [
  'LeftFrontLeg',
  'RightFrontLeg',
  'LeftHindLeg',
  'RightHindLeg',
];

/** Turns `p` about `about` by `deg` in the side view: positive moves a point below forward. */
function swing(p: Side, about: Side, deg: number): Side {
  const a = (deg * Math.PI) / 180;
  const z = p[0] - about[0];
  const y = p[1] - about[1];
  return [
    about[0] + z * Math.cos(a) - y * Math.sin(a),
    about[1] + z * Math.sin(a) + y * Math.cos(a),
  ];
}

/**
 * Where a leg's hoof is in a pose, side view: its sole's lowest point above the snow and its
 * centre's z. Counts body pitch, lift and leg swing (x); the small sideways turns are ignored.
 */
export function hoofAt(pose: ReindeerPose, leg: ReindeerLeg): { y: number; z: number } {
  const bind = leg.includes('Front') ? REINDEER_BIND.front : REINDEER_BIND.hind;
  const body = pose.joints.Body?.x ?? 0;
  const lift = pose.lift ?? 0;
  const place = (p: Side) => {
    const [z, y] = swing(swing(p, bind.hinge, pose.joints[leg]?.x ?? 0), REINDEER_BIND.body, body);
    return [z, y + lift] as const;
  };
  const toe = place(bind.toe);
  const heel = place(bind.heel);
  return { y: Math.min(toe[1], heel[1]), z: (toe[0] + heel[0]) / 2 };
}

/** The pose lifted or dropped so the lowest of its `planted` hooves rests on the snow. */
function planted(
  joints: ReindeerPose['joints'],
  legs: readonly ReindeerLeg[] = REINDEER_LEGS,
): ReindeerPose {
  return { lift: -Math.min(...legs.map((leg) => hoofAt({ joints }, leg).y)), joints };
}

/** Hop, crouch: legs spread to drop the body, head down, gathering for the leap. */
const HOP_CROUCH: ReindeerPose = planted({
  Body: { x: -2 },
  Head: { x: -18 },
  Tail: { x: 5 },
  LeftFrontLeg: { x: 28 },
  RightFrontLeg: { x: 28 },
  LeftHindLeg: { x: -16 },
  RightHindLeg: { x: -16 },
});

/** Hop, airborne: half a metre up, chest and nose high, legs tucked under the belly, tail up. */
const HOP_AIR: ReindeerPose = {
  lift: 0.5,
  joints: {
    Body: { x: 8 },
    Head: { x: 16 },
    Tail: { x: -35 },
    LeftFrontLeg: { x: -30 },
    RightFrontLeg: { x: -30 },
    LeftHindLeg: { x: 22 },
    RightHindLeg: { x: 22 },
  },
};

/** Hop, landing: forelegs braced ahead, chest dipped, head bobbing down. */
const HOP_LAND: ReindeerPose = planted({
  Body: { x: -4 },
  Head: { x: -12 },
  Tail: { x: -20 },
  LeftFrontLeg: { x: 28 },
  RightFrontLeg: { x: 28 },
  LeftHindLeg: { x: -2 },
  RightHindLeg: { x: -2 },
});

/**
 * The happy hop when its station is solved (T-029): crouch, leap, land, then back to the idle. It
 * leaves the snow on `worldFx.hopAt`, when the hop sound plays, so the crouch starts just before.
 */
export const REINDEER_HOP: Clip<ReindeerJoint> = {
  name: 'reindeer-hop',
  loop: false,
  keys: [
    { name: 'crouch', pose: HOP_CROUCH, frames: 2 },
    { name: 'airborne', pose: HOP_AIR, frames: 3 },
    { name: 'land', pose: HOP_LAND, frames: 2 },
  ],
};

const HOP_CROUCH_FRAMES = REINDEER_HOP.keys[0]!.frames;

/**
 * Trot legs: each pair swings ±25° about a stance nearer upright than the bind pose (forelegs
 * 14° back, hind legs 14° forward), which keeps both hooves of a diagonal pair within about 2 cm
 * of the snow despite the uneven soles. Peak swings reach 39° (render-checked, ADR 0010).
 */
const TROT = { front: -14, hind: 14, swing: 25, pass: 6 };

/** Diagonal pair A (left fore, right hind) at `a` degrees from the trot stance, pair B at `b`. */
const trotLegs = (a: number, b: number) => ({
  LeftFrontLeg: { x: TROT.front + a },
  RightHindLeg: { x: TROT.hind + a },
  RightFrontLeg: { x: TROT.front + b },
  LeftHindLeg: { x: TROT.hind + b },
});

const A_PLANTED: readonly ReindeerLeg[] = ['LeftFrontLeg', 'RightHindLeg'];

/** Trot, reach: pair A planted ahead, pair B pushing off behind; the body at its lowest. */
const TROT_REACH_A = planted(
  { Head: { x: -2 }, Tail: { x: -20 }, ...trotLegs(TROT.swing, -TROT.swing) },
  A_PLANTED,
);

/**
 * Trot, gather: pair A under the body, one step of travel later, pair B swinging past it; the
 * body rides higher, the bob of a trot. Rigid legs cannot lift a hoof clear here, so the lowest
 * hoof of all four (the swinging hind one, by a few millimetres) rests on the snow.
 */
const TROT_GATHER_A = planted({ Head: { x: 6 }, Tail: { x: -28 }, ...trotLegs(0, TROT.pass) });

/** Trot to the harness in the takeoff cutscene (T-030): diagonal pairs, one key per step. */
export const REINDEER_TROT: Clip<ReindeerJoint> = {
  name: 'reindeer-trot',
  loop: true,
  keys: [
    { name: 'reach-A', pose: TROT_REACH_A, frames: 1 },
    { name: 'gather-A', pose: TROT_GATHER_A, frames: 1 },
    { name: 'reach-B', pose: mirrorPose(TROT_REACH_A, REINDEER_JOINTS), frames: 1 },
    { name: 'gather-B', pose: mirrorPose(TROT_GATHER_A, REINDEER_JOINTS), frames: 1 },
  ],
};

/**
 * Metres a planted hoof moves back per key (the left forehoof, reach to gather). Each key shows
 * after this much travel, so the hooves keep pace with the ground (see `stepTrot`).
 */
export const REINDEER_TROT_STEP =
  hoofAt(TROT_REACH_A, 'LeftFrontLeg').z - hoofAt(TROT_GATHER_A, 'LeftFrontLeg').z;

/** Metres walked in one frame below which a reindeer counts as standing. */
const TROT_MOVING = 0.001;

/** One reindeer's trot: sampled once per frame of the cutscene's stepped clock. */
export interface TrotState {
  /** The cutscene frame last sampled. */
  readonly frame: number;
  /** Metres walked towards its harness slot by then. */
  readonly walked: number;
  readonly moving: boolean;
  readonly phase: WalkPhase;
}

export const TROT_START: TrotState = {
  frame: -1,
  walked: 0,
  moving: false,
  phase: { key: 0, carry: 0 },
};

/**
 * Advances the trot to cutscene frame `frame`, when the reindeer has walked `walked` metres: the
 * next key shows after REINDEER_TROT_STEP metres, never more than one key per frame. Repeated
 * calls on the same frame change nothing.
 */
export function stepTrot(s: TrotState, frame: number, walked: number): TrotState {
  if (frame === s.frame) return s;
  const distance = Math.max(0, walked - s.walked);
  const moving = distance > TROT_MOVING;
  return {
    frame,
    walked,
    moving,
    phase: moving ? advanceWalk(s.phase, distance, REINDEER_TROT_STEP, 4) : s.phase,
  };
}

/** Frames between neighbouring reindeer's idles, so the herd does not nod in step. */
const STAGGER = 7;

export interface ReindeerInput {
  /** Seconds on the scene clock. */
  now: number;
  /** Its station is solved: harness off, idling. */
  happy: boolean;
  reduced: boolean;
  /** Hangar index, for the stagger. */
  index: number;
  /** Milliseconds since it left the snow on its solve (`worldFx.hopAt`; negative before), or null. */
  hopMs: number | null;
  /** Its trot key while it trots to the sleigh in the cutscene, or null when it stands. */
  trotKey: number | null;
}

export function reindeerPose({
  now,
  happy,
  reduced,
  index,
  hopMs,
  trotKey,
}: ReindeerInput): ReindeerPose {
  if (!happy) return REINDEER_LOCKED;
  // Reduced motion: no hop and no trot, one still pose.
  if (reduced) return REINDEER_HEAD_UP;
  if (trotKey !== null) return REINDEER_TROT.keys[trotKey % REINDEER_TROT.keys.length]!.pose;
  if (hopMs !== null) {
    const frame = Math.floor((hopMs / 1000) * ANIM_FPS + 1e-6) + HOP_CROUCH_FRAMES;
    if (frame >= 0 && frame < clipFrames(REINDEER_HOP)) return keyAt(REINDEER_HOP, frame).pose;
  }
  return keyAt(REINDEER_IDLE, framesSince(0, now) + index * STAGGER).pose;
}
