import { createStore } from 'zustand/vanilla';
import { CABIN, HANGARS, SLEIGH } from './layout';

/** Takeoff cutscene (T-030): 15 s, on the wall clock. */
export const CUTSCENE_MS = 15_000;

export const cutsceneStore = createStore<{ startedAt: number | null }>()(() => ({
  startedAt: null,
}));

export interface Pose {
  x: number;
  y: number;
  z: number;
  rotY: number;
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * Math.min(1, Math.max(0, t));
const ease = (t: number) => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

/** Harness slots: two rows of reindeer in front of the sleigh, towards the path out. */
export function harnessSlot(i: number): { x: number; z: number } {
  const row = Math.floor(i / 2);
  const side = i % 2 === 0 ? -0.7 : 0.7;
  // The lead (navigation, the last hangar) goes in front, alone.
  if (i === HANGARS.length - 1)
    return { x: SLEIGH.centre.x - 2.2 - 5 * 1.3, z: SLEIGH.centre.z - 2.2 };
  return { x: SLEIGH.centre.x - 2.2 - row * 1.3, z: SLEIGH.centre.z - 2.2 + side };
}

/**
 * Where everything is `ms` into the cutscene. Beats:
 * 0–5 s Santa walks from his door to the sleigh · 1–7 s reindeer trot to their
 * harness slots · 7–9 s Santa boards · 9–14 s the sleigh lifts off over the trees.
 */
export function cutscenePose(ms: number) {
  const t = ms / 1000;
  const fly = ease((t - 9) / 5);
  const lift = { x: -fly * 18, y: fly * 14, z: -fly * 16 };
  const santaWalk = ease(t / 5);
  const santaOnBoard = t >= 8;
  const santa: Pose = santaOnBoard
    ? {
        x: SLEIGH.centre.x + lift.x,
        y: 0.8 + lift.y,
        z: SLEIGH.centre.z + lift.z,
        rotY: -Math.PI / 2,
      }
    : {
        x: lerp(CABIN.door.x, SLEIGH.centre.x + 2, santaWalk),
        y: 0,
        z: lerp(CABIN.door.z, SLEIGH.centre.z + 1.2, santaWalk),
        rotY: -Math.PI / 2,
      };
  const sleigh: Pose = {
    x: SLEIGH.centre.x + lift.x,
    y: lift.y,
    z: SLEIGH.centre.z + lift.z,
    rotY: SLEIGH.rot,
  };
  const reindeer: Pose[] = HANGARS.map((h, i) => {
    const walk = ease((t - 1 - i * 0.35) / 4);
    const slot = harnessSlot(i);
    return {
      x: lerp(h.reindeer.x, slot.x, walk) + lift.x,
      y: lift.y,
      z: lerp(h.reindeer.z, slot.z, walk) + lift.z,
      rotY:
        walk > 0 && walk < 1
          ? Math.atan2(slot.x - h.reindeer.x, slot.z - h.reindeer.z)
          : walk >= 1
            ? -Math.PI / 2
            : -0.5,
    };
  });
  const camera = {
    x: lerp(-4, SLEIGH.centre.x + lift.x * 0.6, ease(t / 6)),
    z: lerp(-4, SLEIGH.centre.z + lift.z * 0.6, ease(t / 6)),
    zoom: lerp(1.15, 1.6, fly),
  };
  return { santa, sleigh, reindeer, camera, done: ms >= CUTSCENE_MS };
}
