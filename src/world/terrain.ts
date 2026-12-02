import { ShapeUtils, Vector2 } from 'three';
import type { Vec2 } from './geometry';
import { PATHS, PATH_WIDTH } from './layout';

/**
 * Raised snow (ADR 0020): the cream paths are the ground's floor, at 0; the snow between them
 * stands SNOW_HEIGHT higher, and steps down to a path over a soft, rounded shoulder, as in
 * references/world.jpeg. `groundHeight` is the one source of truth: the ground mesh samples it,
 * and everything standing on the snow or walking on it (Mary, Pip, Santa, the reindeer, footprints,
 * puffs, poles) reads it. Walking is unchanged: the whole clearing stays walkable.
 * No React; three only for its polygon triangulation.
 */

/** How much higher the snow stands than the paths (m). */
export const SNOW_HEIGHT = 0.18;
/** Distance from a path's centre line (m) where its flat floor ends and the shoulder starts. */
export const PATH_FLOOR = PATH_WIDTH / 2;
/** Width of the shoulder from the path's floor up to the snow (m). */
export const SHOULDER = 0.5;

/** Smoothstep: flat at both ends, so the shoulder rounds into the floor and the snow. */
function smooth(t: number): number {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
}

/** Distance (m) from (x, z) to the nearest path centre line. */
export function pathDistance(x: number, z: number, paths: readonly (readonly Vec2[])[] = PATHS) {
  let best = Infinity;
  for (const line of paths)
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1]!;
      const b = line[i]!;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const t = Math.max(
        0,
        Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)),
      );
      const ex = x - a.x - t * dx;
      const ez = z - a.z - t * dz;
      const d = ex * ex + ez * ez;
      if (d < best) best = d;
    }
  return Math.sqrt(best);
}

/** Height of the ground at (x, z): 0 on a path, SNOW_HEIGHT on the snow, a smooth shoulder between. */
export function groundHeight(x: number, z: number): number {
  return SNOW_HEIGHT * smooth((pathDistance(x, z) - PATH_FLOOR) / SHOULDER);
}

/** The ground's slope at (x, z), as its gradient (central differences). */
export function groundSlope(x: number, z: number, eps = 1e-3): Vec2 {
  return {
    x: (groundHeight(x + eps, z) - groundHeight(x - eps, z)) / (2 * eps),
    z: (groundHeight(x, z + eps) - groundHeight(x, z - eps)) / (2 * eps),
  };
}

/** Width (m) of the flat band of path floor along each shoulder's foot, where its shade falls. */
export const FOOT_SHADE_WIDTH = 0.3;
/** How dark the soft contact shade at the shoulder's foot is (vertex colour, 1 is none). */
export const FOOT_SHADE = 0.86;

/**
 * Ambient occlusion where the snow meets the path (the reference's soft grey line under each snow
 * edge): darkest at the shoulder's foot, gone across the floor band and halfway up the shoulder.
 * Lighting, not paint: it multiplies the painted ground, so the path colours stay as they are.
 */
export function groundShade(x: number, z: number): number {
  const d = pathDistance(x, z) - PATH_FLOOR;
  const t = d < 0 ? -d / FOOT_SHADE_WIDTH : d / (SHOULDER * 0.6);
  return 1 - (1 - FOOT_SHADE) * (1 - smooth(t));
}

export interface GroundMeshOptions {
  /** The whole ground plane (m), centred on the origin; beyond the paths it is all snow. */
  size: readonly [number, number];
  /** Rows of quads across each shoulder. */
  rings: number;
  /** Marching-squares cell (m) for tracing the shoulder. */
  cell: number;
  /** How far (m) the traced shoulder may stray from the true one when its points are thinned. */
  tolerance: number;
}

export const GROUND_MESH: GroundMeshOptions = {
  size: [160, 140],
  rings: 3,
  cell: 0.2,
  tolerance: 0.025,
};

export interface GroundMesh {
  /** x, y, z per vertex. */
  position: Float32Array;
  /** Unit normal per vertex. */
  normal: Float32Array;
  /** Grey shade per vertex (r = g = b): the contact shade at the shoulders' feet. */
  color: Float32Array;
  index: Uint32Array;
}

/**
 * The ground as one mesh: dense only where it is not flat. Along each path edge, strips follow the
 * traced edge (thinned where it runs straight): a flat band of floor for the contact shade, then
 * `rings` rows of quads up the shoulder. The flat snow and the paths' floor are each one polygon
 * (the paths cut out of the snow, the snow islands cut out of the floor), triangulated. Every
 * vertex sits at groundHeight, its normal from its slope, its colour from groundShade.
 */
export function groundMesh(options: GroundMeshOptions = GROUND_MESH): GroundMesh {
  const levels = [
    PATH_FLOOR - FOOT_SHADE_WIDTH,
    ...Array.from(
      { length: options.rings + 1 },
      (_, k) => PATH_FLOOR + (SHOULDER * k) / options.rings,
    ),
  ];
  const mid = PATH_FLOOR + SHOULDER / 2;
  const loops = traceLoops(mid, options.cell).map((l) => simplifyLoop(l, options.tolerance));

  const position: number[] = [];
  const normal: number[] = [];
  const color: number[] = [];
  const index: number[] = [];
  const vertex = (x: number, z: number, flat?: number) => {
    const y = flat ?? groundHeight(x, z);
    const s = flat === undefined ? groundSlope(x, z) : { x: 0, z: 0 };
    const l = Math.hypot(s.x, 1, s.z);
    const shade = flat === undefined ? groundShade(x, z) : 1;
    position.push(x, y, z);
    normal.push(-s.x / l, 1 / l, -s.z / l);
    color.push(shade, shade, shade);
    return position.length / 3 - 1;
  };
  /** Adds triangle a, b, c facing up (+y), whatever its winding. */
  const up = (a: number, b: number, c: number) => {
    const p = (i: number) => [position[i * 3]!, position[i * 3 + 2]!] as const;
    const [ax, az] = p(a);
    const [bx, bz] = p(b);
    const [cx, cz] = p(c);
    // Its normal, (b − a) × (c − a), must point up (+y): three.js's front faces.
    const cross = (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
    if (cross < 0) index.push(a, b, c);
    else index.push(a, c, b);
  };
  /** Triangulates flat polygons (outline and holes) at height `y`. */
  const fill = (outline: readonly Vec2[], holes: readonly (readonly Vec2[])[], y: number) => {
    const rings = [outline, ...holes].map((ring) => dedupe(ring));
    const v2 = rings.map((ring) => ring.map((p) => new Vector2(p.x, p.z)));
    const faces = ShapeUtils.triangulateShape(v2[0]!, v2.slice(1));
    const ids = rings.flat().map((p) => vertex(p.x, p.z, y));
    for (const [a, b, c] of faces) up(ids[a!]!, ids[b!]!, ids[c!]!);
  };

  const edges: { floor: Vec2[]; top: Vec2[]; area: number }[] = [];
  for (const loop of loops) {
    const rows = levels.map((level) => offsetLoop(loop, mid, level));
    const ids = rows.map((row) => row.map((p) => vertex(p.x, p.z)));
    const n = loop.length;
    for (let k = 0; k < rows.length - 1; k++)
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const [a, b, c, d] = [ids[k]![i]!, ids[k]![j]!, ids[k + 1]![j]!, ids[k + 1]![i]!];
        up(a, b, c);
        up(a, c, d);
      }
    edges.push({ floor: rows[0]!, top: rows.at(-1)!, area: signedArea(loop) });
  }

  // traceLoops keeps the path on each loop's left: a loop round a path region winds anticlockwise
  // (positive area), a loop round an island of snow clockwise.
  const paths = edges.filter((e) => e.area > 0);
  const islands = edges.filter((e) => e.area < 0);
  const [w, h] = [options.size[0] / 2, options.size[1] / 2];
  const rect = [
    { x: -w, z: -h },
    { x: w, z: -h },
    { x: w, z: h },
    { x: -w, z: h },
  ];
  // The flat snow: the ground's rectangle with the paths cut out, and each island the paths ring.
  fill(
    rect,
    paths.map((e) => e.top),
    SNOW_HEIGHT,
  );
  for (const island of islands) fill(island.top, [], SNOW_HEIGHT);
  // The paths' floor, with the islands cut out of it.
  for (const path of paths)
    fill(
      path.floor,
      islands.filter((i) => inside(i.floor[0]!, path.floor)).map((i) => i.floor),
      0,
    );

  return {
    position: new Float32Array(position),
    normal: new Float32Array(normal),
    color: new Float32Array(color),
    index: new Uint32Array(index),
  };
}

/** Whether `p` lies inside the closed polygon `loop` (even–odd). */
function inside(p: Vec2, loop: readonly Vec2[]): boolean {
  let hit = false;
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
    const a = loop[i]!;
    const b = loop[j]!;
    if (a.z > p.z !== b.z > p.z && p.x < ((b.x - a.x) * (p.z - a.z)) / (b.z - a.z) + a.x)
      hit = !hit;
  }
  return hit;
}

function pathBounds(margin: number) {
  const all = PATHS.flat();
  return {
    x0: Math.min(...all.map((p) => p.x)) - margin,
    x1: Math.max(...all.map((p) => p.x)) + margin,
    z0: Math.min(...all.map((p) => p.z)) - margin,
    z1: Math.max(...all.map((p) => p.z)) + margin,
  };
}

/** Twice the signed area of a loop in (x, z); positive when it winds anticlockwise in x–z. */
function signedArea(loop: readonly Vec2[]): number {
  let a = 0;
  for (let i = 0; i < loop.length; i++) {
    const p = loop[i]!;
    const q = loop[(i + 1) % loop.length]!;
    a += p.x * q.z - q.x * p.z;
  }
  return a;
}

/** Drops points that repeat the one before (merged by offsetLoop). */
function dedupe(loop: readonly Vec2[]): Vec2[] {
  const out = loop.filter((p, i) => {
    const q = loop[(i + loop.length - 1) % loop.length]!;
    return Math.hypot(p.x - q.x, p.z - q.z) > 1e-6;
  });
  return out.length >= 3 ? out : [...loop];
}

/**
 * The closed curves where pathDistance equals `level`, by marching squares on a `cell` grid round
 * the paths. Each loop keeps the path (distance below `level`) on its left in x–z: loops round a
 * path region wind anticlockwise, loops round an island of snow clockwise.
 */
export function traceLoops(level: number, cell: number): Vec2[][] {
  const box = pathBounds(level + 2 * cell + 0.5);
  const nx = Math.ceil((box.x1 - box.x0) / cell) + 1;
  const nz = Math.ceil((box.z1 - box.z0) / cell) + 1;
  const v = new Float64Array(nx * nz);
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++)
      v[j * nx + i] = pathDistance(box.x0 + i * cell, box.z0 + j * cell) - level;
  const at = (i: number, j: number) => v[j * nx + i]!;

  // The crossing on each cell side, keyed by the side: `h` runs from (i, j) to (i + 1, j), `v` from
  // (i, j) to (i, j + 1).
  const cross = (key: string): Vec2 => {
    const [kind, si, sj] = key.split(':');
    const i = Number(si);
    const j = Number(sj);
    const [a, b] = kind === 'h' ? [at(i, j), at(i + 1, j)] : [at(i, j), at(i, j + 1)];
    const t = a / (a - b);
    return kind === 'h'
      ? { x: box.x0 + (i + t) * cell, z: box.z0 + j * cell }
      : { x: box.x0 + i * cell, z: box.z0 + (j + t) * cell };
  };
  const next = new Map<string, string>();
  for (let j = 0; j < nz - 1; j++)
    for (let i = 0; i < nx - 1; i++) {
      const c = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
      const sides = [`h:${i}:${j}`, `v:${i + 1}:${j}`, `h:${i}:${j + 1}`, `v:${i}:${j}`];
      // A side is crossed when its two corners lie on either side of the level.
      const crossed = [0, 1, 2, 3].filter((s) => c[s]! < 0 !== c[(s + 1) % 4]! < 0);
      if (crossed.length === 0) continue;
      let pairs: [number, number][];
      if (crossed.length === 2) pairs = [[crossed[0]!, crossed[1]!]];
      else {
        // A saddle: the cell's middle decides which corners join.
        const centreInside = c.reduce((s, x) => s + x, 0) / 4 < 0;
        pairs =
          centreInside === c[0]! < 0
            ? [
                [0, 1],
                [2, 3],
              ]
            : [
                [3, 0],
                [1, 2],
              ];
      }
      for (const [s0, s1] of pairs) {
        // The corners anticlockwise from side s0 to side s1 (from corner s0 + 1) lie on the
        // right of s0 → s1 (the corners run anticlockwise in x–z). Keep the path on the left.
        if (c[(s0 + 1) % 4]! < 0) next.set(sides[s1]!, sides[s0]!);
        else next.set(sides[s0]!, sides[s1]!);
      }
    }

  const loops: Vec2[][] = [];
  const seen = new Set<string>();
  for (const start of next.keys()) {
    if (seen.has(start)) continue;
    const loop: Vec2[] = [];
    let key: string | undefined = start;
    while (key !== undefined && !seen.has(key)) {
      seen.add(key);
      loop.push(cross(key));
      key = next.get(key);
    }
    if (loop.length >= 3) loops.push(loop);
  }
  return loops;
}

/** Thins a closed loop (Douglas–Peucker), keeping it within `tolerance` of the original. */
function simplifyLoop(loop: readonly Vec2[], tolerance: number): Vec2[] {
  const n = loop.length;
  if (n < 8) return [...loop];
  // Split at the point furthest from the first, and thin both halves.
  let far = 0;
  for (let i = 1; i < n; i++) if (dist(loop[i]!, loop[0]!) > dist(loop[far]!, loop[0]!)) far = i;
  const keep = new Uint8Array(n);
  keep[0] = 1;
  keep[far] = 1;
  const thin = (a: number, b: number) => {
    // Indices a < b, wrapping past n for the second half.
    let worst = -1;
    let worstD = tolerance;
    for (let i = a + 1; i < b; i++) {
      const d = segmentDistance(loop[i % n]!, loop[a % n]!, loop[b % n]!);
      if (d > worstD) [worst, worstD] = [i, d];
    }
    if (worst < 0) return;
    keep[worst % n] = 1;
    thin(a, worst);
    thin(worst, b);
  };
  thin(0, far);
  thin(far, n);
  return loop.filter((_, i) => keep[i]);
}

const dist = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);

function segmentDistance(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const l = dx * dx + dz * dz;
  const t = l === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / l));
  return Math.hypot(p.x - a.x - t * dx, p.z - a.z - t * dz);
}

/**
 * The loop traced at `from` moved to the curve where pathDistance is `to`: each point steps along
 * the distance's gradient and settles with two Newton steps. Where the curve tightens into a corner
 * (the snow's corner between two paths) neighbouring points would cross; they merge instead.
 */
function offsetLoop(loop: readonly Vec2[], from: number, to: number): Vec2[] {
  const grad = (p: Vec2) => {
    const e = 1e-4;
    const gx = (pathDistance(p.x + e, p.z) - pathDistance(p.x - e, p.z)) / (2 * e);
    const gz = (pathDistance(p.x, p.z + e) - pathDistance(p.x, p.z - e)) / (2 * e);
    const l = Math.hypot(gx, gz) || 1;
    return { x: gx / l, z: gz / l };
  };
  const out = loop.map((p) => {
    if (to === from) return { ...p };
    const g = grad(p);
    let q = { x: p.x + g.x * (to - from), z: p.z + g.z * (to - from) };
    for (let k = 0; k < 2; k++) {
      const gq = grad(q);
      const miss = to - pathDistance(q.x, q.z);
      q = { x: q.x + gq.x * miss, z: q.z + gq.z * miss };
    }
    return q;
  });
  // Merge neighbours that crossed over (their step runs against the traced loop's).
  for (let pass = 0; pass < 8; pass++) {
    let merged = false;
    for (let i = 0; i < out.length; i++) {
      const j = (i + 1) % out.length;
      const a = loop[i]!;
      const b = loop[j]!;
      const p = out[i]!;
      const q = out[j]!;
      if ((q.x - p.x) * (b.x - a.x) + (q.z - p.z) * (b.z - a.z) < 0) {
        const m = { x: (p.x + q.x) / 2, z: (p.z + q.z) / 2 };
        out[i] = m;
        out[j] = { ...m };
        merged = true;
      }
    }
    if (!merged) break;
  }
  return out;
}
