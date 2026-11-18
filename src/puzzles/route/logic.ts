/**
 * Route map (Comet): draw one path from the stable that visits every house once.
 * Orthogonal moves on a grid; blocked cells are trees. Moving orthogonally
 * between neighbours cannot cross itself, so "no crossing" means "no revisits".
 */
export interface RouteStage {
  cols: number;
  rows: number;
  /** Cell indexes (row-major) with trees: not part of the route. */
  blocked: readonly number[];
  /** The stable: where the route starts. */
  start: number;
}

export interface RouteState {
  path: number[];
}

export type RouteAction =
  /** Step from the end of the path to a neighbouring free, unvisited cell. */
  | { type: 'extend'; cell: number }
  /** Cut the path back so it ends at this visited cell. */
  | { type: 'rewind'; cell: number };

export function neighbours(stage: RouteStage, i: number): number[] {
  const r = Math.floor(i / stage.cols);
  const c = i % stage.cols;
  const out: number[] = [];
  if (r > 0) out.push(i - stage.cols);
  if (r < stage.rows - 1) out.push(i + stage.cols);
  if (c > 0) out.push(i - 1);
  if (c < stage.cols - 1) out.push(i + 1);
  return out.filter((j) => !stage.blocked.includes(j));
}

export function houseCount(stage: RouteStage): number {
  return stage.cols * stage.rows - stage.blocked.length;
}

export function initialState(stage: RouteStage): RouteState {
  return { path: [stage.start] };
}

export function apply(stage: RouteStage, s: RouteState, a: RouteAction): RouteState {
  if (a.type === 'rewind') {
    const at = s.path.indexOf(a.cell);
    return at < 0 || at === s.path.length - 1 ? s : { path: s.path.slice(0, at + 1) };
  }
  const end = s.path[s.path.length - 1]!;
  if (s.path.includes(a.cell) || !neighbours(stage, end).includes(a.cell)) return s;
  return { path: [...s.path, a.cell] };
}

export function isSolved(stage: RouteStage, s: RouteState): boolean {
  return s.path.length === houseCount(stage) && new Set(s.path).size === s.path.length;
}

/** Every route from the stable through all houses (DFS), up to `limit`. */
export function solve(stage: RouteStage, limit = 1000): number[][] {
  const out: number[][] = [];
  const total = houseCount(stage);
  const path = [stage.start];
  const seen = new Set(path);
  const rec = () => {
    if (out.length >= limit) return;
    if (path.length === total) {
      out.push([...path]);
      return;
    }
    for (const n of neighbours(stage, path[path.length - 1]!)) {
      if (seen.has(n)) continue;
      seen.add(n);
      path.push(n);
      rec();
      path.pop();
      seen.delete(n);
    }
  };
  rec();
  return out;
}

export function deserialize(stage: RouteStage, raw: unknown): RouteState | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const path = (raw as { path?: unknown }).path;
  if (!Array.isArray(path) || path[0] !== stage.start) return null;
  let s = initialState(stage);
  for (const cell of path.slice(1)) {
    if (!Number.isInteger(cell)) return null;
    const next = apply(stage, s, { type: 'extend', cell: cell as number });
    if (next === s) return null;
    s = next;
  }
  return s;
}
