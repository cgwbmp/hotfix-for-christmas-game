import { describe, expect, it } from 'vitest';
import {
  apply,
  binOf,
  deserialize,
  fittingBehaviours,
  fittingSortings,
  initialState,
  isSolved,
  type FilterState,
} from './logic';
import { STAGE } from './stage';

function sortAll(): FilterState {
  let s = initialState(STAGE);
  STAGE.items.forEach(
    (p, item) => (s = apply(STAGE, s, { type: 'place', item, bin: binOf(STAGE, p) })),
  );
  return s;
}

describe('naughty-or-nice filter', () => {
  it('the examples admit exactly one rule from the candidate set', () => {
    const fits = fittingBehaviours(STAGE);
    console.info(`filter: rules fitting the examples: ${[...fits.values()].flat().join(' | ')}`);
    expect(fits.size).toBe(1);
    expect(fittingSortings(STAGE).size).toBe(1);
  });

  it('has ~10 examples, ~6 items, both bins used in each', () => {
    expect(STAGE.examples).toHaveLength(10);
    expect(STAGE.items).toHaveLength(6);
    expect(new Set(STAGE.examples.map((e) => e.bin)).size).toBe(2);
    expect(new Set(STAGE.items.map((p) => binOf(STAGE, p))).size).toBe(2);
  });

  it('the recorded solution plus a check solves it', () => {
    const s = apply(STAGE, sortAll(), { type: 'check' });
    expect(isSolved(STAGE, s)).toBe(true);
  });

  it('a wrong check reports only how many are wrong and keeps every placement', () => {
    let s = sortAll();
    // Put two packets in the wrong bin.
    for (const item of [0, 1]) {
      const wrong = binOf(STAGE, STAGE.items[item]!) === 'nice' ? 'naughty' : 'nice';
      s = apply(STAGE, s, { type: 'place', item, bin: wrong });
    }
    const placed = [...s.placed];
    s = apply(STAGE, s, { type: 'check' });
    expect(s.wrong).toBe(2);
    expect(s.placed).toEqual(placed);
    expect(isSolved(STAGE, s)).toBe(false);
  });

  it('check needs every packet placed; moving a packet clears the last result', () => {
    const s = initialState(STAGE);
    expect(apply(STAGE, s, { type: 'check' })).toBe(s);
    const checked = apply(STAGE, sortAll(), { type: 'check' });
    expect(apply(STAGE, checked, { type: 'unplace', item: 0 }).wrong).toBeNull();
  });

  it('serializes and restores', () => {
    let s = initialState(STAGE);
    for (const item of [0, 2, 4]) {
      s = apply(STAGE, s, { type: 'place', item, bin: 'nice' });
      expect(deserialize(STAGE, JSON.parse(JSON.stringify(s)))).toEqual(s);
    }
    expect(deserialize(STAGE, { placed: ['maybe'], wrong: null })).toBeNull();
  });
});
