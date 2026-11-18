import { expect, test } from './fixtures';
import { enterStation, gameState, startExploring } from './helpers/game';

async function solveDemo(page: import('@playwright/test').Page) {
  await startExploring(page, { demo: true });
  await page.mouse.click(5, 5); // unlock audio
  await enterStation(page, 'engine', { walk: false });
  for (let i = 0; i < 3; i++) await page.getByTestId('demo-press').click();
  await expect(page.getByTestId('puzzle-overlay')).toHaveCount(0, { timeout: 5000 });
}

test('reward: plaque check, happy reindeer, music layer +1, fragment on the phone', async ({
  page,
}) => {
  await solveDemo(page);
  await expect
    .poll(async () => (await page.evaluate(() => window.__game!.world())).plaque.engine, {
      timeout: 5000,
    })
    .toBe('done');
  const w = await page.evaluate(() => window.__game!.world());
  expect(w.reindeer.engine).toBe('happy');
  expect(w.reindeer.comms).toBe('locked');
  expect(w.flipped).toContain('engine');
  await expect.poll(() => page.evaluate(() => window.__game!.world().hopped)).toContain('engine');
  expect(await page.evaluate(() => window.__game!.musicLayers())).toBe(1);
  await expect.poll(async () => (await gameState(page)).fragments).toContain('fragment.engine');
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('reward: the plaque swaps instantly and there is no hop', async ({ page }) => {
    await solveDemo(page);
    await expect
      .poll(async () => (await page.evaluate(() => window.__game!.world())).plaque.engine, {
        timeout: 3000,
      })
      .toBe('done');
    await page.waitForTimeout(1500);
    const w = await page.evaluate(() => window.__game!.world());
    expect(w.flipped).toEqual([]);
    expect(w.hopped).toEqual([]);
  });
});
