import { describe, expect, it } from 'vitest';
import { overlapsAny, type Box, type Vec2 } from './geometry';
import { buildGrid, shortestFrom } from './pathfind';
import {
  CABIN,
  CLEARING,
  COLLIDERS,
  footprintDistance,
  DOOR_TRIGGER_RADIUS,
  GROUND_PROPS,
  HANGAR,
  HANGAR_DOOR,
  HANGARS,
  MAX_CROWN,
  PLAYER_RADIUS,
  PLAYER_SPEED,
  REINDEER_HALF,
  START,
  TREE_FREE_FOOTPRINTS,
  treeRing,
  worldToHangar,
} from './layout';

const grid = buildGrid(PLAYER_RADIUS, COLLIDERS, CLEARING);
const walkDistances = (from: Vec2) => {
  const { dist } = shortestFrom(grid, from);
  return (to: Vec2) => {
    const i = Math.round((to.x + CLEARING.rx) / grid.cell);
    const j = Math.round((to.z + CLEARING.rz) / grid.cell);
    return dist[j * grid.nx + i]!;
  };
};

describe('forest layout', () => {
  it('every door, the cabin door and the start are on free ground', () => {
    for (const p of [...HANGARS.map((h) => h.door), CABIN.door, START]) {
      expect(overlapsAny(p, PLAYER_RADIUS, COLLIDERS, CLEARING), JSON.stringify(p)).toBe(false);
    }
  });

  it('walking between any two hangars takes < 10 s; everything is reachable from the start', () => {
    const fromStart = walkDistances(START);
    for (const h of HANGARS) expect(fromStart(h.door), h.id).toBeLessThan(Infinity);
    expect(fromStart(CABIN.door)).toBeLessThan(Infinity);

    let worst = { s: 0, pair: '' };
    for (const a of HANGARS) {
      const from = walkDistances(a.door);
      for (const b of HANGARS) {
        if (a === b) continue;
        const s = from(b.door) / PLAYER_SPEED;
        if (s > worst.s) worst = { s, pair: `${a.id} → ${b.id}` };
      }
    }
    console.info(`longest hangar-to-hangar walk: ${worst.s.toFixed(1)} s (${worst.pair})`);
    expect(worst.s).toBeLessThan(10);
  });

  it("the e2e walk helper's wider grid (tests/e2e/helpers/walk.ts) reaches every door", () => {
    // walk.ts steers Mary on a grid built 0.2 m wider than she is (T-089 starts from it).
    const wide = buildGrid(PLAYER_RADIUS + 0.2, COLLIDERS, CLEARING);
    const { dist } = shortestFrom(wide, START);
    for (const p of [...HANGARS.map((h) => h.door), CABIN.door]) {
      const i = Math.round((p.x + CLEARING.rx) / wide.cell);
      const j = Math.round((p.z + CLEARING.rz) / wide.cell);
      expect(dist[j * wide.nx + i], JSON.stringify(p)).toBeLessThan(Infinity);
    }
  });

  it('trees stay outside the clearing', () => {
    for (const t of treeRing()) {
      expect((t.x / CLEARING.rx) ** 2 + (t.z / CLEARING.rz) ** 2).toBeGreaterThan(1);
    }
  });

  it('no tree crown reaches into Santa’s office or the sleigh', () => {
    for (const t of treeRing())
      for (const f of TREE_FREE_FOOTPRINTS)
        expect(footprintDistance(t.x, t.z, f), `tree ${t.seed}`).toBeGreaterThanOrEqual(
          MAX_CROWN * t.scale,
        );
  });

  it('door trigger zones do not overlap', () => {
    for (const a of HANGARS)
      for (const b of HANGARS)
        if (a !== b)
          expect(Math.hypot(a.door.x - b.door.x, a.door.z - b.door.z)).toBeGreaterThan(4.4);
  });
});

describe('ground props (T-056)', () => {
  it('stand flush against their hangar and outside its door zone', () => {
    for (const h of HANGARS) {
      const p = GROUND_PROPS[h.id];
      if (!p) continue;
      // Overlapping or touching the hangar's collider on its left: no gap for Mary to wedge into.
      expect(p.x + p.hw, h.id).toBeGreaterThanOrEqual(-HANGAR.halfWidth - 1e-9);
      expect(Math.abs(p.z) + p.hd, h.id).toBeLessThanOrEqual(HANGAR.halfLength);
      const door = worldToHangar(h, h.door);
      expect(door.x).toBeCloseTo(HANGAR_DOOR.x, 9);
      expect(door.z).toBeCloseTo(HANGAR_DOOR.z, 9);
      const dx = Math.max(0, Math.abs(door.x - p.x) - p.hw);
      const dz = Math.max(0, Math.abs(door.z - p.z) - p.hd);
      expect(Math.hypot(dx, dz), h.id).toBeGreaterThan(DOOR_TRIGGER_RADIUS);
    }
  });
});

/** A box's corners in world metres (as resolveCircleBox turns it). */
function corners(b: Box): Vec2[] {
  const c = Math.cos(b.rot ?? 0);
  const s = Math.sin(b.rot ?? 0);
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([i, j]) => {
    const x = i! * b.hw;
    const z = j! * b.hd;
    return { x: b.x + x * c + z * s, z: b.z - x * s + z * c };
  });
}

function segmentDistance(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(p.x - a.x - t * dx, p.z - a.z - t * dz);
}

/** Separating-axis test for two convex quads. */
function overlap(a: Vec2[], b: Vec2[]): boolean {
  for (const poly of [a, b])
    for (let i = 0; i < 4; i++) {
      const p = poly[i]!;
      const q = poly[(i + 1) % 4]!;
      const n = { x: q.z - p.z, z: p.x - q.x };
      const project = (v: Vec2[]) => v.map((v) => v.x * n.x + v.z * n.z);
      const [pa, pb] = [project(a), project(b)];
      if (Math.max(...pa) < Math.min(...pb) || Math.max(...pb) < Math.min(...pa)) return false;
    }
  return true;
}

/** Shortest distance between two (turned) boxes; 0 if they overlap. */
function boxGap(a: Box, b: Box): number {
  const [ca, cb] = [corners(a), corners(b)];
  if (overlap(ca, cb)) return 0;
  let d = Infinity;
  for (const [from, to] of [
    [ca, cb],
    [cb, ca],
  ] as const)
    for (const p of from)
      for (let i = 0; i < 4; i++) d = Math.min(d, segmentDistance(p, to[i]!, to[(i + 1) % 4]!));
  return d;
}

describe('no pockets', () => {
  it('every gap between two colliders is either closed or wide enough for Mary', () => {
    // In each hangar's own metres: the reindeer stands flush against the right wall.
    for (const h of HANGARS) {
      const r = worldToHangar(h, h.reindeer);
      const gap = r.x - REINDEER_HALF.hw - HANGAR.halfWidth;
      expect(gap < 0.1 || gap > PLAYER_RADIUS * 2 + 0.2, `${h.id} gap ${gap.toFixed(2)} m`).toBe(
        true,
      );
    }
    // Turned hangars leave corner gaps: check every pair of colliders.
    for (const [i, a] of COLLIDERS.entries())
      for (const b of COLLIDERS.slice(i + 1)) {
        const gap = boxGap(a, b);
        expect(
          gap < 0.1 || gap > PLAYER_RADIUS * 2 + 0.2,
          `${JSON.stringify([a.x, a.z])}–${JSON.stringify([b.x, b.z])} gap ${gap.toFixed(2)} m`,
        ).toBe(true);
      }
    // And between each collider and the tree line (the clearing's edge).
    const edge = Array.from({ length: 4000 }, (_, k) => {
      const t = (k / 4000) * Math.PI * 2;
      return { x: Math.cos(t) * CLEARING.rx, z: Math.sin(t) * CLEARING.rz };
    });
    for (const b of COLLIDERS) {
      const outline = corners(b);
      const across = outline.some((p) => (p.x / CLEARING.rx) ** 2 + (p.z / CLEARING.rz) ** 2 >= 1);
      let gap = Infinity;
      for (const p of edge)
        for (let i = 0; i < 4; i++)
          gap = Math.min(gap, segmentDistance(p, outline[i]!, outline[(i + 1) % 4]!));
      expect(
        across || gap < 0.1 || gap > PLAYER_RADIUS * 2 + 0.2,
        `${JSON.stringify([b.x, b.z])} to the edge ${gap.toFixed(2)} m`,
      ).toBe(true);
    }
  });
});
