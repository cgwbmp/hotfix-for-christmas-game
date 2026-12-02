import type { Page } from '@playwright/test';
import type { StationId } from '../../src/game/stations';
import { expect, test } from './fixtures';
import { gameState, ORDER, walkToStation } from './helpers/game';
import { keyPress } from './helpers/keys';
import {
  solveComms,
  solveEngine,
  solveFilter,
  solveGiftList,
  solveNavigation,
  solveRouteWithKeys,
  solveStabilizers,
  solveStealth,
  solveWeather,
} from './helpers/solvers';

/** Every puzzle played with the keyboard only: the cursor, Enter and the puzzles' own keys. */
const SOLVERS: Record<StationId, (page: Page) => Promise<void>> = {
  engine: (page) => solveEngine(page, keyPress),
  stabilizers: (page) => solveStabilizers(page, keyPress),
  'gift-list': (page) => solveGiftList(page, keyPress),
  stealth: (page) => solveStealth(page, keyPress),
  route: solveRouteWithKeys,
  filter: (page) => solveFilter(page, keyPress),
  weather: (page) => solveWeather(page, keyPress),
  comms: (page) => solveComms(page, keyPress),
  navigation: (page) => solveNavigation(page, keyPress),
};

/** Tab until a control has focus (inside an overlay's focus trap). */
async function tabTo(page: Page, testId: string) {
  for (let i = 0; i < 20; i++) {
    if (await page.getByTestId(testId).evaluate((el) => el === document.activeElement)) return;
    await page.keyboard.press('Tab');
  }
  throw new Error(`tabTo: ${testId} not reached`);
}

// Desktop only (playwright.config.ts): a phone has no keyboard.
test('full run with the keyboard only: intro, walking, nine puzzles, approve, ending card', async ({
  page,
}) => {
  test.setTimeout(420_000);
  const t0 = Date.now();
  await page.goto('/');
  await page.waitForFunction(() => window.__game !== undefined);
  await page.evaluate(() => window.__game!.setChatSpeed(20));
  // The intro card's button has focus on mount; Enter presses it (ADR 0021).
  await expect(page.getByTestId('intro-start')).toBeFocused();
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__game!.audioState() === 'running');
  await page.waitForFunction(() => window.__game!.inputEnabled(), undefined, { timeout: 30_000 });

  for (const id of ORDER) {
    await walkToStation(page, id);
    await expect(page.getByTestId('enter-button')).toBeVisible();
    await page.keyboard.press('Enter');
    await page.getByTestId('puzzle-overlay').waitFor();
    await SOLVERS[id](page);
    // The keys hint shows once a key is used in the puzzle (ADR 0019).
    await expect(page.getByTestId('puzzle-keys')).toHaveClass('puzzle-keys');
    await expect(page.getByTestId('puzzle-overlay')).toHaveCount(0, { timeout: 15_000 });
    expect((await gameState(page)).solved).toContain(id);
  }

  await page.waitForFunction(() => window.__game!.state().flow === 'approveFix', undefined, {
    timeout: 60_000,
  });
  await walkToStation(page, 'cabin');
  await expect(page.getByTestId('enter-button')).toBeVisible();
  await page.keyboard.press('Enter');
  await page.getByTestId('approve-screen').waitFor();
  await tabTo(page, 'approve-button');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__game!.state().flow === 'ended', undefined, {
    timeout: 30_000,
  });
  await expect(page.getByTestId('ending-card')).toBeVisible();
  console.info(`keyboard full run: ${Math.round((Date.now() - t0) / 1000)} s`);
});
