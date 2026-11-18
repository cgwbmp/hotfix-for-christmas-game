import { expect, test } from './fixtures';
import { enterStation, gameState, startExploring } from './helpers/game';
import {
  dragTo,
  solveComms,
  solveEngine,
  solveFilter,
  solveGiftList,
  solveNavigation,
  solveRoute,
  solveStabilizers,
  solveStealth,
  solveWeather,
} from './helpers/solvers';

test('engine: solved through the UI after a wrong tap and a close/reopen', async ({ page }) => {
  await startExploring(page);
  await enterStation(page, 'engine', { walk: false });
  // A wrong tap first; it is kept.
  await page.getByTestId('tile-0').click();
  await page.getByTestId('puzzle-close').click();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('tile-0')).toHaveAttribute('data-rotation', '3');
  await solveEngine(page);
  await expect(page.getByTestId('puzzle-success')).toBeVisible();
  await expect(page.getByTestId('puzzle-overlay')).toHaveCount(0, { timeout: 5000 });
  expect((await gameState(page)).solved).toEqual(['engine']);
});

test('stabilizers: a wrong press replays the round; solved through the UI', async ({ page }) => {
  await startExploring(page);
  await enterStation(page, 'stabilizers', { walk: false });
  const board = page.getByTestId('seq-board');
  await page.locator('[data-testid=seq-board][data-phase=input]').waitFor({ timeout: 20_000 });
  await page.getByTestId('pad-1').click(); // the sequence starts with pad 2
  await expect(board).toHaveAttribute('data-phase', 'watch');
  await expect(board).toHaveAttribute('data-length', '3');
  await solveStabilizers(page);
  await expect(page.getByTestId('puzzle-overlay')).toHaveCount(0, { timeout: 5000 });
  expect((await gameState(page)).solved).toEqual(['stabilizers']);
});

test('gift list: a full wrong assignment says "not yet" and is kept; solved through the UI', async ({
  page,
}) => {
  await startExploring(page);
  await enterStation(page, 'gift-list', { walk: false });
  for (const [gift, child] of [0, 1, 2, 3, 4, 5].map((i) => [i, i])) {
    await page.getByTestId(`gift-${gift}`).click();
    await page.getByTestId(`child-${child}`).click();
  }
  await expect(page.getByTestId('not-yet')).toBeVisible();
  await expect(page.getByTestId('child-2')).toHaveAttribute('data-gift', '2');
  await solveGiftList(page);
  await expect(page.getByTestId('puzzle-overlay')).toHaveCount(0, { timeout: 5000 });
  expect((await gameState(page)).solved).toEqual(['gift-list']);
});

test('stealth: the beam is traced live; drag moves a mirror; solved through the UI', async ({
  page,
}) => {
  await startExploring(page);
  await enterStation(page, 'stealth', { walk: false });
  const board = page.getByTestId('mirror-board');
  await expect(board).toHaveAttribute('data-beam-end', 'crate');
  // Place a mirror in the wrong spot, then drag it somewhere else; both are kept.
  await page.getByTestId('tray-mirror-0').click();
  await page.getByTestId('cell-0-0').click();
  await expect(page.getByTestId('cell-0-0')).toHaveAttribute('data-mirror', '/');
  await dragTo(page, 'cell-0-0', 'cell-5-5');
  await expect(page.getByTestId('cell-5-5')).toHaveAttribute('data-mirror', '/');
  await expect(page.getByTestId('cell-0-0')).toHaveAttribute('data-mirror', '');
  await solveStealth(page);
  await expect(page.getByTestId('puzzle-overlay')).toHaveCount(0, { timeout: 5000 });
  expect((await gameState(page)).solved).toEqual(['stealth']);
});

test('route: tap to extend, tap a visited house to rewind; solved by dragging', async ({
  page,
}) => {
  await startExploring(page);
  await enterStation(page, 'route', { walk: false });
  const board = page.getByTestId('route-board');
  for (const cell of [21, 22, 23]) await page.getByTestId(`house-${cell}`).click();
  await expect(board).toHaveAttribute('data-length', '4');
  await page.getByTestId('house-21').click();
  await expect(board).toHaveAttribute('data-length', '2');
  await solveRoute(page);
  await expect(page.getByTestId('puzzle-overlay')).toHaveCount(0, { timeout: 5000 });
  expect((await gameState(page)).solved).toEqual(['route']);
});

test('filter: a wrong check shows only the count and keeps the sort; solved through the UI', async ({
  page,
}) => {
  await startExploring(page);
  await enterStation(page, 'filter', { walk: false });
  for (let i = 0; i < 6; i++) {
    await page.getByTestId(`packet-${i}`).click();
    await page.getByTestId('bin-nice').click();
  }
  await page.getByTestId('filter-check').click();
  await expect(page.getByTestId('filter-wrong')).toHaveAttribute('data-wrong', '3');
  await expect(page.getByTestId('packet-5')).toHaveAttribute('data-bin', 'nice');
  await solveFilter(page);
  await expect(page.getByTestId('puzzle-overlay')).toHaveCount(0, { timeout: 5000 });
  expect((await gameState(page)).solved).toEqual(['filter']);
});

test('weather: plugs must fit; over-charge is shown and kept; solved through the UI', async ({
  page,
}) => {
  await startExploring(page);
  await enterStation(page, 'weather', { walk: false });
  // The square battery (2) does not fit line 3 (round/triangle).
  await page.getByTestId('battery-2').click();
  await page.getByTestId('line-target-2').click();
  await expect(page.getByTestId('battery-2')).toHaveAttribute('data-line', '');
  // Over-charge line 1 (target 5) with 4 + 2 + 3 triangles.
  for (const b of [4, 1, 6]) {
    await page.getByTestId(`battery-${b}`).click();
    await page.getByTestId('line-target-1').click();
  }
  await expect(page.getByTestId('line-1')).toHaveAttribute('data-charge', '9');
  await solveWeather(page);
  await expect(page.getByTestId('puzzle-overlay')).toHaveCount(0, { timeout: 5000 });
  expect((await gameState(page)).solved).toEqual(['weather']);
});

test('comms: guesses get feedback and stay in history; solved through the UI', async ({ page }) => {
  await startExploring(page);
  await enterStation(page, 'comms', { walk: false });
  for (const s of [0, 1, 2, 3]) await page.getByTestId(`symbol-${s}`).click();
  await page.getByTestId('comms-send').click();
  await expect(page.getByTestId('comms-history')).toHaveAttribute('data-count', '1');
  await solveComms(page);
  await expect(page.getByTestId('puzzle-overlay')).toHaveCount(0, { timeout: 5000 });
  expect((await gameState(page)).solved).toEqual(['comms']);
});

test('navigation: a crash stops the sleigh and marks the block; solved through the UI', async ({
  page,
}) => {
  await startExploring(page);
  // Navigation opens only after the other eight.
  await page.evaluate(() => {
    for (const id of [
      'engine',
      'stabilizers',
      'gift-list',
      'stealth',
      'route',
      'filter',
      'weather',
      'comms',
    ] as const)
      window.__game!.dispatch({ type: 'stationSolved', id });
  });
  await enterStation(page, 'navigation', { walk: false });
  for (let i = 0; i < 7; i++) await page.getByTestId('nav-block-F').click();
  await page.getByTestId('nav-speed').click();
  await page.getByTestId('nav-run').click();
  await expect(page.getByTestId('nav-result')).toHaveAttribute('data-outcome', 'crash', {
    timeout: 10_000,
  });
  await expect(page.getByTestId('nav-result')).toHaveAttribute('data-fail-slot', '4');
  await expect(page.getByTestId('nav-slot-6')).toHaveAttribute('data-block', 'F');
  await solveNavigation(page);
  await expect(page.getByTestId('puzzle-success')).toBeVisible({ timeout: 10_000 });
  await expect(page.getByTestId('puzzle-overlay')).toHaveCount(0, { timeout: 5000 });
  expect((await gameState(page)).solved).toContain('navigation');
});
