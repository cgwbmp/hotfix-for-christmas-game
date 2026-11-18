import { expect, test } from './fixtures';
import { doors, walkTo } from './helpers/walk';

test('walk to the engine hangar with the keyboard and enter it', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => window.__game?.sceneReady());
  await page.evaluate(() => window.__game!.dispatch({ type: 'coldOpenDone' }));
  const d = await doors(page);
  await expect(page.getByTestId('enter-button')).toHaveCount(0);
  await walkTo(page, d.engine!);
  await expect(page.getByTestId('enter-button')).toBeVisible();
  await page.keyboard.press('Enter');
  const overlay = await page.evaluate(() => window.__game!.state().overlay);
  expect(overlay).toEqual({ kind: 'puzzle', station: 'engine' });
});

test('navigation cannot be entered before the other eight', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => window.__game?.sceneReady());
  await page.evaluate(() => window.__game!.dispatch({ type: 'coldOpenDone' }));
  const d = await doors(page);
  await page.evaluate(({ x, z }) => window.__game!.teleport(x, z), d.navigation!);
  await page.waitForTimeout(300);
  await expect(page.getByTestId('enter-button')).toHaveCount(0);
});

test('Enter at a door works after using the phone, and a held Enter does not close the hangar', async ({
  page,
}) => {
  await page.goto('/');
  await page.waitForFunction(() => window.__game?.sceneReady());
  await page.evaluate(() => window.__game!.dispatch({ type: 'coldOpenDone' }));
  await page.getByTestId('phone-icon').click();
  await page.getByTestId('phone-close').click();
  const d = await doors(page);
  await walkTo(page, d.stabilizers!);
  await expect(page.getByTestId('enter-button')).toBeVisible();
  await page.keyboard.down('Enter');
  await page.waitForTimeout(1200);
  await page.keyboard.up('Enter');
  await expect(page.getByTestId('puzzle-overlay')).toBeVisible();
  await expect(page.getByTestId('phone-thread')).toHaveCount(0);
});
