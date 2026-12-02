import { describe, expect, it } from 'vitest';
import {
  DRIFT_ANGLES,
  driftInstances,
  GROUND_PAINT,
  groundPixel,
  groundUv,
  NEAR_ROWS_K,
  pineInstances,
  shadowFallsInside,
  snowPatches,
  treeGroups,
  TREE_SECTORS,
  TREE_VARIANTS,
} from './forestDressing';
import { CABIN, CLEARING, COLLIDERS, HANGARS, PATHS, PATH_WIDTH, SLEIGH, treeRing } from './layout';
import { pathDistance, PATH_FLOOR, SHOULDER } from './terrain';

const pines = pineInstances(treeRing());

describe('tree ring dressing (T-055)', () => {
  it('gives every ring tree a variant and is the same on every load', () => {
    expect(pines).toHaveLength(treeRing().length);
    expect(pineInstances(treeRing())).toEqual(pines);
    const used = new Set(pines.map((p) => p.variant));
    expect([...used].sort()).toEqual(TREE_VARIANTS.map((_, i) => i));
  });

  it('puts every tree in exactly one group, near rows apart from far rows', () => {
    const groups = treeGroups(pines);
    expect(groups.reduce((s, g) => s + g.items.length, 0)).toBe(pines.length);
    expect(groups.length).toBeLessThanOrEqual(TREE_SECTORS * 2);
    for (const g of groups) {
      for (const t of g.items) expect(t.k > NEAR_ROWS_K).toBe(g.far);
      // Far rows never cast shadows.
      if (g.far) expect(g.castShadow).toBe(false);
    }
    // Some near sectors cast shadows into the clearing, some face away.
    const near = groups.filter((g) => !g.far);
    expect(near.some((g) => g.castShadow)).toBe(true);
    expect(near.some((g) => !g.castShadow)).toBe(true);
  });

  it('casts tree shadows into the clearing only from the side facing the sun', () => {
    // The sun stands at −x, +z: shadows fall towards +x, −z.
    expect(shadowFallsInside(Math.PI)).toBe(true); // west edge
    expect(shadowFallsInside(Math.PI / 2)).toBe(true); // south edge (+z)
    expect(shadowFallsInside(0)).toBe(false); // east edge
    expect(shadowFallsInside(-Math.PI / 2)).toBe(false); // north edge
  });
});

describe('snow drifts', () => {
  const drifts = driftInstances();

  it('sit on the tree line outside the walkable clearing, so they need no collider', () => {
    expect(drifts).toHaveLength(DRIFT_ANGLES.length * 3);
    for (const d of drifts) {
      expect(Math.hypot(d.x / CLEARING.rx, d.z / CLEARING.rz)).toBeGreaterThan(0.95);
    }
  });

  it('keep clear of the cabin, the sleigh and the hangars', () => {
    const near = [
      { x: CABIN.centre.x, z: CABIN.centre.z, r: CABIN.halfWidth + 2 },
      { x: SLEIGH.centre.x, z: SLEIGH.centre.z, r: SLEIGH.halfWidth + 3 },
      ...HANGARS.map((h) => ({ x: h.centre.x, z: h.centre.z, r: 4 })),
    ];
    for (const d of drifts) {
      for (const n of near) expect(Math.hypot(d.x - n.x, d.z - n.z)).toBeGreaterThan(n.r);
    }
    // And none overlaps a collider's centre.
    for (const d of drifts) {
      for (const c of COLLIDERS) expect(Math.hypot(d.x - c.x, d.z - c.z)).toBeGreaterThan(1);
    }
  });

  it('keep off the paths and their shoulders (ADR 0020)', () => {
    for (const d of drifts) {
      const reach = Math.max(d.sx!, d.sz!);
      expect(pathDistance(d.x, d.z) - reach).toBeGreaterThan(PATH_FLOOR + SHOULDER);
    }
  });
});

describe('ground paint', () => {
  it('maps the painted rectangle onto the texture, pixels and UVs alike', () => {
    expect(groundUv(GROUND_PAINT.x[0], GROUND_PAINT.z[0])).toEqual([0, 0]);
    expect(groundUv(GROUND_PAINT.x[1], GROUND_PAINT.z[1])).toEqual([1, 1]);
    const w = (GROUND_PAINT.x[1] - GROUND_PAINT.x[0]) * GROUND_PAINT.pxPerMetre;
    const { px, py } = groundPixel(3, -5);
    const [u, v] = groundUv(3, -5);
    expect(px / w).toBeCloseTo(u, 9);
    expect(py / ((GROUND_PAINT.z[1] - GROUND_PAINT.z[0]) * GROUND_PAINT.pxPerMetre)).toBeCloseTo(
      v,
      9,
    );
  });

  it('holds every path, and keeps the edge (stretched to the horizon) plain snow', () => {
    const half = PATH_WIDTH / 2 + 0.5;
    for (const line of PATHS) {
      for (const p of line) {
        expect(p.x - half).toBeGreaterThan(GROUND_PAINT.x[0]);
        expect(p.x + half).toBeLessThan(GROUND_PAINT.x[1]);
        expect(p.z - half).toBeGreaterThan(GROUND_PAINT.z[0]);
        expect(p.z + half).toBeLessThan(GROUND_PAINT.z[1]);
      }
    }
    for (const s of snowPatches()) {
      expect(s.x - s.r).toBeGreaterThan(GROUND_PAINT.x[0]);
      expect(s.x + s.r).toBeLessThan(GROUND_PAINT.x[1]);
      expect(s.z - s.r).toBeGreaterThan(GROUND_PAINT.z[0]);
      expect(s.z + s.r).toBeLessThan(GROUND_PAINT.z[1]);
    }
  });
});
