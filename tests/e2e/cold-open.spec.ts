import { expect, test } from './fixtures';
import { pressIntro } from './helpers/game';

test('cold open: walking within 30 s of the intro click, hint until the first step, skipped after a reload', async ({
  page,
}) => {
  await page.goto('/');
  await page.waitForFunction(() => window.__game !== undefined);
  // Behind the intro card (T-091) nothing of the story has started.
  await expect(page.getByTestId('intro')).toBeVisible();
  expect(await page.evaluate(() => window.__game!.state().flow)).toBe('coldOpen');
  expect(await page.evaluate(() => window.__game!.inputEnabled())).toBe(false);
  await expect(page.getByTestId('phone-thread')).toHaveCount(0);
  expect(await page.evaluate(() => window.__game!.state().delivered)).toEqual([]);

  // SPEC "playing within 30 seconds" counts from the click (ADR 0021).
  const t0 = Date.now();
  await page.getByTestId('intro-start').click();
  // The story starts once the granted beat is over and the forest is ready.
  await page.waitForFunction(() => window.__game!.introPhase() === 'done');
  // While the camera is close on Mary, the chat opens by itself with the first line.
  await expect(page.getByTestId('phone-thread')).toBeVisible();
  await expect(page.getByTestId('msg-coldOpen.santa')).toBeVisible();

  await page.waitForFunction(() => window.__game!.inputEnabled(), undefined, { timeout: 30_000 });
  const toMovable = Date.now() - t0;
  console.info(`cold open: movement enabled ${toMovable} ms after the intro click`);
  expect(toMovable).toBeLessThan(30_000);

  // Pulling out closes the chat so Mary can walk.
  await expect(page.getByTestId('phone-thread')).toHaveCount(0);
  await expect(page.getByTestId('move-hint')).toBeVisible();
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(400);
  await page.keyboard.up('KeyD');
  await expect(page.getByTestId('move-hint')).toHaveCount(0);
  expect(await page.evaluate(() => window.__game!.state().flow)).toBe('explore');

  // A returning player: the card again, then play with no cold open.
  await page.reload();
  await page.waitForFunction(() => window.__game !== undefined);
  await expect(page.getByTestId('intro')).toBeVisible();
  expect(await page.evaluate(() => window.__game!.state().flow)).toBe('explore');
  await pressIntro(page);
  expect(await page.evaluate(() => window.__game!.inputEnabled())).toBe(true);
  await expect(page.getByTestId('phone-thread')).toHaveCount(0);
  await expect(page.getByTestId('move-hint')).toHaveCount(0);
  // Chat history is intact.
  expect(await page.evaluate(() => window.__game!.state().delivered)).toContain('coldOpen.santa');
});

test('cold open: a reload before the first step does not lock walking', async ({ page }) => {
  await page.goto('/');
  await pressIntro(page);
  await page.waitForFunction(() => window.__game!.inputEnabled(), undefined, { timeout: 30_000 });
  await page.reload();
  await pressIntro(page);
  expect(await page.evaluate(() => window.__game!.inputEnabled())).toBe(true);
  await expect(page.getByTestId('move-hint')).toBeVisible();
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(300);
  await page.keyboard.up('KeyD');
  expect(await page.evaluate(() => window.__game!.state().flow)).toBe('explore');
});
