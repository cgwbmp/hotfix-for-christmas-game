import { describe, expect, it } from 'vitest';
import { STATION_IDS } from '../game/stations';
import { arrowTargets, plaqueState } from './plaqueRules';

const EIGHT = STATION_IDS.filter((id) => id !== 'navigation');

describe('plaque and arrow visibility', () => {
  it('eight hangars show ! from the start; navigation shows nothing', () => {
    for (const id of EIGHT) expect(plaqueState(id, [])).toBe('todo');
    expect(plaqueState('navigation', [])).toBe('hidden');
    expect(plaqueState('navigation', EIGHT.slice(1))).toBe('hidden');
  });

  it('solved hangars show a check', () => {
    expect(plaqueState('engine', ['engine'])).toBe('done');
  });

  it('navigation pops in after the other eight', () => {
    expect(plaqueState('navigation', EIGHT)).toBe('todo');
    expect(plaqueState('navigation', STATION_IDS)).toBe('done');
  });

  it('arrows point only at available unsolved hangars', () => {
    expect(arrowTargets(STATION_IDS, ['engine'])).toEqual(EIGHT.filter((id) => id !== 'engine'));
    expect(arrowTargets(STATION_IDS, EIGHT)).toEqual(['navigation']);
    expect(arrowTargets(STATION_IDS, STATION_IDS)).toEqual([]);
  });
});
