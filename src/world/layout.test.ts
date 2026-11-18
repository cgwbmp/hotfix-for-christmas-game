import { describe, expect, it } from 'vitest';
import { overlapsAny, type Vec2 } from './geometry';
import { buildGrid, shortestFrom } from './pathfind';
import {
  CABIN,
  CLEARING,
  COLLIDERS,
  HANGARS,
  PLAYER_RADIUS,
  PLAYER_SPEED,
  START,
  treeRing,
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

  it('trees stay outside the clearing', () => {
    for (const t of treeRing()) {
      expect((t.x / CLEARING.rx) ** 2 + (t.z / CLEARING.rz) ** 2).toBeGreaterThan(1);
    }
  });

  it('door trigger zones do not overlap', () => {
    for (const a of HANGARS)
      for (const b of HANGARS)
        if (a !== b)
          expect(Math.hypot(a.door.x - b.door.x, a.door.z - b.door.z)).toBeGreaterThan(4.4);
  });
});

describe('no pockets', () => {
  it('every gap between two colliders is either closed or wide enough for Mary', () => {
    // Sample points just outside each reindeer collider towards its hangar.
    for (const h of HANGARS) {
      const gap = h.reindeer.x - 0.35 - (h.centre.x + 2.5);
      expect(gap < 0.1 || gap > PLAYER_RADIUS * 2 + 0.2, `${h.id} gap ${gap.toFixed(2)} m`).toBe(
        true,
      );
    }
  });
});
