import type { SequenceStage } from './logic';

/**
 * The one hand-made sequence. Pads: 0 star (top), 1 bell (right), 2 moon (bottom),
 * 3 tree (left). Rounds of 3, 4, 5, 6 and 7 steps; five rounds, 25 presses in
 * total, about 1–1.5 minutes with the calm 750 ms playback.
 * Intended solution: repeat each round as shown.
 */
export const STAGE: SequenceStage = {
  sequence: [2, 0, 3, 3, 1, 0, 2],
  startLength: 3,
};

export const STEP_MS = 750;
