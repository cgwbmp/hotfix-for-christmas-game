import { overlapsAny, type Box, type Ellipse, type Vec2 } from './geometry';

/**
 * Grid shortest paths over walkable ground (8-connected, no corner cutting).
 * Used by the layout test (walk times) and by e2e tests to steer Mary.
 */
export interface WalkGrid {
  cell: number;
  nx: number;
  nz: number;
  free: Uint8Array;
  bounds: Ellipse;
}

export function buildGrid(
  r: number,
  boxes: readonly Box[],
  bounds: Ellipse,
  cell = 0.25,
): WalkGrid {
  const nx = Math.ceil((bounds.rx * 2) / cell) + 1;
  const nz = Math.ceil((bounds.rz * 2) / cell) + 1;
  const free = new Uint8Array(nx * nz);
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const p = { x: i * cell - bounds.rx, z: j * cell - bounds.rz };
      free[j * nx + i] = overlapsAny(p, r, boxes, bounds) ? 0 : 1;
    }
  return { cell, nx, nz, free, bounds };
}

function index(g: WalkGrid, p: Vec2): number {
  const i = Math.max(0, Math.min(g.nx - 1, Math.round((p.x + g.bounds.rx) / g.cell)));
  const j = Math.max(0, Math.min(g.nz - 1, Math.round((p.z + g.bounds.rz) / g.cell)));
  return j * g.nx + i;
}

function point(g: WalkGrid, n: number): Vec2 {
  return { x: (n % g.nx) * g.cell - g.bounds.rx, z: Math.floor(n / g.nx) * g.cell - g.bounds.rz };
}

const STEPS = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, Math.SQRT2],
  [1, -1, Math.SQRT2],
  [-1, 1, Math.SQRT2],
  [-1, -1, Math.SQRT2],
] as const;

/** Dijkstra from `from`; returns distances (metres) and predecessors. */
export function shortestFrom(g: WalkGrid, from: Vec2): { dist: Float64Array; prev: Int32Array } {
  const dist = new Float64Array(g.nx * g.nz).fill(Infinity);
  const prev = new Int32Array(g.nx * g.nz).fill(-1);
  const start = index(g, from);
  dist[start] = 0;
  const heap: number[] = [start];
  const less = (a: number, b: number) => dist[a]! < dist[b]!;
  const push = (n: number) => {
    heap.push(n);
    let k = heap.length - 1;
    while (k > 0) {
      const p = (k - 1) >> 1;
      if (!less(heap[k]!, heap[p]!)) break;
      [heap[p], heap[k]] = [heap[k]!, heap[p]!];
      k = p;
    }
  };
  const pop = () => {
    const top = heap[0]!;
    const last = heap.pop()!;
    if (heap.length > 0) {
      heap[0] = last;
      let k = 0;
      for (;;) {
        const l = 2 * k + 1;
        const r = l + 1;
        let m = k;
        if (l < heap.length && less(heap[l]!, heap[m]!)) m = l;
        if (r < heap.length && less(heap[r]!, heap[m]!)) m = r;
        if (m === k) break;
        [heap[m], heap[k]] = [heap[k]!, heap[m]!];
        k = m;
      }
    }
    return top;
  };
  const done = new Uint8Array(g.nx * g.nz);
  while (heap.length > 0) {
    const n = pop();
    if (done[n]) continue;
    done[n] = 1;
    const i = n % g.nx;
    const j = Math.floor(n / g.nx);
    for (const [di, dj, w] of STEPS) {
      const ii = i + di;
      const jj = j + dj;
      if (ii < 0 || jj < 0 || ii >= g.nx || jj >= g.nz) continue;
      const m = jj * g.nx + ii;
      if (!g.free[m]) continue;
      if (di !== 0 && dj !== 0 && (!g.free[j * g.nx + ii] || !g.free[jj * g.nx + i])) continue;
      const nd = dist[n]! + w * g.cell;
      if (nd < dist[m]!) {
        dist[m] = nd;
        prev[m] = n;
        push(m);
      }
    }
  }
  return { dist, prev };
}

export function walkDistance(g: WalkGrid, from: Vec2, to: Vec2): number {
  return shortestFrom(g, from).dist[index(g, to)]!;
}

/** The open cell nearest to `p`: its own cell if that is open, else -1 if none is. */
function nearestFree(g: WalkGrid, p: Vec2): number {
  const own = index(g, p);
  if (g.free[own]) return own;
  let best = -1;
  let bestD = Infinity;
  for (let n = 0; n < g.free.length; n++) {
    if (!g.free[n]) continue;
    const q = point(g, n);
    const d = Math.hypot(q.x - p.x, q.z - p.z);
    if (d < bestD) [best, bestD] = [n, d];
  }
  return best;
}

/**
 * Waypoints from `from` to `to`, thinned to every ~1.5 m; empty if unreachable. A walker may
 * stand closer to a collider than the grid's clearance (the e2e helper's grid is wider than
 * Mary), so the route starts at the nearest open cell to where it stands.
 */
export function findPath(g: WalkGrid, from: Vec2, to: Vec2): Vec2[] {
  const start = nearestFree(g, from);
  if (start < 0) return [];
  const { prev, dist } = shortestFrom(g, point(g, start));
  let n = index(g, to);
  if (dist[n] === Infinity) return [];
  const cells: Vec2[] = [];
  while (n !== -1) {
    cells.push(point(g, n));
    n = prev[n]!;
  }
  cells.reverse();
  const every = Math.max(1, Math.round(1.5 / g.cell));
  const out = cells.filter((_, k) => k % every === 0);
  out.push(to);
  return out;
}
