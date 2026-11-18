import { expect, test } from './fixtures';

test('e2e build exposes flow state through window.__game', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => window.__game !== undefined);
  expect(await page.evaluate(() => window.__game!.state().flow)).toBe('coldOpen');
  await page.evaluate(() => window.__game!.dispatch({ type: 'coldOpenDone' }));
  expect(await page.evaluate(() => window.__game!.state().flow)).toBe('explore');
  await page.reload();
  await page.waitForFunction(() => window.__game !== undefined);
  expect(await page.evaluate(() => window.__game!.state().flow)).toBe('explore');
});
