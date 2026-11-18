import { expect, test } from './fixtures';

test('cold open: walking within 30 s, hint until the first step, skipped after a reload', async ({
  page,
}) => {
  const t0 = Date.now();
  await page.goto('/');
  await page.waitForFunction(() => window.__game !== undefined);
  expect(await page.evaluate(() => window.__game!.state().flow)).toBe('coldOpen');
  expect(await page.evaluate(() => window.__game!.inputEnabled())).toBe(false);

  // While the camera is close on Mary, the chat opens by itself with the first line.
  await expect(page.getByTestId('phone-thread')).toBeVisible();
  await expect(page.getByTestId('msg-coldOpen.santa')).toBeVisible();

  await page.waitForFunction(() => window.__game!.inputEnabled(), undefined, { timeout: 30_000 });
  const toMovable = Date.now() - t0;
  console.info(`cold open: movement enabled after ${toMovable} ms`);
  expect(toMovable).toBeLessThan(30_000);

  // Pulling out closes the chat so Mary can walk.
  await expect(page.getByTestId('phone-thread')).toHaveCount(0);
  await expect(page.getByTestId('move-hint')).toBeVisible();
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(400);
  await page.keyboard.up('KeyD');
  await expect(page.getByTestId('move-hint')).toHaveCount(0);
  expect(await page.evaluate(() => window.__game!.state().flow)).toBe('explore');

  await page.reload();
  await page.waitForFunction(() => window.__game !== undefined);
  expect(await page.evaluate(() => window.__game!.state().flow)).toBe('explore');
  expect(await page.evaluate(() => window.__game!.inputEnabled())).toBe(true);
  await expect(page.getByTestId('move-hint')).toHaveCount(0);
  // Chat history is intact.
  expect(await page.evaluate(() => window.__game!.state().delivered)).toContain('coldOpen.santa');
});

test('cold open: a reload before the first step does not lock walking', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => window.__game?.sceneReady());
  await page.waitForFunction(() => window.__game!.inputEnabled(), undefined, { timeout: 30_000 });
  await page.reload();
  await page.waitForFunction(() => window.__game?.sceneReady());
  expect(await page.evaluate(() => window.__game!.inputEnabled())).toBe(true);
  await expect(page.getByTestId('move-hint')).toBeVisible();
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(300);
  await page.keyboard.up('KeyD');
  expect(await page.evaluate(() => window.__game!.state().flow)).toBe('explore');
});
