/**
 * Keyboard cursor geometry (T-080): which piece an arrow key moves to. Pure, so it is unit-tested
 * without a browser; the puzzle shell feeds it the pieces' screen boxes.
 */

export type Direction = 'up' | 'down' | 'left' | 'right';

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const ARROW_KEYS: Readonly<Record<string, Direction>> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
};

/**
 * The box an arrow press lands on, or -1 if nothing lies that way (no wrap-around). A box counts
 * only if its centre is past the current one's centre in that direction. Boxes in line with the
 * current one (overlapping it across the direction of travel) come first, nearest first, so a grid
 * moves cell by cell and jumps over holes; only if none is in line does the nearest other box win.
 */
export function nextInDirection(from: Box, boxes: readonly Box[], dir: Direction): number {
  const fx = from.x + from.w / 2;
  const fy = from.y + from.h / 2;
  const across = dir === 'left' || dir === 'right';
  let best = -1;
  let bestScore = Infinity;
  boxes.forEach((b, i) => {
    const bx = b.x + b.w / 2;
    const by = b.y + b.h / 2;
    const along = { right: bx - fx, left: fx - bx, down: by - fy, up: fy - by }[dir];
    if (along < 1) return;
    // How much the two boxes share across the direction of travel (negative: the gap between).
    // In line means a real overlap, not cells that merely touch.
    const shared = across
      ? Math.min(from.y + from.h, b.y + b.h) - Math.max(from.y, b.y)
      : Math.min(from.x + from.w, b.x + b.w) - Math.max(from.x, b.x);
    const inLine = shared > 0.25 * Math.min(across ? from.h : from.w, across ? b.h : b.w);
    const offCentre = across ? Math.abs(by - fy) : Math.abs(bx - fx);
    const score = inLine
      ? along + offCentre * 0.25
      : 1e6 + along + Math.max(0, -shared) * 2 + offCentre * 0.5;
    if (score < bestScore) {
      bestScore = score;
      best = i;
    }
  });
  return best;
}

/** The box whose centre is nearest a point, or -1 for none. Puts a lost cursor back nearby. */
export function nearestTo(x: number, y: number, boxes: readonly Box[]): number {
  let best = -1;
  let bestD = Infinity;
  boxes.forEach((b, i) => {
    const d = Math.hypot(b.x + b.w / 2 - x, b.y + b.h / 2 - y);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  });
  return best;
}

/** Tab order inside a focus trap: the next index, wrapping at both ends. -1 when the list is empty. */
export function cycle(length: number, current: number, back: boolean): number {
  if (length === 0) return -1;
  if (current < 0) return back ? length - 1 : 0;
  return (current + (back ? -1 : 1) + length) % length;
}
