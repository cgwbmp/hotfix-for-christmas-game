import type { CodeStage } from './logic';

/**
 * Symbols: 0 star, 1 tree, 2 bell, 3 snowflake, 4 gift, 5 moon.
 * The code: snowflake, star, moon, bell. No repeats.
 * A player who always guesses something consistent with the feedback needs at most
 * 4–6 guesses from five different openings (logic.test.ts); people take ~6–8.
 * Intended solution: guess 3 0 5 2.
 */
export const STAGE: CodeStage = {
  code: [3, 0, 5, 2],
};
