import { describe, expect, it } from 'vitest';
import {
  PADS,
  apply,
  deserialize,
  initialState,
  isSolved,
  serialize,
  type SequenceState,
} from './logic';
import { STAGE, STEP_MS } from './stage';

function playRound(s: SequenceState): SequenceState {
  let next = apply(STAGE, s, { type: 'watched' });
  for (let i = 0; i < s.length; i++)
    next = apply(STAGE, next, { type: 'press', pad: STAGE.sequence[i]! });
  return next;
}

describe('stabilizers sequence', () => {
  it('validates the fixed sequence', () => {
    const seq = STAGE.sequence;
    expect(seq.length).toBeGreaterThanOrEqual(6);
    expect(seq.length).toBeLessThanOrEqual(7);
    for (let p = 0; p < PADS; p++) expect(seq).toContain(p);
    for (let i = 2; i < seq.length; i++)
      expect(seq[i] === seq[i - 1] && seq[i] === seq[i - 2]).toBe(false);
    expect(STEP_MS).toBeGreaterThanOrEqual(600);
  });

  it('the recorded solution (repeat each round) solves it', () => {
    let s = initialState(STAGE);
    let rounds = 0;
    while (!isSolved(STAGE, s) && rounds < 20) {
      s = playRound(s);
      rounds++;
    }
    expect(isSolved(STAGE, s)).toBe(true);
    expect(rounds).toBe(STAGE.sequence.length - STAGE.startLength + 1);
  });

  it('a wrong press replays the current round, never back to round one', () => {
    let s = playRound(initialState(STAGE)); // now length 4
    s = apply(STAGE, s, { type: 'watched' });
    s = apply(STAGE, s, { type: 'press', pad: STAGE.sequence[0]! });
    s = apply(STAGE, s, { type: 'press', pad: (STAGE.sequence[1]! + 1) % PADS });
    expect(s).toMatchObject({ length: 4, phase: 'watch', input: [], misses: 1 });
  });

  it('ignores presses while watching', () => {
    const s = initialState(STAGE);
    expect(apply(STAGE, s, { type: 'press', pad: 0 })).toBe(s);
  });

  it('serializes and restores mid-puzzle (restored rounds replay first)', () => {
    let s = initialState(STAGE);
    for (let r = 0; r < 3; r++) {
      s = playRound(s);
      const back = deserialize(STAGE, JSON.parse(JSON.stringify(serialize(s))));
      expect(back).toEqual({ ...s, phase: 'watch', input: [] });
    }
    expect(deserialize(STAGE, { length: 99 })).toBeNull();
  });
});
