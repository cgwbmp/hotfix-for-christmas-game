/**
 * Engine power (Dasher): rotate wire tiles until power flows from the battery
 * to the engine. Pure logic, no framework imports.
 */

/** Opening bits. */
export const N = 1;
export const E = 2;
export const S = 4;
export const W = 8;

export type TileKind = 'straight' | 'corner' | 'tee' | 'cross' | 'empty' | 'block';

/** Openings at rotation 0. Rotation turns clockwise in 90° steps. */
export const BASE_MASK: Record<TileKind, number> = {
  straight: N | S,
  corner: N | E,
  tee: N | E | S,
  cross: N | E | S | W,
  empty: 0,
  block: 0,
};

export function rotatable(kind: TileKind): boolean {
  return kind === 'straight' || kind === 'corner' || kind === 'tee';
}

export function rotateMask(mask: number, turns: number): number {
  let m = mask;
  for (let i = 0; i < ((turns % 4) + 4) % 4; i++) {
    m = ((m << 1) | (m >> 3)) & 0b1111;
  }
  return m;
}

export interface EngineStage {
  cols: number;
  rows: number;
  /** Row-major tile kinds. */
  tiles: readonly TileKind[];
  /** Battery sits left of this row (feeds the tile at column 0 from the west). */
  batteryRow: number;
  /** Engine sits right of this row (takes power from the tile at the last column, east side). */
  engineRow: number;
  initialRotations: readonly number[];
}

export interface EngineState {
  rotations: number[];
}

export type EngineAction = { type: 'rotate'; index: number };

export function mask(stage: EngineStage, state: EngineState, i: number): number {
  const kind = stage.tiles[i] ?? 'empty';
  return rotateMask(BASE_MASK[kind], state.rotations[i] ?? 0);
}

const DIRS = [
  { bit: N, dr: -1, dc: 0, opposite: S },
  { bit: E, dr: 0, dc: 1, opposite: W },
  { bit: S, dr: 1, dc: 0, opposite: N },
  { bit: W, dr: 0, dc: -1, opposite: E },
] as const;

/** Tiles reached by power from the battery (flood fill through matching openings). */
export function powered(stage: EngineStage, state: EngineState): Set<number> {
  const out = new Set<number>();
  const start = stage.batteryRow * stage.cols;
  if (!(mask(stage, state, start) & W)) return out;
  const stack = [start];
  out.add(start);
  while (stack.length > 0) {
    const i = stack.pop()!;
    const r = Math.floor(i / stage.cols);
    const c = i % stage.cols;
    const m = mask(stage, state, i);
    for (const d of DIRS) {
      if (!(m & d.bit)) continue;
      const rr = r + d.dr;
      const cc = c + d.dc;
      if (rr < 0 || cc < 0 || rr >= stage.rows || cc >= stage.cols) continue;
      const j = rr * stage.cols + cc;
      if (out.has(j) || !(mask(stage, state, j) & d.opposite)) continue;
      out.add(j);
      stack.push(j);
    }
  }
  return out;
}

export function engineIndex(stage: EngineStage): number {
  return stage.engineRow * stage.cols + stage.cols - 1;
}

export function isSolved(stage: EngineStage, state: EngineState): boolean {
  const last = engineIndex(stage);
  return powered(stage, state).has(last) && (mask(stage, state, last) & E) !== 0;
}

export function initialState(stage: EngineStage): EngineState {
  return { rotations: [...stage.initialRotations] };
}

export function apply(stage: EngineStage, state: EngineState, action: EngineAction): EngineState {
  if (action.type !== 'rotate') return state;
  const kind = stage.tiles[action.index];
  if (!kind || !rotatable(kind)) return state;
  const rotations = [...state.rotations];
  rotations[action.index] = ((rotations[action.index] ?? 0) + 1) % 4;
  return { rotations };
}

export function deserialize(stage: EngineStage, raw: unknown): EngineState | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const rotations = (raw as { rotations?: unknown }).rotations;
  if (!Array.isArray(rotations) || rotations.length !== stage.tiles.length) return null;
  if (!rotations.every((r) => Number.isInteger(r) && r >= 0 && r < 4)) return null;
  return { rotations: [...(rotations as number[])] };
}

/**
 * Solver: every simple battery→engine path with a rotation per path tile.
 * Returns the rotation assignments (path tiles only), up to `limit`.
 */
export function solve(stage: EngineStage, limit = 1000): Map<number, number>[] {
  const out: Map<number, number>[] = [];
  const used = new Map<number, number>();
  const visit = (i: number, enterBit: number) => {
    if (out.length >= limit) return;
    const kind = stage.tiles[i] ?? 'empty';
    const rots = rotatable(kind) ? [0, 1, 2, 3] : [0];
    const r = Math.floor(i / stage.cols);
    const c = i % stage.cols;
    const seen = new Set<number>();
    for (const rot of rots) {
      const m = rotateMask(BASE_MASK[kind], rot);
      if (!(m & enterBit) || seen.has(m)) continue;
      seen.add(m);
      used.set(i, rot);
      if (i === engineIndex(stage) && m & E) out.push(new Map(used));
      for (const d of DIRS) {
        if (d.bit === enterBit || !(m & d.bit)) continue;
        const rr = r + d.dr;
        const cc = c + d.dc;
        if (rr < 0 || cc < 0 || rr >= stage.rows || cc >= stage.cols) continue;
        const j = rr * stage.cols + cc;
        if (used.has(j)) continue;
        visit(j, d.opposite);
      }
      used.delete(i);
    }
  };
  visit(stage.batteryRow * stage.cols, W);
  return out;
}
