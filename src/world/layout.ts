import { STATIONS, type StationId } from '../game/stations';
import type { Box, Ellipse, Vec2 } from './geometry';

/**
 * World layout data (T-010), following references/world.jpeg. Units: metres. Each hangar is turned
 * by its `rot` (ADR 0020); in its own metres its door faces +z.
 */

/** Mary's walking speed (T-011). Every hangar pair must be < 10 s apart along walkable ground. */
export const PLAYER_SPEED = 5;
export const PLAYER_RADIUS = 0.45;

/** The tree ring is the boundary: Mary walks inside this ellipse. */
export const CLEARING: Ellipse = { rx: 26, rz: 19 };

export const HANGAR = { halfWidth: 2.5, halfLength: 3, height: 3.2 } as const;
/** Radius of the door trigger zone in front of each door. */
export const DOOR_TRIGGER_RADIUS = 2.2;

/** In a hangar's own metres: the trigger point just outside its door. */
export const HANGAR_DOOR: Vec2 = { x: 0, z: HANGAR.halfLength + 1.4 };
/**
 * In a hangar's own metres: its reindeer, right of the door, flush against the hangar (a gap
 * narrower than Mary would be a pocket she wedges into).
 */
export const HANGAR_REINDEER: Vec2 = {
  x: HANGAR.halfWidth + 0.55,
  z: HANGAR.halfLength - 0.3,
};

/** Each reindeer's turn from its hangar's, slightly towards the path: it stands guard by the door. */
export const REINDEER_FACING = -0.5;

export interface HangarLayout {
  id: StationId;
  centre: Vec2;
  /** Turn about +y (radians, as three.js): the door faces (sin rot, cos rot). */
  rot: number;
  /** Point on the ground just outside the door, centre of the trigger zone. */
  door: Vec2;
  reindeer: Vec2;
  collider: Box;
}

/** A point in a hangar's own metres (door at +z) to world metres. */
export function hangarToWorld(h: { centre: Vec2; rot: number }, p: Vec2): Vec2 {
  const c = Math.cos(h.rot);
  const s = Math.sin(h.rot);
  return { x: h.centre.x + p.x * c + p.z * s, z: h.centre.z - p.x * s + p.z * c };
}

/** World metres to a hangar's own metres (the inverse of hangarToWorld). */
export function worldToHangar(h: { centre: Vec2; rot: number }, p: Vec2): Vec2 {
  const c = Math.cos(h.rot);
  const s = Math.sin(h.rot);
  const dx = p.x - h.centre.x;
  const dz = p.z - h.centre.z;
  return { x: dx * c - dz * s, z: dx * s + dz * c };
}

export const HANGARS: readonly HangarLayout[] = STATIONS.map((s) => {
  const at = { centre: s.position, rot: s.rot };
  return {
    id: s.id,
    centre: s.position,
    rot: s.rot,
    door: hangarToWorld(at, HANGAR_DOOR),
    reindeer: hangarToWorld(at, HANGAR_REINDEER),
    collider: {
      x: s.position.x,
      z: s.position.z,
      hw: HANGAR.halfWidth,
      hd: HANGAR.halfLength,
      rot: s.rot,
    },
  };
});

export const CABIN = {
  centre: { x: 19, z: -12 },
  halfWidth: 3.4,
  halfDepth: 2.6,
  height: 3,
  /** Finale target: the trigger point outside the cabin door. */
  door: { x: 19, z: -12 + 2.6 + 1.4 },
  /**
   * Santa locked in (T-057): inside, at the left window (x 16.88..17.74), standing forward in the
   * log wall's reveal (its back at z −10.33, the window's face at −9.72) so his hat, face, beard and
   * raised arm show through the opening from the play camera; below the sill he is cut away
   * (src/world/Santa.tsx). His face is in the right-hand pane, clear of the glazing bar. Not a
   * collider (he is inside the cabin's). The finale cutscene starts him at `door`, as before.
   */
  santa: { x: 17.5, z: -12 + 1.95 },
} as const;

export const SLEIGH = {
  centre: { x: -19, z: -11 },
  halfWidth: 1.6,
  halfDepth: 1.1,
  // Front (the model's −x) points at the first harness row and along the take-off (owner, T-055,
  // 2026-11-19). Turned 180° (owner, 2026-12-01, ADR 0022): it was −π/4, facing into the tree ring;
  // now it faces into the clearing, so the team stands on open ground. Its collider is unchanged.
  rot: (3 * Math.PI) / 4,
} as const;

/**
 * Mary's start beside the sleigh (cold open and returning players), on its camera side. Moved from
 * (−16, −8.5) when the sleigh turned (ADR 0022): that was in the harness rows, and a takeoff
 * resumed after a reload starts with her here.
 */
export const START: Vec2 & { facing: number } = { x: -20, z: -8, facing: 0.6 };

export const PIP = { from: { x: 15.2, z: -7.2 }, to: { x: 17.4, z: -7.6 } } as const;

/** Snowall's free-standing screens on poles. Screens above hangar doors are placed per hangar. */
export const SNOWALL_POLES: readonly Vec2[] = [
  // Only the pole to the right of Comet (the route hangar) stays (owner, 2026-11-29). ADR 0020 had
  // four: also (−2.2, −7.6), (−6.8, 7) and (14.6, −1.5); T-055's stood at (−3, −4.5), (6, 5.5),
  // (−10, 7) and (14, −3).
  { x: 8.2, z: 3.6 },
];

/**
 * Cream paths as polylines, after references/world.jpeg: a ring round the route hangar's snow
 * island, a spine down the west side, a lane along the south edge and one up to Santa's office,
 * passing in front of the doors. The snow between them stands higher (groundHeight, ADR 0020);
 * the whole clearing stays walkable.
 */
export const PATHS: readonly (readonly Vec2[])[] = [
  // From the sleigh into the clearing.
  [
    { x: -16.4, z: -8 },
    { x: -13, z: -5.2 },
    { x: -9.2, z: -1.8 },
  ],
  // The ring round the route hangar: north, east and south sides.
  [
    { x: -9.2, z: -1.8 },
    { x: -5.5, z: -5.2 },
    { x: 1.5, z: -6.3 },
    { x: 5, z: -4.8 },
    { x: 7.4, z: -2.4 },
    { x: 6, z: 1.5 },
    { x: 5, z: 5.4 },
    { x: -5, z: 5.4 },
    { x: -9.5, z: 4.5 },
  ],
  // The west spine, from the sleigh's path down past the filter and engine doors.
  [
    { x: -9.2, z: -1.8 },
    { x: -9.5, z: 4.5 },
    { x: -9.7, z: 9.8 },
    { x: -10.9, z: 16 },
  ],
  // Along the south edge, past the weather and comms doors.
  [
    { x: -10.9, z: 16 },
    { x: -6.5, z: 17.2 },
    { x: 0, z: 17.5 },
    { x: 6.5, z: 17.2 },
    { x: 11.4, z: 14.9 },
  ],
  // East: from the ring down between comms and navigation.
  [
    { x: 5, z: 5.4 },
    { x: 10, z: 6.2 },
    { x: 10.7, z: 10.5 },
    { x: 11.4, z: 14.9 },
  ],
  // To the navigation door.
  [
    { x: 11.2, z: 12.6 },
    { x: 13.3, z: 12.95 },
  ],
  // Up to Santa's office, past the stealth door.
  [
    { x: 7.4, z: -2.4 },
    { x: 10, z: 0 },
    { x: 14.5, z: -4 },
    { x: 18.6, z: -7.4 },
  ],
];
export const PATH_WIDTH = 2.2;

const PIP_COLLIDER: Box = { x: 16.3, z: -7.4, hw: 1.4, hd: 0.4 };

/** Half-size of each reindeer's collider: the 2.0 m model is about 1 m wide and 2 m long (T-054). */
export const REINDEER_HALF = { hw: 0.5, hd: 1 };

/**
 * System props that stand on the ground beside their hangar (T-056): where each stands, in its
 * hangar's own metres (turned with it), and the half-size of its collider. Both stand against the hangar's left
 * wall near the door (the reindeer has the right), flush with the hangar's collider so they leave
 * no pocket, and outside the door's trigger zone.
 */
export const GROUND_PROPS: Partial<Record<StationId, Box>> = {
  // The globe's round base, 0.84 m across.
  route: { x: -2.95, z: 2.2, hw: 0.45, hd: 0.45 },
  // The control box, 0.76 × 1.2 m, against the wall's foot (x −2.36).
  filter: { x: -2.76, z: 1.5, hw: 0.38, hd: 0.6 },
};

/** Every solid set piece: all of COLLIDERS but the reindeer (they trot away in the takeoff). */
export const SET_COLLIDERS: readonly Box[] = [
  ...HANGARS.map((h) => h.collider),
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
  ...HANGARS.flatMap((h) => {
    const p = GROUND_PROPS[h.id];
    return p ? [{ ...p, ...hangarToWorld(h, p), rot: h.rot }] : [];
  }),
];

/** Every solid thing Mary collides with. */
export const COLLIDERS: readonly Box[] = [
  ...SET_COLLIDERS,
  ...HANGARS.map((h) => ({ x: h.reindeer.x, z: h.reindeer.z, ...REINDEER_HALF, rot: h.rot })),
];

/** Deterministic tree ring: rows of trees outside the clearing ellipse. */
export interface TreeInstance {
  x: number;
  z: number;
  scale: number;
  /** The tree's place in the full ring; its tint, shape and turn come from it (forestDressing.ts). */
  seed: number;
}

/**
 * Set pieces as the trees see them: each model's whole footprint round its centre, in its own
 * turned frame. Santa's office (`world/cabin.glb`, ±3.8 × ±3.05 m, roof overhang included; owner,
 * 2026-11-29) and the sleigh (`world/sleigh.glb`, ±1.6 × ±0.826 m, turned by SLEIGH.rot; owner,
 * 2026-12-01). Ring trees whose crowns would reach into them are left out.
 */
export const TREE_FREE_FOOTPRINTS = [
  { x: CABIN.centre.x, z: CABIN.centre.z, hw: 3.8, hd: 3.05, rot: 0 },
  { x: SLEIGH.centre.x, z: SLEIGH.centre.z, hw: 1.6, hd: 0.826, rot: SLEIGH.rot },
] as const;
/**
 * The widest a pine crown can be: the pine is 0.616 of its height across (`trees/pine.glb`), 5 m
 * tall (PINE_HEIGHT), the largest tree scale 1.25 and the widest variant 1.12 (forestDressing.ts).
 */
export const MAX_CROWN = 0.308 * 5 * 1.12;

/** Distance from (x, z) to a footprint's rectangle (0 inside it). */
export function footprintDistance(
  x: number,
  z: number,
  f: { x: number; z: number; hw: number; hd: number; rot: number },
): number {
  const dx = x - f.x;
  const dz = z - f.z;
  // Into the footprint's own frame (three.js turns a point by rot about +y).
  const lx = dx * Math.cos(f.rot) - dz * Math.sin(f.rot);
  const lz = dx * Math.sin(f.rot) + dz * Math.cos(f.rot);
  return Math.hypot(Math.max(0, Math.abs(lx) - f.hw), Math.max(0, Math.abs(lz) - f.hd));
}

/** Whether a ring tree's crown would reach into the cabin or the sleigh. */
function overlapsSetPiece(x: number, z: number, scale: number): boolean {
  return TREE_FREE_FOOTPRINTS.some((f) => footprintDistance(x, z, f) < MAX_CROWN * scale);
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
      const x = Math.cos(a) * CLEARING.rx * k * jitter;
      const z = Math.sin(a) * CLEARING.rz * k * jitter;
      const scale = 0.85 + hash(i + 0.25) * 0.4;
      if (!overlapsSetPiece(x, z, scale)) trees.push({ x, z, scale, seed: i });
      i++;
    }
  }
  return trees;
}

/** How far the camera target may go, so the view never shows past the outer trees. */
export const CAMERA_BOUNDS: Ellipse = { rx: 15, rz: 10 };
