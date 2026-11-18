import type { Block, NavStage } from './logic';

/**
 * 6×6 sky. The sleigh starts bottom-left facing north; the star is at row 1, column 4.
 * Clouds and chimneys block 8 cells. 7 program slots: the route needs 12 moves,
 * so it only fits with the loop block (no loop-free program reaches the star).
 * Exactly one program works (solver, logic.test.ts):
 *   forward, right, forward, forward, left, forward, loop
 * One pass moves the sleigh 2 up and 2 right; the loop runs it a second time.
 * The finale puzzle: ~3 minutes, several runs that crash first.
 */
export const STAGE: NavStage = {
  cols: 6,
  rows: 6,
  start: { r: 5, c: 0, heading: 0 },
  goal: { r: 1, c: 4 },
  obstacles: [
    { r: 1, c: 3 },
    { r: 5, c: 4 },
    { r: 3, c: 5 },
    { r: 5, c: 1 },
    { r: 1, c: 5 },
    { r: 0, c: 2 },
    { r: 0, c: 0 },
    { r: 4, c: 5 },
  ],
  slots: 7,
};

export const SOLUTION: readonly Block[] = ['F', 'R', 'F', 'F', 'L', 'F', 'LOOP'];

/** Obstacles alternate between clouds and chimneys (decoration only). */
export const CHIMNEYS = new Set(['5,4', '5,1', '4,5']);
