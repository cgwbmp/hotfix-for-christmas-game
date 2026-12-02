import type { Page } from '@playwright/test';
import { ARROW_KEYS, nextInDirection, type Box } from '../../../src/ui/spatial';

/** What the puzzle cursor can land on (`FOCUSABLE` in src/ui/useFocusTrap.ts). */
const FOCUSABLE =
  'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

interface Board {
  /** Index of the focused piece, or -1 when focus is off the board. */
  active: number;
  items: { id: string; box: Box }[];
}

/** The open puzzle's board as the cursor sees it (`useBoardCursor` in src/puzzles/keyboard.ts). */
function readBoard(page: Page): Promise<Board> {
  return page.evaluate((selector) => {
    const stage = document.querySelector('.puzzle-stage');
    const items = stage
      ? [...stage.querySelectorAll<HTMLElement>(selector)].filter(
          (el) => !el.closest('[hidden], [inert]'),
        )
      : [];
    return {
      active: items.indexOf(document.activeElement as HTMLElement),
      items: items.map((el) => {
        const r = el.getBoundingClientRect();
        return {
          id: el.dataset.testid ?? '',
          box: { x: r.left, y: r.top, w: r.width, h: r.height },
        };
      }),
    };
  }, FOCUSABLE);
}

/** The arrow key that starts the shortest run of arrow presses from piece `from` to `to`. */
function firstArrow(items: readonly { box: Box }[], from: number, to: number): string | null {
  const boxes = items.map((i) => i.box);
  const keys = Object.keys(ARROW_KEYS);
  const first = new Map<number, string>([[from, '']]);
  const queue = [from];
  while (queue.length > 0) {
    const at = queue.shift()!;
    for (const key of keys) {
      const next = nextInDirection(boxes[at]!, boxes, ARROW_KEYS[key]!);
      if (next < 0 || first.has(next)) continue;
      first.set(next, first.get(at) || key);
      if (next === to) return first.get(next)!;
      queue.push(next);
    }
  }
  return null;
}

/**
 * Moves the puzzle cursor onto a piece with the arrow keys only (ADR 0019). Each press is planned
 * on the board as it is now, with the game's own geometry, so a board that shifts (the open
 * animation, the keys hint taking its line) is followed.
 */
export async function cursorTo(page: Page, testId: string) {
  for (let presses = 0; presses < 80; presses++) {
    const board = await readBoard(page);
    const to = board.items.findIndex((i) => i.id === testId);
    if (to < 0) throw new Error(`cursorTo: ${testId} is not an enabled piece on the board`);
    if (board.active === to) return;
    // Off the board, the first arrow press only shows the cursor.
    const key = board.active < 0 ? 'ArrowDown' : firstArrow(board.items, board.active, to);
    if (!key) {
      const from = board.items[board.active]!.id || `#${board.active}`;
      throw new Error(`cursorTo: no arrow route from ${from} to ${testId}`);
    }
    await page.keyboard.press(key);
  }
  throw new Error(`cursorTo: ${testId} not reached in 80 presses`);
}

/** Puts the cursor on a piece and presses Enter, as a keyboard player does. */
export async function keyPress(page: Page, testId: string) {
  await cursorTo(page, testId);
  await page.keyboard.press('Enter');
}
