import { expect, test } from './fixtures';
import { pressIntro } from './helpers/game';

test('e2e build exposes flow state through window.__game', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => window.__game !== undefined);
  expect(await page.evaluate(() => window.__game!.state().flow)).toBe('coldOpen');
  await pressIntro(page);
  await page.evaluate(() => window.__game!.dispatch({ type: 'coldOpenDone' }));
  expect(await page.evaluate(() => window.__game!.state().flow)).toBe('explore');
  await page.reload();
  await page.waitForFunction(() => window.__game !== undefined);
  expect(await page.evaluate(() => window.__game!.state().flow)).toBe('explore');
  await pressIntro(page);
  expect(await page.evaluate(() => window.__game!.state().flow)).toBe('explore');
});
