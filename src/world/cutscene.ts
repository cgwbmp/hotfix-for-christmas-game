import { createStore } from 'zustand/vanilla';
import type { CameraKey } from './cameraPath';
import { DISTANCE, PITCH } from './cameraState';
import { overlapsAny, resolveCircleBox, type Box, type Vec2 } from './geometry';
import {
  CABIN,
  CLEARING,
  HANGAR,
  HANGAR_REINDEER,
  hangarToWorld,
  HANGARS,
  MAX_CROWN,
  REINDEER_FACING,
  REINDEER_HALF,
  SET_COLLIDERS,
  SLEIGH,
  treeRing,
} from './layout';
import { SUN_POSITION } from './forestDressing';
import { buildGrid, shortestFrom, type WalkGrid } from './pathfind';
import { groundHeight, SNOW_HEIGHT } from './terrain';

/** Takeoff cutscene (T-030): 15 s, on the wall clock. */
export const CUTSCENE_MS = 15_000;
/** The cut from the cabin to the sleigh, in seconds: a whole frame of the stepped clock (42). */
export const CUT_S = 3.5;
/** Santa has walked to the sleigh by WALK_END_S and boards at BOARD_S; the team lifts off at LIFT_S. */
const WALK_END_S = 7;
const BOARD_S = 8;
export const LIFT_S = 9;

export const cutsceneStore = createStore<{ startedAt: number | null }>()(() => ({
  startedAt: null,
}));

export interface Pose {
  x: number;
  y: number;
  z: number;
  rotY: number;
}

const ease = (t: number) => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

/** The sleigh's front (the model's −x, ADR 0011) and its +z, both turned by SLEIGH.rot. */
const AHEAD: Vec2 = { x: -Math.cos(SLEIGH.rot), z: Math.sin(SLEIGH.rot) };
const ACROSS: Vec2 = { x: Math.sin(SLEIGH.rot), z: Math.cos(SLEIGH.rot) };

/**
 * Metres between harness rows: a reindeer's 2.0 m body plus 0.3 m, so no nose touches the tail
 * ahead (owner, 2026-12-01; the rows were 1.3 m apart and the bodies overlapped by 0.7 m).
 */
export const HARNESS_ROW = 2.3;

/** Harness slot `i` as metres ahead of the sleigh's centre and metres across (to its +z). */
function harness(i: number): { ahead: number; side: number } {
  // The lead (navigation, the last hangar) goes in front, alone, one row ahead of the pairs.
  const lead = i === HANGARS.length - 1;
  return {
    ahead: 3 + (lead ? 4 : Math.floor(i / 2)) * HARNESS_ROW,
    side: lead ? 0 : i % 2 === 0 ? -0.7 : 0.7,
  };
}

/**
 * Harness slots: two rows of reindeer in front of the sleigh, along its heading (owner, T-055,
 * 2026-11-19), so the team and the sleigh form one line along the take-off.
 */
export function harnessSlot(i: number): { x: number; z: number } {
  const { ahead, side } = harness(i);
  return {
    x: SLEIGH.centre.x + AHEAD.x * ahead + ACROSS.x * side,
    z: SLEIGH.centre.z + AHEAD.z * ahead + ACROSS.z * side,
  };
}

/**
 * A trotting reindeer keeps this far (m) from every set piece: half its length (REINDEER_HALF),
 * so its body clears them whichever way it faces.
 */
export const REINDEER_RADIUS = REINDEER_HALF.hd;
/** Two reindeer keep their centres this far apart: a body's width (harness rows 2.3 m, pairs 1.4 m). */
export const REINDEER_GAP = 2 * REINDEER_HALF.hw;
/** Santa, walking, keeps this far (m) from every set piece and reindeer spot. */
export const SANTA_RADIUS = 0.5;
/** Santa and a reindeer keep their centres this far apart while he walks. */
export const SANTA_GAP = SANTA_RADIUS + REINDEER_RADIUS;

/** A walk: a polyline, with the metres from its start to each point. */
interface Route {
  points: readonly Vec2[];
  at: readonly number[];
}

function toRoute(points: readonly Vec2[]): Route {
  const at = [0];
  for (let k = 1; k < points.length; k++)
    at.push(
      at[k - 1]! + Math.hypot(points[k]!.x - points[k - 1]!.x, points[k]!.z - points[k - 1]!.z),
    );
  return { points, at };
}

const routeLength = (r: Route) => r.at.at(-1)!;

/** The point `d` metres along a route (clamped to its ends). */
function pointAt({ points, at }: Route, d: number): Vec2 {
  let k = 1;
  while (k < points.length - 1 && at[k]! < d) k++;
  const a = points[k - 1]!;
  const b = points[k]!;
  const f = Math.min(1, Math.max(0, (d - at[k - 1]!) / (at[k]! - at[k - 1]! || 1)));
  return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f };
}

/** Metres a walker looks back and ahead along its route to face the way it goes. */
const LOOK = 0.35;

/**
 * Which way a walker `d` metres along a route faces: along the chord from LOOK back to LOOK on, so
 * it turns round corners rather than snapping.
 */
function headingAt(r: Route, d: number): number {
  const len = routeLength(r);
  const a = pointAt(r, Math.min(Math.max(0, d - LOOK), len - 2 * LOOK));
  const b = pointAt(r, Math.max(Math.min(len, d + LOOK), 2 * LOOK));
  return Math.atan2(b.x - a.x, b.z - a.z);
}

/** Whether the straight walk from `a` to `b` stays clear: checked every 25 cm, then every 5 cm. */
function segmentClear(a: Vec2, b: Vec2, clear: (p: Vec2) => boolean): boolean {
  for (const step of [0.25, 0.05]) {
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / step));
    for (let k = 0; k <= n; k++)
      if (!clear({ x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n })) return false;
  }
  return true;
}

const CELL = 0.5;
/** Walks are planned this much (m) wider than the clearances and gaps they keep. */
const MARGIN = 0.05;

/**
 * A walk to `to` from the best of `froms` (where the walker stands, or the first steps it takes;
 * it may start flush with its own set piece), on the walk grid where `clear` holds: on to the
 * nearest clear cell, then the grid's shortest path, pulled taut (string-pulling: from each point,
 * straight on to the furthest point the way stays clear), so it walks straight legs that keep
 * clear of everything. `base` already leaves out what `clear` does, except within `reach` of each
 * of `near`. The best start is the one with the shortest walk.
 */
function plan(
  base: WalkGrid,
  froms: readonly Vec2[],
  to: Vec2,
  clear: (p: Vec2) => boolean,
  near: readonly (Vec2 & { reach: number })[] = [],
): Route {
  const free = Uint8Array.from(base.free);
  for (const c of near) {
    const [i0, i1, j0, j1] = [c.x - c.reach, c.x + c.reach, c.z - c.reach, c.z + c.reach].map(
      (v, k) => Math.round((v + (k < 2 ? base.bounds.rx : base.bounds.rz)) / base.cell),
    );
    for (let j = Math.max(0, j0!); j <= Math.min(base.nz - 1, j1!); j++)
      for (let i = Math.max(0, i0!); i <= Math.min(base.nx - 1, i1!); i++) {
        const n = j * base.nx + i;
        if (free[n] && !clear(cellPoint(base, n))) free[n] = 0;
      }
  }
  const grid = { ...base, free };
  // One search back from `to` gives the walk from every start.
  const { dist, prev } = shortestFrom(grid, to);
  let best = { cost: Infinity, from: to, cell: -1 };
  for (const from of froms) {
    // Its first clear cell: where it stands, or the nearest.
    let cell = cellIndex(grid, from);
    let leg = 0;
    if (!clear(from) || !free[cell]) {
      leg = Infinity;
      free.forEach((f, n) => {
        const p = cellPoint(grid, n);
        const d = Math.hypot(p.x - from.x, p.z - from.z);
        if (f && d < leg) [cell, leg] = [n, d];
      });
    }
    if (leg + dist[cell]! < best.cost) best = { cost: leg + dist[cell]!, from, cell };
  }
  const cells: Vec2[] = [];
  for (let n = best.cell; n !== -1; n = prev[n]!) cells.push(cellPoint(grid, n));
  cells.push(to);
  const points: Vec2[] = [best.from];
  let at = 0;
  while (at < cells.length - 1) {
    // The furthest point straight on that stays clear (the next cell always does).
    let next = cells.length - 1;
    while (next > at + 1 && !segmentClear(cells[at]!, cells[next]!, clear)) next--;
    points.push(cells[next]!);
    at = next;
  }
  return toRoute(points);
}

const cellIndex = (g: WalkGrid, p: Vec2) =>
  Math.round((p.z + g.bounds.rz) / g.cell) * g.nx + Math.round((p.x + g.bounds.rx) / g.cell);

function cellPoint(g: WalkGrid, n: number): Vec2 {
  return { x: (n % g.nx) * g.cell - g.bounds.rx, z: Math.floor(n / g.nx) * g.cell - g.bounds.rz };
}

/** Each reindeer's spot by its hangar, as the collider Mary bumps into (layout.ts COLLIDERS). */
const SPOTS: readonly Box[] = HANGARS.map((h) => ({ ...h.reindeer, ...REINDEER_HALF, rot: h.rot }));

/** Santa's way out of his door: along the cabin's front, clear of Pip, short of the stealth cloth. */
const SANTA_OUT: readonly [Vec2, Vec2] = [
  { x: CABIN.door.x, z: CABIN.centre.z + CABIN.halfDepth + SANTA_RADIUS + 0.1 },
  { x: 15.6, z: -8.7 },
];
/**
 * After the cut he comes along the north edge of the clearing, behind the stabilizers hangar (the
 * team trots in from the south and east), to board from the sleigh's far side.
 */
const SANTA_IN: readonly [Vec2, Vec2] = [
  { x: -12.5, z: -12.5 },
  {
    x: SLEIGH.centre.x + ACROSS.x * (SLEIGH.halfDepth + SANTA_RADIUS + 0.2),
    z: SLEIGH.centre.z + ACROSS.z * (SLEIGH.halfDepth + SANTA_RADIUS + 0.2),
  },
];

/** How long each reindeer trots (s); it sets off 0.35 s after the one before, from 1 s. */
const TROT_S = 4;
/** Then it turns round in its slot for this long (s). */
const TURN_S = 0.5;
/**
 * A reindeer may set off later, so it never trots through another or Santa, as long as it is
 * turned round in its slot by then (s), before the lift-off.
 */
const IN_PLACE_S = 8.8;

interface Walks {
  santa: readonly [Route, Route];
  reindeer: readonly Route[];
  /** When each reindeer sets off (s). */
  setOff: readonly number[];
}

/**
 * Everyone's walk to the sleigh, planned once, on first use (ADR 0022): Santa's two legs, then
 * each reindeer's trot from its spot to its harness slot, on the walk grid round the hangars, the
 * cabin, the ground props, the pole, Pip, the sleigh and the other reindeer's spots, inside the
 * clearing (so off the drifts and the trees), and round the slots of the reindeer already in.
 * A reindeer that would still trot through another, or through Santa, waits a moment longer.
 */
let walks: Walks | null = null;
function planWalks(): Walks {
  if (walks) return walks;
  const santaR = SANTA_RADIUS + MARGIN;
  const solid = [...SET_COLLIDERS, ...SPOTS];
  const santaGrid = buildGrid(santaR, solid, CLEARING, CELL);
  const santaClear = (p: Vec2) => !overlapsAny(p, santaR, solid, CLEARING);
  const santa = [
    plan(santaGrid, [SANTA_OUT[0]], SANTA_OUT[1], santaClear),
    plan(santaGrid, [SANTA_IN[0]], SANTA_IN[1], santaClear),
  ] as const;
  const r = REINDEER_RADIUS + MARGIN;
  const grid = buildGrid(r, SET_COLLIDERS, CLEARING, CELL);
  const reindeer: Route[] = [];
  const setOff: number[] = [];
  HANGARS.forEach((h, i) => {
    const others = SPOTS.filter((_, k) => k !== i);
    const inPlace = reindeer.map((_, k) => harnessSlot(k));
    const near = [
      ...others.map((b) => ({ x: b.x, z: b.z, reach: Math.hypot(b.hw, b.hd) + r + CELL })),
      ...inPlace.map((q) => ({ ...q, reach: REINDEER_GAP + MARGIN + CELL })),
    ];
    const clear = (p: Vec2) => {
      if (overlapsAny(p, r, SET_COLLIDERS, CLEARING)) return false;
      if (others.some((b) => resolveCircleBox(p, r, b))) return false;
      return inPlace.every((q) => Math.hypot(p.x - q.x, p.z - q.z) >= REINDEER_GAP + MARGIN);
    };
    // It steps out from its hangar's wall, or forward along it past the front corner, whichever
    // makes the shorter walk, then sets off.
    const exits = [
      { x: HANGAR.halfWidth + r + 0.05, z: HANGAR_REINDEER.z },
      { x: HANGAR_REINDEER.x, z: HANGAR.halfLength + r + 0.3 },
    ].map((p) => hangarToWorld(h, p));
    const route = plan(grid, exits, harnessSlot(i), clear, near);
    reindeer.push(toRoute([h.reindeer, ...route.points]));
    const planned = { santa, reindeer, setOff };
    for (let wait = 0; 1 + i * 0.35 + wait + TROT_S + TURN_S <= IN_PLACE_S; wait += 0.05) {
      setOff[i] = 1 + i * 0.35 + wait;
      if (!crowds(planned, i)) break;
    }
  });
  walks = { santa, reindeer, setOff };
  return walks;
}

/**
 * Whether reindeer `i` comes closer than its gap (and a margin) to Santa or an earlier reindeer
 * while it trots, checked every 1/120 s.
 */
function crowds(w: Walks, i: number): boolean {
  for (let t = w.setOff[i]!; t <= w.setOff[i]! + TROT_S; t += 1 / 120) {
    const p = groundAt(w, i, t);
    const s = santaOnFoot(w, t);
    if (s && Math.hypot(p.x - s.x, p.z - s.z) < SANTA_GAP + MARGIN) return true;
    for (let k = 0; k < i; k++) {
      const q = groundAt(w, k, t);
      if (Math.hypot(p.x - q.x, p.z - q.z) < REINDEER_GAP + MARGIN) return true;
    }
  }
  return false;
}

/** Where reindeer `i` is on the ground at `t` s. */
const groundAt = (w: Walks, i: number, t: number) =>
  pointAt(w.reindeer[i]!, walkOf(w, i, t) * routeLength(w.reindeer[i]!));

/** How far reindeer `i` is along its trot (0–1) at `t` s. */
const walkOf = (w: Walks, i: number, t: number) => ease((t - w.setOff[i]!) / TROT_S);

/** Where reindeer `i` is on the ground at `t` s, and which way it faces. */
function walkerAt(w: Walks, i: number, t: number): Vec2 & { heading: number; walk: number } {
  const route = w.reindeer[i]!;
  const walk = walkOf(w, i, t);
  const d = walk * routeLength(route);
  const heading = headingAt(route, d);
  // In its slot it turns round on the spot, the short way, to face along the harness.
  const harnessed = SLEIGH.rot - Math.PI / 2;
  const turn = Math.atan2(Math.sin(harnessed - heading), Math.cos(harnessed - heading));
  const turned = ease((t - w.setOff[i]! - TROT_S) / TURN_S);
  return { ...pointAt(route, d), heading: heading + turn * turned, walk };
}

/** Where Santa walks at `t` s, or null once he has boarded. */
function santaOnFoot(w: Walks, t: number): (Vec2 & { heading: number }) | null {
  if (t >= BOARD_S) return null;
  const [leg, t0, t1] =
    t < CUT_S ? ([w.santa[0], 0, CUT_S] as const) : ([w.santa[1], CUT_S, WALK_END_S] as const);
  const d = Math.min(1, Math.max(0, (t - t0) / (t1 - t0))) * routeLength(leg);
  return { ...pointAt(leg, d), heading: headingAt(leg, d) };
}

/** Santa's and each reindeer's walk as polylines, for tests and the top-down plot. */
export function walkRoutes(): { santa: Vec2[][]; reindeer: Vec2[][] } {
  const w = planWalks();
  return {
    santa: w.santa.map((r) => [...r.points]),
    reindeer: w.reindeer.map((r) => [...r.points]),
  };
}

/**
 * Metres reindeer `i` has walked towards its harness slot `ms` into the cutscene, on the ground
 * only (the lift-off is not walking). Drives its trot (src/world/poses/reindeer.ts).
 */
export function reindeerWalked(i: number, ms: number): number {
  const w = planWalks();
  return walkOf(w, i, ms / 1000) * routeLength(w.reindeer[i]!);
}

/**
 * The flight (ADR 0022): the team flies on along the sleigh's heading, then turns to screen-right
 * (+x: the play camera looks north), each one following the one ahead along the same curve, the
 * lead first. It climbs over the trees, lead first, and slows at the end for the close-up.
 */
const FLIGHT = {
  /** Metres the team flies along its curve from lift-off to the end. */
  travel: 50,
  /**
   * After the straight run out to the lead's slot: each turn, to a heading (radians from +x,
   * towards +z) on a radius (m), then a straight run (m). Left round to the north-east, over the
   * north row of hangars, then right to +x: it ends over the north tree ring, with only forest
   * below Santa in the close-up (owner, 2026-12-01).
   */
  turns: [
    { to: (-50 * Math.PI) / 180, radius: 7, then: 14 },
    { to: 0, radius: 8, then: Infinity },
  ],
  /** Height reached (m). */
  climb: 15,
  /** Seconds the climb takes. */
  climbS: 2.8,
  /** Seconds each metre behind the lead waits to climb. */
  lagPerM: 0.04,
} as const;

/** Where the lead stands in harness: the first turn starts there. */
const STRAIGHT = harness(HANGARS.length - 1).ahead;

/** A piece of the flight curve: a straight run (`from` = `to`) or a turn, `length` metres long. */
interface Leg {
  x: number;
  z: number;
  /** Heading at its start and its end, radians from +x towards +z. */
  from: number;
  to: number;
  radius: number;
  length: number;
}

const LEGS: readonly Leg[] = (() => {
  const legs: Leg[] = [];
  let at: Vec2 = { x: SLEIGH.centre.x, z: SLEIGH.centre.z };
  let phi = Math.atan2(AHEAD.z, AHEAD.x);
  const add = (leg: Leg) => {
    legs.push(leg);
    if (Number.isFinite(leg.length)) {
      const end = legAt(leg, leg.length);
      at = { x: end.x, z: end.z };
    }
    phi = leg.to;
  };
  add({ ...at, from: phi, to: phi, radius: 0, length: STRAIGHT });
  for (const turn of FLIGHT.turns) {
    add({
      ...at,
      from: phi,
      to: turn.to,
      radius: turn.radius,
      length: turn.radius * Math.abs(turn.to - phi),
    });
    add({ ...at, from: phi, to: phi, radius: 0, length: turn.then });
  }
  return legs;
})();

/** The point `a` metres into a leg, and the way along it. */
function legAt(leg: Leg, a: number): Vec2 & { dir: Vec2 } {
  if (leg.from === leg.to) {
    const dir = { x: Math.cos(leg.from), z: Math.sin(leg.from) };
    return { x: leg.x + dir.x * a, z: leg.z + dir.z * a, dir };
  }
  // Turning: the heading changes by 1/radius a metre, towards `to`.
  const sign = Math.sign(leg.from - leg.to);
  const phi = leg.from - (sign * a) / leg.radius;
  const r = sign * leg.radius;
  return {
    x: leg.x + r * (Math.sin(leg.from) - Math.sin(phi)),
    z: leg.z + r * (Math.cos(phi) - Math.cos(leg.from)),
    dir: { x: Math.cos(phi), z: Math.sin(phi) },
  };
}

/** The flight curve `s` metres on from the sleigh's centre: the point and the way along it. */
function flightAt(s: number): Vec2 & { dir: Vec2 } {
  let rest = Math.max(0, s);
  for (const leg of LEGS) {
    if (rest <= leg.length) return legAt(leg, rest);
    rest -= leg.length;
  }
  return legAt(LEGS.at(-1)!, rest);
}

/** Metres flown along the curve `t` s in: it speeds up, then slows to a quarter of top speed. */
function flown(t: number): number {
  const u = Math.min(1, Math.max(0, (t - LIFT_S) / (CUTSCENE_MS / 1000 - LIFT_S)));
  return FLIGHT.travel * (0.75 * ease(u) + 0.25 * u);
}

/** A member of the team in flight: `ahead` m in front of the sleigh's centre, `side` m across. */
function inFlight(t: number, ahead: number, side: number) {
  const f = flightAt(ahead + flown(t));
  const lag = (STRAIGHT - ahead) * FLIGHT.lagPerM;
  return {
    x: f.x + f.dir.z * side,
    // Across is the heading turned a quarter: (dir.z, −dir.x), as ACROSS is to AHEAD.
    z: f.z - f.dir.x * side,
    y: FLIGHT.climb * ease((t - LIFT_S - lag) / FLIGHT.climbS),
    dir: f.dir,
  };
}

/**
 * Where everything is `ms` into the cutscene. Beats: 0–3.5 s Santa steps out of his door and sets
 * off; the reindeer leave their hangars from 1 s · cut to the sleigh: 3.5–7 s Santa walks up to
 * its far side, the reindeer trot into their harness slots and turn round in them (all by 8.8 s) ·
 * 8 s Santa boards · 9–15 s the team lifts off, swings round to screen-right and climbs over the
 * north row of hangars to end over the forest.
 */
export function cutscenePose(ms: number) {
  const w = planWalks();
  const t = ms / 1000;
  const sled = inFlight(t, 0, 0);
  // The model's front (−x) along the way it flies.
  const sleighRot = Math.atan2(sled.dir.z, -sled.dir.x);
  const sleigh: Pose = { x: sled.x, y: sled.y, z: sled.z, rotY: sleighRot };
  const onFoot = santaOnFoot(w, t);
  const santa: Pose = onFoot
    ? { x: onFoot.x, y: 0, z: onFoot.z, rotY: onFoot.heading }
    : // Aboard, facing the sleigh's front.
      { x: sled.x, y: 0.8 + sled.y, z: sled.z, rotY: sleighRot - Math.PI / 2 };
  const reindeer: Pose[] = HANGARS.map((h, i) => {
    if (t >= LIFT_S) {
      const { ahead, side } = harness(i);
      const p = inFlight(t, ahead, side);
      return { x: p.x, y: p.y, z: p.z, rotY: Math.atan2(p.dir.x, p.dir.z) };
    }
    const p = walkerAt(w, i, t);
    return {
      x: p.x,
      y: 0,
      z: p.z,
      rotY: p.walk > 0 ? p.heading : h.rot + REINDEER_FACING,
    };
  });
  return { santa, sleigh, reindeer, done: ms >= CUTSCENE_MS };
}

/**
 * The ground a cutscene pose at (x, z), `y` up, stands on (ADR 0020: the renderers add it). On foot,
 * the ground under it; in the air it eases, over the first half metre up, to the snow the sleigh
 * flies from, so Santa (0.8 m up, aboard) stays in his seat and the team flies level over the
 * paths (ADR 0022).
 */
export function poseGround(x: number, z: number, y: number): number {
  const under = groundHeight(x, z);
  return under + (SNOW_HEIGHT - under) * Math.min(1, Math.max(0, y / 0.5));
}

/** Height (m) the drop shadow lies at over the tree ring: on the pines' crowns (most are 4–6 m). */
const CANOPY = 4.5;

let outerCrowns: number | null = null;
/**
 * The ring factor (√((x/rx)² + (z/rz)²)) past which no pine crown reaches: the outermost ring tree
 * plus its widest crown, counted against the ellipse's shorter radius so it errs outwards. Past it
 * the drop shadow lies on the snow, as the real shadow does (owner, 2026-12-01; ADR 0023).
 */
export function crownsOuter(): number {
  outerCrowns ??= Math.max(
    ...treeRing().map(
      (t) =>
        Math.hypot(t.x / CLEARING.rx, t.z / CLEARING.rz) +
        (MAX_CROWN * t.scale) / Math.min(CLEARING.rx, CLEARING.rz),
    ),
  );
  return outerCrowns;
}

/**
 * The sleigh's soft drop shadow in the air (owner, 2026-12-01, ADR 0022): where the sun (from
 * SUN_POSITION) throws it, how high it lies (on the ground in the clearing, on the crowns over the
 * tree ring, easing between at the ring's inner edge and within its outer crowns, and on the ground
 * again past them: the low dusk sun throws it beyond the ring at the end, ADR 0023), how wide (m)
 * and how dark (0–1). It grows and
 * fades as the sleigh climbs, and is not there on the ground, where the shadow map draws the real
 * one.
 */
export function flightShadow(sleigh: Pose): Vec2 & { y: number; size: number; opacity: number } {
  const [sx, sy, sz] = SUN_POSITION;
  const h = Math.max(0, sleigh.y);
  const x = sleigh.x - (sx / sy) * h;
  const z = sleigh.z - (sz / sy) * h;
  const ring = Math.hypot(x / CLEARING.rx, z / CLEARING.rz);
  const outer = crownsOuter();
  const onCrowns = ease((ring - 1) / 0.1) * (1 - ease((ring - (outer - 0.1)) / 0.1));
  return {
    x,
    z,
    y: groundHeight(x, z) + CANOPY * onCrowns,
    size: 3.5 + h * 0.25,
    opacity: (0.4 * Math.min(1, h / 2)) / (1 + h / 15),
  };
}

/** The team (the sleigh, the reindeer near it) as [x, y, z], every 0.25 s from the cut to the end. */
let team: number[][] | null = null;
/** A reindeer counts for the tree lane once it is this close (m) to the sleigh's centre. */
const TEAM_REACH = 12;

/**
 * Whether a ring tree at (x, z), `height` metres tall, is skipped while the cutscene runs (ADR 0016):
 * seen from the play camera's angle it would stand in front of the team (sleigh to lead) from the
 * cut to the end, or the team would fly through it. A reindeer counts once it is near the sleigh:
 * before that it is still crossing the clearing, often off camera.
 */
export function hidesTeam(x: number, z: number, height: number): boolean {
  team ??= Array.from({ length: (CUTSCENE_MS / 1000 - CUT_S) * 4 + 1 }, (_, i) => {
    const p = cutscenePose(CUT_S * 1000 + i * 250);
    const near = p.reindeer.filter(
      (r) => Math.hypot(r.x - SLEIGH.centre.x, r.z - SLEIGH.centre.z) < TEAM_REACH || r.y > 0,
    );
    return [p.sleigh, ...near].map((q) => [q.x, q.y, q.z]);
  }).flat();
  const cot = 1 / Math.tan(PITCH);
  // From the trunk to the treetop, as the camera sees it on the ground; 2.5 m covers the crown
  // and a reindeer's length.
  return team.some(
    ([qx, qy, qz]) =>
      Math.abs(qx! - x) < 2.5 &&
      qy! < height + 1 &&
      qz! - qy! * cot < z + 2.5 &&
      qz! - qy! * cot > z - height * cot - 2.5,
  );
}

/**
 * A camera key at `at` over the middle of the team (sleigh to lead) as it is `ms` into the cutscene:
 * aimed at the ground point the camera sees the airborne team over (it looks down at PITCH).
 */
function overTeam(ms: number, zoom: number, kind?: CameraKey[4], at = ms): CameraKey {
  const p = cutscenePose(ms);
  const lead = p.reindeer[HANGARS.length - 1]!;
  return [
    at,
    (p.sleigh.x + lead.x) / 2,
    (p.sleigh.z + lead.z) / 2 - (p.sleigh.y + 1) / Math.tan(PITCH),
    zoom,
    kind,
  ];
}

/** Height (m) of Santa's chest above his feet, aboard: the close-up centres on it. */
export const SANTA_CHEST = 0.9;

/**
 * A camera key at `at` on Santa as he is `ms` into the cutscene, `metres` from the camera: aimed at
 * the ground point behind his chest, so he sits at the frame's centre.
 */
function onSanta(ms: number, metres: number, kind?: CameraKey[4], at = ms): CameraKey {
  const s = cutscenePose(ms).santa;
  const y = s.y + SANTA_CHEST;
  return [at, s.x, s.z - y / Math.tan(PITCH), (metres + y / Math.sin(PITCH)) / DISTANCE, kind];
}

/**
 * The takeoff's camera (ADR 0016, ADR 0022): close on the cabin door as Santa steps out; a cut (on
 * a frame of the stepped clock) to the team as the reindeer trot in; a slow push in while Santa
 * boards; it follows the team up and round to the right, then pushes in on Santa in the sleigh,
 * ending close on him in the sky. Reduced motion holds the door, the team, one wide shot of the
 * climb and a close-up on Santa.
 */
export const TAKEOFF_CAMERA: readonly CameraKey[] = [
  [0, CABIN.door.x - 1, CABIN.door.z - 0.6, 0.62],
  [CUT_S * 1000 - 100, CABIN.door.x - 3, CABIN.door.z - 0.4, 0.6, 'via'],
  [CUT_S * 1000, SLEIGH.centre.x + 4, SLEIGH.centre.z + 2.5, 0.95, 'cut'],
  overTeam(8500, 0.82, 'via'),
  // Reduced motion holds wide shots of the climb, one a second or so: the team swings round fast.
  overTeam(9800, 1.3, 'still', LIFT_S * 1000),
  overTeam(10_000, 1.0, 'via'),
  overTeam(11_000, 1.75, 'still', 10_500),
  overTeam(11_000, 1.2, 'via', 10_900),
  overTeam(11_850, 1.6, 'still', 11_500),
  overTeam(12_000, 1.4, 'via'),
  overTeam(12_850, 1.6, 'still', 12_500),
  // The push in on Santa: 15 m from him, then 8, then 6.
  onSanta(13_000, 15, 'via'),
  overTeam(13_850, 1.6, 'still', 13_500),
  onSanta(14_600, 7, 'still', 14_250),
  onSanta(14_300, 8, 'via'),
  onSanta(CUTSCENE_MS, 6, 'via'),
];
