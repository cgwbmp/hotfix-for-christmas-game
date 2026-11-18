import { describe, expect, it } from 'vitest';
import {
  apply,
  deserialize,
  houseCount,
  initialState,
  isSolved,
  solve,
  type RouteState,
} from './logic';
import { SOLUTION, STAGE } from './stage';

function walk(cells: readonly number[]): RouteState {
  let s = initialState(STAGE);
  for (const cell of cells.slice(1)) s = apply(STAGE, s, { type: 'extend', cell });
  return s;
}

describe('route map', () => {
  it('has exactly one route through every house', () => {
    const routes = solve(STAGE);
    console.info(`route: ${routes.length} solution(s)`);
    expect(routes).toEqual([SOLUTION]);
    expect(SOLUTION).toHaveLength(houseCount(STAGE));
  });

  it('the recorded route solves it', () => {
    expect(isSolved(STAGE, walk(SOLUTION))).toBe(true);
  });

  it('refuses revisits, jumps and trees', () => {
    const s = walk(SOLUTION.slice(0, 4));
    expect(apply(STAGE, s, { type: 'extend', cell: SOLUTION[1]! })).toBe(s); // revisit
    expect(apply(STAGE, s, { type: 'extend', cell: 24 })).toBe(s); // not adjacent
    const nearTree = walk([20, 21, 16]);
    expect(apply(STAGE, nearTree, { type: 'extend', cell: 17 })).toBe(nearTree);
  });

  it('a dead end keeps the path; rewinding cuts back to a visited house', () => {
    let s = walk([20, 21, 22, 23, 24]);
    expect(isSolved(STAGE, s)).toBe(false);
    expect(s.path).toEqual([20, 21, 22, 23, 24]);
    s = apply(STAGE, s, { type: 'rewind', cell: 21 });
    expect(s.path).toEqual([20, 21]);
  });

  it('serializes and restores', () => {
    for (const n of [1, 5, 12, 21]) {
      const s = walk(SOLUTION.slice(0, n));
      expect(deserialize(STAGE, JSON.parse(JSON.stringify(s)))).toEqual(s);
    }
    expect(deserialize(STAGE, { path: [20, 24] })).toBeNull();
  });
});
