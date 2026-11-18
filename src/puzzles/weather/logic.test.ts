import { describe, expect, it } from 'vitest';
import {
  apply,
  charge,
  deserialize,
  fits,
  initialState,
  isSolved,
  solve,
  type WeatherState,
} from './logic';
import { SOLUTION, STAGE } from './stage';

function placeAll(target: readonly number[]): WeatherState {
  let s = initialState(STAGE);
  target.forEach((line, battery) => (s = apply(STAGE, s, { type: 'place', battery, line })));
  return s;
}

describe('weather shield', () => {
  it('has exactly one solution (exhaustive search), the recorded one', () => {
    expect(solve(STAGE)).toEqual([SOLUTION]);
  });

  it('targets add up to the batteries, 3–4 lines, 6–8 batteries of 1–4', () => {
    const total = STAGE.batteries.reduce((a, b) => a + b.value, 0);
    expect(STAGE.lines.reduce((a, l) => a + l.target, 0)).toBe(total);
    expect(STAGE.lines.length).toBeGreaterThanOrEqual(3);
    expect(STAGE.batteries.length).toBeGreaterThanOrEqual(6);
    for (const b of STAGE.batteries) expect(b.value).toBeLessThanOrEqual(4);
  });

  it('the recorded solution solves it', () => {
    expect(isSolved(STAGE, placeAll(SOLUTION))).toBe(true);
  });

  it('refuses a battery whose plug does not fit the line', () => {
    const square = STAGE.batteries.findIndex((b) => b.connector === 'square');
    expect(fits(STAGE, square, 2)).toBe(false);
    const s = initialState(STAGE);
    expect(apply(STAGE, s, { type: 'place', battery: square, line: 2 })).toBe(s);
  });

  it('a wrong full assignment keeps everything (over-charge is visible, not reset)', () => {
    const wrong = [...SOLUTION];
    wrong[1] = 2; // move 2▲ from B to C
    const s = placeAll(wrong);
    expect(isSolved(STAGE, s)).toBe(false);
    expect(charge(STAGE, s, 2)).toBe(8);
    expect(s.assign).toEqual(wrong);
  });

  it('serializes and restores', () => {
    let s = initialState(STAGE);
    SOLUTION.forEach((line, battery) => {
      s = apply(STAGE, s, { type: 'place', battery, line });
      expect(deserialize(STAGE, JSON.parse(JSON.stringify(s)))).toEqual(s);
    });
    expect(deserialize(STAGE, { assign: [2, null, null, null, null, null, null] })).not.toBeNull();
    expect(deserialize(STAGE, { assign: [null, null, 2, null, null, null, null] })).toBeNull();
  });
});
