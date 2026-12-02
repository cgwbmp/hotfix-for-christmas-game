import type { Vec2 } from './geometry';
import { angleDelta, turnTowards } from './movement';

/**
 * Snowall's pole camera follows Mary (owner, 2026-11-29). Its yaw steps on the 12 FPS clock, like
 * the other props (src/world/animClock.ts), at a limited turn rate, so a teleport or a run past
 * the pole swings it round over a few held poses instead of snapping. Yaw 0 points the lens at +z,
 * the same convention as Mary's `facing`.
 */
export const WATCH_CAMERA = {
  /** Turn rate, radians per second: 120°/s, 10° per step at 12 FPS. */
  rate: (120 * Math.PI) / 180,
  /** Longest gap one step makes up for (a background tab, a long frame), in seconds. */
  maxStep: 0.25,
  /** Reduced motion: no sweeping turn; it snaps to Mary once she is this far off its aim. */
  reducedSnap: (20 * Math.PI) / 180,
  /** Closer than this (metres, on the ground) and it holds: her bearing is noise under the pole. */
  near: 0.3,
} as const;

/** The yaw that points +z from `from` at `to`, or null when `to` is too close to aim at. */
export function facingToward(from: Vec2, to: Vec2): number | null {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  if (Math.hypot(dx, dz) < WATCH_CAMERA.near) return null;
  return Math.atan2(dx, dz);
}

/** Wraps an angle into −π..π. */
export function wrapAngle(a: number): number {
  return angleDelta(0, a);
}

/**
 * One step of the camera's yaw towards `target`, `dt` seconds after the last step: the short way
 * round, at most `rate × dt` (dt capped at `maxStep`). With reduced motion it holds until she is
 * `reducedSnap` off its aim, then snaps onto her.
 */
export function stepWatchYaw(yaw: number, target: number, dt: number, reduced: boolean): number {
  if (reduced) return Math.abs(angleDelta(yaw, target)) > WATCH_CAMERA.reducedSnap ? target : yaw;
  const t = Math.min(Math.max(dt, 0), WATCH_CAMERA.maxStep);
  return wrapAngle(turnTowards(yaw, target, WATCH_CAMERA.rate * t));
}
