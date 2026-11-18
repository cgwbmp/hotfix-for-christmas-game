import { describe, expect, it } from 'vitest';
import {
  LENGTH,
  apply,
  consistentPlayer,
  deserialize,
  initialState,
  isSolved,
  score,
  type CodeState,
} from './logic';
import { STAGE } from './stage';

function guess(s: CodeState, code: number[]): CodeState {
  for (const symbol of code) s = apply(STAGE, s, { type: 'add', symbol });
  return apply(STAGE, s, { type: 'submit' });
}

describe('comms code', () => {
  it('scores right-place and wrong-place symbols, with repeats handled', () => {
    expect(score([3, 0, 5, 2], [3, 0, 5, 2])).toEqual({ exact: 4, near: 0 });
    expect(score([3, 0, 5, 2], [0, 3, 2, 5])).toEqual({ exact: 0, near: 4 });
    expect(score([3, 0, 5, 2], [3, 3, 3, 3])).toEqual({ exact: 1, near: 0 });
    expect(score([3, 0, 5, 2], [1, 4, 1, 4])).toEqual({ exact: 0, near: 0 });
  });

  it('a consistent-guess player solves it in ≤ 8 guesses from several openings', () => {
    const openings = [
      [0, 1, 2, 3],
      [1, 2, 3, 4],
      [5, 4, 3, 2],
      [0, 0, 1, 1],
      [2, 4, 1, 0],
    ];
    const counts = openings.map((o) => consistentPlayer(STAGE, o));
    console.info(
      `comms: guesses needed per opening: ${counts.join(', ')} (max ${Math.max(...counts)})`,
    );
    expect(Math.max(...counts)).toBeLessThanOrEqual(8);
    expect(Math.min(...counts)).toBeGreaterThanOrEqual(3);
  });

  it('the recorded solution solves it', () => {
    expect(isSolved(STAGE, guess(initialState(), [...STAGE.code]))).toBe(true);
  });

  it('wrong guesses keep the full history; no guess limit', () => {
    let s = initialState();
    for (let i = 0; i < 12; i++) s = guess(s, [1, 1, 4, 4]);
    expect(s.history).toHaveLength(12);
    s = guess(s, [...STAGE.code]);
    expect(isSolved(STAGE, s)).toBe(true);
  });

  it('submit needs all four slots; clear empties one slot', () => {
    let s = apply(STAGE, initialState(), { type: 'add', symbol: 1 });
    expect(apply(STAGE, s, { type: 'submit' })).toBe(s);
    s = apply(STAGE, s, { type: 'clear', slot: 0 });
    expect(s.current).toEqual(Array(LENGTH).fill(null));
  });

  it('serializes and restores (feedback recomputed)', () => {
    let s = guess(initialState(), [0, 1, 2, 3]);
    s = apply(STAGE, s, { type: 'add', symbol: 5 });
    const raw = JSON.parse(JSON.stringify(s));
    expect(deserialize(STAGE, raw)).toEqual(s);
    raw.history[0].exact = 4;
    expect(deserialize(STAGE, raw)).toEqual(s);
  });
});
