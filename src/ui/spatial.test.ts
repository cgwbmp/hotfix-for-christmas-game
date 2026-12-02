import { describe, expect, it } from 'vitest';
import { cycle, nearestTo, nextInDirection, type Box } from './spatial';

/** A grid of 40 px cells with 4 px gaps, row-major; `skip` leaves holes (disabled tiles). */
function grid(cols: number, rows: number, skip: number[] = []): (Box & { i: number })[] {
  const out: (Box & { i: number })[] = [];
  for (let i = 0; i < cols * rows; i++)
    if (!skip.includes(i))
      out.push({ i, x: (i % cols) * 44, y: Math.floor(i / cols) * 44, w: 40, h: 40 });
  return out;
}

const step = (
  boxes: (Box & { i: number })[],
  from: number,
  dir: Parameters<typeof nextInDirection>[2],
) => {
  const at = boxes.find((b) => b.i === from)!;
  const next = nextInDirection(at, boxes, dir);
  return next < 0 ? -1 : boxes[next]!.i;
};

describe('keyboard cursor geometry (T-080)', () => {
  it('moves cell by cell in a grid, in all four directions', () => {
    const g = grid(4, 3);
    expect(step(g, 5, 'right')).toBe(6);
    expect(step(g, 5, 'left')).toBe(4);
    expect(step(g, 5, 'up')).toBe(1);
    expect(step(g, 5, 'down')).toBe(9);
  });

  it('stops at the edges instead of wrapping', () => {
    const g = grid(4, 3);
    expect(step(g, 3, 'right')).toBe(-1);
    expect(step(g, 0, 'up')).toBe(-1);
    expect(step(g, 8, 'left')).toBe(-1);
    expect(step(g, 11, 'down')).toBe(-1);
  });

  it('jumps over holes (disabled or missing pieces) along the same row or column', () => {
    const g = grid(5, 3, [6, 7]);
    expect(step(g, 5, 'right')).toBe(8);
    expect(step(g, 1, 'down')).toBe(11);
  });

  it('jumps over holes in a grid whose cells touch (no gaps between them)', () => {
    const touching = grid(5, 5, [17]).map((b) => ({
      ...b,
      x: (b.i % 5) * 40,
      y: Math.floor(b.i / 5) * 40,
    }));
    expect(step(touching, 22, 'up')).toBe(12);
    expect(step(touching, 16, 'right')).toBe(18);
  });

  it('prefers a piece in line over a nearer one off to the side', () => {
    const from = { x: 0, y: 0, w: 40, h: 40 };
    const inLine = { x: 200, y: 0, w: 40, h: 40 };
    const diagonal = { x: 60, y: 120, w: 40, h: 40 };
    expect(nextInDirection(from, [diagonal, inLine], 'right')).toBe(1);
  });

  it('reaches a row of a different size below (a tray under a board)', () => {
    const board = grid(6, 1);
    const tray = [
      { x: 30, y: 120, w: 60, h: 60 },
      { x: 150, y: 120, w: 60, h: 60 },
    ];
    expect(nextInDirection(board[4]!, tray, 'down')).toBe(1);
    expect(nextInDirection(tray[0]!, board, 'up')).toBe(1);
  });

  it('finds the nearest piece to put a lost cursor back', () => {
    const g = grid(3, 3);
    expect(g[nearestTo(100, 50, g)]!.i).toBe(5);
    expect(nearestTo(0, 0, [])).toBe(-1);
  });

  it('cycles Tab order with wrap-around both ways', () => {
    expect(cycle(3, 2, false)).toBe(0);
    expect(cycle(3, 0, true)).toBe(2);
    expect(cycle(3, -1, false)).toBe(0);
    expect(cycle(3, -1, true)).toBe(2);
    expect(cycle(0, 0, false)).toBe(-1);
  });
});
