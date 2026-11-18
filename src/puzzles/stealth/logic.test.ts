import { describe, expect, it } from 'vitest';
import {
  apply,
  deserialize,
  initialState,
  isSolved,
  solve,
  trace,
  type MirrorState,
} from './logic';
import { SOLUTION, STAGE } from './stage';

function placeSolution(): MirrorState {
  let s = initialState(STAGE);
  SOLUTION.forEach((m, index) => {
    s = apply(STAGE, s, { type: 'place', index, r: m.r, c: m.c });
    if (m.o === '\\') s = apply(STAGE, s, { type: 'flip', index });
  });
  return s;
}

describe('stealth mirrors', () => {
  it('is solvable with three mirrors and not with fewer', () => {
    expect(solve(STAGE, 2)).toHaveLength(0);
    const all = solve(STAGE, 3);
    console.info(`stealth: ${all.length} layouts`);
    expect(all.length).toBeGreaterThan(0);
    expect(all.length).toBeLessThanOrEqual(5);
  });

  it('the recorded solution lights the sensor', () => {
    expect(isSolved(STAGE, placeSolution())).toBe(true);
  });

  it('with no mirrors the beam stops at the first crate', () => {
    expect(trace(STAGE, []).end).toBe('crate');
  });

  it('always ends (mirrors are reversible, so a beam from the edge cannot loop)', () => {
    for (const layout of solve({ ...STAGE, crates: [] }, 2).slice(0, 200)) {
      expect(['edge', 'crate', 'sensor']).toContain(trace(STAGE, layout).end);
    }
  });

  it('a wrong placement keeps the other mirrors', () => {
    let s = placeSolution();
    s = apply(STAGE, s, { type: 'flip', index: 2 });
    expect(isSolved(STAGE, s)).toBe(false);
    expect(s.mirrors[0]).toEqual({ r: 1, c: 1, o: '\\' });
    expect(s.mirrors[1]).toEqual({ r: 2, c: 1, o: '\\' });
  });

  it('cannot place on crates or on another mirror; remove returns to the tray', () => {
    let s = apply(STAGE, initialState(STAGE), { type: 'place', index: 0, r: 1, c: 2 });
    expect(s.mirrors[0]).toBeNull();
    s = apply(STAGE, s, { type: 'place', index: 0, r: 0, c: 0 });
    expect(apply(STAGE, s, { type: 'place', index: 1, r: 0, c: 0 })).toBe(s);
    expect(apply(STAGE, s, { type: 'remove', index: 0 }).mirrors[0]).toBeNull();
  });

  it('serializes and restores', () => {
    let s = initialState(STAGE);
    SOLUTION.forEach((m, index) => {
      s = apply(STAGE, s, { type: 'place', index, r: m.r, c: m.c });
      expect(deserialize(STAGE, JSON.parse(JSON.stringify(s)))).toEqual(s);
      s = apply(STAGE, s, { type: 'flip', index });
      expect(deserialize(STAGE, JSON.parse(JSON.stringify(s)))).toEqual(s);
    });
    expect(deserialize(STAGE, { mirrors: [{ r: 1, c: 2, o: '/' }, null, null] })).toBeNull();
  });
});
