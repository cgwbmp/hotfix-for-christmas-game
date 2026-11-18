import { describe, expect, it } from 'vitest';
import {
  apply,
  deductionRounds,
  deserialize,
  initialState,
  isFull,
  isSolved,
  solutions,
  type GiftState,
} from './logic';
import { CARDS, STAGE } from './stage';

const N = STAGE.solution.length;

describe('gift list', () => {
  it('has six children and exactly one solution (all 720 assignments), the recorded one', () => {
    expect(N).toBe(6);
    expect(solutions(STAGE)).toEqual([STAGE.solution]);
  });

  it('every clue is needed', () => {
    for (let i = 0; i < STAGE.clues.length; i++) {
      const fewer = { ...STAGE, clues: STAGE.clues.filter((_, j) => j !== i) };
      expect(solutions(fewer).length, `clue ${i + 1} is redundant`).toBeGreaterThan(1);
    }
  });

  it('step-by-step reasoning finishes it, in several rounds (not all at once)', () => {
    const rounds = deductionRounds(STAGE);
    console.info(`gift list: placements per reasoning round ${JSON.stringify(rounds)}`);
    expect(rounds).not.toBeNull();
    expect(rounds!.length).toBeGreaterThanOrEqual(3);
    expect(rounds![0]).toBeLessThanOrEqual(2);
  });

  it('clues fit on one card per child, at most five cards', () => {
    expect(CARDS.length).toBeLessThanOrEqual(5);
    expect(new Set(CARDS.map((c) => c.child)).size).toBe(CARDS.length);
  });

  it('the recorded solution solves it', () => {
    let s: GiftState = initialState(STAGE);
    STAGE.solution.forEach((gift, child) => (s = apply(s, { type: 'place', gift, child })));
    expect(isSolved(STAGE, s)).toBe(true);
  });

  it('a full wrong assignment is kept, not solved', () => {
    let s = initialState(STAGE);
    for (let i = 0; i < N; i++) s = apply(s, { type: 'place', gift: i, child: i });
    expect(isFull(s)).toBe(true);
    expect(isSolved(STAGE, s)).toBe(false);
    expect(s.assign).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it('placing a gift moves it from its previous child', () => {
    let s = apply(initialState(STAGE), { type: 'place', gift: 2, child: 0 });
    s = apply(s, { type: 'place', gift: 2, child: 5 });
    expect(s.assign).toEqual([null, null, null, null, null, 2]);
    expect(apply(s, { type: 'clear', child: 5 }).assign).toEqual(Array(N).fill(null));
  });

  it('serializes and restores', () => {
    let s = initialState(STAGE);
    for (const [gift, child] of [
      [1, 4],
      [5, 1],
      [0, 0],
    ] as const) {
      s = apply(s, { type: 'place', gift, child });
      expect(deserialize(STAGE, JSON.parse(JSON.stringify(s)))).toEqual(s);
    }
    expect(deserialize(STAGE, { assign: [1, 1, null, null, null, null] })).toBeNull();
    expect(deserialize(STAGE, { assign: [null, null, null, null] })).toBeNull();
  });
});
