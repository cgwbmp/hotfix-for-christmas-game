import type { Page } from '@playwright/test';
import type { StationId } from '../../src/game/stations';
import { START } from '../../src/world/layout';
import { expect, test } from './fixtures';
import { afterReady, gameState, ORDER, pressIntro, watchAfterReady } from './helpers/game';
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

async function goTo(page: Page, where: StationId | 'cabin', touch: boolean) {
  const d = (await doors(page))[where]!;
  if (touch) await joystickTo(page, d);
  else await walkTo(page, d);
  const enter = page.getByTestId('enter-button');
  await expect(enter).toBeVisible();
  if (touch) await enter.tap();
  else await page.keyboard.press('Enter');
}

/**
 * Shader programs now (`renderer.info.programs.length`), and since the forest was ready the
 * programs linked and the longest frame gap. None should link: every shader compiles behind the
 * intro card (ADR 0027).
 */
async function shaders(page: Page, label: string) {
  const programs = await page.evaluate(() => window.__game!.shaderPrograms());
  const { links, longestFrame } = await afterReady(page);
  const { softEffects } = await page.evaluate(() => window.__game!.quality());
  console.info(
    `shaders ${label}: ${programs} programs, ${links} linked late, longest frame ${longestFrame} ms, soft effects ${softEffects}`,
  );
  expect(links, `shader programs linked after the forest was ready (${label})`).toBe(0);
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
  await watchAfterReady(page);
  await page.goto('/');
  await page.waitForFunction(() => window.__game !== undefined);
  await page.evaluate(() => window.__game!.setChatSpeed(20));
  expect((await gameState(page)).flow).toBe('coldOpen');
  // Walking within 30 s of the intro card's click (ADR 0021).
  const clicked = Date.now();
  await page.getByTestId('intro-start').click();
  // The click unlocks sound, so every sound hook below plays live; a missing sound would warn
  // and fail the run (fixtures.ts, T-071).
  await page.waitForFunction(() => window.__game!.audioState() === 'running');
  await page.waitForFunction(() => window.__game!.inputEnabled(), undefined, { timeout: 30_000 });
  expect(Date.now() - clicked).toBeLessThan(30_000);
  await shaders(page, 'card gone');

  for (const id of ORDER.slice(0, 4)) await playStation(page, id, touch);
  await shaders(page, 'four solves');

  // Half-do a puzzle, then reload: progress and the half-done puzzle come back,
  // and Mary starts beside the sleigh.
  await goTo(page, 'filter', touch);
  await page.getByTestId('puzzle-overlay').waitFor();
  await page.getByTestId('packet-0').click();
  await page.getByTestId('bin-nice').click();
  await page.getByTestId('puzzle-close').click();
  await page.evaluate(() => window.__game!.state());
  await page.waitForTimeout(600); // debounced save
  await shaders(page, 'before the reload');
  await page.reload();
  await pressIntro(page);
  await shaders(page, 'card gone after the reload');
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
  await shaders(page, 'ending card');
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
    await page.waitForFunction(() => window.__game !== undefined);
    await page.evaluate(() => window.__game!.setChatSpeed(20));
    await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
    await pressIntro(page);
    await page.waitForFunction(() => window.__game!.inputEnabled(), undefined, { timeout: 30_000 });
    await expect(page.getByTestId('lang-select')).toHaveValue('ru');
    await playStation(page, 'stabilizers', isMobile);
    await page.getByTestId('phone-icon').click();
    await expect(page.getByTestId('msg-coldOpen.santa')).toContainText('Мэри');
    // Missing keys would have logged console warnings, which fail the run (fixtures.ts).
  });
});
