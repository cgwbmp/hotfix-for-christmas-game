/**
 * One frame of the e2e walk helper's steering (T-089). Pure and self-contained (no imports, no
 * outside references), because it runs inside the page, serialized, once per frame, right after
 * the game has moved Mary. Its input reaches her on the next frame.
 *
 * Why per frame: under software WebGL a frame takes 175–250 ms, and a Node-side loop of CDP
 * round trips saw Mary only every 7–8 frames (about 1.4 s). At up to 5 m/s she crossed the
 * 0.8 m arrival circle between two looks and orbited the door.
 *
 * - **On the route:** full speed at a point about 2.2 m further along the planned route.
 * - **Near the end (2.5 m):** stop, then short pushes at the next route point, each 0.1 s long
 *   (or one frame, if a frame is longer), waiting for her to stand still after each, so neither
 *   a slow frame (up to 0.25 s of movement) nor a fast one (16 ms) breaks the approach.
 * - **Arrived:** standing still within `tolerance` of the end.
 * - **Stuck:** no progress for a while on the route: aim at closer points; if that keeps failing,
 *   report `stuck` so the caller re-plans from where she is.
 */
export interface SteerPoint {
  x: number;
  z: number;
}

export interface SteerMemory {
  frame: number;
  progress: number;
  prev: SteerPoint | null;
  /** The time (ms) of the previous frame. */
  prevT: number;
  /** Where she last made 0.15 m of progress on the route, and when (ms). */
  anchor: SteerPoint | null;
  anchorT: number;
  stuck: boolean;
  stuckTimes: number;
  /** Near the end: `wait` until she stands still, then `push` for a moment. */
  pulse: 'wait' | 'push';
  /** When the current push started (ms). */
  pushStart: number;
  pushes: number;
}

export interface SteerResult {
  /** Desired direction, magnitude 0–1. */
  input: SteerPoint;
  memory: SteerMemory;
  status: 'go' | 'arrived' | 'stuck';
  aim: SteerPoint | null;
}

export const STEER_START: SteerMemory = {
  frame: 0,
  progress: 0,
  prev: null,
  prevT: 0,
  anchor: null,
  anchorT: 0,
  stuck: false,
  stuckTimes: 0,
  pulse: 'wait',
  pushStart: 0,
  pushes: 0,
};

export function steer(
  m: SteerMemory,
  p: SteerPoint,
  /** This frame's time (ms). */
  now: number,
  path: readonly SteerPoint[],
  tolerance: number,
  /** Push strength near the end: 1 for keys, less for the analog joystick. */
  push: number,
): SteerResult {
  const NEAR = 2.5;
  /** Standing still: slower than this (m/s). */
  const STILL = 0.05;
  const PUSH_MS = 100;
  const STUCK_MS = 1200;
  const dist = (a: SteerPoint, b: SteerPoint) => Math.hypot(a.x - b.x, a.z - b.z);
  const toward = (a: SteerPoint, k: number) => {
    const d = dist(a, p) || 1;
    return { x: ((a.x - p.x) / d) * k, z: ((a.z - p.z) / d) * k };
  };
  const dt = Math.max(1, now - m.prevT) / 1000;
  const still = m.prev !== null && dist(p, m.prev) / dt < STILL;
  const next: SteerMemory = { ...m, frame: m.frame + 1, prev: p, prevT: now };
  const end = path[path.length - 1]!;
  const toEnd = dist(p, end);
  const stop = (status: SteerResult['status']) => ({
    input: { x: 0, z: 0 },
    memory: next,
    status,
    aim: null,
  });

  if (toEnd < tolerance && m.pulse !== 'push') return stop(still ? 'arrived' : 'go');

  // The closest route point at or after our progress.
  let best = m.progress;
  for (let i = m.progress; i < Math.min(path.length, m.progress + 8); i++)
    if (dist(path[i]!, p) < dist(path[best]!, p)) best = i;
  next.progress = best;
  const lookAhead = (reach: number) => {
    let look = best;
    while (look < path.length - 1 && dist(path[look]!, p) <= reach) look++;
    return look;
  };
  // Near the end: at least the next route point, since the closest may lie behind her.
  const nearAim = () => path[Math.max(lookAhead(0.9), Math.min(best + 1, path.length - 1))]!;

  if (toEnd < NEAR) {
    if (m.pulse === 'push') {
      // Keep pushing for PUSH_MS (at least the one frame already given), then stop and wait.
      if (now - m.pushStart < PUSH_MS && toEnd >= tolerance) {
        const aim = nearAim();
        return { input: toward(aim, push), memory: next, status: 'go', aim };
      }
      next.pulse = 'wait';
      return stop('go');
    }
    if (!still) return stop('go');
    next.pushes = m.pushes + 1;
    if (next.pushes > 60) return stop('stuck');
    next.pulse = 'push';
    next.pushStart = now;
    const aim = nearAim();
    return { input: toward(aim, push), memory: next, status: 'go', aim };
  }

  // On the route. No 0.15 m of progress for a while: follow the planned points closely.
  next.pulse = 'wait';
  if (m.anchor === null || dist(p, m.anchor) > 0.15) {
    next.anchor = p;
    next.anchorT = now;
  } else if (now - m.anchorT > STUCK_MS) {
    next.stuck = true;
    next.stuckTimes = m.stuckTimes + 1;
    next.anchor = p;
    next.anchorT = now;
    if (next.stuckTimes > 6) return stop('stuck');
  }
  const look = lookAhead(next.stuck ? 0.9 : 2.2);
  if (next.stuck && look > best + 1) next.stuck = false;
  const aim = path[look]!;
  return { input: toward(aim, 1), memory: next, status: 'go', aim };
}
