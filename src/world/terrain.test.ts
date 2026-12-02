import { describe, expect, it } from 'vitest';
import type { Box, Vec2 } from './geometry';
import { driftInstances, pineInstances } from './forestDressing';
import {
  CABIN,
  GROUND_PROPS,
  hangarToWorld,
  HANGARS,
  PATHS,
  SLEIGH,
  SNOWALL_POLES,
  treeRing,
} from './layout';
import {
  GROUND_MESH,
  groundHeight,
  groundMesh,
  groundSlope,
  PATH_FLOOR,
  SHOULDER,
  SNOW_HEIGHT,
} from './terrain';

/** Deterministic points over the clearing and a little past it. */
function samples(n: number): Vec2[] {
  let seed = 11;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  return Array.from({ length: n }, () => ({ x: (rand() - 0.5) * 60, z: (rand() - 0.5) * 44 }));
}

/** Points round a box's outline and across it, every `step` metres. */
function footprint(b: Box, step = 0.25): Vec2[] {
  const c = Math.cos(b.rot ?? 0);
  const s = Math.sin(b.rot ?? 0);
  const out: Vec2[] = [];
  for (let x = -b.hw; x <= b.hw + 1e-9; x += step)
    for (let z = -b.hd; z <= b.hd + 1e-9; z += step)
      out.push({ x: b.x + x * c + z * s, z: b.z - x * s + z * c });
  return out;
}

describe('groundHeight (raised snow, ADR 0020)', () => {
  it('is 0 on the paths, as wide as they are painted', () => {
    for (const line of PATHS)
      for (let i = 1; i < line.length; i++) {
        const [a, b] = [line[i - 1]!, line[i]!];
        const len = Math.hypot(b.x - a.x, b.z - a.z);
        const across = { x: -(b.z - a.z) / len, z: (b.x - a.x) / len };
        for (let t = 0; t <= 1; t += 0.1)
          for (const off of [-PATH_FLOOR, 0, PATH_FLOOR]) {
            const p = {
              x: a.x + (b.x - a.x) * t + across.x * off,
              z: a.z + (b.z - a.z) * t + across.z * off,
            };
            expect(groundHeight(p.x, p.z)).toBeLessThan(1e-12);
          }
      }
  });

  it('raises the snow 15–20 cm, over a rounded shoulder 0.4–0.6 m wide', () => {
    expect(SNOW_HEIGHT).toBeGreaterThanOrEqual(0.15);
    expect(SNOW_HEIGHT).toBeLessThanOrEqual(0.2);
    expect(SHOULDER).toBeGreaterThanOrEqual(0.4);
    expect(SHOULDER).toBeLessThanOrEqual(0.6);
    // Far from any path (the middle of the route hangar's island): all snow.
    expect(groundHeight(-0.8, -0.8)).toBe(SNOW_HEIGHT);
    // Out of the clearing, where the trees stand.
    expect(groundHeight(0, -24)).toBe(SNOW_HEIGHT);
    const heights = samples(4000).map((p) => groundHeight(p.x, p.z));
    for (const h of heights) {
      expect(h).toBeGreaterThanOrEqual(0);
      expect(h).toBeLessThanOrEqual(SNOW_HEIGHT);
    }
  });

  it('is continuous, and its steepest slope stays gentle (clay, not a kerb)', () => {
    // Smoothstep over the shoulder: at most 1.5 × the step over its width (28°).
    const maxSlope = (1.5 * SNOW_HEIGHT) / SHOULDER;
    expect(maxSlope).toBeLessThan(Math.tan((30 * Math.PI) / 180));
    let steepest = 0;
    for (const p of samples(20000)) {
      const s = groundSlope(p.x, p.z);
      steepest = Math.max(steepest, Math.hypot(s.x, s.z));
      // Continuous: a step of 1 cm never changes the height by more than the slope allows.
      for (const [dx, dz] of [
        [0.01, 0],
        [0, 0.01],
        [0.007, 0.007],
      ] as const) {
        const dh = Math.abs(groundHeight(p.x + dx, p.z + dz) - groundHeight(p.x, p.z));
        expect(dh).toBeLessThanOrEqual(maxSlope * 0.01 + 1e-9);
      }
    }
    expect(steepest).toBeGreaterThan(0.3);
    expect(steepest).toBeLessThanOrEqual(maxSlope + 1e-3);
  });

  it('puts the hangars and their ground props, the cabin, the sleigh, the trees and the drifts on the snow', () => {
    const boxes: [string, Box][] = [
      ...HANGARS.map((h) => [h.id, h.collider] as [string, Box]),
      // The globe and the control box stand beside their hangar and share its lift.
      ...HANGARS.flatMap((h) => {
        const p = GROUND_PROPS[h.id];
        return p
          ? [[`${h.id} prop`, { ...p, ...hangarToWorld(h, p), rot: h.rot }] as [string, Box]]
          : [];
      }),
      ['cabin', { ...CABIN.centre, hw: CABIN.halfWidth, hd: CABIN.halfDepth }],
      ['sleigh', { ...SLEIGH.centre, hw: SLEIGH.halfWidth, hd: SLEIGH.halfDepth, rot: SLEIGH.rot }],
    ];
    for (const [name, b] of boxes)
      for (const p of footprint(b)) expect(groundHeight(p.x, p.z), name).toBe(SNOW_HEIGHT);
    for (const t of pineInstances(treeRing())) expect(groundHeight(t.x, t.z)).toBe(SNOW_HEIGHT);
    for (const d of driftInstances()) expect(groundHeight(d.x, d.z)).toBe(SNOW_HEIGHT);
  });

  it('keeps the Snowall poles off the shoulders: on a path or on the snow', () => {
    for (const p of SNOWALL_POLES) expect([0, SNOW_HEIGHT]).toContain(groundHeight(p.x, p.z));
  });
});

describe('ground mesh (ADR 0020)', () => {
  const mesh = groundMesh();
  const triangles = mesh.index.length / 3;
  const vertex = (i: number) => ({
    x: mesh.position[i * 3]!,
    y: mesh.position[i * 3 + 1]!,
    z: mesh.position[i * 3 + 2]!,
  });

  it('is cheap: dense only along the shoulders', () => {
    // The triangle budget has about 10k to spare at the worst play spot (docs/budgets.md).
    expect(triangles).toBeLessThan(1500);
    expect(GROUND_MESH.rings).toBeGreaterThanOrEqual(3);
  });

  it('samples groundHeight at every vertex, with normals from its slope, all facing up', () => {
    const count = mesh.position.length / 3;
    for (let i = 0; i < count; i++) {
      const v = vertex(i);
      expect(Math.abs(v.y - groundHeight(v.x, v.z))).toBeLessThan(1e-3);
      const n = [mesh.normal[i * 3]!, mesh.normal[i * 3 + 1]!, mesh.normal[i * 3 + 2]!];
      expect(Math.hypot(...n)).toBeCloseTo(1, 5);
      expect(n[1]!).toBeGreaterThan(0.85);
    }
    for (let t = 0; t < triangles; t++) {
      const [a, b, c] = [0, 1, 2].map((k) => vertex(mesh.index[t * 3 + k]!));
      // The face's normal (b − a) × (c − a) points up (three.js front faces).
      const ny = (b!.z - a!.z) * (c!.x - a!.x) - (b!.x - a!.x) * (c!.z - a!.z);
      expect(ny).toBeGreaterThan(-1e-5);
    }
  });

  it('covers the ground without holes, its top within 2 cm of groundHeight', () => {
    const tris = Array.from({ length: triangles }, (_, t) =>
      [0, 1, 2].map((k) => vertex(mesh.index[t * 3 + k]!)),
    );
    let worst = 0;
    for (const p of samples(1500)) {
      let top = -Infinity;
      for (const [a, b, c] of tris) {
        const d = (b!.z - c!.z) * (a!.x - c!.x) + (c!.x - b!.x) * (a!.z - c!.z);
        if (Math.abs(d) < 1e-12) continue;
        const l1 = ((b!.z - c!.z) * (p.x - c!.x) + (c!.x - b!.x) * (p.z - c!.z)) / d;
        const l2 = ((c!.z - a!.z) * (p.x - c!.x) + (a!.x - c!.x) * (p.z - c!.z)) / d;
        const l3 = 1 - l1 - l2;
        if (l1 < -1e-6 || l2 < -1e-6 || l3 < -1e-6) continue;
        top = Math.max(top, l1 * a!.y + l2 * b!.y + l3 * c!.y);
      }
      expect(top, JSON.stringify(p)).toBeGreaterThan(-Infinity);
      worst = Math.max(worst, Math.abs(top - groundHeight(p.x, p.z)));
    }
    expect(worst).toBeLessThan(0.02);
  });
});
