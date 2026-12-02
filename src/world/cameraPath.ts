import { COLD_OPEN_ZOOM } from './cameraState';
import { CABIN, CAMERA_BOUNDS, START } from './layout';

/**
 * Camera paths as data (T-060, ADR 0016): keys of the camera's ground target and zoom (the play
 * camera's distance factor, src/world/cameraState.ts) at times in milliseconds from the shot's
 * start. The pitch never changes (the glow halos and Nova's blur rely on it). Between keys the
 * camera moves on a smooth cubic that never overshoots a key; characters still pose on the stepped
 * clock. No React or three, so the paths are unit-tested.
 *
 * `kind`: `cut` jumps to the key at its time; `via` only shapes the smooth move (reduced motion
 * skips it); `still` is a key only reduced motion uses. With reduced motion every key it keeps is a
 * cut and the camera holds still in between.
 */
export type CameraKey = readonly [
  at: number,
  x: number,
  z: number,
  zoom: number,
  kind?: 'cut' | 'via' | 'still',
];

export interface CameraShot {
  x: number;
  z: number;
  zoom: number;
  /** Cuts passed so far: the camera rig jumps, rather than eases, when this changes. */
  cut: number;
}

/** Slope of component `c` at key `j`: flat at the ends, beside a cut and where the path turns. */
function slope(keys: readonly CameraKey[], j: number, c: 1 | 2 | 3): number {
  const p = keys[j - 1];
  const k = keys[j]!;
  const n = keys[j + 1];
  if (!p || !n || k[4] === 'cut' || n[4] === 'cut') return 0;
  const l = (k[c] - p[c]) / (k[0] - p[0]);
  const r = (n[c] - k[c]) / (n[0] - k[0]);
  if (l * r <= 0) return 0;
  // Catmull-Rom, limited so the cubic stays between its keys (Fritsch–Carlson).
  const m = (n[c] - p[c]) / (n[0] - p[0]);
  return Math.sign(m) * Math.min(Math.abs(m), 3 * Math.abs(l), 3 * Math.abs(r));
}

/** Where the camera is `ms` into a path; before the first key it holds it, after the last too. */
export function sampleCamera(path: readonly CameraKey[], ms: number, reduced = false): CameraShot {
  const keys = path.filter((k) => k[4] !== (reduced ? 'via' : 'still'));
  let i = 0;
  while (keys[i + 1] && keys[i + 1]![0] <= ms) i++;
  let cut = 0;
  for (let j = 1; j <= i; j++) if (reduced || keys[j]![4] === 'cut') cut++;
  const a = keys[i]!;
  const b = keys[i + 1];
  if (!b || reduced || b[4] === 'cut' || ms <= a[0]) return { x: a[1], z: a[2], zoom: a[3], cut };
  const h = b[0] - a[0];
  const s = (ms - a[0]) / h;
  const v = ([1, 2, 3] as const).map(
    (c) =>
      a[c] * (2 * s ** 3 - 3 * s * s + 1) +
      slope(keys, i, c) * h * (s ** 3 - 2 * s * s + s) +
      b[c] * (3 * s * s - 2 * s ** 3) +
      slope(keys, i + 1, c) * h * (s ** 3 - s * s),
  );
  return { x: v[0]!, z: v[1]!, zoom: v[2]!, cut };
}

/** When a path ends, in milliseconds. */
export const pathMs = (path: readonly CameraKey[]) => path[path.length - 1]![0];

/**
 * While the chat is open (it covers the right of the screen) the camera aims this far right of
 * Santa's window (1.8 m right of Mary, closer in), so they stand left of it.
 */
const ASIDE = 2.4;

/**
 * Cold open, from the phone's first buzz (src/app/coldOpen.ts): Mary reacts and the camera eases in
 * beside her; with Santa's line (1.4 s later) it swings across the clearing, rising on the way, to
 * his window, and holds on him knocking while Pip and Snowall write.
 */
export const COLD_OPEN_LOOK: readonly CameraKey[] = [
  [0, START.x, START.z, COLD_OPEN_ZOOM],
  // Pushed in on her start (8.4 m), so the reaction reads.
  [600, START.x + 1.8, START.z, 0.3],
  [1600, START.x + 1.8, START.z, 0.3],
  [2900, (START.x + CABIN.santa.x) / 2, -8, 0.72, 'via'],
  [4200, CABIN.santa.x + ASIDE, CABIN.santa.z + 1, 0.34],
];

/** Where the play camera aims with Mary at her start: clamped like CameraRig's follow. */
const k = Math.max(1, Math.hypot(START.x / CAMERA_BOUNDS.rx, START.z / CAMERA_BOUNDS.rz));
export const PLAY_START = { x: START.x / k, z: START.z / k };

/** Mary reacts to the buzz once her model shows, or this long after it (src/world/Mary.tsx). */
export const REACT_WAIT_MS = 3000;
/** The camera holds on Santa knocking at least this long before it swings back (coldOpen.ts). */
export const SANTA_HOLD_MS = 1500;

/**
 * Before the buzz: held close on Mary herself. (Following her, the play camera would clamp its aim
 * inside CAMERA_BOUNDS, 5 m off her at her start.)
 */
export const COLD_OPEN_CLOSE: readonly CameraKey[] = [COLD_OPEN_LOOK[0]!];

/** When the chat closes: back across to Mary, pulling out to the play view (zoom 1). */
export const COLD_OPEN_RETURN: readonly CameraKey[] = [
  [0, CABIN.santa.x + ASIDE, CABIN.santa.z + 1, 0.34],
  [1300, (START.x + CABIN.santa.x) / 2, -6, 0.85, 'via'],
  [2600, PLAY_START.x, PLAY_START.z, 1],
];
