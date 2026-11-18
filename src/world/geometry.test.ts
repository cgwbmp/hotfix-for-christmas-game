import { describe, expect, it } from 'vitest';
import { move, resolveCircleBox, type Box } from './geometry';

const BIG = { rx: 1000, rz: 1000 };
const wall: Box = { x: 0, z: 0, hw: 2, hd: 0.2 };

describe('collision', () => {
  it('pushes a circle out of a wall face', () => {
    const out = resolveCircleBox({ x: 0, z: 0.5 }, 0.45, wall)!;
    expect(out.z).toBeCloseTo(0.65);
    expect(out.x).toBeCloseTo(0);
  });

  it('pushes out of a corner along the diagonal', () => {
    const out = resolveCircleBox({ x: 2.1, z: 0.3 }, 0.45, wall)!;
    expect(Math.hypot(out.x - 2, out.z - 0.2)).toBeCloseTo(0.45);
  });

  it('slides along a wall when moving diagonally into it', () => {
    const p = move({ x: -1, z: 1 }, { x: 1, z: -1 }, 0.45, [wall], BIG);
    expect(p.x).toBeCloseTo(0, 1); // kept the sideways part of the motion
    expect(p.z).toBeCloseTo(0.65, 2); // stopped at the wall
  });

  it('does not tunnel through a thin wall at max speed and very low fps', () => {
    // 5 m/s at 4 fps = 1.25 m per frame, wall is 0.4 m thick.
    const p = move({ x: 0, z: 1 }, { x: 0, z: -1.25 * 2 }, 0.45, [wall], BIG);
    expect(p.z).toBeGreaterThan(0.2);
  });

  it('handles rotated boxes', () => {
    const rotated: Box = { x: 0, z: 0, hw: 2, hd: 0.2, rot: Math.PI / 2 };
    // Rotated 90°, the wall now runs along z.
    const out = resolveCircleBox({ x: 0.5, z: 0 }, 0.45, rotated)!;
    expect(out.x).toBeCloseTo(0.65);
  });

  it('settles between two boxes forming a corner', () => {
    const boxes: Box[] = [wall, { x: 2, z: 2, hw: 0.2, hd: 2 }];
    const p = move({ x: 1, z: 1 }, { x: 3, z: -3 }, 0.45, boxes, BIG);
    expect(p.x).toBeLessThanOrEqual(1.8 - 0.45 + 1e-6);
    expect(p.z).toBeGreaterThanOrEqual(0.2 + 0.45 - 1e-6);
  });
});
