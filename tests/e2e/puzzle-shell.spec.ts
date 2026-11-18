import { expect, test } from './fixtures';
import { enterStation, gameState, reloadGame, startExploring } from './helpers/game';

test('demo puzzle loop: Pip goal → solve → success beat → closes → stationSolved', async ({
  page,
}) => {
  await startExploring(page, { demo: true });
  await enterStation(page, 'engine');
  await expect(page.getByTestId('puzzle-overlay')).toHaveAttribute('data-station', 'engine');
  // Pip's goal arrives on the phone.
  await expect(
    page.locator('[data-testid=phone-preview][data-message="goal.engine"]'),
  ).toBeVisible();

  for (let i = 0; i < 3; i++) await page.getByTestId('demo-press').click();
  await expect(page.getByTestId('puzzle-success')).toBeVisible();
  const beatStart = Date.now();
  await expect(page.getByTestId('puzzle-overlay')).toHaveCount(0, { timeout: 5000 });
  expect(Date.now() - beatStart).toBeGreaterThanOrEqual(900);
  const s = await gameState(page);
  expect(s.solved).toEqual(['engine']);
  expect(s.overlay).toBeNull();
  expect(s.puzzles.engine).toBeUndefined();
});

test('progress survives close/reopen and reload; reset asks first', async ({ page }) => {
  await startExploring(page, { demo: true });
  await enterStation(page, 'comms');
  await page.getByTestId('demo-press').click();
  await page.getByTestId('puzzle-close').click();
  await expect(page.getByTestId('puzzle-overlay')).toHaveCount(0);
  expect((await gameState(page)).puzzles.comms).toEqual({ presses: 1 });

  await page.keyboard.press('Enter');
  await page.getByTestId('demo-press').click();
  expect((await gameState(page)).puzzles.comms).toEqual({ presses: 2 });

  // Esc closes; reload restores.
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('puzzle-overlay')).toHaveCount(0);
  await reloadGame(page);
  expect((await gameState(page)).puzzles.comms).toEqual({ presses: 2 });

  await page.evaluate(() => window.__game!.setDemoPuzzles(true));
  await enterStation(page, 'comms');
  await page.getByTestId('puzzle-reset').click();
  await expect(page.getByTestId('reset-confirm')).toBeVisible();
  await page.getByTestId('reset-yes').click();
  expect((await gameState(page)).puzzles.comms).toEqual({ presses: 0 });
});
