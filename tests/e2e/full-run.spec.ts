import type { Page } from '@playwright/test';
import type { StationId } from '../../src/game/stations';
import { START } from '../../src/world/layout';
import { expect, test } from './fixtures';
import { gameState } from './helpers/game';
import {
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
import { doors, joystickTo, walkTo } from './helpers/walk';

const SOLVERS: Record<StationId, (page: Page) => Promise<void>> = {
  engine: solveEngine,
  stabilizers: solveStabilizers,
  'gift-list': solveGiftList,
  stealth: solveStealth,
  route: solveRoute,
  filter: solveFilter,
  weather: solveWeather,
  comms: solveComms,
  navigation: solveNavigation,
};

/** A sensible walking order around the clearing. */
const ORDER: StationId[] = [
  'stabilizers',
  'gift-list',
  'stealth',
  'route',
  'filter',
  'engine',
  'weather',
  'comms',
  'navigation',
];

async function goTo(page: Page, where: StationId | 'cabin', touch: boolean) {
  const d = (await doors(page))[where]!;
  if (touch) await joystickTo(page, d);
  else await walkTo(page, d);
  const enter = page.getByTestId('enter-button');
  await expect(enter).toBeVisible();
  if (touch) await enter.tap();
  else await page.keyboard.press('Enter');
}

async function playStation(page: Page, id: StationId, touch: boolean) {
  await goTo(page, id, touch);
  await page.getByTestId('puzzle-overlay').waitFor();
  await SOLVERS[id](page);
  await expect(page.getByTestId('puzzle-overlay')).toHaveCount(0, { timeout: 15_000 });
  expect((await gameState(page)).solved).toContain(id);
}

test('full run: cold open → nine hangars → finale → approve → ending card', async ({
  page,
  isMobile,
}) => {
  // Pixel emulation renders WebGL in software: 2–5 min per run under parallel load.
  test.setTimeout(420_000);
  const touch = isMobile;
  const t0 = Date.now();
  await page.goto('/');
  await page.waitForFunction(() => window.__game?.sceneReady());
  await page.evaluate(() => window.__game!.setChatSpeed(20));
  expect((await gameState(page)).flow).toBe('coldOpen');
  await page.waitForFunction(() => window.__game!.inputEnabled(), undefined, { timeout: 30_000 });

  for (const id of ORDER.slice(0, 4)) await playStation(page, id, touch);

  // Half-do a puzzle, then reload: progress and the half-done puzzle come back,
  // and Mary starts beside the sleigh.
  await goTo(page, 'filter', touch);
  await page.getByTestId('puzzle-overlay').waitFor();
  await page.getByTestId('packet-0').click();
  await page.getByTestId('bin-nice').click();
  await page.getByTestId('puzzle-close').click();
  await page.evaluate(() => window.__game!.state());
  await page.waitForTimeout(600); // debounced save
  await page.reload();
  await page.waitForFunction(() => window.__game?.sceneReady());
  await page.evaluate(() => window.__game!.setChatSpeed(20));
  const after = await gameState(page);
  expect(after.solved).toEqual(ORDER.slice(0, 4));
  expect(after.puzzles.filter).toMatchObject({ placed: ['nice', null, null, null, null, null] });
  const p = await page.evaluate(() => window.__game!.player());
  expect(Math.hypot(p.x - START.x, p.z - START.z)).toBeLessThan(0.01);

  for (const id of ORDER.slice(4)) await playStation(page, id, touch);

  await expect(page.getByTestId('nameplate-navigation')).toContainText('Nova', { timeout: 10_000 });
  await page.waitForFunction(() => window.__game!.state().flow === 'approveFix', undefined, {
    timeout: 60_000,
  });
  await goTo(page, 'cabin', touch);
  await page.getByTestId('approve-button').click();
  await page.waitForFunction(() => window.__game!.state().flow === 'ended', undefined, {
    timeout: 30_000,
  });
  await expect(page.getByTestId('ending-card')).toBeVisible();
  console.info(`full run: ${Math.round((Date.now() - t0) / 1000)} s`);
});

test.describe('Russian', () => {
  test.use({ locale: 'ru-RU' });
  test('full run in RU up to the first solve, with no missing text keys', async ({
    page,
    isMobile,
  }) => {
    test.setTimeout(120_000);
    await page.goto('/');
    await page.waitForFunction(() => window.__game?.sceneReady());
    await page.evaluate(() => window.__game!.setChatSpeed(20));
    await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
    await page.waitForFunction(() => window.__game!.inputEnabled(), undefined, { timeout: 30_000 });
    await expect(page.getByTestId('lang-select')).toHaveValue('ru');
    await playStation(page, 'stabilizers', isMobile);
    await page.getByTestId('phone-icon').click();
    await expect(page.getByTestId('msg-coldOpen.santa')).toContainText('Мэри');
    // Missing keys would have logged console warnings, which fail the run (fixtures.ts).
  });
});
