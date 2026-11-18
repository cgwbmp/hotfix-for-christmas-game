import type { EngineStage, TileKind } from './logic';

/**
 * The one hand-made stage (5×5). Battery on the left of row 1, engine on the
 * right of row 3.
 *
 * Intended solution (row, col → rotation):
 *   (1,0) straight 1 · (1,1) corner 2 · (2,1) straight 0 · (3,1) corner 0 ·
 *   (3,2) straight 1 · (3,3) corner 3 · (2,3) corner 1 · (2,4) corner 2 · (3,4) corner 0
 * i.e. the wire runs → ↓ ↓ → → ↑ → ↓ → into the engine.
 * Starting rotations put 9 path tiles off; about 15–20 taps for a careful player,
 * 1–2 minutes with a few wrong turns into the tee branches.
 */
const _ = 'empty' as const;
const X = 'block' as const;
const I = 'straight' as const;
const L = 'corner' as const;
const T = 'tee' as const;

// prettier-ignore
const TILES: TileKind[] = [
  L, T, I, L, X,
  I, L, T, L, L,
  T, I, L, L, L,
  _, L, I, L, L,
  X, T, L, I, _,
];

// prettier-ignore
const INITIAL: number[] = [
  2, 1, 0, 3, 0,
  0, 0, 2, 1, 3,
  3, 1, 0, 2, 0,
  0, 2, 0, 1, 1,
  0, 3, 1, 0, 0,
];

// Path tiles of the intended solution and their rotations.
export const SOLUTION: ReadonlyMap<number, number> = new Map([
  [5, 1],
  [6, 2],
  [11, 0],
  [16, 0],
  [17, 1],
  [18, 3],
  [13, 1],
  [14, 2],
  [19, 0],
]);

export const STAGE: EngineStage = {
  cols: 5,
  rows: 5,
  tiles: TILES,
  batteryRow: 1,
  engineRow: 3,
  initialRotations: INITIAL,
};
