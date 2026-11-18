import type { Page } from '@playwright/test';
import type { StationId } from '../../../src/game/stations';
import { doors, walkTo } from './walk';

/** Loads the game past the cold open, with fast chat. */
export async function startExploring(page: Page, opts: { demo?: boolean } = {}) {
  await page.goto('/');
  await page.waitForFunction(() => window.__game?.sceneReady());
  await page.evaluate((demo) => {
    window.__game!.setChatSpeed(20);
    window.__game!.setDemoPuzzles(demo);
    window.__game!.dispatch({ type: 'coldOpenDone' });
  }, opts.demo ?? false);
}

export async function walkToStation(page: Page, id: StationId | 'cabin') {
  const d = await doors(page);
  await walkTo(page, d[id]!);
}

export async function reloadGame(page: Page) {
  await page.reload();
  await page.waitForFunction(() => window.__game?.sceneReady());
}

/**
 * Gets to a hangar door (walking with real keys, or teleporting for puzzle-only
 * tests) and enters with the Enter key.
 */
export async function enterStation(page: Page, id: StationId, opts: { walk?: boolean } = {}) {
  if (opts.walk ?? true) await walkToStation(page, id);
  else {
    const d = (await doors(page))[id]!;
    await page.evaluate(({ x, z }) => window.__game!.teleport(x, z), d);
  }
  await page.getByTestId('enter-button').waitFor();
  await page.keyboard.press('Enter');
  await page.getByTestId('puzzle-overlay').waitFor();
}

export async function gameState(page: Page) {
  return page.evaluate(() => window.__game!.state());
}
