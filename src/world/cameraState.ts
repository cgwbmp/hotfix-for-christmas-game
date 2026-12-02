import { createStore } from 'zustand/vanilla';
import type { CameraKey } from './cameraPath';

/** Play view: top-down follow camera at ~60°. */
export const PITCH = (60 * Math.PI) / 180;
// 28 m, closer than the grey-box 36 m (owner, T-053, 2026-11-19), so the characters read on a phone.
export const DISTANCE = 28;

/**
 * `zoom` scales the camera distance: < 1 is closer (cold open, T-017), 1 is the play view.
 * The rig eases towards it at `zoomRate` (per second).
 */
export const cameraStore = createStore<{
  zoom: number;
  zoomRate: number;
  /** Jumps zoom and position there on the next frame (a cut), instead of easing. */
  snap: boolean;
  /** A keyframed shot (src/world/cameraPath.ts) instead of following Mary; `at` is its start (ms). */
  shot: { path: readonly CameraKey[]; at: number } | null;
}>()(() => ({ zoom: 1, zoomRate: 4, snap: false, shot: null }));

/** Cold-open close-up on Mary beside the sleigh: 11.5 m, as before the play view moved closer. */
export const COLD_OPEN_ZOOM = 0.41;

/**
 * Look-ahead (T-062): in play the camera aims a little ahead of Mary, by her velocity × `seconds`
 * (2 m at full speed, at most `max`), and the lead builds and relaxes at `build` and `settle`
 * (per second), so the camera glides on after she stops and settles back on her. The rig's own
 * easing trails a walking Mary by about 0.8 m, so on screen she ends up about 1.2 m behind the
 * centre. Never during a camera shot, and not with reduced motion.
 */
export const LEAD = { seconds: 0.4, max: 2.2, build: 2.5, settle: 1.5 } as const;

/** Moves `lead` (metres, mutated and returned) towards Mary's velocity's lead over `dt` seconds. */
export function stepLead(
  lead: { x: number; z: number },
  vx: number,
  vz: number,
  dt: number,
): { x: number; z: number } {
  let wx = vx * LEAD.seconds;
  let wz = vz * LEAD.seconds;
  const len = Math.hypot(wx, wz);
  if (len > LEAD.max) {
    wx *= LEAD.max / len;
    wz *= LEAD.max / len;
  }
  const k = 1 - Math.exp(-(len > 0.05 ? LEAD.build : LEAD.settle) * Math.min(dt, 0.1));
  lead.x += (wx - lead.x) * k;
  lead.z += (wz - lead.z) * k;
  return lead;
}
