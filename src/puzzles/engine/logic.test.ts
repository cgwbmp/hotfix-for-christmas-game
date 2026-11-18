import { describe, expect, it } from 'vitest';
import {
  BASE_MASK,
  apply,
  deserialize,
  initialState,
  isSolved,
  powered,
  rotateMask,
  solve,
  type EngineState,
} from './logic';
import { SOLUTION, STAGE } from './stage';

/** Taps that turn the initial state into the recorded solution. */
function solutionTaps(state: EngineState): number[] {
  const taps: number[] = [];
  for (const [i, rot] of SOLUTION) {
    const kind = STAGE.tiles[i]!;
    let r = state.rotations[i]!;
    while (rotateMask(BASE_MASK[kind], r) !== rotateMask(BASE_MASK[kind], rot)) {
      taps.push(i);
      r = (r + 1) % 4;
    }
  }
  return taps;
}

describe('engine puzzle', () => {
  it('rotates masks clockwise', () => {
    expect(rotateMask(BASE_MASK.corner, 1)).toBe(0b0110); // E|S
    expect(rotateMask(BASE_MASK.corner, 4)).toBe(BASE_MASK.corner);
  });

  it('the stage is solvable; solution count is small', () => {
    const solutions = solve(STAGE);
    console.info(`engine: ${solutions.length} solution path(s)`);
    expect(solutions.length).toBeGreaterThan(0);
    expect(solutions.length).toBeLessThanOrEqual(4);
  });

  it('starts unsolved and needs at least 6 deliberate tiles', () => {
    const s = initialState(STAGE);
    expect(isSolved(STAGE, s)).toBe(false);
    const wrongTiles = new Set(solutionTaps(s));
    console.info(`engine: ${wrongTiles.size} tiles to turn, ${solutionTaps(s).length} taps`);
    expect(wrongTiles.size).toBeGreaterThanOrEqual(6);
  });

  it('applying the recorded solution solves it', () => {
    let s = initialState(STAGE);
    for (const i of solutionTaps(s)) s = apply(STAGE, s, { type: 'rotate', index: i });
    expect(isSolved(STAGE, s)).toBe(true);
  });

  it('wrong taps keep the rest of the work', () => {
    let s = initialState(STAGE);
    const taps = solutionTaps(s);
    s = apply(STAGE, s, { type: 'rotate', index: taps[0]! });
    const before = [...s.rotations];
    s = apply(STAGE, s, { type: 'rotate', index: 0 }); // a wrong tile
    expect(s.rotations.filter((r, i) => r !== before[i])).toHaveLength(1);
    expect(s.rotations[taps[0]!]).toBe(before[taps[0]!]);
  });

  it('blocked and empty tiles do not rotate', () => {
    const s = initialState(STAGE);
    const blocked = STAGE.tiles.indexOf('block');
    expect(apply(STAGE, s, { type: 'rotate', index: blocked })).toBe(s);
  });

  it('serializes and restores mid-puzzle states', () => {
    let s = initialState(STAGE);
    for (const i of solutionTaps(s).slice(0, 7)) {
      s = apply(STAGE, s, { type: 'rotate', index: i });
      expect(deserialize(STAGE, JSON.parse(JSON.stringify(s)))).toEqual(s);
    }
    expect(deserialize(STAGE, { rotations: [1] })).toBeNull();
    expect(deserialize(STAGE, null)).toBeNull();
  });

  it('power reaches the first tile only when it faces the battery', () => {
    const s = initialState(STAGE);
    const first = STAGE.batteryRow * STAGE.cols;
    expect(powered(STAGE, s).size).toBe(0);
    expect(powered(STAGE, apply(STAGE, s, { type: 'rotate', index: first })).has(first)).toBe(true);
  });
});
