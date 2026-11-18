import type { RouteStage } from './logic';

/**
 * 5×5 village. Trees at cells 2, 8 and 17; the stable is bottom-left (cell 20).
 *
 *   H H T H H
 *   H H H T H
 *   H H H H H
 *   H H T H H
 *   S H H H H
 *
 * Exactly one route visits all 21 houses (solver, logic.test.ts):
 * 20 → 15 → 10 → 5 → 0 → 1 → 6 → 7 → 12 → 11 → 16 → 21 → 22 → 23 → 24 → 19 → 18 → 13 → 14 → 9 → 4 → 3.
 * 21 moves; most players try 2–4 dead ends first, 1–2 minutes.
 */
export const STAGE: RouteStage = {
  cols: 5,
  rows: 5,
  blocked: [2, 8, 17],
  start: 20,
};

export const SOLUTION: readonly number[] = [
  20, 15, 10, 5, 0, 1, 6, 7, 12, 11, 16, 21, 22, 23, 24, 19, 18, 13, 14, 9, 4, 3,
];
