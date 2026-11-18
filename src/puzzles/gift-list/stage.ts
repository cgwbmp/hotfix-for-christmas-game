import type { Clue, GiftStage } from './logic';

/**
 * Six children, left to right: 0 bobble hat, 1 round glasses, 2 pigtails, 3 cap,
 * 4 earmuffs, 5 bow. Six gifts: 0 sled, 1 teddy, 2 drum, 3 kite, 4 book, 5 ball.
 *
 * Clue cards (one per child, pictures plus a sentence):
 *   cap ✔ book
 *   bobble hat ✘ ball
 *   pigtails ✘ ball, teddy, drum
 *   earmuffs ✘ ball, drum
 *   bow ✘ ball, teddy, kite, drum
 * Reasoning: the cap has the book. Only glasses can have the ball. The bow girl
 * can only have the sled; then pigtails the kite; earmuffs the teddy; the bobble
 * hat the drum. Every clue is needed and simple step-by-step reasoning finishes it
 * (logic.test.ts).
 * Owner decisions 2026-11-18: direct clues only (positional clues were not obvious),
 * then six children (four was too simple).
 * Intended solution: bobble hat → drum, glasses → ball, pigtails → kite, cap → book,
 * earmuffs → teddy, bow → sled. 6 placements; 1–2 minutes.
 */
export interface ClueCard {
  child: number;
  type: 'yes' | 'no';
  gifts: readonly number[];
}

export const CARDS: readonly ClueCard[] = [
  { child: 3, type: 'yes', gifts: [4] },
  { child: 0, type: 'no', gifts: [5] },
  { child: 2, type: 'no', gifts: [5, 1, 2] },
  { child: 4, type: 'no', gifts: [5, 2] },
  { child: 5, type: 'no', gifts: [5, 1, 3, 2] },
];

export const STAGE: GiftStage = {
  clues: CARDS.flatMap((card) =>
    card.gifts.map((gift): Clue => ({ type: card.type, child: card.child, gift })),
  ),
  solution: [2, 5, 3, 4, 1, 0],
};
