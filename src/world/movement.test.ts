import { describe, expect, it } from 'vitest';
import { advance, type MoverParams, type MoverState } from './movement';

const params: MoverParams = {
  maxSpeed: 5,
  accel: 28,
  decel: 36,
  turnRate: 12,
  radius: 0.45,
  colliders: [],
  bounds: { rx: 1000, rz: 1000 },
};
const rest: MoverState = { x: 0, z: 0, vx: 0, vz: 0, facing: 0 };

function run(fps: number, seconds: number, input = { x: 1, z: 0 }) {
  let state = rest;
  let carry = 0;
  const frames = Math.round(seconds * fps);
  for (let i = 0; i < frames; i++)
    ({ state, carry } = advance(state, input, params, 1 / fps, carry));
  return state;
}

describe('movement', () => {
  it('feels the same at 30, 60 and 120 fps', () => {
    const a = run(30, 1);
    const b = run(60, 1);
    const c = run(120, 1);
    expect(Math.abs(a.x - b.x)).toBeLessThan(0.05);
    expect(Math.abs(b.x - c.x)).toBeLessThan(0.05);
  });

  it('accelerates (no instant start) and reaches top speed', () => {
    let state = rest;
    ({ state } = advance(state, { x: 1, z: 0 }, params, 1 / 60, 0));
    expect(state.vx).toBeGreaterThan(0);
    expect(state.vx).toBeLessThan(5);
    expect(run(60, 1).vx).toBeCloseTo(5, 1);
  });

  it('decelerates to rest (no ice skating, no instant stop)', () => {
    let state = run(60, 1);
    let carry = 0;
    ({ state, carry } = advance(state, { x: 0, z: 0 }, params, 1 / 60, carry));
    expect(state.vx).toBeGreaterThan(0);
    for (let i = 0; i < 30; i++)
      ({ state, carry } = advance(state, { x: 0, z: 0 }, params, 1 / 60, carry));
    expect(state.vx).toBe(0);
  });

  it('turns to face the direction of motion smoothly', () => {
    let state = rest;
    let carry = 0;
    ({ state, carry } = advance(state, { x: 1, z: 0 }, params, 1 / 60, carry));
    expect(state.facing).toBeGreaterThan(0);
    expect(state.facing).toBeLessThan(Math.PI / 2);
    for (let i = 0; i < 30; i++)
      ({ state, carry } = advance(state, { x: 1, z: 0 }, params, 1 / 60, carry));
    expect(state.facing).toBeCloseTo(Math.PI / 2, 3);
  });

  it('caps catch-up after a long stall', () => {
    const { state } = advance({ ...rest, vx: 5 }, { x: 1, z: 0 }, params, 5, 0);
    expect(state.x).toBeLessThanOrEqual(5 * 0.25 + 1e-6);
  });
});
