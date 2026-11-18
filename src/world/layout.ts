import { STATIONS, type StationId } from '../game/stations';
import type { Box, Ellipse, Vec2 } from './geometry';

/** World layout data (T-010), following references/world.jpeg. Units: metres; doors face +z. */

/** Mary's walking speed (T-011). Every hangar pair must be < 10 s apart along walkable ground. */
export const PLAYER_SPEED = 5;
export const PLAYER_RADIUS = 0.45;

/** The tree ring is the boundary: Mary walks inside this ellipse. */
export const CLEARING: Ellipse = { rx: 26, rz: 19 };

export const HANGAR = { halfWidth: 2.5, halfLength: 3, height: 3.2 } as const;
/** Radius of the door trigger zone in front of each door. */
export const DOOR_TRIGGER_RADIUS = 2.2;

export interface HangarLayout {
  id: StationId;
  centre: Vec2;
  /** Point on the ground just outside the door, centre of the trigger zone. */
  door: Vec2;
  reindeer: Vec2;
  collider: Box;
}

export const HANGARS: readonly HangarLayout[] = STATIONS.map((s) => ({
  id: s.id,
  centre: s.position,
  door: { x: s.position.x, z: s.position.z + HANGAR.halfLength + 1.4 },
  // Flush against the hangar: a gap narrower than Mary would be a pocket she wedges into.
  reindeer: { x: s.position.x + HANGAR.halfWidth + 0.4, z: s.position.z + HANGAR.halfLength - 0.3 },
  collider: { x: s.position.x, z: s.position.z, hw: HANGAR.halfWidth, hd: HANGAR.halfLength },
}));

export const CABIN = {
  centre: { x: 19, z: -12 },
  halfWidth: 3.4,
  halfDepth: 2.6,
  height: 3,
  /** Finale target: the trigger point outside the cabin door. */
  door: { x: 19, z: -12 + 2.6 + 1.4 },
  santa: { x: 17.2, z: -12 + 2.6 + 0.05 },
} as const;

export const SLEIGH = {
  centre: { x: -19, z: -11 },
  halfWidth: 1.6,
  halfDepth: 1.1,
  rot: 0.5,
} as const;

/** Mary's start beside the sleigh (cold open and returning players). */
export const START: Vec2 & { facing: number } = { x: -16, z: -8.5, facing: 0.6 };

export const PIP = { from: { x: 15.2, z: -7.2 }, to: { x: 17.4, z: -7.6 } } as const;

/** Snowall's free-standing screens on poles. Screens above hangar doors are placed per hangar. */
export const SNOWALL_POLES: readonly Vec2[] = [
  { x: -4, z: -4.5 },
  { x: 6, z: 5.5 },
  { x: -10, z: 7 },
  { x: 14, z: -3 },
];

/** Cream paths as polylines (visual only; the whole clearing is walkable). */
export const PATHS: readonly (readonly Vec2[])[] = [
  // Spine: sleigh → middle → Santa's office.
  [
    { x: -17, z: -8 },
    { x: -9, z: -3 },
    { x: -3, z: 4.6 },
    { x: 3, z: 4.6 },
    { x: 9, z: 3.2 },
    { x: 14, z: -3 },
    { x: 19, z: -8 },
  ],
  [
    { x: -8, z: -3.6 },
    { x: -9, z: -3 },
  ],
  [
    { x: 0, z: -5.6 },
    { x: -4, z: -4.5 },
    { x: -9, z: -3 },
  ],
  [
    { x: 8, z: -3.6 },
    { x: 9, z: 3.2 },
  ],
  [
    { x: -13, z: 4.4 },
    { x: -8, z: 5.2 },
    { x: -3, z: 4.6 },
  ],
  [
    { x: 0, z: 4.4 },
    { x: 0, z: 4.6 },
  ],
  [
    { x: -14, z: 14.4 },
    { x: -9, z: 8 },
    { x: -3, z: 4.6 },
  ],
  [
    { x: -5, z: 15.4 },
    { x: -4, z: 8 },
    { x: -3, z: 4.6 },
  ],
  [
    { x: 4, z: 15.4 },
    { x: 3, z: 8 },
    { x: 3, z: 4.6 },
  ],
  [
    { x: 13, z: 13.4 },
    { x: 11, z: 8 },
    { x: 9, z: 3.2 },
  ],
];
export const PATH_WIDTH = 2.2;

const PIP_COLLIDER: Box = { x: 16.3, z: -7.4, hw: 1.4, hd: 0.4 };

/** Every solid thing Mary collides with. */
export const COLLIDERS: readonly Box[] = [
  ...HANGARS.map((h) => h.collider),
  ...HANGARS.map((h) => ({ x: h.reindeer.x, z: h.reindeer.z, hw: 0.35, hd: 0.7 })),
  { x: CABIN.centre.x, z: CABIN.centre.z, hw: CABIN.halfWidth, hd: CABIN.halfDepth },
  {
    x: SLEIGH.centre.x,
    z: SLEIGH.centre.z,
    hw: SLEIGH.halfWidth,
    hd: SLEIGH.halfDepth,
    rot: SLEIGH.rot,
  },
  ...SNOWALL_POLES.map((p) => ({ x: p.x, z: p.z, hw: 0.2, hd: 0.2 })),
  PIP_COLLIDER,
];

/** Deterministic tree ring: rows of trees outside the clearing ellipse. */
export interface TreeInstance {
  x: number;
  z: number;
  scale: number;
}

function hash(n: number): number {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
}

export function treeRing(): TreeInstance[] {
  const trees: TreeInstance[] = [];
  const rows = [1.06, 1.18, 1.31, 1.45, 1.6, 1.76];
  let i = 0;
  for (const [row, k] of rows.entries()) {
    const circumference = Math.PI * (CLEARING.rx + CLEARING.rz) * k;
    const count = Math.floor(circumference / 3.2);
    for (let j = 0; j < count; j++) {
      const a = ((j + (row % 2) * 0.5) / count) * Math.PI * 2 + (hash(i) - 0.5) * 0.06;
      const jitter = 1 + (hash(i + 0.5) - 0.5) * 0.06;
      trees.push({
        x: Math.cos(a) * CLEARING.rx * k * jitter,
        z: Math.sin(a) * CLEARING.rz * k * jitter,
        scale: 0.85 + hash(i + 0.25) * 0.4,
      });
      i++;
    }
  }
  return trees;
}

/** How far the camera target may go, so the view never shows past the outer trees. */
export const CAMERA_BOUNDS: Ellipse = { rx: 15, rz: 10 };
