import type { Page } from '@playwright/test';
import { BASE_MASK, rotateMask } from '../../../src/puzzles/engine/logic';
import { SOLUTION as ENGINE_SOLUTION, STAGE as ENGINE } from '../../../src/puzzles/engine/stage';
import { STAGE as GIFTS } from '../../../src/puzzles/gift-list/stage';
import { STAGE as SEQUENCE } from '../../../src/puzzles/stabilizers/stage';
import { SOLUTION as MIRRORS } from '../../../src/puzzles/stealth/stage';
import { SOLUTION as ROUTE } from '../../../src/puzzles/route/stage';
import { binOf } from '../../../src/puzzles/filter/logic';
import { STAGE as FILTER } from '../../../src/puzzles/filter/stage';
import { SOLUTION as BATTERIES } from '../../../src/puzzles/weather/stage';
import { STAGE as CODE } from '../../../src/puzzles/comms/stage';
import { SOLUTION as PROGRAM } from '../../../src/puzzles/navigation/stage';

/**
 * Per-puzzle solvers that play through the real UI (clicks/taps), from whatever
 * state the puzzle is in. Used by the full run (T-033).
 */
export async function solveEngine(page: Page) {
  for (const [i, rot] of ENGINE_SOLUTION) {
    const kind = ENGINE.tiles[i]!;
    const tile = page.getByTestId(`tile-${i}`);
    for (let guard = 0; guard < 4; guard++) {
      const r = Number(await tile.getAttribute('data-rotation'));
      if (rotateMask(BASE_MASK[kind], r) === rotateMask(BASE_MASK[kind], rot)) break;
      await tile.click();
    }
  }
}

export async function solveStabilizers(page: Page) {
  const board = page.getByTestId('seq-board');
  for (let round = 0; round < 20; round++) {
    if ((await page.getByTestId('puzzle-success').count()) > 0) return;
    await page.locator('[data-testid=seq-board][data-phase=input]').waitFor({ timeout: 20_000 });
    const length = Number(await board.getAttribute('data-length'));
    for (let i = 0; i < length; i++) await page.getByTestId(`pad-${SEQUENCE.sequence[i]}`).click();
    await page.waitForTimeout(100);
  }
}

export async function solveGiftList(page: Page) {
  for (const [child, gift] of GIFTS.solution.entries()) {
    const slot = page.getByTestId(`child-${child}`);
    if ((await slot.getAttribute('data-gift')) === String(gift)) continue;
    // The gift is in the tray or on another child; select it there, then place it.
    const inTray = page.getByTestId(`gift-${gift}`);
    if ((await inTray.count()) > 0) await inTray.click();
    else await page.locator(`[data-testid^=child-][data-gift="${gift}"]`).click();
    await slot.click();
  }
}

/** Drags with the real mouse from one element's centre to another's. */
export async function dragTo(page: Page, from: string, to: string) {
  const a = (await page.getByTestId(from).boundingBox())!;
  const b = (await page.getByTestId(to).boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(a.x + a.width / 2 + 20, a.y + a.height / 2 + 20, { steps: 4 });
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 });
  await page.mouse.up();
}

export async function solveStealth(page: Page) {
  const targets = new Set(MIRRORS.map((m) => `${m.r}-${m.c}`));
  for (const m of MIRRORS) {
    const cell = page.getByTestId(`cell-${m.r}-${m.c}`);
    if (!(await cell.getAttribute('data-mirror'))) {
      const tray = page.locator('[data-testid^=tray-mirror-]').first();
      if ((await tray.count()) > 0) {
        await tray.click();
        await cell.click();
      } else {
        // Every mirror is placed: move one that is not on a target cell.
        const placed = page.locator('[data-testid^=cell-][data-mirror]:not([data-mirror=""])');
        for (const id of await placed.evaluateAll((els) =>
          els.map((e) => e.getAttribute('data-testid')!),
        )) {
          if (targets.has(id.slice(5))) continue;
          await dragTo(page, id, `cell-${m.r}-${m.c}`);
          break;
        }
      }
    }
    for (let i = 0; i < 2 && (await cell.getAttribute('data-mirror')) !== m.o; i++)
      await cell.click();
  }
}

/** Rewinds to the stable, then drags the route through every house with the mouse. */
export async function solveRoute(page: Page) {
  await page.getByTestId(`house-${ROUTE[0]}`).click();
  const centre = async (cell: number) => {
    const b = (await page.getByTestId(`house-${cell}`).boundingBox())!;
    return [b.x + b.width / 2, b.y + b.height / 2] as const;
  };
  const [x0, y0] = await centre(ROUTE[0]!);
  await page.mouse.move(x0, y0);
  await page.mouse.down();
  for (const cell of ROUTE.slice(1)) {
    const [x, y] = await centre(cell);
    await page.mouse.move(x, y, { steps: 3 });
  }
  await page.mouse.up();
}

export async function solveFilter(page: Page) {
  for (const [i, p] of FILTER.items.entries()) {
    const want = binOf(FILTER, p);
    const packet = page.getByTestId(`packet-${i}`);
    if ((await packet.getAttribute('data-bin')) === want) continue;
    await packet.click();
    await page.getByTestId(`bin-${want}`).click();
  }
  await page.getByTestId('filter-check').click();
}

export async function solveWeather(page: Page) {
  for (const [battery, line] of BATTERIES.entries()) {
    const b = page.getByTestId(`battery-${battery}`);
    if ((await b.getAttribute('data-line')) === String(line)) continue;
    // A placed battery goes back to the tray on tap; then select it and pick the line.
    if ((await b.getAttribute('data-line')) !== '') await b.click();
    await page.getByTestId(`battery-${battery}`).click();
    await page.getByTestId(`line-target-${line}`).click();
  }
}

export async function solveComms(page: Page) {
  // Empty any half-entered guess, then send the code.
  for (let i = 0; i < 4; i++) {
    const slot = page.getByTestId(`slot-${i}`);
    if (await slot.isEnabled()) await slot.click();
  }
  for (const s of CODE.code) await page.getByTestId(`symbol-${s}`).click();
  await page.getByTestId('comms-send').click();
}

export async function solveNavigation(page: Page) {
  // Clear the program (tap removes a block), enter the solution, run at 2×.
  for (let i = 0; i < PROGRAM.length; i++) {
    const slot = page.getByTestId(`nav-slot-${i}`);
    if ((await slot.getAttribute('data-block')) !== '') await slot.click();
  }
  for (const b of PROGRAM) await page.getByTestId(`nav-block-${b}`).click();
  const speed = page.getByTestId('nav-speed');
  if ((await speed.getAttribute('aria-pressed')) !== 'true') await speed.click();
  await page.getByTestId('nav-run').click();
}
