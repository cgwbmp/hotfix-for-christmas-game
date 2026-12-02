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
import { animationsDone } from './game';
import { cursorTo, keyPress } from './keys';

/**
 * How a solver presses a piece: a click or tap (the default), or the keyboard cursor and Enter
 * (`keyPress`, ADR 0019).
 */
export type Press = (page: Page, testId: string) => Promise<void>;

export const click: Press = (page, testId) => page.getByTestId(testId).click();

/** The test id of the first element matching a selector. */
const idOf = (page: Page, selector: string) =>
  page.locator(selector).first().getAttribute('data-testid') as Promise<string>;

/**
 * Per-puzzle solvers that play through the real UI (clicks and taps, or keys), from whatever
 * state the puzzle is in. Used by the full runs (T-033, T-089).
 */
export async function solveEngine(page: Page, press: Press = click) {
  for (const [i, rot] of ENGINE_SOLUTION) {
    const kind = ENGINE.tiles[i]!;
    const tile = page.getByTestId(`tile-${i}`);
    for (let guard = 0; guard < 4; guard++) {
      const r = Number(await tile.getAttribute('data-rotation'));
      if (rotateMask(BASE_MASK[kind], r) === rotateMask(BASE_MASK[kind], rot)) break;
      await press(page, `tile-${i}`);
    }
  }
}

export async function solveStabilizers(page: Page, press: Press = click) {
  const board = page.getByTestId('seq-board');
  for (let round = 0; round < 20; round++) {
    if ((await page.getByTestId('puzzle-success').count()) > 0) return;
    await page.locator('[data-testid=seq-board][data-phase=input]').waitFor({ timeout: 20_000 });
    const length = Number(await board.getAttribute('data-length'));
    for (let i = 0; i < length; i++) {
      const pad = SEQUENCE.sequence[i]!;
      // With the keyboard, Dancer's pads have their own keys, 1–4 (ADR 0019).
      if (press === click) await press(page, `pad-${pad}`);
      else await page.keyboard.press(String(pad + 1));
    }
    await page.waitForTimeout(100);
  }
}

export async function solveGiftList(page: Page, press: Press = click) {
  for (const [child, gift] of GIFTS.solution.entries()) {
    const slot = page.getByTestId(`child-${child}`);
    if ((await slot.getAttribute('data-gift')) === String(gift)) continue;
    // The gift is in the tray or on another child; select it there, then place it.
    if ((await page.getByTestId(`gift-${gift}`).count()) > 0) await press(page, `gift-${gift}`);
    else await press(page, await idOf(page, `[data-testid^=child-][data-gift="${gift}"]`));
    await press(page, `child-${child}`);
  }
}

/** Drags with the real mouse from one element's centre to another's. */
export async function dragTo(page: Page, from: string, to: string) {
  await animationsDone(page);
  const a = (await page.getByTestId(from).boundingBox())!;
  const b = (await page.getByTestId(to).boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(a.x + a.width / 2 + 20, a.y + a.height / 2 + 20, { steps: 4 });
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 });
  await page.mouse.up();
}

export async function solveStealth(page: Page, press: Press = click) {
  const targets = new Set(MIRRORS.map((m) => `${m.r}-${m.c}`));
  for (const m of MIRRORS) {
    const id = `cell-${m.r}-${m.c}`;
    const cell = page.getByTestId(id);
    if (!(await cell.getAttribute('data-mirror'))) {
      let off: string | undefined;
      if ((await page.locator('[data-testid^=tray-mirror-]').count()) === 0) {
        // Every mirror is placed: move one that is not on a target cell.
        const placed = page.locator('[data-testid^=cell-][data-mirror]:not([data-mirror=""])');
        off = (
          await placed.evaluateAll((els) => els.map((e) => e.getAttribute('data-testid')!))
        ).find((p) => !targets.has(p.slice(5)));
      }
      if (off && press === click) await dragTo(page, off, id);
      else {
        if (off) {
          // With the keyboard: send it back to the tray, then place it (ADR 0019).
          await cursorTo(page, off);
          await page.keyboard.press('Delete');
        }
        await press(page, await idOf(page, '[data-testid^=tray-mirror-]'));
        await press(page, id);
      }
    }
    for (let i = 0; i < 2 && (await cell.getAttribute('data-mirror')) !== m.o; i++)
      await press(page, id);
  }
}

/** Rewinds to the stable, then extends the route house by house with the keys. */
export async function solveRouteWithKeys(page: Page) {
  for (const cell of ROUTE) await keyPress(page, `house-${cell}`);
}

/** Rewinds to the stable, then drags the route through every house with the mouse. */
export async function solveRoute(page: Page) {
  await page.getByTestId(`house-${ROUTE[0]}`).click();
  await animationsDone(page);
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

export async function solveFilter(page: Page, press: Press = click) {
  for (const [i, p] of FILTER.items.entries()) {
    const want = binOf(FILTER, p);
    const packet = page.getByTestId(`packet-${i}`);
    if ((await packet.getAttribute('data-bin')) === want) continue;
    await press(page, `packet-${i}`);
    await press(page, `bin-${want}`);
  }
  await press(page, 'filter-check');
}

export async function solveWeather(page: Page, press: Press = click) {
  for (const [battery, line] of BATTERIES.entries()) {
    const b = page.getByTestId(`battery-${battery}`);
    if ((await b.getAttribute('data-line')) === String(line)) continue;
    // A placed battery goes back to the tray on tap; then select it and pick the line.
    if ((await b.getAttribute('data-line')) !== '') await press(page, `battery-${battery}`);
    await press(page, `battery-${battery}`);
    await press(page, `line-target-${line}`);
  }
}

export async function solveComms(page: Page, press: Press = click) {
  // Empty any half-entered guess, then send the code.
  for (let i = 0; i < 4; i++) {
    if (await page.getByTestId(`slot-${i}`).isEnabled()) await press(page, `slot-${i}`);
  }
  for (const s of CODE.code) await press(page, `symbol-${s}`);
  await press(page, 'comms-send');
}

export async function solveNavigation(page: Page, press: Press = click) {
  // Clear the program (tap removes a block), enter the solution, run at 2×.
  for (let i = 0; i < PROGRAM.length; i++) {
    const slot = page.getByTestId(`nav-slot-${i}`);
    if ((await slot.getAttribute('data-block')) !== '') await press(page, `nav-slot-${i}`);
  }
  for (const b of PROGRAM) await press(page, `nav-block-${b}`);
  if ((await page.getByTestId('nav-speed').getAttribute('aria-pressed')) !== 'true')
    await press(page, 'nav-speed');
  await press(page, 'nav-run');
}
