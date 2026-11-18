import { describe, expect, it } from 'vitest';
import {
  apply,
  deserialize,
  initialState,
  isSolved,
  run,
  solve,
  type Block,
  type NavState,
} from './logic';
import { SOLUTION, STAGE } from './stage';

function program(blocks: readonly (Block | null)[]): NavState {
  let s = initialState(STAGE);
  blocks.forEach((b, slot) => {
    if (b) s = apply(STAGE, s, { type: 'set', slot, block: b });
  });
  return s;
}

describe('navigation program', () => {
  it('exactly one program reaches the star, and it needs the loop', () => {
    const all = solve(STAGE);
    console.info(`navigation: ${all.length} solution(s)`);
    expect(all).toEqual([SOLUTION]);
    expect(solve(STAGE, ['F', 'L', 'R'])).toEqual([]);
  });

  it('the recorded program solves it on run', () => {
    expect(isSolved(STAGE, apply(STAGE, program(SOLUTION), { type: 'run' }))).toBe(true);
  });

  it('a crash stops the sleigh there and marks the failing block; the program stays', () => {
    const blocks: Block[] = ['F', 'F', 'F', 'F', 'F', 'F', 'F'];
    const s = apply(STAGE, program(blocks), { type: 'run' });
    expect(s.lastRun?.outcome).toBe('crash');
    expect(s.lastRun?.failSlot).toBe(4); // (0,0) is a cloud: the 5th forward
    expect(s.lastRun?.steps.at(-1)).toMatchObject({ r: 1, c: 0 });
    expect(s.program).toEqual(blocks);
    expect(isSolved(STAGE, s)).toBe(false);
  });

  it('a program that ends early marks its last block', () => {
    const r = run(STAGE, ['F', null, null]);
    expect(r).toMatchObject({ outcome: 'short', failSlot: 0 });
  });

  it('the loop runs the program again only once', () => {
    const r = run({ ...STAGE, obstacles: [] }, ['F', 'LOOP']);
    expect(r.steps.filter((s) => s.slot === 0)).toHaveLength(2);
  });

  it('reorders by move; editing clears the last run', () => {
    let s = apply(STAGE, program(['F', 'R', 'L']), { type: 'run' });
    s = apply(STAGE, s, { type: 'move', from: 0, to: 2 });
    expect(s.program.slice(0, 3)).toEqual(['R', 'L', 'F']);
    expect(s.lastRun).toBeNull();
  });

  it('serializes and restores', () => {
    for (let n = 1; n <= SOLUTION.length; n++) {
      const s = program(SOLUTION.slice(0, n));
      expect(deserialize(STAGE, JSON.parse(JSON.stringify({ program: s.program })))).toEqual(s);
    }
    expect(deserialize(STAGE, { program: ['F'] })).toBeNull();
  });
});
