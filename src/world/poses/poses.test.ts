import { describe, expect, it } from 'vitest';
import { ANIM_FPS } from '../animClock';
import { CUTSCENE_MS, reindeerWalked } from '../cutscene';
import { HANGARS, PIP, PLAYER_SPEED } from '../layout';
import {
  MARY_ARMS,
  MARY_BAG,
  MARY_BUZZ,
  MARY_CALM,
  MARY_HIPS,
  MARY_IDLE,
  MARY_LEG,
  MARY_PHONE,
  MARY_REST,
  MARY_START,
  MARY_STOP,
  MARY_WALK,
  MARY_WALK_STEP,
  maryPose,
  stepMary,
  type MaryAnim,
} from './mary';
import {
  PIP_JUMP,
  PIP_LEG,
  PIP_PACE_FRAMES,
  PIP_REST,
  PIP_SPEED,
  PIP_WALK,
  PIP_WALK_STEP,
  PIP_WORRY,
  pipState,
} from './pip';
import {
  PART_JOINTS,
  addPoses,
  advanceWalk,
  clipFrames,
  keyAt,
  mirrorPose,
  type Clip,
  type PartJoint,
  type Pose,
  type Turn,
} from './pose';
import {
  REINDEER_HEAD_UP,
  REINDEER_HOP,
  REINDEER_IDLE,
  REINDEER_JOINTS,
  REINDEER_LEGS,
  REINDEER_LOCKED,
  REINDEER_TROT,
  REINDEER_TROT_STEP,
  TROT_START,
  hoofAt,
  reindeerPose,
  stepTrot,
  type ReindeerJoint,
  type ReindeerPose,
} from './reindeer';
import {
  SANTA_IDLE,
  SANTA_KNOCK,
  SANTA_REST,
  SANTA_WALK,
  SANTA_WAVE,
  SANTA_WINDOW,
  santaPose,
} from './santa';

interface Leg {
  hipY: number;
  ankleY: number;
  thigh: readonly [number, number];
  shin: readonly [number, number];
}

/** Side-view forward kinematics: the ankle (z forward of the hip, y above the ground). */
function ankle(leg: Leg, pose: Pose, side: 'Left' | 'Right'): [number, number] {
  const rot = (deg: number, [z, y]: readonly [number, number]) => {
    const a = (deg * Math.PI) / 180;
    return [z * Math.cos(a) - y * Math.sin(a), z * Math.sin(a) + y * Math.cos(a)];
  };
  const thigh = pose.joints[`${side}UpLeg`]?.x ?? 0;
  const knee = pose.joints[`${side}Leg`]?.x ?? 0;
  const t = rot(thigh, leg.thigh);
  const s = rot(thigh + knee, leg.shin);
  return [t[0]! + s[0]!, leg.hipY + (pose.lift ?? 0) + t[1]! + s[1]!];
}

/**
 * The planted foot of each contact → passing pair stays put in the world: it moves back relative to
 * the hip by exactly the distance the body travels in between, and both poses keep it on the ground.
 */
function expectPlanted(leg: Leg, walk: Clip, step: number) {
  for (const [contact, passing, side] of [
    [0, 1, 'Left'],
    [2, 3, 'Right'],
  ] as const) {
    const a = ankle(leg, walk.keys[contact]!.pose, side);
    const b = ankle(leg, walk.keys[passing]!.pose, side);
    expect(Math.abs(a[0] - b[0] - step)).toBeLessThan(0.02);
    expect(Math.abs(a[1] - leg.ankleY)).toBeLessThan(0.02);
    expect(Math.abs(b[1] - leg.ankleY)).toBeLessThan(0.02);
  }
  // The swinging foot never goes through the ground.
  for (const key of walk.keys) {
    for (const side of ['Left', 'Right'] as const)
      expect(ankle(leg, key.pose, side)[1]).toBeGreaterThan(leg.ankleY - 0.02);
  }
}

type V3 = readonly [number, number, number];
type M3 = readonly [V3, V3, V3];

const DEG = Math.PI / 180;
const mul = (a: M3, b: M3): M3 =>
  [0, 1, 2].map((i) =>
    [0, 1, 2].map((j) => a[i]![0] * b[0]![j]! + a[i]![1] * b[1]![j]! + a[i]![2] * b[2]![j]!),
  ) as unknown as M3;
const apply = (m: M3, v: V3): V3 =>
  [0, 1, 2].map((i) => m[i]![0] * v[0] + m[i]![1] * v[1] + m[i]![2] * v[2]) as unknown as V3;
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const rot = (axis: 0 | 1 | 2, deg: number): M3 => {
  const c = Math.cos(deg * DEG);
  const s = Math.sin(deg * DEG);
  if (axis === 0)
    return [
      [1, 0, 0],
      [0, c, -s],
      [0, s, c],
    ];
  if (axis === 1)
    return [
      [c, 0, s],
      [0, 1, 0],
      [-s, 0, c],
    ];
  return [
    [c, -s, 0],
    [s, c, 0],
    [0, 0, 1],
  ];
};
/** A pose turn as src/world/characterRig.ts applies it: z, then y, then x (about −x). */
const turnMatrix = (t: Turn = {}): M3 =>
  mul(mul(rot(0, -(t.x ?? 0)), rot(1, t.y ?? 0)), rot(2, t.z ?? 0));

/**
 * Forward kinematics of an arm: the middle of the hand in model metres. Each part turns relative to
 * its parent in the character's frame, so the turns compose torso · upper arm · forearm · hand.
 * Checked against the skinned model (within 0.1 mm on the calm, phone, walk and stop keys).
 */
function handAt(pose: Pose, side: 'Left' | 'Right'): V3 {
  const arm = MARY_ARMS[side];
  const torso = turnMatrix(pose.joints.Hips);
  const upper = mul(torso, turnMatrix(pose.joints[`${side}Arm`]));
  const fore = mul(upper, turnMatrix(pose.joints[`${side}ForeArm`]));
  const hand = mul(fore, turnMatrix(pose.joints[`${side}Hand`]));
  const shoulder = add(add(MARY_HIPS, apply(torso, sub(arm.shoulder, MARY_HIPS))), [
    0,
    pose.lift ?? 0,
    0,
  ]);
  const elbow = add(shoulder, apply(upper, sub(arm.elbow, arm.shoulder)));
  const wrist = add(elbow, apply(fore, sub(arm.wrist, arm.elbow)));
  return add(wrist, apply(hand, sub(arm.hand, arm.wrist)));
}

const turnOf = (pose: Pose, joint: PartJoint) => {
  const t = pose.joints[joint];
  return { x: t?.x ?? 0, y: t?.y ?? 0, z: t?.z ?? 0 };
};
const ARM_JOINTS = (side: 'Left' | 'Right') =>
  [`${side}Arm`, `${side}ForeArm`, `${side}Hand`] as const satisfies readonly PartJoint[];
/** The arm hangs as in the standing pose: every turn of its three parts equal. */
const armAtRest = (pose: Pose, side: 'Left' | 'Right') =>
  ARM_JOINTS(side).every((j) => {
    const a = turnOf(pose, j);
    const b = turnOf(MARY_REST, j);
    return a.x === b.x && a.y === b.y && a.z === b.z;
  });

const ALL_CLIPS: Record<string, Clip[]> = {
  mary: [MARY_WALK, MARY_STOP, MARY_IDLE, MARY_PHONE, MARY_BUZZ],
  santa: [SANTA_IDLE, SANTA_WAVE, SANTA_KNOCK, SANTA_WALK, SANTA_WINDOW],
  pip: [PIP_WALK, PIP_WORRY, PIP_JUMP],
};

describe('pose data', () => {
  it('holds every key a whole number of frames and turns only rigid parts', () => {
    for (const clips of Object.values(ALL_CLIPS)) {
      for (const clip of clips) {
        expect(clip.keys.length).toBeGreaterThan(0);
        for (const key of clip.keys) {
          expect(Number.isInteger(key.frames) && key.frames >= 1).toBe(true);
          for (const joint of Object.keys(key.pose.joints))
            expect(PART_JOINTS as readonly string[]).toContain(joint);
        }
      }
    }
  });

  it("never turns Santa's head (it is fused to his body in the rig)", () => {
    for (const clip of ALL_CLIPS.santa!)
      for (const key of clip.keys) expect(key.pose.joints.Head).toBeUndefined();
  });

  it('mirrors left and right', () => {
    const pose: Pose = { lift: 0.1, joints: { LeftArm: { x: 10, y: 5, z: -70 }, Head: { y: 8 } } };
    expect(mirrorPose(pose).joints.RightArm).toEqual({ x: 10, y: -5, z: 70 });
    expect(mirrorPose(pose).joints.Head).toEqual({ x: 0, y: -8, z: -0 });
    expect(mirrorPose(mirrorPose(pose)).joints.LeftArm).toEqual({ x: 10, y: 5, z: -70 });
    expect(addPoses(pose, pose).joints.LeftArm).toEqual({ x: 20, y: 10, z: -140 });
  });

  it('plays keys in order, wrapping loops and holding the end of one-shots', () => {
    expect(clipFrames(MARY_STOP)).toBe(4);
    expect(keyAt(MARY_STOP, 0).name).toBe('overshoot');
    expect(keyAt(MARY_STOP, 3).name).toBe('rock-back');
    expect(keyAt(MARY_STOP, 99).name).toBe('rock-back');
    expect(keyAt(SANTA_WAVE, 0).name).toBe(keyAt(SANTA_WAVE, clipFrames(SANTA_WAVE)).name);
  });
});

describe('walks keep pace with the ground (Pip; Mary as far as her doll limits allow)', () => {
  it('Mary: one key per frame at full speed, and no foot planted on two keys in a row', () => {
    expect(MARY_WALK_STEP).toBeCloseTo(PLAYER_SPEED / ANIM_FPS, 9);
    for (const key of MARY_WALK.keys) expect(key.frames).toBe(1);
    // Her doll stride (T-095) covers about 0.3 m of the 0.83 m she travels per step, so her feet
    // cannot keep pace with the ground at full speed: she glides. Both feet touch the snow on the
    // contact keys (0 and 2, the footfalls) and leave it on the passing keys, so no foot is planted
    // on two keys in a row.
    const feet = (pose: Pose) =>
      (['Left', 'Right'] as const).map((side) => ankle(MARY_LEG, pose, side)[1]);
    MARY_WALK.keys.forEach((key, k) => {
      for (const y of feet(key.pose)) {
        if (k % 2 === 0) expect(Math.abs(y - MARY_LEG.ankleY)).toBeLessThan(0.01);
        else expect(y).toBeGreaterThan(MARY_LEG.ankleY + 0.005);
      }
    });
  });

  it('Pip: his pacing speed matches his stride', () => {
    for (const key of PIP_WALK.keys)
      expect(key.frames / ANIM_FPS).toBeCloseTo(PIP_WALK_STEP / PIP_SPEED, 9);
    expectPlanted(PIP_LEG, PIP_WALK, PIP_WALK_STEP);
    // His ground position moves PIP_SPEED / ANIM_FPS per frame while he walks.
    const a = pipState(1 / ANIM_FPS, false, false);
    const b = pipState(2 / ANIM_FPS, false, false);
    expect(Math.hypot(b.x - a.x, b.z - a.z) / (PIP_SPEED / ANIM_FPS)).toBeCloseTo(1, 1);
  });

  it('advances at most one key per frame, and holds keys when slower', () => {
    let phase = { key: 0, carry: 0 };
    phase = advanceWalk(phase, 10, 0.4, 4);
    expect(phase.key).toBe(1);
    phase = advanceWalk(phase, 0, 0.4, 4);
    expect(phase.key).toBe(2);
    phase = advanceWalk(phase, 0.2, 0.4, 4);
    expect(phase.key).toBe(2);
  });
});

describe('Mary', () => {
  const run = (s: MaryAnim, frames: number, speed: number, phoneOpen = false) => {
    const keys: string[] = [];
    for (let i = 0; i < frames; i++) {
      s = stepMary(s, { distance: speed / ANIM_FPS, speed, phoneOpen });
      keys.push(poseName(maryPose(s, false)));
    }
    return { s, keys };
  };
  const names = new Map<Pose, string>();
  for (const clip of [MARY_WALK, MARY_STOP, MARY_IDLE, MARY_PHONE, MARY_BUZZ])
    for (const k of clip.keys) names.set(k.pose, `${clip.name}:${k.name}`);
  const poseName = (p: Pose) => names.get(p) ?? 'unknown';

  it('walks one key per frame at full speed, two at half speed', () => {
    const full = run(MARY_START, 5, PLAYER_SPEED).keys;
    expect(full).toEqual([
      'mary-walk:contact-L',
      'mary-walk:passing-L',
      'mary-walk:contact-R',
      'mary-walk:passing-R',
      'mary-walk:contact-L',
    ]);
    const half = run(MARY_START, 5, PLAYER_SPEED / 2).keys;
    expect(half).toEqual([
      'mary-walk:contact-L',
      'mary-walk:contact-L',
      'mary-walk:passing-L',
      'mary-walk:passing-L',
      'mary-walk:contact-R',
    ]);
  });

  it('overshoots when she stops, rocks back, then idles', () => {
    const walking = run(MARY_START, 6, PLAYER_SPEED).s;
    expect(run(walking, 6, 0).keys).toEqual([
      'mary-stop:overshoot',
      'mary-stop:overshoot',
      'mary-stop:rock-back',
      'mary-stop:rock-back',
      'mary-idle:calm',
      'mary-idle:calm',
    ]);
  });

  it('checks her phone while it is open and she stands still', () => {
    expect(run(MARY_START, 3, 0, true).keys.at(-1)).toBe('mary-phone:read');
    expect(run(MARY_START, 3, PLAYER_SPEED, true).keys.at(-1)).toMatch(/^mary-walk:/);
  });

  it('starts when her phone buzzes, digs in her bag, then reads it', () => {
    const buzzed = stepMary(run(MARY_START, 3, 0).s, {
      distance: 0,
      speed: 0,
      phoneOpen: true,
      buzz: true,
    });
    expect(poseName(maryPose(buzzed, false))).toBe('mary-buzz:jolt');
    const keys = run(buzzed, clipFrames(MARY_BUZZ) + 1, 0, true).keys;
    expect(new Set(keys)).toEqual(
      new Set(['mary-buzz:jolt', 'mary-buzz:dig-bag', 'mary-buzz:pull-out', 'mary-phone:read']),
    );
    expect(keys.at(-1)).toBe('mary-phone:read');
    expect(maryPose(buzzed, true)).toBe(MARY_CALM);
  });

  it('holds her still calm pose with reduced motion', () => {
    const { s } = run(MARY_START, 7, PLAYER_SPEED);
    expect(maryPose(s, true)).toBe(MARY_CALM);
    expect(maryPose(run(s, 3, 0).s, true)).toBe(MARY_CALM);
  });
});

describe("Mary: the owner's doll limits (T-095, 2026-12-01)", () => {
  const MARY_CLIPS = [MARY_WALK, MARY_STOP, MARY_IDLE, MARY_PHONE, MARY_BUZZ];
  const sides = ['Left', 'Right'] as const;
  const swing = (pose: Pose, side: 'Left' | 'Right') =>
    turnOf(pose, `${side}Arm`).x - turnOf(MARY_REST, `${side}Arm`).x;

  it('moving, the hips swing 15–20° fore and aft, straight ahead', () => {
    for (const side of sides) {
      const hip = MARY_WALK.keys.map((k) => turnOf(k.pose, `${side}UpLeg`));
      const fore = Math.max(...hip.map((t) => t.x));
      const aft = Math.min(...hip.map((t) => t.x));
      expect(fore).toBeGreaterThanOrEqual(15);
      expect(fore).toBeLessThanOrEqual(20);
      expect(aft).toBeLessThanOrEqual(-15);
      expect(aft).toBeGreaterThanOrEqual(-20);
      for (const t of hip) expect([t.y, t.z]).toEqual([0, 0]);
    }
    // No other clip swings them further.
    for (const clip of MARY_CLIPS)
      for (const key of clip.keys)
        for (const side of sides)
          expect(Math.abs(turnOf(key.pose, `${side}UpLeg`).x)).toBeLessThanOrEqual(20);
  });

  it('the knees bend 5° at most, and only backwards, in every key', () => {
    for (const clip of MARY_CLIPS) {
      for (const key of clip.keys) {
        for (const side of sides) {
          const knee = turnOf(key.pose, `${side}Leg`);
          expect(knee.x).toBeGreaterThanOrEqual(-5);
          expect(knee.x).toBeLessThanOrEqual(0);
          expect([knee.y, knee.z]).toEqual([0, 0]);
        }
      }
    }
  });

  it('moving, the arms swing 10–25° opposite the legs, elbows held at rest', () => {
    for (const side of sides) {
      const swings = MARY_WALK.keys.map((k) => swing(k.pose, side));
      expect(Math.max(...swings)).toBeGreaterThanOrEqual(10);
      expect(Math.max(...swings)).toBeLessThanOrEqual(25);
      expect(Math.min(...swings)).toBeLessThanOrEqual(-10);
      expect(Math.min(...swings)).toBeGreaterThanOrEqual(-25);
    }
    for (const clip of [MARY_WALK, MARY_STOP]) {
      for (const key of clip.keys) {
        for (const side of sides) {
          expect(Math.abs(swing(key.pose, side))).toBeLessThanOrEqual(25);
          // Only the fore-and-aft swing: no other turn of the shoulder, elbow or wrist.
          const arm = turnOf(key.pose, `${side}Arm`);
          const rest = turnOf(MARY_REST, `${side}Arm`);
          expect([arm.y, arm.z]).toEqual([rest.y, rest.z]);
          expect(turnOf(key.pose, `${side}ForeArm`)).toEqual(turnOf(MARY_REST, `${side}ForeArm`));
          expect(turnOf(key.pose, `${side}Hand`)).toEqual(turnOf(MARY_REST, `${side}Hand`));
        }
      }
    }
    // Opposite the legs: the arm on the side of the forward leg swings back.
    for (const key of MARY_WALK.keys) {
      for (const side of sides) {
        const leg = turnOf(key.pose, `${side}UpLeg`).x;
        if (Math.abs(leg) >= 15) expect(Math.sign(swing(key.pose, side))).toBe(-Math.sign(leg));
      }
    }
  });

  it('calm, both arms hang at her sides (owner, 2026-12-01)', () => {
    for (const key of MARY_IDLE.keys)
      for (const side of sides) expect(armAtRest(key.pose, side)).toBe(true);
    // The hanging right hand is nowhere near the satchel.
    expect(handAt(MARY_CALM, 'Right')[0]).toBeLessThan(MARY_BAG.innerX - 0.3);
  });

  it('never tips her head back, which opens the neck cut at the front of the hood', () => {
    for (const clip of MARY_CLIPS)
      for (const key of clip.keys) expect(turnOf(key.pose, 'Head').x).toBeLessThanOrEqual(0);
  });

  it('on the phone, one hand is up and the other arm hangs; the buzz ends that way', () => {
    const lastBuzz = MARY_BUZZ.keys.at(-1)!.pose;
    for (const pose of [...MARY_PHONE.keys.map((k) => k.pose), lastBuzz]) {
      // Raised: the hand in front of her chest, not at her hip (0.6 m at rest).
      const up = sides.filter((side) => handAt(pose, side)[1] > 0.85);
      expect(up).toHaveLength(1);
      const down = sides.find((side) => side !== up[0])!;
      expect(armAtRest(pose, down)).toBe(true);
    }
    expect(handAt(MARY_REST, 'Left')[1]).toBeLessThan(0.7);
    expect(handAt(MARY_REST, 'Right')[1]).toBeLessThan(0.7);
  });
});

describe('Santa', () => {
  const at = (now: number, cutsceneMs: number | null = null, urgent = false, reduced = false) =>
    santaPose({ now, cutsceneMs, urgent, reduced });
  const keyOf = (clip: Clip, p: Pose) => clip.keys.find((k) => k.pose === p)?.name;

  it('idles, waves and knocks at the window, changing pose only on whole frames', () => {
    const seen = new Set<Pose>();
    for (let f = 0; f < clipFrames(SANTA_WINDOW); f++) seen.add(at(f / ANIM_FPS + 0.01));
    expect(seen.size).toBeGreaterThanOrEqual(5);
    expect(at(0.01)).toBe(at(0.07));
  });

  it('only knocks once the fix waits for review', () => {
    for (let f = 0; f < 24; f++)
      expect(keyOf(SANTA_KNOCK, at(f / ANIM_FPS, null, true))).toBeDefined();
  });

  it('walks out in the cutscene, on to the sleigh after the cut, and waves from it', () => {
    expect(keyOf(SANTA_WALK, at(0, 1000))).toBeDefined();
    expect(keyOf(SANTA_WALK, at(0, 6500))).toBeDefined();
    expect(keyOf(SANTA_WAVE, at(0, 10_000))).toBeDefined();
  });

  it('holds one still pose with reduced motion', () => {
    expect(at(0, null, false, true)).toBe(at(3.3, null, false, true));
    expect(at(0, 1000, false, true)).toBe(at(0, 4000, false, true));
  });
});

describe('Pip', () => {
  it('paces between his two marks, facing where he walks', () => {
    for (let f = 0; f < 200; f++) {
      const s = pipState(f / ANIM_FPS, false, false);
      const k = (s.x - PIP.from.x) / (PIP.to.x - PIP.from.x);
      expect(k).toBeGreaterThanOrEqual(-1e-9);
      expect(k).toBeLessThanOrEqual(1 + 1e-9);
    }
    const out = pipState(0.5, false, false);
    expect(Math.sin(out.facing)).toBeGreaterThan(0.9);
  });

  it('frets at each end of his path', () => {
    const poses = new Set(PIP_WORRY.keys.map((k) => k.pose));
    let fretting = 0;
    for (let f = 0; f < 120; f++)
      if (poses.has(pipState(f / ANIM_FPS, false, false).pose)) fretting++;
    expect(fretting).toBeGreaterThan(20);
  });

  it('jumps for joy in the finale', () => {
    const poses = new Set(PIP_JUMP.keys.map((k) => k.pose));
    for (let f = 0; f < 24; f++)
      expect(poses.has(pipState(f / ANIM_FPS, true, false).pose)).toBe(true);
  });

  it('stands still with reduced motion', () => {
    const a = pipState(0, false, true);
    const b = pipState(5.5, false, true);
    expect(b).toEqual(a);
  });
});

describe('reindeer', () => {
  const at = (
    now: number,
    happy: boolean,
    index = 0,
    reduced = false,
    hopMs: number | null = null,
    trotKey: number | null = null,
  ) => reindeerPose({ now, happy, reduced, index, hopMs, trotKey });
  const frame = (f: number) => (f / ANIM_FPS) * 1000;
  const nameOf = (clip: Clip<ReindeerJoint>, p: ReindeerPose) =>
    clip.keys.find((k) => k.pose === p)?.name;

  it('holds whole frames and turns only reindeer parts', () => {
    for (const clip of [REINDEER_IDLE, REINDEER_HOP, REINDEER_TROT]) {
      for (const key of clip.keys) {
        expect(Number.isInteger(key.frames) && key.frames >= 1).toBe(true);
        for (const joint of Object.keys(key.pose.joints))
          expect(REINDEER_JOINTS as readonly string[]).toContain(joint);
      }
    }
    for (const joint of Object.keys(REINDEER_LOCKED.joints))
      expect(REINDEER_JOINTS as readonly string[]).toContain(joint);
  });

  it('stands locked until its station is solved, then idles head up and down', () => {
    expect(at(0, false)).toBe(REINDEER_LOCKED);
    expect(at(5, false)).toBe(REINDEER_LOCKED);
    const seen = new Set<string>();
    for (let f = 0; f < 40; f++) seen.add(keyAt(REINDEER_IDLE, f).name);
    expect([...seen].sort()).toEqual(['head-down', 'head-up']);
    expect(at(0, true)).toBe(REINDEER_HEAD_UP);
    expect(at(clipFrames(REINDEER_IDLE) / ANIM_FPS - 1 / ANIM_FPS, true)).not.toBe(
      REINDEER_HEAD_UP,
    );
  });

  it('staggers the herd and holds still with reduced motion', () => {
    const now = 15 / ANIM_FPS;
    expect(at(now, true, 0)).not.toBe(at(now, true, 1));
    for (let i = 0; i < 9; i++) expect(at(now, true, i, true)).toBe(REINDEER_HEAD_UP);
  });

  it('hops once on its solve: crouch, airborne, land, then idles again', () => {
    const hop = (ms: number) => nameOf(REINDEER_HOP, at(0, true, 0, false, ms)) ?? 'idle';
    const shown: string[] = [];
    for (let f = -4; f < 8; f++) shown.push(hop(frame(f)));
    expect(shown).toEqual([
      'idle',
      'idle',
      'crouch',
      'crouch',
      'airborne',
      'airborne',
      'airborne',
      'land',
      'land',
      'idle',
      'idle',
      'idle',
    ]);
    // It leaves the snow on hopAt, when the hop sound plays, and changes only on whole frames.
    expect(hop(0)).toBe('airborne');
    expect(hop(-1)).toBe('crouch');
    expect(hop(frame(1) - 1)).toBe('airborne');
    // hopAt is set 0.9 s after the solve: nothing shows before the crouch.
    expect(hop(-900)).toBe('idle');
    expect(hop(60_000)).toBe('idle');
    expect(REINDEER_HOP.keys[1]!.pose.lift).toBeGreaterThan(0.3);
  });

  it('trots with diagonal pairs swinging together', () => {
    expect(REINDEER_TROT.keys.map((k) => k.name)).toEqual([
      'reach-A',
      'gather-A',
      'reach-B',
      'gather-B',
    ]);
    // Fore and hind legs stand at different angles; a diagonal pair swings by the same amount.
    for (const key of REINDEER_TROT.keys) {
      const leg = (j: ReindeerJoint) => key.pose.joints[j]?.x ?? 0;
      expect(leg('LeftFrontLeg') - leg('RightFrontLeg')).toBe(
        leg('RightHindLeg') - leg('LeftHindLeg'),
      );
      expect(leg('LeftFrontLeg')).not.toBe(leg('RightFrontLeg'));
    }
    for (let k = 0; k < 4; k++)
      expect(at(0, true, 0, false, null, k)).toBe(REINDEER_TROT.keys[k]!.pose);
  });

  it('trots on its planted hooves: one key moves them back one step, on the snow', () => {
    const keys = REINDEER_TROT.keys.map((k) => k.pose);
    // Each diagonal pair is planted from its reach, through its gather, to the other pair's reach.
    for (const [first, legs] of [
      [0, ['LeftFrontLeg', 'RightHindLeg']],
      [2, ['RightFrontLeg', 'LeftHindLeg']],
    ] as const) {
      for (const leg of legs) {
        for (let k = first; k < first + 2; k++) {
          const a = hoofAt(keys[k]!, leg);
          const b = hoofAt(keys[(k + 1) % 4]!, leg);
          expect(Math.abs(a.z - b.z - REINDEER_TROT_STEP)).toBeLessThan(0.03);
          expect(Math.abs(a.y)).toBeLessThan(0.025);
        }
      }
    }
    // No hoof goes through the snow.
    for (const pose of keys)
      for (const leg of REINDEER_LEGS) expect(hoofAt(pose, leg).y).toBeGreaterThan(-0.005);
  });

  it('hops off the snow and lands back on it', () => {
    const [crouch, air, land] = REINDEER_HOP.keys.map((k) => k.pose);
    for (const leg of REINDEER_LEGS) {
      expect(hoofAt(crouch!, leg).y).toBeGreaterThan(-0.005);
      expect(hoofAt(air!, leg).y).toBeGreaterThan(0.3);
      expect(hoofAt(land!, leg).y).toBeGreaterThan(-0.005);
    }
    for (const pose of [crouch!, land!])
      expect(Math.min(...REINDEER_LEGS.map((leg) => hoofAt(pose, leg).y))).toBeCloseTo(0, 6);
  });

  it('advances the trot by distance, at most one key per frame, and holds it when slower', () => {
    let s = stepTrot(TROT_START, 0, 0);
    expect(s.moving).toBe(false);
    s = stepTrot(s, 1, REINDEER_TROT_STEP / 2);
    expect([s.moving, s.phase.key]).toEqual([true, 0]);
    // The same frame sampled again (every render, not every frame) changes nothing.
    expect(stepTrot(s, 1, REINDEER_TROT_STEP)).toBe(s);
    s = stepTrot(s, 2, REINDEER_TROT_STEP);
    expect(s.phase.key).toBe(1);
    s = stepTrot(s, 3, REINDEER_TROT_STEP * 10);
    expect(s.phase.key).toBe(2);
    s = stepTrot(s, 4, REINDEER_TROT_STEP * 10);
    expect([s.moving, s.phase.key]).toEqual([false, 2]);
  });

  it('trots only while it walks to its harness slot in the cutscene, not in the air', () => {
    const frames = Math.ceil((CUTSCENE_MS / 1000) * ANIM_FPS);
    HANGARS.forEach((_, i) => {
      let s = TROT_START;
      let prev = s.phase.key;
      const trotting: number[] = [];
      for (let f = 0; f <= frames; f++) {
        s = stepTrot(s, f, reindeerWalked(i, frame(f)));
        expect((s.phase.key - prev + 4) % 4).toBeLessThanOrEqual(1);
        prev = s.phase.key;
        if (s.moving) trotting.push(f / ANIM_FPS);
      }
      // Beats: the reindeer set off from 1 s, staggered; the sleigh lifts off at 9 s.
      expect(Math.min(...trotting)).toBeGreaterThanOrEqual(1);
      expect(Math.max(...trotting)).toBeLessThan(9);
      expect(trotting.length).toBeGreaterThan(2 * ANIM_FPS);
    });
  });

  it('neither hops nor trots with reduced motion', () => {
    expect(at(0, true, 0, true, 0)).toBe(REINDEER_HEAD_UP);
    expect(at(0, true, 0, true, frame(-1))).toBe(REINDEER_HEAD_UP);
    for (let k = 0; k < 4; k++) expect(at(0, true, 0, true, null, k)).toBe(REINDEER_HEAD_UP);
  });
});

/*
 * The tear audit (T-096) poses each shipped GLB in every key of these clips and these held poses
 * (tools/assets/rig.test.ts, "shipped character rigs in every pose"). Whatever the game shows must
 * be one of them; a new clip or pose belongs in both lists, and on magenta (docs/art/tear-audit/).
 */
describe('every pose the game shows is one the tear audit checks (T-096)', () => {
  const audited = <J extends string>(clips: Clip<J>[], held: Pose<J>[]) =>
    new Set<Pose<J>>([...clips.flatMap((c) => c.keys.map((k) => k.pose)), ...held]);
  const seconds = (to: number) =>
    Array.from({ length: Math.ceil(to * ANIM_FPS) }, (_, f) => f / ANIM_FPS);

  it('Mary', () => {
    const poses = audited(
      [MARY_WALK, MARY_STOP, MARY_IDLE, MARY_PHONE, MARY_BUZZ],
      [MARY_REST, MARY_CALM],
    );
    const modes = ['idle', 'walk', 'stop', 'phone', 'buzz'] as const;
    for (const mode of modes)
      for (let frame = 0; frame < 200; frame++)
        for (const reduced of [false, true])
          expect(
            poses.has(
              maryPose({ mode, frame, since: 0, walk: { key: frame % 4, carry: 0 } }, reduced),
            ),
          ).toBe(true);
  });

  it('Santa', () => {
    const poses = audited([SANTA_IDLE, SANTA_WAVE, SANTA_KNOCK, SANTA_WALK], [SANTA_REST]);
    for (const now of seconds(clipFrames(SANTA_WINDOW) / ANIM_FPS + 1))
      for (const cutsceneMs of [null, now * 1000, now * 1000 + 7000])
        for (const urgent of [false, true])
          for (const reduced of [false, true])
            expect(poses.has(santaPose({ now, cutsceneMs, urgent, reduced }))).toBe(true);
  });

  it('Pip', () => {
    const poses = audited([PIP_WALK, PIP_WORRY, PIP_JUMP], [PIP_REST]);
    for (const now of seconds(PIP_PACE_FRAMES / ANIM_FPS + 1))
      for (const celebrating of [false, true])
        for (const reduced of [false, true])
          expect(poses.has(pipState(now, celebrating, reduced).pose)).toBe(true);
  });

  it('the reindeer', () => {
    const poses = audited(
      [REINDEER_IDLE, REINDEER_HOP, REINDEER_TROT],
      [REINDEER_LOCKED, REINDEER_HEAD_UP],
    );
    for (const now of seconds(5))
      for (const happy of [false, true])
        for (const reduced of [false, true])
          for (const hopMs of [null, now * 1000 - 500])
            for (const trotKey of [null, Math.floor(now * ANIM_FPS) % 4])
              expect(
                poses.has(reindeerPose({ now, happy, reduced, index: 3, hopMs, trotKey })),
              ).toBe(true);
  });
});
